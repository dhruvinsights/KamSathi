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
    """Searches the company's knowledge: safety SOPs, maintenance and reassignment rules, HR policy (leave, salary,
    overtime, advance, attendance), and everything the company uploaded (canteen, bus, holidays, benefits, PF/ESI, FAQs).

    Args:
      query: What the worker wants to know. Pass short English keywords even if the worker spoke another language,
        e.g. "canteen lunch timings", "overtime pay rate", "salary pay day".

    Answer ONLY from the returned passages. Never read document ids or brackets aloud; if it helps, name the
    source naturally ("company FAQ ke hisaab se"). If found is false, say you could not find it in the company's
    information and offer to ask the supervisor or HR. Never invent policy, timings or numbers.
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
    new_issue: bool = False,
) -> dict[str, Any]:
    """Creates a maintenance ticket for a machine fault. The backend links earlier incidents and sets priority.

    If the machine already has an open ticket (or one closed in the last 24 hours), the backend does NOT open a
    duplicate: it adds this report to that ticket, raises its priority and reminds the supervisor and technician
    (receipt action maintenance_ticket_followed_up or maintenance_ticket_reopened, duplicate_of_existing=true).
    Then tell the worker the existing ticket number, that it has been raised again (or reopened), and that the
    supervisor was reminded. Never call it a new ticket.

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
      new_issue: True only if the worker says this is a different problem from the machine's open ticket.
    """
    try:
        c = _ctx(tool_context)
        mid, err = await _resolve_machine(machine, c)
        if err:
            return err
        data = await ops_client.call("POST", "/v1/tickets", body={
            "machine_id": mid, "description": description, "still_down": still_down,
            "worker_confirmed": worker_confirmed, "safety_hazard": safety_hazard, "symptom": symptom or None,
            "new_issue": new_issue,
            # Tag the ticket with the language the worker actually used for this report.
            "language": detect_language(description, c["language"]) or c["language"],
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



# ---------- CRM (Salesforce or ServiceNow, whichever the company chose) ----------

def _crm_fail(e: OpsError) -> dict[str, Any]:
    if e.code == "crm_not_connected":
        return {"ok": False, "error": e.code, "instruction": "Tell the worker that no CRM is connected for their company yet."}
    return _fail(e)


async def crm_search(query: str, tool_context: ToolContext, record_types: str = "") -> dict[str, Any]:
    """Searches the company's CRM for customers, contacts, deals, cases or machines by name or keyword.

    Args:
      query: A name or keyword, e.g. "Sahyadri", "Neha", "seal strength".
      record_types: Optional comma list to narrow: Account, Contact, Opportunity, Case, Asset.

    Speak the top one or two results only (name, status, amount if any). Contacts include phone and email.
    """
    try:
        params = {"q": query}
        if record_types.strip():
            params["types"] = record_types.replace(" ", "")
        return {"ok": True, **await ops_client.call("GET", "/v1/crm/search", params=params, **_ctx(tool_context))}
    except OpsError as e:
        return _crm_fail(e)


async def crm_account_overview(account_name: str, tool_context: ToolContext) -> dict[str, Any]:
    """Everything about one customer or company: key contacts, deals and open cases.

    Args:
      account_name: Customer or company name as the user said it, e.g. "Deccan Dairy".
    """
    try:
        return {"ok": True, **await ops_client.call("GET", "/v1/crm/overview", params={"account": account_name}, **_ctx(tool_context))}
    except OpsError as e:
        return _crm_fail(e)


async def crm_list(kind: str, tool_context: ToolContext) -> dict[str, Any]:
    """Lists CRM records.

    Args:
      kind: "pipeline" (open deals), "won" (won deals), "open_cases", "machines" or "tasks" (open follow-ups).

    Summarise: count, then the two or three most important items.
    """
    try:
        return {"ok": True, **await ops_client.call("GET", "/v1/crm/list", params={"kind": kind}, **_ctx(tool_context))}
    except OpsError as e:
        return _crm_fail(e)


async def crm_create_record(record_type: str, subject: str, description: str, worker_confirmed: bool,
                            tool_context: ToolContext, priority: str = "", due_date: str = "") -> dict[str, Any]:
    """Creates a CRM record: a customer Case (complaint or request) or a Task (follow-up / reminder).

    Read back the subject first and get a clear yes; call with worker_confirmed=true only after that.

    Args:
      record_type: "Case" or "Task" (Salesforce) or "incident" (ServiceNow).
      subject: Short title in English.
      description: Details in the user's words.
      worker_confirmed: True only after an explicit yes.
      priority: For a Case: High, Medium or Low.
      due_date: For a Task: YYYY-MM-DD.
    """
    if record_type == "incident":
        fields: dict[str, Any] = {"short_description": subject, "description": description}
    else:
        fields = {"Subject": subject, "Description": description}
        if record_type == "Case" and priority:
            fields["Priority"] = priority.capitalize()
        if record_type == "Task" and due_date:
            fields["ActivityDate"] = due_date
    try:
        data = await ops_client.call("POST", "/v1/crm/records", body={"type": record_type, "fields": fields, "worker_confirmed": worker_confirmed}, **_ctx(tool_context))
        return {"ok": True, "receipt": data["receipt"]}
    except OpsError as e:
        return _crm_fail(e)


async def crm_update_record(record_type: str, record_id: str, field: str, value: str, worker_confirmed: bool,
                            tool_context: ToolContext) -> dict[str, Any]:
    """Changes one field on a CRM record, e.g. moves a deal stage or closes a case. Supervisors only.

    Get the record_id from crm_search or crm_list first. Read back "<record> <field> -> <value>" and get a yes.

    Args:
      record_type: "Opportunity", "Case", "Task" or "incident".
      record_id: The id returned by search or list.
      field: Opportunity: StageName (Qualify, Meet & Present, Propose, Negotiate, Closed Won, Closed Lost), NextStep, CloseDate.
        Case: Status (New, Working, Escalated, Closed), Priority. ServiceNow incident: state, urgency.
      value: The new value.
      worker_confirmed: True only after an explicit yes.
    """
    try:
        data = await ops_client.call("PATCH", f"/v1/crm/records/{record_type}/{record_id}",
                                     body={"fields": {field: value}, "worker_confirmed": worker_confirmed}, **_ctx(tool_context))
        return {"ok": True, "receipt": data["receipt"]}
    except OpsError as e:
        return _crm_fail(e)


async def crm_add_note(record_type: str, record_id: str, text: str, worker_confirmed: bool, tool_context: ToolContext) -> dict[str, Any]:
    """Saves a spoken note on a CRM record (customer, contact, deal, case or machine).

    Args:
      record_type: Account, Contact, Opportunity, Case, Asset or incident.
      record_id: From crm_search / crm_list.
      text: The note, in the user's words.
      worker_confirmed: True after the user agreed to save it.
    """
    try:
        data = await ops_client.call("POST", "/v1/crm/notes", body={"target": {"type": record_type, "id": record_id}, "text": text,
                                                                    "worker_confirmed": worker_confirmed}, **_ctx(tool_context))
        return {"ok": True, "receipt": data["receipt"]}
    except OpsError as e:
        return _crm_fail(e)


# ---------------- HR, leave and complaints ----------------

async def get_my_hr_info(tool_context: ToolContext) -> dict[str, Any]:
    """Gets the worker's own HR details: leave balance, latest payslip (gross, deductions, net, paid on),
    attendance this month, open HR requests, upcoming company holidays and the HR contact.
    Use for "meri kitni chhutti bachi hai", "is mahine ki salary kitni aayi", "PF kitna kata", "agli chhutti kab hai".
    Read money the Indian way ("unnees hazaar"). Only share this worker's own data.
    """
    try:
        return {"ok": True, **await ops_client.call("GET", "/v1/me/hr", **_ctx(tool_context))}
    except OpsError as e:
        return _fail(e)


async def apply_leave(leave_type: str, from_date: str, to_date: str, reason: str, worker_confirmed: bool,
                      tool_context: ToolContext) -> dict[str, Any]:
    """Applies for leave on the worker's behalf. The supervisor approves it later.

    Convert spoken dates ("kal", "parso", "next Monday", "15 tarikh") to YYYY-MM-DD using today's date from your
    instructions. Before calling with worker_confirmed=true, read back the leave type, dates and number of days and get a yes.
    After ok=true say the request number and that it is waiting for the supervisor; never say it is approved.

    Args:
      leave_type: "casual", "sick" or "earned". Ask if unclear (sickness means "sick").
      from_date: First day of leave, YYYY-MM-DD.
      to_date: Last day of leave, YYYY-MM-DD (same as from_date for one day).
      reason: Short reason in the worker's words.
      worker_confirmed: True only after the worker explicitly confirmed the read-back.
    """
    try:
        data = await ops_client.call("POST", "/v1/hr/leave", body={
            "leave_type": leave_type, "from_date": from_date, "to_date": to_date or from_date, "reason": reason,
            "worker_confirmed": worker_confirmed}, **_ctx(tool_context))
        return {"ok": True, "receipt": data["receipt"], "request": data["request"]}
    except OpsError as e:
        if e.code == "insufficient_balance":
            return {"ok": False, "error": e.code, "message": e.message,
                    "instruction": "Tell the worker how many days are left and offer a different leave type or fewer days."}
        return _fail(e)


async def raise_hr_request(request_type: str, details: str, worker_confirmed: bool, tool_context: ToolContext) -> dict[str, Any]:
    """Raises any HR request other than leave, for the HR team or supervisor to act on.

    Args:
      request_type: One of "payslip" (salary wrong or missing), "attendance" (missed punch, wrong absent mark),
        "salary_advance", "shift_change", "document" (experience letter, salary certificate), "pf_esi",
        "uniform_ppe" (uniform, safety shoes, helmet), "other".
      details: What the worker needs, in their own words, with dates or amounts they mentioned.
      worker_confirmed: True only after reading the request back and getting a yes.
    """
    try:
        data = await ops_client.call("POST", "/v1/hr/requests", body={
            "type": request_type, "details": details, "worker_confirmed": worker_confirmed}, **_ctx(tool_context))
        return {"ok": True, "receipt": data["receipt"], "request": data["request"]}
    except OpsError as e:
        return _fail(e)


async def file_complaint(category: str, details: str, anonymous: bool, worker_confirmed: bool,
                         tool_context: ToolContext) -> dict[str, Any]:
    """Files a complaint or grievance. Ask once whether the worker wants it anonymous; their name is then hidden
    from supervisors. Be calm and supportive; never argue, judge or ask for names of others unless offered.

    Args:
      category: One of "safety", "harassment", "wages", "facilities" (water, washroom, rest area), "canteen",
        "transport", "behaviour", "discrimination", "other".
      details: What happened, in the worker's words (where, when, what).
      anonymous: True if the worker does not want their name shown.
      worker_confirmed: True only after reading back the complaint (and whether it is anonymous) and getting a yes.
    """
    try:
        data = await ops_client.call("POST", "/v1/complaints", body={
            "category": category, "details": details, "anonymous": anonymous,
            "worker_confirmed": worker_confirmed}, **_ctx(tool_context))
        return {"ok": True, "receipt": data["receipt"]}
    except OpsError as e:
        return _fail(e)


async def get_my_requests(tool_context: ToolContext) -> dict[str, Any]:
    """Lists the worker's own HR requests (leave, advance, attendance...) and complaints with their status.
    Use for "meri chhutti approve hui?", "complaint ka kya hua?". Mention only the most relevant one or two.
    """
    try:
        c = _ctx(tool_context)
        hr = await ops_client.call("GET", "/v1/hr/requests", **c)
        complaints = await ops_client.call("GET", "/v1/complaints", **c)
        return {"ok": True, "hr_requests": hr[:6] if isinstance(hr, list) else hr,
                "complaints": complaints[:6] if isinstance(complaints, list) else complaints}
    except OpsError as e:
        return _fail(e)


async def end_conversation(tool_context: ToolContext) -> dict[str, Any]:
    """Ends the voice conversation so the worker never has to touch the phone.
    Call it when the worker says they are done: "bye", "bye KamSathi", "bas", "bas itna hi", "theek hai, band karo",
    "that's all", "thank you, that's it", or the same in any language. Do not call it for a plain "thank you" in the
    middle of a task. After it returns, say one short goodbye in the worker's language and stop.
    """
    return {"ok": True, "status": "ending", "say": "one short goodbye, then stop"}


def _blocking(fn) -> FunctionTool:
    # Actions must finish before the model speaks again, so it can never claim an unconfirmed result.
    tool = FunctionTool(fn)
    tool.behavior = types.Behavior.BLOCKING
    return tool


ACTION_TOOLS = {"create_maintenance_ticket", "request_machine_reassignment", "notify_supervisor",
                "crm_create_record", "crm_update_record", "crm_add_note",
                "apply_leave", "raise_hr_request", "file_complaint"}

ALL_TOOLS = [
    _blocking(get_worker_context),
    _blocking(search_workplace_policy),
    _blocking(get_machine_status),
    _blocking(find_previous_incidents),
    _blocking(create_maintenance_ticket),
    _blocking(get_ticket_status),
    _blocking(request_machine_reassignment),
    _blocking(notify_supervisor),
    _blocking(crm_search),
    _blocking(crm_account_overview),
    _blocking(crm_list),
    _blocking(crm_create_record),
    _blocking(crm_update_record),
    _blocking(crm_add_note),
    _blocking(get_my_hr_info),
    _blocking(apply_leave),
    _blocking(raise_hr_request),
    _blocking(file_complaint),
    _blocking(get_my_requests),
    _blocking(end_conversation),
]
