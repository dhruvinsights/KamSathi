"""Opt-in conversation recorder for demos and QA.

Enabled only when KAMSATHI_RECORD_DIR is set. Writes one mixed 24 kHz mono WAV per live session
(worker mic + agent voice) plus a JSON sidecar with the wall-clock start time and transcript,
so the audio can be lined up with a screen recording.

Agent audio arrives faster than real time, so it is placed on a playback timeline the way the
phone plays it: each chunk starts when the previous one ends (or when it arrives, if later), and
an interruption drops everything not yet played.
"""
from __future__ import annotations

import json
import os
import time
import wave
from array import array
from pathlib import Path

RATE = 24000


def _resample_16k_to_24k(pcm: bytes) -> array:
    src = array("h")
    src.frombytes(pcm[: len(pcm) - len(pcm) % 2])
    n = len(src) * 3 // 2
    out = array("h", [0]) * n
    for i in range(n):
        pos = i * 2 / 3
        i0 = int(pos)
        i1 = min(i0 + 1, len(src) - 1)
        t = pos - i0
        out[i] = int(src[i0] * (1 - t) + src[i1] * t)
    return out


class SessionRecorder:
    def __init__(self, session_id: str, directory: str):
        self.session_id = session_id
        self.dir = Path(directory)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.t0 = time.monotonic()
        self.wall_start = time.time()
        self.mic = array("h")
        self.agent = array("h")
        self.agent_cursor = 0  # sample index where the next agent chunk starts playing
        self.transcript: list[dict] = []

    def _now(self) -> int:
        return int((time.monotonic() - self.t0) * RATE)

    @staticmethod
    def _place(track: array, at: int, chunk: array) -> None:
        if len(track) < at + len(chunk):
            track.extend([0] * (at + len(chunk) - len(track)))
        for i, s in enumerate(chunk):
            track[at + i] = s

    def mic_audio(self, pcm16k: bytes) -> None:
        chunk = _resample_16k_to_24k(pcm16k)
        self._place(self.mic, max(0, self._now() - len(chunk)), chunk)

    def agent_audio(self, pcm24k: bytes) -> None:
        chunk = array("h")
        chunk.frombytes(pcm24k[: len(pcm24k) - len(pcm24k) % 2])
        start = max(self.agent_cursor, self._now())
        self._place(self.agent, start, chunk)
        self.agent_cursor = start + len(chunk)

    def interrupted(self) -> None:
        now = self._now()
        if len(self.agent) > now:
            del self.agent[now:]
        self.agent_cursor = now

    def text(self, role: str, text: str) -> None:
        self.transcript.append({"t": round(time.monotonic() - self.t0, 2), "role": role, "text": text})

    def close(self) -> Path:
        n = max(len(self.mic), len(self.agent))
        mixed = array("h", [0]) * n
        for i in range(n):
            a = self.mic[i] if i < len(self.mic) else 0
            b = self.agent[i] if i < len(self.agent) else 0
            mixed[i] = max(-32768, min(32767, a + b))
        path = self.dir / f"{self.session_id}.wav"
        with wave.open(str(path), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(mixed.tobytes())
        (self.dir / f"{self.session_id}.json").write_text(json.dumps({
            "session_id": self.session_id, "wall_start": self.wall_start,
            "seconds": round(n / RATE, 2), "transcript": self.transcript,
        }, ensure_ascii=False, indent=2))
        return path


def recorder_for(session_id: str) -> SessionRecorder | None:
    directory = os.getenv("KAMSATHI_RECORD_DIR")
    return SessionRecorder(session_id, directory) if directory else None
