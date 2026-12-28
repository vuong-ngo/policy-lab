.DEFAULT_GOAL := help
.PHONY: help init config check ci-check lint test test-moodle test-api test-cedar up integration ctdt moodle apps both down run-cases extended e2e bench migrate sync verify-live clean

PYTHON ?= python3
COMPOSE := docker compose
RUNNER := $(COMPOSE) --profile tools run --rm --no-deps --build -T runner python -m

help:
	@echo "init          Generate local credentials and the Keycloak import"
	@echo "check         Check fixtures, Compose and Moodle without starting services"
	@echo "ci-check      Run check plus CI security, realm and theme checks"
	@echo "up            Start Keycloak and OPA"
	@echo "integration   Start all engines, PostgreSQL and the Decision API"
	@echo "ctdt          Start integration stack with CTDT only"
	@echo "moodle        Start integration stack with Moodle only"
	@echo "apps / both   Start integration stack with both CTDT and Moodle"
	@echo "run-cases / extended / e2e / bench / migrate / sync / verify-live   Use a running stack"
	@echo "test          Run host checks, Cedar tests and Python tests in Docker"
	@echo "down          Stop both stacks and keep their volumes"

init:
	$(PYTHON) tools/configure.py

config:
	$(COMPOSE) config --quiet
	$(COMPOSE) --profile integration config --quiet
	$(COMPOSE) --profile apps config --quiet
	$(COMPOSE) --profile tools config --quiet
	bash tools/moodle.sh config

check: config test-moodle
	$(PYTHON) -B -m unittest discover -s tools/tests -v
	$(PYTHON) -B tools/check.py

ci-check: check
	$(PYTHON) -B tools/ci/check_security.py
	$(PYTHON) -B tools/ci/check_themes.py

lint: check

test-moodle:
	$(PYTHON) -B -m unittest discover -s apps/moodle/tests -v

test-cedar:
	cargo test --locked --manifest-path services/cedar/Cargo.toml

test-api: init
	$(RUNNER) pytest -q -p no:cacheprovider services/decision-api/tests

test: check test-cedar test-api

up: init
	$(COMPOSE) up -d --wait

integration: init
	$(COMPOSE) --profile integration up -d --build --wait
	$(MAKE) migrate
	$(MAKE) sync

define start_moodle
	bash tools/moodle.sh configure
	bash tools/moodle.sh up
	bash tools/moodle.sh seed
endef

ctdt: init
	$(COMPOSE) --profile apps up -d --build --wait
	$(MAKE) migrate
	$(MAKE) sync

moodle: integration
	$(start_moodle)

apps: ctdt
	$(start_moodle)

both: apps

down:
	@if test -f apps/moodle/.env && test -f .runtime/moodle.env; then bash tools/moodle.sh down; fi
	$(COMPOSE) --profile '*' down

run-cases:
	$(RUNNER) tools.runner.run_cases

extended:
	$(RUNNER) tools.runner.run_cases --include-extended

e2e:
	$(RUNNER) tools.runner.run_e2e

bench:
	$(RUNNER) tools.runner.benchmark

migrate:
	@for f in services/postgres/migrations/*.sql; do \
		echo "Applying $$f..."; \
		$(COMPOSE) --profile integration exec -T postgres psql -v ON_ERROR_STOP=1 -U k6_user -d k6_authz < "$$f"; \
	done
	$(COMPOSE) --profile integration exec -T postgres /docker-entrypoint-initdb.d/03-grafana-ro.sh

sync:
	$(COMPOSE) --profile integration exec -T decision-api python -m services.keycloak.sync_keycloak

verify-live:
	$(PYTHON) -B tools/ci/verify_live_stack.py

clean:
	find apps services tools -type d -name __pycache__ -prune -exec rm -rf {} +
