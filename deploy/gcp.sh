#!/usr/bin/env bash
# Deploy KamSathi to Google Cloud. Safe to run again: every step creates or updates in place.
#
#   ./deploy/gcp.sh                        # project from .firebaserc, region asia-south1
#   ./deploy/gcp.sh --project my-proj --region asia-south1 --vertex   # Gemini on Vertex AI (no API keys)
#   ./deploy/gcp.sh --skip-hosting         # only the Cloud Run services
#
# What it does
#   1. Enables the APIs (Cloud Run, Cloud Build, Artifact Registry, Secret Manager, Firestore, Vertex AI, Trace).
#   2. Creates two least-privilege service accounts (Ops API, agent).
#   3. Puts every secret in Secret Manager (service key generated; Gemini and CRM keys read from your local .env files).
#   4. Deploys the Ops API and the agent to Cloud Run from source (Cloud Build builds the Dockerfiles).
#   5. Builds the admin portal against the deployed API and publishes it and the product website on Firebase Hosting.
#   6. Writes apps/mobile/.env.production with the deployed URLs for the release app build.
set -euo pipefail
cd "$(dirname "$0")/.."

PROJECT=$(python3 -c "import json;print(json.load(open('.firebaserc'))['projects']['default'])" 2>/dev/null || true)
REGION=asia-south1
VERTEX=0
HOSTING=1
while [ $# -gt 0 ]; do
  case "$1" in
    --project) PROJECT="$2"; shift ;;
    --region) REGION="$2"; shift ;;
    --vertex) VERTEX=1 ;;
    --skip-hosting) HOSTING=0 ;;
    *) echo "Unknown option $1"; exit 2 ;;
  esac
  shift
done

say() { printf "\n\033[1;34m▶ %s\033[0m\n" "$*"; }
ok() { printf "  \033[32m✓\033[0m %s\n" "$*"; }
die() { printf "\033[31m✗ %s\033[0m\n" "$*"; exit 1; }

command -v gcloud >/dev/null || PATH="$HOME/google-cloud-sdk/bin:$PATH"
command -v gcloud >/dev/null || die "Install the Google Cloud CLI: https://cloud.google.com/sdk/docs/install"
[ -n "$PROJECT" ] || die "Pass --project <id> (or set it in .firebaserc)"
gcloud auth print-access-token >/dev/null 2>&1 || die "Run: gcloud auth login"
G="gcloud --project $PROJECT --quiet"
envval() { [ -f "$1" ] && grep -E "^$2=" "$1" | tail -1 | cut -d= -f2- || true; }

say "Project $PROJECT · region $REGION"
$G services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com \
  secretmanager.googleapis.com firestore.googleapis.com aiplatform.googleapis.com cloudtrace.googleapis.com \
  identitytoolkit.googleapis.com iamcredentials.googleapis.com >/dev/null
ok "APIs enabled"

say "Service accounts"
sa() {
  local name=$1; shift
  local email="$name@$PROJECT.iam.gserviceaccount.com"
  $G iam service-accounts describe "$email" >/dev/null 2>&1 || $G iam service-accounts create "$name" --display-name "KamSathi $name" >/dev/null
  for role in "$@"; do
    $G projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$email" --role "$role" --condition=None >/dev/null
  done
  ok "$email"
}
# Ops API: Firestore data, verify Firebase sign-ins (with revocation), embeddings, traces, its secrets.
sa kamsathi-ops roles/datastore.user roles/firebaseauth.viewer roles/aiplatform.user roles/cloudtrace.agent roles/secretmanager.secretAccessor
# Agent: Gemini on Vertex AI (if used), traces, its secrets. It never touches the database.
sa kamsathi-agent roles/aiplatform.user roles/cloudtrace.agent roles/secretmanager.secretAccessor

say "Secrets (Secret Manager)"
secret() { # secret NAME VALUE: create or add a new version only when the value changed
  local name=$1 value=$2
  [ -n "$value" ] || return 0
  if ! $G secrets describe "$name" >/dev/null 2>&1; then
    printf '%s' "$value" | $G secrets create "$name" --replication-policy automatic --data-file=- >/dev/null
  elif [ "$($G secrets versions access latest --secret "$name" 2>/dev/null)" != "$value" ]; then
    printf '%s' "$value" | $G secrets versions add "$name" --data-file=- >/dev/null
  fi
  ok "$name"
}
EXISTING_KEY=$($G secrets versions access latest --secret kamsathi-ops-service-key 2>/dev/null || true)
secret kamsathi-ops-service-key "${EXISTING_KEY:-$(openssl rand -base64 36 | tr -d '\n/+=' | cut -c1-40)}"

AGENT_ENV=services/agent/.env
OPS_ENV=services/ops-api/.env
if [ "$VERTEX" = 0 ]; then
  secret kamsathi-gemini-api-key "$(envval $AGENT_ENV GOOGLE_API_KEY)"
  secret kamsathi-gemini-api-key-fallbacks "$(envval $AGENT_ENV GOOGLE_API_KEY_FALLBACKS)"
  $G secrets describe kamsathi-gemini-api-key >/dev/null 2>&1 || die "No GOOGLE_API_KEY in $AGENT_ENV: add it or use --vertex"
fi

# CRM credentials (optional): every SALESFORCE_* / SERVICENOW_* value in the local Ops API .env.
# The 2-hour Salesforce developer token is skipped: production uses the client-credentials app.
CRM_SECRETS=""
for var in SALESFORCE_INSTANCE_URL SALESFORCE_CLIENT_ID SALESFORCE_CLIENT_SECRET SALESFORCE_CASE_QUEUE \
           SERVICENOW_INSTANCE_URL SERVICENOW_USERNAME SERVICENOW_PASSWORD SERVICENOW_CLIENT_ID SERVICENOW_CLIENT_SECRET \
           SERVICENOW_ASSIGNMENT_GROUP SERVICENOW_CLOSE_CODE; do
  v=$(envval $OPS_ENV "$var")
  [ -n "$v" ] || continue
  name="kamsathi-$(echo "$var" | tr 'A-Z_' 'a-z-')"
  secret "$name" "$v"
  CRM_SECRETS="$CRM_SECRETS,$var=$name:latest"
done
CRM_PROVIDER=$(envval $OPS_ENV CRM_PROVIDER); CRM_PROVIDER=${CRM_PROVIDER:-none}
CRM_MIRRORS=$(envval $OPS_ENV CRM_MIRRORS)

PORTAL_ORIGINS="https://$PROJECT-portal.web.app,https://$PROJECT-portal.firebaseapp.com"

say "Ops API (Cloud Run)"
$G run deploy kamsathi-ops-api --source services/ops-api --region "$REGION" \
  --service-account "kamsathi-ops@$PROJECT.iam.gserviceaccount.com" \
  --allow-unauthenticated --port 8080 --cpu 1 --memory 512Mi --min-instances 1 --max-instances 10 \
  --timeout 3600 --cpu-boost \
  --set-env-vars "^@^STORE=firestore@FIREBASE_PROJECT_ID=$PROJECT@GOOGLE_CLOUD_PROJECT=$PROJECT@GOOGLE_CLOUD_LOCATION=global@ALLOW_PIN_LOGIN=false@SEED_DEMO=${SEED_DEMO:-true}@CRM_PROVIDER=$CRM_PROVIDER@CRM_MIRRORS=$CRM_MIRRORS@ENABLE_KNOWLEDGE_EMBEDDINGS=true@CORS_ORIGINS=$PORTAL_ORIGINS" \
  --set-secrets "OPS_SERVICE_KEY=kamsathi-ops-service-key:latest$CRM_SECRETS" >/dev/null
OPS_URL=$($G run services describe kamsathi-ops-api --region "$REGION" --format 'value(status.url)')
ok "$OPS_URL"

say "Agent (Cloud Run, WebSocket voice)"
if [ "$VERTEX" = 1 ]; then
  GEMINI_ENV="@GOOGLE_GENAI_USE_VERTEXAI=TRUE@GOOGLE_CLOUD_PROJECT=$PROJECT@GOOGLE_CLOUD_LOCATION=${VERTEX_LOCATION:-us-central1}"
  GEMINI_SECRETS=""
else
  GEMINI_ENV="@GOOGLE_GENAI_USE_VERTEXAI=FALSE"
  GEMINI_SECRETS=",GOOGLE_API_KEY=kamsathi-gemini-api-key:latest"
  $G secrets describe kamsathi-gemini-api-key-fallbacks >/dev/null 2>&1 && GEMINI_SECRETS="$GEMINI_SECRETS,GOOGLE_API_KEY_FALLBACKS=kamsathi-gemini-api-key-fallbacks:latest"
fi
# Voice sessions are long-lived WebSockets with in-memory session state: keep CPU allocated, pin each
# client to one instance (session affinity), allow hour-long connections and keep one instance warm.
$G run deploy kamsathi-agent --source services/agent --region "$REGION" \
  --service-account "kamsathi-agent@$PROJECT.iam.gserviceaccount.com" \
  --allow-unauthenticated --port 8080 --cpu 2 --memory 1Gi --min-instances 1 --max-instances 20 --concurrency 40 \
  --timeout 3600 --session-affinity --no-cpu-throttling --cpu-boost \
  --set-env-vars "^@^OPS_API_URL=$OPS_URL@ENVIRONMENT=production@CORS_ORIGINS=$PORTAL_ORIGINS@KAMSATHI_LIVE_MODEL=${KAMSATHI_LIVE_MODEL:-gemini-3.8-live}@KAMSATHI_TEXT_MODEL=${KAMSATHI_TEXT_MODEL:-gemini-3.6-flash}@KAMSATHI_TEXT_FALLBACK_MODEL=${KAMSATHI_TEXT_FALLBACK_MODEL:-gemini-flash-lite-latest}@KAMSATHI_VOICE=${KAMSATHI_VOICE:-Achird}$GEMINI_ENV" \
  --set-secrets "OPS_SERVICE_KEY=kamsathi-ops-service-key:latest$GEMINI_SECRETS" >/dev/null
AGENT_URL=$($G run services describe kamsathi-agent --region "$REGION" --format 'value(status.url)')
ok "$AGENT_URL"

say "Smoke test"
curl -fsS "$OPS_URL/health" >/dev/null && ok "Ops API healthy" || die "Ops API health check failed: gcloud run services logs read kamsathi-ops-api --region $REGION"
curl -fsS "$AGENT_URL/health" >/dev/null && ok "Agent healthy" || die "Agent health check failed: gcloud run services logs read kamsathi-agent --region $REGION"

if [ "$HOSTING" = 1 ]; then
  say "Admin portal and website (Firebase Hosting)"
  FB="npx --yes firebase-tools@14 --project $PROJECT"
  $FB hosting:sites:get "$PROJECT-portal" >/dev/null 2>&1 || $FB hosting:sites:create "$PROJECT-portal" >/dev/null
  $FB target:apply hosting portal "$PROJECT-portal" >/dev/null
  $FB target:apply hosting web "${WEB_SITE:-kamsathi}" >/dev/null
  (cd apps/dashboard && VITE_OPS_URL="$OPS_URL" VITE_CLOUD_TRACE_PROJECT="$PROJECT" npm run build --silent)
  (cd apps/web && { [ -d node_modules ] || npm ci --silent; } && npm run build --silent)
  $FB deploy --only hosting,firestore:rules >/dev/null
  ok "Portal  https://$PROJECT-portal.web.app"
  ok "Website https://${WEB_SITE:-kamsathi}.web.app"
fi

cat > apps/mobile/.env.production <<EOF
# Written by deploy/gcp.sh. Used for release builds of the worker app.
EXPO_PUBLIC_OPS_URL=$OPS_URL
EXPO_PUBLIC_AGENT_URL=$AGENT_URL
EOF
ok "apps/mobile/.env.production"

say "Done"
cat <<EOF
  Ops API   $OPS_URL
  Agent     $AGENT_URL  (voice: ${AGENT_URL/https/wss}/ws/live)
  Portal    https://$PROJECT-portal.web.app
  Website   https://${WEB_SITE:-kamsathi}.web.app

  Next:
  - Firebase console → Authentication → Settings → Authorized domains: confirm $PROJECT-portal.web.app is listed.
  - Release app build pointing at the cloud (Expo reads .env.production for release builds):
      cd apps/mobile && npx expo run:android --variant release      # or: npx expo run:ios --configuration Release
  - Logs: gcloud run services logs read kamsathi-agent --region $REGION
EOF
