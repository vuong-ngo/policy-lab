.DEFAULT_GOAL := help
.PHONY: help init config check ci-check lint test test-moodle test-ctdt test-ctdt-api test-api test-cedar up integration ctdt moodle apps down purge clean-purge run-cases extended e2e bench migrate sync verify-live clean

PYTHON ?= python3
COMPOSE := docker compose
RUNNER := $(COMPOSE) --profile tools run --rm --no-deps --build -T runner python -m

help:
	@echo "Policy Lab - Available Make Targets"
	@echo ""
	@echo "Setup & Checks:"
	@echo "  init           Generate .env, .runtime configs, and Keycloak realm import"
	@echo "  config         Validate Docker Compose configs (core, CTDT, Moodle)"
	@echo "  check          Validate Compose, fixtures, CTDT, Moodle, and static checks"
	@echo "  ci-check       Run check plus CI security and Keycloak theme checks"
	@echo "  lint           Alias for check"
	@echo ""
	@echo "Tests:"
	@echo "  test           Run full suite (check + test-cedar + test-api)"
	@echo "  test-ctdt      Run CTDT host-side structure, Compose, and seed tests"
	@echo "  test-ctdt-api  Run CTDT FastAPI backend pytest suite in Docker"
	@echo "  test-moodle    Run Moodle host-side structure and Compose tests"
	@echo "  test-cedar     Run Cedar Rust engine tests (cargo test)"
	@echo "  test-api       Run Decision API and CTDT backend pytest suites in Docker"
	@echo ""
	@echo "Start / Stop Stacks:"
	@echo "  up             Start minimal core stack (Keycloak + OPA)"
	@echo "  integration    Start core stack (Keycloak, OPA, Cedar, Postgres, API, Grafana)"
	@echo "  ctdt           Start integration stack + standalone CTDT stack"
	@echo "  moodle         Start integration stack + standalone Moodle stack"
	@echo "  apps           Start integration stack + both CTDT and Moodle stacks"
	@echo "  down           Stop core, CTDT, and Moodle stacks (keeps Docker volumes)"
	@echo "  purge          Stop all 3 stacks and remove Docker volumes (keeps local .env)"
	@echo ""
	@echo "Live Stack Operations (requires a running integration stack):"
	@echo "  migrate        Apply PostgreSQL migrations and Grafana read-only role"
	@echo "  sync           Sync synthetic users, roles, and UMA resources into Keycloak"
	@echo "  verify-live    Smoke-test live endpoints and service health"
	@echo "  run-cases      Run core authorization test cases across policy engines"
	@echo "  extended       Run core + extended authorization test cases"
	@echo "  e2e            Run end-to-end authorization flows against live services"
	@echo "  bench          Benchmark OPA, Cedar, and UMA latency (populates Grafana FR-08)"
	@echo ""
	@echo "Maintenance:"
	@echo "  clean          Remove __pycache__ directories under apps/, services/, tools/"
	@echo "  clean-purge    Full reset: purge volumes + clean caches + remove local .env/.runtime"
	@echo ""
	@echo "Default Local URLs:"
	@echo "  Lab Control: http://localhost:8000/lab   Grafana:  http://localhost:3000"
	@echo "  CTDT App:    http://localhost:8082       Keycloak: http://localhost:8080"
	@echo "  Moodle LMS:  http://localhost:8081"

init:
	$(PYTHON) tools/configure.py

config:
	$(COMPOSE) config --quiet
	$(COMPOSE) --profile integration config --quiet
	$(COMPOSE) --profile tools config --quiet
	bash tools/ctdt.sh config
	bash tools/moodle.sh config

check: config test-moodle test-ctdt
	$(PYTHON) -B -m unittest discover -s tools/tests -v
	$(PYTHON) -B tools/check.py

ci-check: check
	$(PYTHON) -B tools/ci/check_security.py
	$(PYTHON) -B tools/ci/check_themes.py

lint: check

test-moodle:
	$(PYTHON) -B -m unittest discover -s apps/moodle/tests -v

test-ctdt:
	$(PYTHON) -B -m unittest discover -s apps/ctdt/tests -v

test-ctdt-api: init
	$(RUNNER) pytest -v -p no:cacheprovider apps/ctdt/backend/tests

test-cedar:
	cargo test --locked --manifest-path services/cedar/Cargo.toml

test-api: init
	$(RUNNER) pytest -q -p no:cacheprovider services/decision-api/tests apps/ctdt/backend/tests

test: check test-cedar test-api

up: init
	$(COMPOSE) up -d --wait

integration: init
	$(COMPOSE) --profile integration up -d --build --wait
	$(MAKE) migrate
	$(MAKE) sync

define start_ctdt
	bash tools/ctdt.sh configure
	bash tools/ctdt.sh up
endef

define start_moodle
	bash tools/moodle.sh configure
	bash tools/moodle.sh up
	bash tools/moodle.sh seed
endef

ctdt: integration
	$(start_ctdt)

moodle: integration
	$(start_moodle)

apps: ctdt
	$(start_moodle)

down:
	bash tools/ctdt.sh down
	bash tools/moodle.sh down
	$(COMPOSE) --profile '*' down --remove-orphans

purge:
	bash tools/ctdt.sh down -v
	bash tools/moodle.sh down -v
	$(COMPOSE) --profile '*' down -v --remove-orphans

clean-purge: purge clean
	rm -rf .env .runtime apps/ctdt/.env apps/moodle/.env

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
