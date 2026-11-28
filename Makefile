# KamSathi developer commands
SHELL := /bin/bash
export JAVA_HOME ?= /opt/homebrew/opt/openjdk@17
export ANDROID_HOME ?= $(HOME)/Library/Android/sdk
export PATH := $(JAVA_HOME)/bin:$(ANDROID_HOME)/platform-tools:$(PATH)

.PHONY: setup dev ops agent dashboard mobile android ios test seed lan-ip gradle-local salesforce-dev salesforce-deploy

setup: ## Install all dependencies
	cd services/ops-api && npm ci
	cd services/agent && (test -d .venv || python3.12 -m venv .venv) && .venv/bin/pip install -q -r requirements-dev.txt
	cd apps/mobile && npm ci
	cd apps/dashboard && npm ci

ops: ## Operations API on :8090
	cd services/ops-api && npm run dev

agent: ## Agent service on :8080 (needs services/agent/.env)
	cd services/agent && .venv/bin/uvicorn server.main:app --host 0.0.0.0 --port 8080 --reload --ws-ping-interval 20 --ws-ping-timeout 30

dashboard: ## Supervisor control room on :5173
	cd apps/dashboard && npm run dev

dev: ## Run ops-api, agent and dashboard together
	@trap 'kill 0' EXIT; $(MAKE) ops & sleep 1; $(MAKE) agent & $(MAKE) dashboard & wait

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

test: ## Run all test suites
	cd services/ops-api && npm test
	cd services/agent && .venv/bin/python -m pytest -q
	cd apps/mobile && npm run typecheck
	cd apps/dashboard && npm run typecheck

seed: ## Reset the demo database
	cd services/ops-api && npm run seed

lan-ip: ## Print the laptop LAN IP the phone should reach
	@ipconfig getifaddr en0 || ipconfig getifaddr en1

SF_ORG ?= kamsathi

salesforce-deploy: ## Deploy KamSathi Case fields, Voice origin and permission set to the Salesforce org
	cd salesforce && sf project deploy start --target-org $(SF_ORG) --source-dir force-app --wait 10
	sf org assign permset --name KamSathi_Integration --target-org $(SF_ORG) || true

salesforce-dev: ## Refresh the Salesforce session token for local dev in services/ops-api/.env (other settings kept)
	@python3 -c "import json,re,os,subprocess as s; o='$(SF_ORG)'; p='services/ops-api/.env'; \
	url=json.loads(s.check_output(['sf','org','display','--target-org',o,'--json']))['result']['instanceUrl']; \
	t=json.loads(s.check_output(['sf','org','auth','show-access-token','--target-org',o,'--json']))['result']; t=t.get('accessToken') or t.get('token'); \
	env=open(p).read() if os.path.exists(p) else ''; \
	env=re.sub(r'(?m)^SALESFORCE_(INSTANCE_URL|ACCESS_TOKEN)=.*\n?','',env).rstrip('\n'); \
	open(p,'w').write((env+'\n' if env else '')+f'SALESFORCE_INSTANCE_URL={url}\nSALESFORCE_ACCESS_TOKEN={t}\n'); print('Salesforce dev token refreshed for', url)"