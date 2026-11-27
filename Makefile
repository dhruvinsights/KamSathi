# KamSathi developer commands
SHELL := /bin/bash
export JAVA_HOME ?= /opt/homebrew/opt/openjdk@17
export ANDROID_HOME ?= $(HOME)/Library/Android/sdk
export JAVA_TOOL_OPTIONS ?= -Djava.net.useSystemProxies=true
export PATH := $(JAVA_HOME)/bin:$(ANDROID_HOME)/platform-tools:$(PATH)

.PHONY: setup dev ops agent dashboard mobile android ios test seed lan-ip

setup: ## Install all dependencies
	cd services/ops-api && npm ci
	cd services/agent && (test -d .venv || python3.12 -m venv .venv) && .venv/bin/pip install -q -r requirements-dev.txt
	cd apps/mobile && npm ci
	cd apps/dashboard && npm ci

ops: ## Operations API on :8081
	cd services/ops-api && npm run dev

agent: ## Agent service on :8080 (needs services/agent/.env)
	cd services/agent && .venv/bin/uvicorn server.main:app --host 0.0.0.0 --port 8080 --reload --ws-ping-interval 20 --ws-ping-timeout 30

dashboard: ## Supervisor control room on :5173
	cd apps/dashboard && npm run dev

dev: ## Run ops-api, agent and dashboard together
	@trap 'kill 0' EXIT; $(MAKE) ops & sleep 1; $(MAKE) agent & $(MAKE) dashboard & wait

mobile: ## Metro bundler for the dev build
	cd apps/mobile && npx expo start --dev-client

android: ## Build and install on a USB-connected Android phone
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
