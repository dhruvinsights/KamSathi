# KamSathi developer commands
SHELL := /bin/bash
export JAVA_HOME ?= /opt/homebrew/opt/openjdk@17
export ANDROID_HOME ?= $(HOME)/Library/Android/sdk
export PATH := $(JAVA_HOME)/bin:$(ANDROID_HOME)/platform-tools:$(PATH)

.PHONY: setup dev ops agent dashboard web mobile android ios test seed lan-ip gradle-local salesforce-dev salesforce-deploy firebase-config salesforce-sample-data friend-secrets

setup: ## Install all dependencies
	cd services/ops-api && npm ci
	cd services/agent && (test -d .venv || python3.12 -m venv .venv) && .venv/bin/pip install -q -r requirements-dev.txt
	cd apps/mobile && npm ci
	cd apps/dashboard && npm ci
	cd apps/web && npm ci

ops: ## Operations API on :8090
	cd services/ops-api && npm run dev

agent: ## Agent service on :8080 (needs services/agent/.env)
	cd services/agent && .venv/bin/uvicorn server.main:app --host 0.0.0.0 --port 8080 --reload --ws-ping-interval 20 --ws-ping-timeout 30

dashboard: ## Supervisor control room on :5173
	cd apps/dashboard && npm run dev

web: ## Product website on :4173
	cd apps/web && npm run dev

dev: ## Run ops-api, agent, dashboard and website together
	@trap 'kill 0' EXIT; $(MAKE) ops & sleep 1; $(MAKE) agent & $(MAKE) dashboard & $(MAKE) web & wait

mobile: ## Metro bundler for the dev build
	cd apps/mobile && npx expo start --dev-client

GRADLE_VERSION := 9.4.1
GRADLE_ZIP := $(HOME)/.gradle/local-dists/gradle-$(GRADLE_VERSION)-bin.zip

gradle-local: ## Fetch Gradle with curl and point the wrapper at it (for networks where Java cannot reach GitHub)
	@test -f $(GRADLE_ZIP) || (mkdir -p $(dir $(GRADLE_ZIP)) && curl -fSL -o $(GRADLE_ZIP) https://services.gradle.org/distributions/gradle-$(GRADLE_VERSION)-bin.zip)
	@test -d apps/mobile/android || (cd apps/mobile && npx expo prebuild --platform android --no-install)
	@python3 -c "import re,sys; p='apps/mobile/android/gradle/wrapper/gradle-wrapper.properties'; s=open(p).read(); open(p,'w').write(re.sub(r'(?m)^distributionUrl=.*$$', r'distributionUrl=file\\\\:$(GRADLE_ZIP)', s))"

android: gradle-local ## Build and install on a USB-connected Android phone
	cd apps/mobile && npx expo run:android --device

ios: ## Build and install on a USB-connected iPhone
	cd apps/mobile && npx expo run:ios --device

gcp-deploy: ## Deploy API + agent to Cloud Run and portal + website to Firebase Hosting (see docs/DEPLOY.md)
	./deploy/gcp.sh

test: ## Run all test suites
	cd services/ops-api && npm test
	cd services/agent && .venv/bin/python -m pytest -q
	cd apps/mobile && npm run typecheck
	cd apps/dashboard && npm run typecheck
	cd apps/web && npm run typecheck

seed: ## Reset the demo database
	cd services/ops-api && npm run seed

lan-ip: ## Print the laptop LAN IP the phone should reach
	@ipconfig getifaddr en0 || ipconfig getifaddr en1

SF_ORG ?= kamsathi

salesforce-deploy: ## Deploy KamSathi Case fields, Voice origin and permission set to the Salesforce org
	cd salesforce && sf project deploy start --target-org $(SF_ORG) --source-dir force-app --wait 10
	sf org assign permset --name KamSathi_Integration --target-org $(SF_ORG) || true

servicenow-sample-data: ## Load sample companies and Incidents into the ServiceNow instance in services/ops-api/.env
	node --env-file=services/ops-api/.env servicenow/sample-data.mjs

salesforce-production: ## Integration user, people, queue, reports and the KamSathi Operations dashboard in the Salesforce org
	node --env-file=services/ops-api/.env salesforce/setup-production.mjs
	node --env-file=services/ops-api/.env salesforce/deploy-dashboard.mjs

servicenow-production: ## People, Plant Maintenance group, KamSathi navigator app and reports (needs SERVICENOW_ADMIN_USERNAME/PASSWORD)
	node --env-file=services/ops-api/.env servicenow/setup-production.mjs

salesforce-dev: ## Refresh the Salesforce session token for local dev in services/ops-api/.env (other settings kept)
	@python3 -c "import json,re,os,subprocess as s; o='$(SF_ORG)'; p='services/ops-api/.env'; \
	url=json.loads(s.check_output(['sf','org','display','--target-org',o,'--json']))['result']['instanceUrl']; \
	t=json.loads(s.check_output(['sf','org','auth','show-access-token','--target-org',o,'--json']))['result']; t=t.get('accessToken') or t.get('token'); \
	env=open(p).read() if os.path.exists(p) else ''; \
	env=re.sub(r'(?m)^SALESFORCE_(INSTANCE_URL|ACCESS_TOKEN)=.*\n?','',env).rstrip('\n'); \
	open(p,'w').write((env+'\n' if env else '')+f'SALESFORCE_INSTANCE_URL={url}\nSALESFORCE_ACCESS_TOKEN={t}\n'); print('Salesforce dev token refreshed for', url)"
FIREBASE_PROJECT ?= kamsathi-googlu

firebase-config: ## Write the Firebase web config into apps/mobile/.env and apps/dashboard/.env (git-ignored)
	@python3 -c "import json,re,os,subprocess as s; p='$(FIREBASE_PROJECT)'; \
	apps=json.loads(s.check_output(['firebase','apps:list','WEB','--project',p,'--json']))['result']; \
	c=json.loads(s.check_output(['firebase','apps:sdkconfig','WEB',apps[0]['appId'],'--project',p,'--json']))['result']['sdkConfig']; \
	c['authDomain']=c['authDomain'].removeprefix('https://').removeprefix('http://'); \
	up=lambda k:''.join('_'+ch if ch.isupper() else ch for ch in k).upper(); \
	ks=('apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId'); \
	[open(f,'w').write(re.sub(rf'(?m)^{pre}[A-Z_]+=.*\n?','',open(f).read() if os.path.exists(f) else '')+''.join(f'{pre}{up(k)}={c[k]}\n' for k in ks)) for f,pre in (('apps/mobile/.env','EXPO_PUBLIC_FIREBASE_'),('apps/dashboard/.env','VITE_FIREBASE_'))]; \
	print('Firebase config written for', p)"

salesforce-sample-data: ## Load fictional accounts, contacts, deals, machine assets and cases into the Salesforce org
	cd salesforce/data && sf data import tree --plan plan.json --target-org $(SF_ORG)

friend-secrets: ## Write kamsathi-secrets.env (git-ignored) to send privately to a teammate for scripts/setup.sh
	@python3 -c "import re; e=lambda p: dict(re.findall(r'(?m)^([A-Z_]+)=(.*)$$', open(p).read())); \
	m=e('apps/mobile/.env'); a=e('services/agent/.env'); g=lambda k: m.get('EXPO_PUBLIC_FIREBASE_'+k,''); \
	open('kamsathi-secrets.env','w').write('\n'.join(['# KamSathi teammate setup. Send privately; never commit.', \
	'GOOGLE_API_KEY='+a.get('GOOGLE_API_KEY',''), 'GOOGLE_API_KEY_FALLBACKS='+a.get('GOOGLE_API_KEY_FALLBACKS',''), \
	'FB_API_KEY='+g('API_KEY'), 'FB_AUTH_DOMAIN='+g('AUTH_DOMAIN'), 'FB_PROJECT_ID='+g('PROJECT_ID'), \
	'FB_STORAGE_BUCKET='+g('STORAGE_BUCKET'), 'FB_SENDER_ID='+g('MESSAGING_SENDER_ID'), 'FB_APP_ID='+g('APP_ID')])+'\n'); \
	print('Wrote kamsathi-secrets.env: send it privately (not by email in plain text if you can avoid it).')"
