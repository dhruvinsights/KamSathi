import pytest

from kamsathi_agent import tools

pytestmark = pytest.mark.asyncio(loop_scope="session")


async def test_worker_context(ramesh):
    r = await tools.get_worker_context(tool_context=ramesh)
    assert r["ok"] and r["worker"]["name"] == "Dhruv Chaturvedi"


async def test_machine_status_from_hinglish_name(ramesh):
    r = await tools.get_machine_status("packing line do", tool_context=ramesh)
    assert r["ok"] and r["machine"]["id"] == "PKG-L2"


async def test_unknown_machine_asks_to_repeat(ramesh):
    r = await tools.get_machine_status("rocket launcher", tool_context=ramesh)
    assert not r["ok"] and r["error"] == "machine_not_found"


async def test_ticket_blocked_without_confirmation(ramesh):
    r = await tools.create_maintenance_ticket("Packaging Line 2", "band ho gayi", True, False, tool_context=ramesh)
    assert not r["ok"] and r["error"] == "confirmation_required"
    assert "yes" in r["instruction"]


async def test_flagship_recurring_ticket_then_status_and_reassignment(ramesh):
    prev = await tools.find_previous_incidents("पैकेजिंग लाइन 2", tool_context=ramesh)
    assert [i["id"] for i in prev["incidents"]] == ["MT-1039"]

    r = await tools.create_maintenance_ticket(
        "पैकेजिंग लाइन 2", "भाई Packaging Line 2 फिर से बंद हो गई है, आज दूसरी बार", True, True, tool_context=ramesh)
    assert r["ok"], r
    rc = r["receipt"]
    assert rc["ticket_id"] == "MT-1042" and rc["recurring"] and rc["linked_ticket_ids"] == ["MT-1039"]

    s = await tools.get_ticket_status(tool_context=ramesh)  # "meri complaint ka kya hua?"
    assert s["ok"] and s["ticket"]["id"] == "MT-1042" and s["ticket"]["language"] == "hinglish"

    ra = await tools.request_machine_reassignment("Line 2 is down", True, tool_context=ramesh)
    assert ra["ok"] and ra["receipt"]["status"] == "approved" and ra["receipt"]["to_machine"] == "Packaging Line 3"


async def test_cannot_read_other_workers_ticket(ramesh):
    r = await tools.get_ticket_status(tool_context=ramesh, ticket_id="MT 1041")
    assert not r["ok"] and r["error"] == "forbidden"


async def test_policy_grounding(ramesh):
    r = await tools.search_workplace_policy("machine dusri baar band, kya karu", tool_context=ramesh)
    assert r["found"] and r["results"][0]["doc_id"] == "SOP-MNT-01"
    none = await tools.search_workplace_policy("promotion exam kab hai", tool_context=ramesh)
    assert none["found"] is False


async def test_emergency_escalation_needs_no_confirmation(ramesh):
    r = await tools.notify_supervisor("Fire near Packaging Line 2", "emergency", False, tool_context=ramesh)
    assert r["ok"] and r["receipt"]["severity"] == "emergency"


async def test_hr_by_voice(ramesh):
    info = await tools.get_my_hr_info(tool_context=ramesh)
    assert info["ok"] and info["leave_balance"]["casual"] == 5 and info["latest_payslip"]["net"] > 0
    unconfirmed = await tools.apply_leave("casual", "2099-01-05", "2099-01-06", "shaadi", False, tool_context=ramesh)
    assert not unconfirmed["ok"] and unconfirmed["error"] == "confirmation_required"
    too_many = await tools.apply_leave("casual", "2099-01-05", "2099-01-20", "gaon", True, tool_context=ramesh)
    assert not too_many["ok"] and too_many["error"] == "insufficient_balance"
    ok = await tools.apply_leave("casual", "2099-01-05", "2099-01-06", "shaadi", True, tool_context=ramesh)
    assert ok["ok"] and ok["receipt"]["request_id"].startswith("HR-") and ok["request"]["status"] == "pending"
    mine = await tools.get_my_requests(tool_context=ramesh)
    assert any(r["id"] == ok["receipt"]["request_id"] for r in mine["hr_requests"])


async def test_anonymous_complaint_by_voice(ramesh):
    r = await tools.file_complaint("facilities", "Washroom near line 2 has no water since morning", True, True, tool_context=ramesh)
    assert r["ok"] and r["receipt"]["anonymous"] is True and r["receipt"]["complaint_id"].startswith("GRV-")


def test_production_settings_are_enforced(monkeypatch):
    from kamsathi_agent.config import Settings, production_problems
    dev = Settings(ops_service_key="dev-service-key", ops_api_url="http://127.0.0.1:8090", production=False)
    assert production_problems(dev) == []
    monkeypatch.setenv("GOOGLE_API_KEY", "k")
    bad = Settings(ops_service_key="dev-service-key", ops_api_url="http://127.0.0.1:8090", production=True)
    assert len(production_problems(bad)) == 2
    good = Settings(ops_service_key="x" * 32, ops_api_url="https://ops-api-abc.a.run.app", production=True)
    assert production_problems(good) == []


def test_turns_fail_over_to_the_fallback_model_after_every_key():
    from server import main
    runners = main.candidates(main.text_runners, main.text_fallback_runners)
    tiers = [t for _, _, t in runners]
    assert tiers[: len(main.text_runners)] == ["primary"] * len(main.text_runners)
    assert tiers[len(main.text_runners):] == ["fallback"] * len(main.text_fallback_runners)
    assert all(k is None for _, k, t in runners if t == "fallback")
