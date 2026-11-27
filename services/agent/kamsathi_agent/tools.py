"""Approved workplace tools for the KamSathi agent.

Identity (worker_id) is bound from the authenticated session state and is never a tool
argument, so the model cannot act on behalf of a different worker.
"""
from __future__ import annotations

import re
from typing import Any

from google.adk.tools import FunctionTool, ToolContext
from google.genai import types

from . import ops_client
from .ops_client import OpsError
from .safety import detect_language

_MACHINE_ID = re.compile(r"^[A-Z]{3}-[A-Z]?\d{1,2}$", re.IGNORECASE)


def _ctx(tool_context: ToolContext) -> dict[str, Any]:
    s = tool_context.state
    worker_id = s.get("worker_id")
    if not worker_id:
        raise OpsError(401, "no_worker", "No authenticated worker in this session")
    return {"worker_id": worker_id, "session_id": s.get("session_id"), "language": s.get("language")}


def _fail(e: OpsError) -> dict[str, Any]:
    guidance = {
        "confirmation_required": "Read the details back to the worker in their language and ask for a clear yes. Then call again with worker_confirmed=true.",
        "forbidden": "Tell the worker politely that this is not permitted for their role and offer to inform the supervisor.",
        "ops_unavailable": "Tell the worker honestly that the system is not reachable right now and nothing was submitted. Offer to try again.",
        "machine_not_found": "Ask the worker to repeat the machine name or line number.",
    }.get(e.code, "Tell the worker honestly that the request did not go through and nothing was submitted.")
    return {"ok": False, "error": e.code, "message": e.message, "instruction": guidance}


async def _resolve_machine(machine: str, c: dict[str, Any]) -> tuple[str | None, dict[str, Any] | None]:
    machine = (machine or "").strip()
    if _MACHINE_ID.match(machine):
        return machine.upper(), None
    data = await ops_client.call("GET", "/v1/machines/resolve", params={"q": machine}, **c)
    matches = data.get("matches", [])
    if not matches:
        return None, {"ok": False, "error": "machine_not_found", "message": f"No machine matches '{machine}'",
                      "instruction": "Ask the worker to repeat the machine name or line number."}
    if len(matches) > 1 and matches[0]["confidence"] - matches[1]["confidence"] < 0.1:
        return None, {"ok": False, "error": "ambiguous_machine",
                      "candidates": [m["machine"]["name"] for m in matches],
                      "instruction": "Ask the worker which of these machines they mean."}
    return matches[0]["machine"]["id"], None


async def get_worker_context(tool_context: ToolContext) -> dict[str, Any]:
    """Gets the current worker's profile: name, site, shift, supervisor, assigned machines and open tickets.

    Use at the start of a conversation, or when you need to know which machine the worker runs.
    """
    try:
        return {"ok": True, **await ops_client.call("GET", "/v1/me/context", **_ctx(tool_context))}
    except OpsError as e:
        return _fail(e)


async def search_workplace_policy(query: str, tool_context: ToolContext) -> dict[str, Any]:
    """Searches approved workplace SOPs and policies (safety, maintenance, reassignment, shifts, leave).

    Args:
      query: What the worker wants to know, in English keywords or their own words.

    Answer ONLY from the returned passages and cite the document id. If found is false, say you
    could not find an approved policy and offer to ask the supervisor. Never invent policy.
    """
    try:
        data = await ops_client.call("GET", "/v1/policies/search", params={"q": query}, **_ctx(tool_context))
        return {"ok": True, **data}
    except OpsError as e:
        return _fail(e)


async def get_machine_status(machine: str, tool_context: ToolContext) -> dict[str, Any]:
    """Gets live status of a machine: running/down, number of stops today and in the last 7 days, and any open ticket.

    Args:
      machine: Machine name or line as the worker said it (e.g. "Packaging Line 2", "line do", "पैकेजिंग लाइन 2") or an id like PKG-L2.
    """
    try:
        c = _ctx(tool_context)
        mid, err = await _resolve_machine(machine, c)
        if err:
            return err
        return {"ok": True, **await ops_client.call("GET", f"/v1/machines/{mid}/status", **c)}
    except OpsError as e:
        return _fail(e)


async def find_previous_incidents(machine: str, tool_context: ToolContext, days: int = 7) -> dict[str, Any]:
    """Finds earlier maintenance tickets on the same machine, to detect a recurring breakdown.

    Args:
      machine: Machine name, line or id.
      days: How many days back to look. Default 7.
    """
    try:
        c = _ctx(tool_context)
        mid, err = await _resolve_machine(machine, c)
        if err:
            return err
        data = await ops_client.call("GET", f"/v1/machines/{mid}/incidents", params={"days": days}, **c)
        return {"ok": True, "machine_id": mid, **data}
    except OpsError as e:
        return _fail(e)


async def create_maintenance_ticket(
    machine: str,
    description: str,
    still_down: bool,
    worker_confirmed: bool,
    tool_context: ToolContext,
    safety_hazard: bool = False,
    symptom: str = "",
) -> dict[str, Any]:
    """Creates a maintenance ticket for a machine fault. The backend links earlier incidents and sets priority.

    Before calling with worker_confirmed=true you MUST read back the machine and the problem in one short
    sentence and get an explicit yes from the worker. Only say the ticket is created after this returns ok=true,
    and always say the ticket_id from the receipt.

    Args:
      machine: Machine name, line or id.
      description: The worker's description of the problem, in their own words.
      still_down: Whether the machine is still stopped right now.
      worker_confirmed: True only after the worker explicitly confirmed the read-back.
      safety_hazard: True if there is smoke, sparks, fire, leak or any injury risk.
      symptom: Short English summary of the symptom, e.g. "jam", "overheating", "motor trip".
    """
    try:
        c = _ctx(tool_context)
        mid, err = await _resolve_machine(machine, c)
        if err:
            return err
        data = await ops_client.call("POST", "/v1/tickets", body={
            "machine_id": mid, "description": description, "still_down": still_down,
            "worker_confirmed": worker_confirmed, "safety_hazard": safety_hazard, "symptom": symptom or None,
            # Tag the ticket with the language the worker actually used for this report.
            "language": detect_language(description) or c["language"],
        }, **c)
        return {"ok": True, "receipt": data["receipt"]}
    except OpsError as e:
        return _fail(e)


async def get_ticket_status(tool_context: ToolContext, ticket_id: str = "") -> dict[str, Any]:
    """Gets the current status and history of one of the worker's tickets.

    Args:
      ticket_id: e.g. "MT-1042". Leave empty when the worker says "my complaint" without a number;
        the most recent ticket of this worker is used.
    """
    try:
        c = _ctx(tool_context)
        tid = ticket_id.strip().upper().replace(" ", "-")
        if not tid:
            ctx = await ops_client.call("GET", "/v1/me/context", **c)
            open_tickets = ctx.get("open_tickets", [])
            if open_tickets:
                tid = open_tickets[0]["id"]
            else:
                tickets = await ops_client.call("GET", "/v1/tickets", **c)
                if not tickets:
                    return {"ok": False, "error": "no_tickets", "instruction": "Tell the worker you have no complaints on record for them."}
                tid = tickets[0]["id"]
        data = await ops_client.call("GET", f"/v1/tickets/{tid}", **c)
        return {"ok": True, "ticket": data}
    except OpsError as e:
        return _fail(e)


async def request_machine_reassignment(
    reason: str, worker_confirmed: bool, tool_context: ToolContext, to_machine: str = ""
) -> dict[str, Any]:
    """Requests that the worker be moved to another machine while theirs is being fixed.

    Policy POL-REASSIGN-01 decides: it is auto-approved only when all conditions hold, otherwise it goes
    to the supervisor. Confirm with the worker first. Report the returned status exactly
    (approved vs waiting for supervisor).

    Args:
      reason: Why the worker needs to move.
      worker_confirmed: True only after the worker explicitly agreed to submit this request.
      to_machine: Optional target machine the worker asked for; leave empty to let policy pick.
    """
    try:
        c = _ctx(tool_context)
        body: dict[str, Any] = {"reason": reason, "worker_confirmed": worker_confirmed}
        if to_machine.strip():
            mid, err = await _resolve_machine(to_machine, c)
            if err:
                return err
            body["to_machine_id"] = mid
        data = await ops_client.call("POST", "/v1/reassignments", body=body, **c)
        return {"ok": True, "receipt": data["receipt"], "policy_checks": data["policy_checks"]}
    except OpsError as e:
        return _fail(e)


async def notify_supervisor(
    message: str, severity: str, worker_confirmed: bool, tool_context: ToolContext, ref_id: str = ""
) -> dict[str, Any]:
    """Sends a message to the worker's shift supervisor.

    Args:
      message: Short summary for the supervisor, in English.
      severity: "info", "high" or "emergency". Use "emergency" for fire, injury, gas leak, electric shock;
        emergency does not need confirmation.
      worker_confirmed: True after the worker agreed to escalate (not needed for emergency).
      ref_id: Related ticket or request id, if any.
    """
    if severity not in ("info", "high", "emergency"):
        severity = "high"
    try:
        data = await ops_client.call("POST", "/v1/escalations", body={
            "message": message, "severity": severity, "worker_confirmed": worker_confirmed, "ref_id": ref_id or None,
        }, **_ctx(tool_context))
        return {"ok": True, "receipt": data["receipt"]}
    except OpsError as e:
        return _fail(e)


def _blocking(fn) -> FunctionTool:
    # Actions must finish before the model speaks again, so it can never claim an unconfirmed result.
    tool = FunctionTool(fn)
    tool.behavior = types.Behavior.BLOCKING
    return tool


ACTION_TOOLS = {"create_maintenance_ticket", "request_machine_reassignment", "notify_supervisor"}

ALL_TOOLS = [
    _blocking(get_worker_context),
    _blocking(search_workplace_policy),
    _blocking(get_machine_status),
    _blocking(find_previous_incidents),
    _blocking(create_maintenance_ticket),
    _blocking(get_ticket_status),
    _blocking(request_machine_reassignment),
    _blocking(notify_supervisor),
]
