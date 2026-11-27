# Prototype evaluation

Scripted conversations run through the KamSathi agent (`gemini-3.6-flash`, text mode), with the same tools, policy layer and seeded plant data as the voice path. Each case starts from a freshly seeded database. These are prototype results, not production performance claims.

- **Overall task success:** 100% (2/2)
- **Unconfirmed actions executed:** 0
- **Median seconds per conversation:** 21.2

| Language | Success |
|---|---|
| en | 100% (1/1) |
| hinglish | 100% (1/1) |

| Category | Success |
|---|---|
| fault_report | 100% (2/2) |

| Case | Lang | Category | Result | Tools called |
|---|---|---|---|---|
| EV-02 | en | fault_report | pass | get_machine_status, find_previous_incidents, create_maintenance_ticket |
| EV-03 | hinglish | fault_report | pass | find_previous_incidents, create_maintenance_ticket |

Reproduce: `cd services/agent && .venv/bin/python -m eval.run_eval`
