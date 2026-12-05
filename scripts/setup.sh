#!/usr/bin/env bash
# KamSathi one-time setup for macOS (Apple silicon or Intel).
#
#   ./scripts/setup.sh                       # iOS simulator only
#   ./scripts/setup.sh --android             # also install Java 17 + Android SDK
#   ./scripts/setup.sh --secrets FILE        # read keys from the private file your teammate sent you
#   ./scripts/setup.sh --force               # rewrite existing .env files
#
# Safe to run again: it skips what is already installed.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)

ANDROID=0
FORCE=0
SECRETS=""
while [ $# -gt 0 ]; do
  case "$1" in
    --android) ANDROID=1 ;;
    --force) FORCE=1 ;;
    --secrets) SECRETS="$2"; shift ;;
    *) echo "unknown option $1"; exit 2 ;;
  esac
  shift
done

say()  { printf "\n\033[1;34m▶ %s\033[0m\n" "$*"; }
ok()   { printf "  \033[32m✓\033[0m %s\n" "$*"; }
warn() { printf "  \033[33m!\033[0m %s\n" "$*"; }
die()  { printf "\n\033[31m✗ %s\033[0m\n" "$*"; exit 1; }

[ "$(uname)" = "Darwin" ] || die "This script is for macOS."

say "Checking tools"
command -v brew >/dev/null || die "Homebrew is missing. Install it from https://brew.sh, then run this script again."
ok "Homebrew"

node_ok() { command -v node >/dev/null && node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)'; }
if ! node_ok; then brew install node@22 && brew link --overwrite --force node@22; fi
node_ok || die "Node 22.13+ is needed (found: $(node -v 2>/dev/null || echo none))."
ok "Node $(node -v)"

PY=""
for p in python3.12 python3.13 /opt/homebrew/bin/python3.12 /usr/local/bin/python3.12; do
  if command -v "$p" >/dev/null 2>&1; then PY=$(command -v "$p"); break; fi
done
if [ -z "$PY" ]; then brew install python@3.12; PY=$(brew --prefix python@3.12)/bin/python3.12; fi
ok "Python $("$PY" --version | cut -d' ' -f2)"
# Watchman lets the app bundler see code changes instantly (without it, the app can show stale screens).
command -v watchman >/dev/null || brew install watchman
ok "Watchman $(watchman --version 2>/dev/null)"

if xcode-select -p >/dev/null 2>&1 && xcodebuild -version >/dev/null 2>&1; then
  ok "$(xcodebuild -version | head -1)"
  command -v pod >/dev/null || brew install cocoapods
  ok "CocoaPods $(pod --version)"
  if ! xcrun simctl list runtimes 2>/dev/null | grep -q "iOS"; then
    warn "No iOS simulator installed: downloading it (several GB, one time)"
    xcodebuild -downloadPlatform iOS
  fi
  ok "iOS simulator runtime"
else
  warn "Xcode is not installed: install it from the App Store for the iOS simulator (Android still works)."
fi

if [ "$ANDROID" = 1 ]; then
  say "Android tools"
  brew list openjdk@17 >/dev/null 2>&1 || brew install openjdk@17
  ok "Java 17"
  brew list --cask android-commandlinetools >/dev/null 2>&1 || brew install --cask android-commandlinetools
  brew list --cask android-platform-tools >/dev/null 2>&1 || brew install --cask android-platform-tools
  export JAVA_HOME=$(brew --prefix openjdk@17)
  export ANDROID_HOME="$HOME/Library/Android/sdk"
  mkdir -p "$ANDROID_HOME"
  SDKM=$(ls "$(brew --prefix)"/share/android-commandlinetools/cmdline-tools/latest/bin/sdkmanager)
  yes | "$SDKM" --sdk_root="$ANDROID_HOME" --licenses >/dev/null 2>&1 || true
  "$SDKM" --sdk_root="$ANDROID_HOME" "platform-tools" "platforms;android-36" "build-tools;36.0.0" \
    "emulator" "system-images;android-36;google_apis;$( [ "$(uname -m)" = arm64 ] && echo arm64-v8a || echo x86_64 )" >/dev/null
  ok "Android SDK, emulator and system image"
fi

say "Installing project dependencies"
(cd services/ops-api && npm ci --silent)
ok "Operations API"
(cd services/agent && { [ -d .venv ] || "$PY" -m venv .venv; } && .venv/bin/pip install -q --upgrade pip && .venv/bin/pip install -q -r requirements-dev.txt)
ok "Voice agent"
(cd apps/mobile && npm ci --silent)
ok "Mobile app"
(cd apps/dashboard && npm ci --silent)
(cd apps/web && npm ci --silent)
ok "Control room"

say "Writing configuration"
if [ "$FORCE" = 0 ] && [ -f services/agent/.env ] && [ -f services/ops-api/.env ] && [ -f apps/mobile/.env ]; then
  ok "Existing .env files kept (use --force to rewrite them)"
else
# Private values (never committed): from --secrets, or asked here.
GOOGLE_API_KEY=""; GOOGLE_API_KEY_FALLBACKS=""
FB_API_KEY=""; FB_AUTH_DOMAIN=""; FB_PROJECT_ID=""; FB_STORAGE_BUCKET=""; FB_SENDER_ID=""; FB_APP_ID=""
if [ -n "$SECRETS" ]; then
  [ -f "$SECRETS" ] || die "Secrets file not found: $SECRETS"
  # shellcheck disable=SC1090
  set -a; . "$SECRETS"; set +a
  ok "Read keys from $SECRETS"
fi
if [ -z "$GOOGLE_API_KEY" ]; then
  printf "  Gemini API key (from aistudio.google.com, input hidden): "
  read -rs GOOGLE_API_KEY; echo
fi
[ -n "$GOOGLE_API_KEY" ] || die "A Gemini API key is required."
[ -n "$FB_API_KEY" ] || die "Firebase config missing: ask your teammate for the kamsathi-secrets.env file (make friend-secrets)."

cat > services/agent/.env <<EOF
GOOGLE_API_KEY=$GOOGLE_API_KEY
GOOGLE_API_KEY_FALLBACKS=$GOOGLE_API_KEY_FALLBACKS
GOOGLE_GENAI_USE_VERTEXAI=FALSE
KAMSATHI_LIVE_MODEL=gemini-3.8-live
KAMSATHI_TEXT_MODEL=gemini-3.6-flash
KAMSATHI_VOICE=Achird
OPS_API_URL=http://127.0.0.1:8090
OPS_SERVICE_KEY=dev-service-key
EOF
cat > services/ops-api/.env <<EOF
# Local demo: in-memory data (resets on restart), Firebase sign-in, no CRM.
STORE=memory
FIREBASE_PROJECT_ID=$FB_PROJECT_ID
CRM_PROVIDER=none
OPS_SERVICE_KEY=dev-service-key
EOF
for target in "apps/mobile/.env:EXPO_PUBLIC_FIREBASE" "apps/dashboard/.env:VITE_FIREBASE"; do
  file=${target%%:*}; pre=${target##*:}
  cat > "$file" <<EOF
${pre}_API_KEY=$FB_API_KEY
${pre}_AUTH_DOMAIN=$FB_AUTH_DOMAIN
${pre}_PROJECT_ID=$FB_PROJECT_ID
${pre}_STORAGE_BUCKET=$FB_STORAGE_BUCKET
${pre}_MESSAGING_SENDER_ID=$FB_SENDER_ID
${pre}_APP_ID=$FB_APP_ID
EOF
done
ok "services/agent/.env, services/ops-api/.env, apps/mobile/.env, apps/dashboard/.env"
fi

say "Checking"
(cd services/ops-api && npm test --silent 2>&1 | grep -E "^# (pass|fail)" | sed 's/^/  /')

say "Setup complete"
echo "  Run the app:   ./scripts/run.sh ios        (iPhone simulator)"
[ "$ANDROID" = 1 ] && echo "                 ./scripts/run.sh android    (USB phone or emulator)"
echo "  Sign in with:  the login your team lead shared with you"
