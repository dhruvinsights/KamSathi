#!/usr/bin/env bash
# Start KamSathi locally: backend services, the app bundler, and the app.
#
#   ./scripts/run.sh ios        # builds and opens the app in the iPhone simulator
#   ./scripts/run.sh android    # USB phone (USB debugging on) or an emulator
#   ./scripts/run.sh backend    # only the backend + control room (http://localhost:5173)
#
# Ctrl+C stops everything.
set -euo pipefail
cd "$(dirname "$0")/.."
TARGET=${1:-ios}
LOGS=.logs; mkdir -p "$LOGS"
say() { printf "\n\033[1;34m▶ %s\033[0m\n" "$*"; }

[ -f services/agent/.env ] || { echo "Run ./scripts/setup.sh first."; exit 1; }

PIDS=()
cleanup() { for p in "${PIDS[@]:-}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT INT TERM

wait_for() { for _ in $(seq 1 60); do curl -s "$1" >/dev/null 2>&1 && return 0; sleep 1; done; echo "Timed out waiting for $1 (see $LOGS/)"; exit 1; }

say "Starting backend"
(cd services/ops-api && exec node --no-warnings --env-file-if-exists=.env src/server.js) > "$LOGS/ops-api.log" 2>&1 & PIDS+=($!)
wait_for http://127.0.0.1:8090/health
(cd services/agent && exec .venv/bin/uvicorn server.main:app --host 0.0.0.0 --port 8080 --ws-ping-interval 20 --ws-ping-timeout 30) > "$LOGS/agent.log" 2>&1 & PIDS+=($!)
wait_for http://127.0.0.1:8080/health
(cd apps/dashboard && exec npx vite --host 127.0.0.1 --port 5173 --strictPort) > "$LOGS/dashboard.log" 2>&1 & PIDS+=($!)
(cd apps/web && exec npx vite --host 127.0.0.1 --port 4173 --strictPort) > "$LOGS/web.log" 2>&1 & PIDS+=($!)
echo "  Operations API  http://127.0.0.1:8090"
echo "  Voice agent     http://127.0.0.1:8080"
echo "  Admin portal    http://127.0.0.1:5173   (supervisor login from your team lead)"
echo "  Website         http://127.0.0.1:4173"

if [ "$TARGET" = backend ]; then say "Backend running. Ctrl+C to stop."; wait; fi

say "Starting the app bundler"
# Not CI=1: CI mode turns off file watching, so code changes would never reach the app.
(cd apps/mobile && EXPO_NO_TELEMETRY=1 exec npx expo start --dev-client --port 8081 < /dev/null) > "$LOGS/metro.log" 2>&1 & PIDS+=($!)
wait_for http://127.0.0.1:8081/status

case "$TARGET" in
  ios)
    say "Building for the iPhone simulator (first build takes 5-10 minutes)"
    SIM=$(xcrun simctl list devices booted | grep 'iPhone' | grep -oE "[0-9A-F-]{36}" | head -1)
    [ -n "$SIM" ] || SIM=$(xcrun simctl list devices available | grep 'iPhone' | grep -oE "[0-9A-F-]{36}" | head -1)
    [ -n "$SIM" ] || { echo "No iPhone simulator found: open Xcode > Settings > Components and install iOS."; exit 1; }
    xcrun simctl boot "$SIM" 2>/dev/null || true
    open -a Simulator
    (cd apps/mobile && CI=1 npx expo run:ios --device "$SIM" --no-bundler)
    ;;
  android)
    export JAVA_HOME=${JAVA_HOME:-$(brew --prefix openjdk@17)}
    export ANDROID_HOME=${ANDROID_HOME:-$HOME/Library/Android/sdk}
    export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
    if ! adb devices | grep -qw device; then
      say "No phone connected: starting an Android emulator"
      ABI=$( [ "$(uname -m)" = arm64 ] && echo arm64-v8a || echo x86_64 )
      AVDM=$(ls "$(brew --prefix)"/share/android-commandlinetools/cmdline-tools/latest/bin/avdmanager)
      "$AVDM" list avd | grep -q "Name: kamsathi" || echo no | "$AVDM" create avd -n kamsathi -k "system-images;android-36;google_apis;$ABI" --device "pixel_7" >/dev/null
      (emulator -avd kamsathi -no-snapshot-save > "$LOGS/emulator.log" 2>&1 &)
      adb wait-for-device
      until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 2; done
    fi
    for p in 8081 8090 8080; do adb reverse tcp:$p tcp:$p; done
    say "Building for Android (first build takes 5-10 minutes)"
    (cd apps/mobile && CI=1 npx expo run:android --no-bundler)
    ;;
  *) echo "Use: ./scripts/run.sh ios | android | backend"; exit 2 ;;
esac

say "KamSathi is running. Sign in with the login your team lead shared. Ctrl+C to stop."
wait
