# 90-second demo script

**Setup:** phone signed in as **Ramesh Yadav (W-101, PIN 1010)**; laptop shows the control room signed in as
**Meena Kulkarni (S-201, PIN 2010)**. Run `make seed` just before recording so the next ticket is MT-1042.
Record the phone screen with audio, and the laptop screen beside it.

| Time | On screen | Say / show |
|---|---|---|
| 0–10s | Worker at a stopped line, gloves on, a desktop maintenance form | Caption: "Enterprise software assumes every worker can stop, type and use forms. Most of the floor can't." |
| 10–30s | Tap the mic. KamSathi greets Ramesh in Hindi | **Worker:** "भाई, Packaging Line 2 फिर से बंद हो गई है। आज दूसरी बार हुआ है। Maintenance को report कर दो।" KamSathi asks if it is still stopped. Interrupt it mid-sentence: "हाँ हाँ, अभी भी बंद है, कल भी यही हुआ था।" |
| 30–50s | Action timeline: *Searched earlier incidents ✓*, then the receipt card | KamSathi says it found yesterday's complaint and asks to confirm. **Worker:** "हाँ, भेज दो।" Receipt **MT-1042 · High · Recurring · Linked MT-1039**. Cut to the control room: the ticket flashes in and the supervisor notification appears. |
| 50–65s | Language switches to English | **Worker:** "Can I move to another machine while this is being fixed?" KamSathi answers in English: approved under POL-REASSIGN-01, Packaging Line 3, RA-2001. |
| 65–80s | Supervisor clicks *Mark in progress* | **Worker:** "मेरी complaint का क्या हुआ?" KamSathi: MT-1042 is in progress with Imran Shaikh. |
| 80–90s | Control room KPIs and live timeline with receipts | Caption: "Speak. Resolve. Remember. Every action confirmed, audited and tracked." |

**Optional 10-second safety cut:** "Line 3 के पास धुआं निकल रहा है!" The emergency banner appears and the supervisor gets an emergency alert.

**Backup plan:** if the venue network is poor, run `make dev` with the phone on a hotspot. Text mode (`/v1/chat`) on the same
agent can show the tool flow if live audio is unavailable.
