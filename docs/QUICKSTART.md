# Run KamSathi on your Mac

You need a Mac, **Homebrew** (https://brew.sh) and the **`kamsathi-secrets.env`** file your teammate sends you.
For iOS, install **Xcode** from the App Store and open it once.

## 1. Set up (once, about 15 minutes)

```bash
git clone https://github.com/dhruvinsights/KamSathi.git
cd KamSathi
./scripts/setup.sh --secrets ~/Downloads/kamsathi-secrets.env            # iPhone simulator
./scripts/setup.sh --secrets ~/Downloads/kamsathi-secrets.env --android  # also Android
```

## 2. Run

```bash
./scripts/run.sh ios        # opens the app in the iPhone simulator
./scripts/run.sh android    # Android phone on USB (USB debugging on), or an emulator if none is connected
```

The first build takes 5–10 minutes; later runs are quick. Keep the terminal open; **Ctrl+C** stops everything.

## 3. Use it

1. Pick your language, then sign in with the worker login your team lead shared with you.
2. KamSathi gives a short voice tour. Then tap the mic and say: *"Packaging Line 2 phir se band ho gayi hai"*.
3. Supervisor view in the browser: http://127.0.0.1:5173, with the supervisor login your team lead shared.

In the simulator the microphone is your Mac's microphone.

## If something goes wrong

| Problem | Fix |
|---|---|
| "No iPhone simulator found" | Xcode → Settings → Components → install the iOS simulator |
| App says it cannot reach the server | Check the terminal is still running `./scripts/run.sh` |
| Android phone not found | Unlock it, turn on USB debugging, tap **Allow** on the prompt |
| Anything else | Look at the logs in `.logs/` |
