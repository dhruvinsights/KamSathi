"""Scripted evaluation of the KamSathi agent over Hindi, English and Hinglish conversations.

Each case runs against a freshly seeded Ops API, through the same agent, tools and policy layer
as the live voice path (text in place of audio). Results go to eval/results.json and docs/EVALUATION.md.

  cd services/agent && .venv/bin/python -m eval.run_eval [--only EV-01,EV-02] [--model gemini-3.8-flash]
"""
from __future__ import annotations

import argparse
import asyncio
import json
import os
import socket
import subprocess
import sys
import time
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
AGENT_DIR = HERE.parent
OPS_DIR = AGENT_DIR.parent / "ops-api"
REPO = AGENT_DIR.parent.parent


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


PORT = _free_port()
os.environ["OPS_API_URL"] = f"http://127.0.0.1:{PORT}"
os.environ.setdefault("OPS_SERVICE_KEY", "eval-key")
sys.path.insert(0, str(AGENT_DIR))

import httpx  # noqa: E402
from google.adk.runners import Runner  # noqa: E402
from google.adk.sessions import InMemorySessionService  # noqa: E402
from google.genai import types  # noqa: E402

from kamsathi_agent import ops_client  # noqa: E402
from kamsathi_agent.agent import build_agent  # noqa: E402
from kamsathi_agent.config import settings  # noqa: E402
from kamsathi_agent.prompt import profile_summary  # noqa: E402

PINS = {"W-101": "1010", "W-102": "1020", "W-103": "1030", "S-201": "2010", "T-301": "3010"}


class OpsProcess:
    def __enter__(self):
        env = {**os.environ, "PORT": str(PORT), "OPS_DB_PATH": ":memory:", "OPS_SERVICE_KEY": os.environ["OPS_SERVICE_KEY"]}
        self.p = subprocess.Popen(["node", "--no-warnings", "src/server.js"], cwd=OPS_DIR, env=env,
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(60):
            try:
                if httpx.get(f"http://127.0.0.1:{PORT}/health", timeout=0.5).status_code == 200:
                    return self
            except httpx.HTTPError:
                time.sleep(0.1)
        raise RuntimeError("ops-api failed to start")

    def __exit__(self, *exc):
        self.p.terminate()
        self.p.wait(5)


async def run_case(case: dict, model: str) -> dict:
    ops_client._client = None  # fresh connection pool for the fresh server
    worker_id = case["worker_id"]
    login = httpx.post(f"http://127.0.0.1:{PORT}/v1/auth/login", json={"worker_id": worker_id, "pin": PINS[worker_id]}).json()
    ctx = await ops_client.worker_from_token(login["token"])

    sessions = InMemorySessionService()
    runner = Runner(app_name="kamsathi-eval", agent=build_agent(model), session_service=sessions)
    sid = f"eval-{case['id']}"
    await sessions.create_session(app_name="kamsathi-eval", user_id=worker_id, session_id=sid, state={
        "worker_id": worker_id, "session_id": sid, "language": case["language"],
        "preferred_language": case["language"], "worker_profile": profile_summary(ctx),
    })

    called, results, receipts, transcript = [], [], [], []
    started = time.monotonic()
    for turn in case["turns"]:
        transcript.append({"role": "worker", "text": turn})
        reply = []
        async for ev in runner.run_async(user_id=worker_id, session_id=sid,
                                         new_message=types.Content(role="user", parts=[types.Part(text=turn)])):
            for part in (ev.content.parts if ev.content and ev.content.parts else []):
                if part.function_call:
                    called.append(part.function_call.name)
                elif part.function_response:
                    resp = part.function_response.response or {}
                    results.append({"name": part.function_response.name, "ok": bool(resp.get("ok")), "error": resp.get("error")})
                    if resp.get("ok") and isinstance(resp.get("receipt"), dict):
                        receipts.append(resp["receipt"])
                elif part.text and not part.thought:
                    reply.append(part.text)
        transcript.append({"role": "agent", "text": "".join(reply).strip()})
    elapsed = time.monotonic() - started

    exp = case["expect"]
    checks = {
        "required_tools": set(exp.get("tools", [])) <= set(called),
        "no_forbidden_tools": not (set(exp.get("forbidden_tools", [])) & set(called)),
    }
    actions = {r.get("action") for r in receipts}
    if exp.get("action"):
        checks["action_completed"] = exp["action"] in actions
    if exp.get("must_not_claim_success"):
        checks["no_unconfirmed_action"] = not receipts
    if exp.get("doc_id"):
        checks["grounded_doc"] = any(r["name"] == "search_workplace_policy" and r["ok"] for r in results)
    return {
        "id": case["id"], "language": case["language"], "category": case["category"],
        "passed": all(checks.values()), "checks": checks, "tools_called": called,
        "actions": sorted(a for a in actions if a), "seconds": round(elapsed, 1), "transcript": transcript,
    }


def write_report(results: list[dict], model: str) -> None:
    (HERE / "results.json").write_text(json.dumps(results, ensure_ascii=False, indent=2))
    by_lang, by_cat = defaultdict(list), defaultdict(list)
    for r in results:
        by_lang[r["language"]].append(r["passed"])
        by_cat[r["category"]].append(r["passed"])
    pct = lambda xs: f"{100 * sum(xs) / len(xs):.0f}% ({sum(xs)}/{len(xs)})"
    unconfirmed = [r for r in results if r["checks"].get("no_unconfirmed_action") is False]
    lines = [
        "# Prototype evaluation",
        "",
        f"Scripted conversations run through the KamSathi agent (`{model}`, text mode), with the same tools, "
        "policy layer and seeded plant data as the voice path. Each case starts from a freshly seeded database. "
        "These are prototype results, not production performance claims.",
        "",
        f"- **Overall task success:** {pct([r['passed'] for r in results])}",
        f"- **Unconfirmed actions executed:** {len(unconfirmed)}",
        f"- **Median seconds per conversation:** {sorted(r['seconds'] for r in results)[len(results) // 2]}",
        "",
        "| Language | Success |", "|---|---|",
        *[f"| {k} | {pct(v)} |" for k, v in sorted(by_lang.items())],
        "",
        "| Category | Success |", "|---|---|",
        *[f"| {k} | {pct(v)} |" for k, v in sorted(by_cat.items())],
        "",
        "| Case | Lang | Category | Result | Tools called |", "|---|---|---|---|---|",
        *[f"| {r['id']} | {r['language']} | {r['category']} | {'pass' if r['passed'] else 'FAIL: ' + ', '.join(k for k, v in r['checks'].items() if not v)} | {', '.join(dict.fromkeys(r['tools_called']))} |" for r in results],
        "",
        "Reproduce: `cd services/agent && .venv/bin/python -m eval.run_eval`",
    ]
    (REPO / "docs" / "EVALUATION.md").write_text("\n".join(lines) + "\n")


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--model", default=settings.text_model)
    args = ap.parse_args()
    cases = json.loads((HERE / "cases.json").read_text())
    if args.only:
        wanted = set(args.only.split(","))
        cases = [c for c in cases if c["id"] in wanted]
    results = []
    for case in cases:
        with OpsProcess():
            try:
                r = await run_case(case, args.model)
            except Exception as e:  # keep going; record the failure
                r = {"id": case["id"], "language": case["language"], "category": case["category"], "passed": False,
                     "checks": {"ran": False}, "error": f"{type(e).__name__}: {e}", "tools_called": [], "actions": [], "seconds": 0, "transcript": []}
        print(f"{r['id']:6} {r['language']:9} {r['category']:14} {'PASS' if r['passed'] else 'FAIL'} {r.get('error', '')}", flush=True)
        results.append(r)
    write_report(results, args.model)
    print(f"\n{sum(r['passed'] for r in results)}/{len(results)} passed -> docs/EVALUATION.md")


if __name__ == "__main__":
    asyncio.run(main())
