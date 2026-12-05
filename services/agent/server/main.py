"""KamSathi agent service.

- WS  /ws/live   Bidirectional voice: PCM16 16 kHz in, PCM16 24 kHz out, plus JSON control/events.
- POST /v1/chat  Text turn against the same agent and tools (evaluation harness, accessibility fallback).
"""
from __future__ import annotations

import asyncio
import base64
import contextlib
import json
import re
import logging
import time
import uuid
from typing import Any

from fastapi import FastAPI, Header, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from google.adk.agents import LiveRequestQueue
from google.adk.agents.run_config import RunConfig, StreamingMode
from google.adk.runners import Runner
from google.adk.sessions import InMemorySessionService
from google.genai import types
from opentelemetry import trace
from pydantic import BaseModel

from kamsathi_agent import ops_client
from kamsathi_agent.agent import build_agent, build_tour_agent
from kamsathi_agent.config import production_problems, settings


class _RedactTokens(logging.Filter):
    """The live socket carries the sign-in token in its URL; never write it to the access log."""
    _pattern = __import__("re").compile(r"(token=)[^&\s\"']+")

    def filter(self, record: logging.LogRecord) -> bool:
        if record.args:
            record.args = tuple(self._pattern.sub(r"\1[redacted]", a) if isinstance(a, str) else a for a in record.args)
        if isinstance(record.msg, str):
            record.msg = self._pattern.sub(r"\1[redacted]", record.msg)
        return True


for _name in ("uvicorn.access", "uvicorn.error", "uvicorn"):
    logging.getLogger(_name).addFilter(_RedactTokens())
from kamsathi_agent.ops_client import OpsError
from kamsathi_agent.prompt import profile_summary
from kamsathi_agent.safety import EMERGENCY_STEPS, detect_emergency, detect_language
from kamsathi_agent.tools import ACTION_TOOLS
from kamsathi_agent.keys import is_retryable, pool as key_pool
from server.recorder import recorder_for
from server.telemetry import configure_telemetry

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("kamsathi.agent")

_problems = production_problems(settings)
if _problems:
    raise SystemExit("Refusing to start in production:\n- " + "\n- ".join(_problems))

app = FastAPI(title="KamSathi Agent", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins) or ["*"], allow_methods=["*"], allow_headers=["*"])

configure_telemetry()
tracer = trace.get_tracer("kamsathi.agent")

session_service = InMemorySessionService()
# One runner per Gemini API key, so a session can fail over to the next key on quota or overload.
live_runners = [Runner(app_name=settings.app_name, agent=build_agent(settings.live_model, k), session_service=session_service) for k in key_pool.keys]
text_runners = [Runner(app_name=f"{settings.app_name}-text", agent=build_agent(settings.text_model, k), session_service=session_service) for k in key_pool.keys]
text_runner = text_runners[0]
# Lighter models used only after every key failed on the main model (Gemini overload, 503/504).
text_fallback_runners = [Runner(app_name=f"{settings.app_name}-text", agent=build_agent(settings.text_fallback_model, k), session_service=session_service)
                         for k in key_pool.keys] if settings.text_fallback_model else []
live_fallback_runners = [Runner(app_name=settings.app_name, agent=build_agent(settings.live_fallback_model, k), session_service=session_service)
                         for k in key_pool.keys] if settings.live_fallback_model else []


def candidates(primary: list, fallback: list) -> list[tuple[Runner, int | None, str]]:
    """Runners to try for one turn: the main model on each key (healthy keys first), then the fallback model."""
    order = key_pool.order()
    out: list[tuple[Runner, int | None, str]] = [(primary[i], i, "primary") for i in order]
    out += [(fallback[i], None, "fallback") for i in order] if fallback else []
    return out


tour_runners = [Runner(app_name=settings.app_name, agent=build_tour_agent(settings.live_model, k), session_service=session_service) for k in key_pool.keys]


# App language → BCP-47 code for Gemini Live speech and transcription. Hinglish has no code of its own:
# it is left to the model (Hindi and English mixed, written in Roman letters).
SPEECH_CODES = {
    "hi": "hi-IN", "mr": "mr-IN", "ta": "ta-IN", "te": "te-IN", "gu": "gu-IN", "bn": "bn-IN", "kn": "kn-IN",
    "ml": "ml-IN", "pa": "pa-IN", "ur": "ur-IN", "en": "en-IN",
}


def live_run_config(lang: str | None = None) -> RunConfig:
    code = SPEECH_CODES.get(lang or "")
    transcription = types.AudioTranscriptionConfig(language_codes=[code]) if code else types.AudioTranscriptionConfig()
    return RunConfig(
        streaming_mode=StreamingMode.BIDI,
        response_modalities=["AUDIO"],
        speech_config=types.SpeechConfig(
            language_code=code,
            voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=settings.voice)),
        ),
        # Transcripts in the chosen language's script, so Hindi shows in Devanagari, not Roman Hinglish.
        input_audio_transcription=transcription,
        output_audio_transcription=transcription,
        realtime_input_config=types.RealtimeInputConfig(
            automatic_activity_detection=types.AutomaticActivityDetection(
                # Pick up speech readily, even quiet speech over machine noise (the phone already cancels echo
                # and steady noise), and wait a little longer before ending a turn so a pause mid-sentence
                # does not cut the worker off.
                start_of_speech_sensitivity=types.StartSensitivity.START_SENSITIVITY_HIGH,
                end_of_speech_sensitivity=types.EndSensitivity.END_SENSITIVITY_LOW,
                prefix_padding_ms=300,
                silence_duration_ms=850,
            ),
        ),
        session_resumption=types.SessionResumptionConfig(),
        context_window_compression=types.ContextWindowCompressionConfig(sliding_window=types.SlidingWindow()),
    )


async def new_session(worker_ctx: dict[str, Any], app_name: str, lang: str | None) -> tuple[str, str]:
    worker_id = worker_ctx["worker"]["id"]
    session_id = f"ks-{uuid.uuid4().hex[:12]}"
    preferred = lang or worker_ctx["worker"].get("preferred_language") or "hi"
    await session_service.create_session(
        app_name=app_name,
        user_id=worker_id,
        session_id=session_id,
        state={
            "worker_id": worker_id,
            "session_id": session_id,
            "language": preferred,
            "preferred_language": preferred,
            "worker_profile": profile_summary(worker_ctx),
            "role": worker_ctx["worker"].get("role", "operator"),
            "first_name": worker_ctx["worker"]["name"].split(" ")[0],
        },
    )
    return worker_id, session_id


_MARKERS = re.compile(r"<[^<>]{0,40}>|\{[^{}]{0,40}\}")


def clean_transcript(text: str) -> str:
    """Removes Gemini's internal transcription markers such as <no speech> or {pause} from captions."""
    return _MARKERS.sub("", text)


def _receipt_from(response: dict[str, Any] | None) -> dict[str, Any] | None:
    if isinstance(response, dict) and response.get("ok") and isinstance(response.get("receipt"), dict):
        return response["receipt"]
    return None


@app.get("/health")
async def health() -> dict[str, Any]:
    return {"ok": True, "service": "kamsathi-agent", "live_model": settings.live_model, "text_model": settings.text_model,
            "fallback_models": {"text": settings.text_fallback_model or None, "live": settings.live_fallback_model or None},
            "api_keys": key_pool.status()}


@app.websocket("/ws/live")
async def live(ws: WebSocket, token: str, lang: str | None = None, mode: str | None = None) -> None:
    await ws.accept()
    try:
        worker_ctx = await ops_client.worker_from_token(token)
    except OpsError as e:
        await ws.send_json({"type": "error", "code": e.code, "message": e.message})
        await ws.close(code=4401 if e.status == 401 else 1011)
        return

    worker_id, session_id = await new_session(worker_ctx, settings.app_name, lang)
    state = {"language": lang or worker_ctx["worker"].get("preferred_language"), "emergency_sent": False}
    holder = {"queue": LiveRequestQueue()}
    send_lock = asyncio.Lock()
    started = time.monotonic()
    rec = recorder_for(session_id)  # opt-in via KAMSATHI_RECORD_DIR

    async def send_json(payload: dict[str, Any]) -> None:
        async with send_lock:
            await ws.send_text(json.dumps(payload, ensure_ascii=False))

    async def send_audio(data: bytes) -> None:
        if rec:
            rec.agent_audio(data)
        async with send_lock:
            await ws.send_bytes(data)

    await ops_client.session_event(worker_id, session_id, "session_started", {"language": state["language"]})
    await send_json({"type": "ready", "session_id": session_id, "worker": worker_ctx["worker"], "model": settings.live_model})
    tour = mode == "tutorial"
    runners = tour_runners if tour else live_runners
    greeting = types.Content(role="user", parts=[types.Part(text="(Start the voice tour now.)" if tour else "(The worker just opened KamSathi on the shop floor.)")])
    # Prompt the agent to greet; the worker has just tapped the mic.
    holder["queue"].send_content(greeting)

    async def on_user_text(text: str) -> None:
        lang_now = detect_language(text, state["language"])
        if lang_now and lang_now != state["language"]:
            state["language"] = lang_now
            await ops_client.session_event(worker_id, session_id, "language_switched", {"language": lang_now})
            await send_json({"type": "language", "language": lang_now})
        if detect_emergency(text) and not state["emergency_sent"]:
            state["emergency_sent"] = True
            steps = EMERGENCY_STEPS["hi" if (lang_now or state["language"]) in ("hi", "hinglish", "mr") else "en"]
            await send_json({"type": "emergency", "steps": steps, "call": "2222"})
            await ops_client.session_event(worker_id, session_id, "emergency_detected", {"text": text[:200]})

    async def upstream() -> None:
        while True:
            msg = await ws.receive()
            if msg["type"] == "websocket.disconnect":
                return
            if msg.get("bytes"):
                if rec:
                    rec.mic_audio(msg["bytes"])
                holder["queue"].send_realtime(types.Blob(data=msg["bytes"], mime_type="audio/pcm;rate=16000"))
                continue
            if not msg.get("text"):
                continue
            try:
                data = json.loads(msg["text"])
            except json.JSONDecodeError:
                continue
            kind = data.get("type")
            if kind == "audio" and data.get("data"):
                holder["queue"].send_realtime(types.Blob(data=base64.b64decode(data["data"]), mime_type="audio/pcm;rate=16000"))
            elif kind == "text" and data.get("text"):
                await on_user_text(data["text"])
                await send_json({"type": "transcript", "role": "user", "text": data["text"], "final": True})
                holder["queue"].send_content(types.Content(role="user", parts=[types.Part(text=data["text"])]))
            elif kind == "audio_end":
                holder["queue"].send_audio_stream_end()
            elif kind == "end":
                return

    async def downstream() -> None:
        # Main model on each key (healthy keys first), then the fallback model; switch only before audio starts.
        tries = candidates(runners, [] if tour else live_fallback_runners)
        for attempt, (runner, key_index, tier) in enumerate(tries):
            try:
                async for event in runner.run_live(
                    user_id=worker_id, session_id=session_id, live_request_queue=holder["queue"], run_config=live_run_config(lang)
                ):
                    if event.error_code and is_retryable(f"{event.error_code} {event.error_message}") and not got_audio["any"]:
                        raise RuntimeError(f"{event.error_code}: {event.error_message}")
                    await handle(event)
                return
            except Exception as e:  # noqa: BLE001
                if not is_retryable(e) or attempt == len(tries) - 1 or got_audio["any"]:
                    raise
                if key_index is not None:
                    key_pool.cool_down(key_index)
                log.warning("Gemini %s model unavailable on key %s (%s); failing over", tier, key_index, str(e)[:120])
                holder["queue"].close()
                holder["queue"] = LiveRequestQueue()
                holder["queue"].send_content(greeting)

    got_audio = {"any": False}

    async def handle(event) -> None:
        for t in (event.input_transcription, event.output_transcription):
            if t and t.text:
                t.text = clean_transcript(t.text)
        if event.error_code:
            log.warning("live error %s: %s", event.error_code, event.error_message)
            await send_json({"type": "error", "code": event.error_code, "message": event.error_message or "Live session error"})
        if event.input_transcription and event.input_transcription.text:
            final = bool(event.input_transcription.finished)
            await send_json({"type": "transcript", "role": "user", "text": event.input_transcription.text, "final": final})
            if final:
                await on_user_text(event.input_transcription.text)
                if rec:
                    rec.text("worker", event.input_transcription.text)
        if rec and event.output_transcription and event.output_transcription.finished and event.output_transcription.text:
            rec.text("agent", event.output_transcription.text)
        if event.output_transcription and event.output_transcription.text:
            await send_json({"type": "transcript", "role": "agent", "text": event.output_transcription.text,
                             "final": bool(event.output_transcription.finished)})
        if event.content and event.content.parts:
            for part in event.content.parts:
                if part.inline_data and (part.inline_data.mime_type or "").startswith("audio/") and part.inline_data.data:
                    got_audio["any"] = True
                    await send_audio(part.inline_data.data)
                elif part.function_call:
                    await send_json({"type": "tool_call", "id": part.function_call.id, "name": part.function_call.name,
                                     "args": part.function_call.args or {}, "action": part.function_call.name in ACTION_TOOLS})
                elif part.function_response:
                    resp = part.function_response.response or {}
                    receipt = _receipt_from(resp)
                    await send_json({"type": "tool_result", "id": part.function_response.id, "name": part.function_response.name,
                                     "ok": bool(resp.get("ok")), "error": resp.get("error"), "receipt": receipt})
                    if receipt:
                        await send_json({"type": "receipt", "receipt": receipt})
        if event.interrupted:
            if rec:
                rec.interrupted()
            await send_json({"type": "interrupted"})
        if event.turn_complete:
            await send_json({"type": "turn_complete"})

    with tracer.start_as_current_span("kamsathi.voice.session", attributes={
        "kamsathi.session.id": session_id,
        "kamsathi.language": state["language"] or "unknown",
        "kamsathi.mode": "tutorial" if tour else "voice",
    }):
        up = asyncio.create_task(upstream(), name="upstream")
        down = asyncio.create_task(downstream(), name="downstream")
        try:
            done, _ = await asyncio.wait({up, down}, return_when=asyncio.FIRST_COMPLETED)
            for t in done:
                if t.exception() and not isinstance(t.exception(), WebSocketDisconnect):
                    log.exception("live session task failed", exc_info=t.exception())
                    # Every key and model was overloaded or out of quota: the app speaks a "busy" line itself.
                    busy = is_retryable(t.exception())
                    with contextlib.suppress(Exception):
                        await send_json({"type": "error", "code": "busy" if busy else "session_failed",
                                         "message": "KamSathi is busy right now. Please try again in a minute." if busy
                                         else "Voice session ended unexpectedly. Please tap the mic to reconnect."})
        finally:
            holder["queue"].close()
            for t in (up, down):
                t.cancel()
                with contextlib.suppress(BaseException):
                    await t
            if rec:
                path = await asyncio.to_thread(rec.close)
                log.info("session recording saved: %s", path)
            await ops_client.session_event(worker_id, session_id, "session_ended", {"seconds": round(time.monotonic() - started)})
            with contextlib.suppress(Exception):
                await ws.close()


class ChatRequest(BaseModel):
    text: str
    session_id: str | None = None
    lang: str | None = None


@app.post("/v1/chat")
async def chat(req: ChatRequest, authorization: str = Header(default="")) -> dict[str, Any]:
    token = authorization.removeprefix("Bearer ").strip()
    try:
        worker_ctx = await ops_client.worker_from_token(token)
    except OpsError as e:
        raise HTTPException(status_code=e.status, detail=e.message) from e
    app_name = text_runner.app_name
    worker_id = worker_ctx["worker"]["id"]
    session_id = req.session_id
    if session_id is None or await session_service.get_session(app_name=app_name, user_id=worker_id, session_id=session_id) is None:
        worker_id, session_id = await new_session(worker_ctx, app_name, req.lang)
        await ops_client.session_event(worker_id, session_id, "session_started", {"language": req.lang, "mode": "text"})

    reply, tool_events, receipts = [], [], []
    with tracer.start_as_current_span("kamsathi.text.turn", attributes={
        "kamsathi.session.id": session_id,
        "kamsathi.language": req.lang or worker_ctx["worker"].get("preferred_language") or "unknown",
        "kamsathi.mode": "text",
    }):
        # Main model on each key, then the fallback model. A turn is retried only if nothing happened yet
        # (no tool ran, no text came back), so an action is never performed twice.
        tries = candidates(text_runners, text_fallback_runners)
        for attempt, (runner, key_index, tier) in enumerate(tries):
            try:
                async for event in runner.run_async(
                    user_id=worker_id, session_id=session_id,
                    new_message=types.Content(role="user", parts=[types.Part(text=req.text)]),
                ):
                    if event.error_code and is_retryable(f"{event.error_code} {event.error_message}") and not (reply or tool_events):
                        raise RuntimeError(f"{event.error_code}: {event.error_message}")
                    for part in (event.content.parts if event.content and event.content.parts else []):
                        if part.function_call:
                            tool_events.append({"type": "tool_call", "name": part.function_call.name, "args": part.function_call.args or {}})
                        elif part.function_response:
                            resp = part.function_response.response or {}
                            tool_events.append({"type": "tool_result", "name": part.function_response.name, "ok": bool(resp.get("ok")), "error": resp.get("error")})
                            if r := _receipt_from(resp):
                                receipts.append(r)
                        elif part.text and event.author == "kamsathi" and not part.thought:
                            reply.append(part.text)
                break
            except Exception as e:  # noqa: BLE001
                if not is_retryable(e):
                    raise
                if attempt == len(tries) - 1 or reply or tool_events:
                    raise HTTPException(status_code=503, detail="KamSathi is busy right now. Please try again in a minute.") from e
                if key_index is not None:
                    key_pool.cool_down(key_index)
                log.warning("Gemini %s text model unavailable on key %s (%s); failing over", tier, key_index, str(e)[:120])
    return {"session_id": session_id, "reply": "".join(reply).strip(), "tools": tool_events, "receipts": receipts}
