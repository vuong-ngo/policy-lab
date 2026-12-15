.DEFAULT_GOAL := help
.PHONY: help config check lint test up integration apps down run-cases bench clean

PYTHON ?= python3
COMPOSE := docker compose

help:
	@echo "check        Validate Compose profiles and JSON inputs"
	@echo "up           Start the OPA and Keycloak baseline"
	@echo "integration  Start all engines and the Decision API (requires builds)"
	@echo "apps         Start the integration stack and both samples (requires builds)"
	@echo "down         Stop all profiles"
	@echo "run-cases    Compare decisions once the runner is implemented"
	@echo "bench        Measure latency once the benchmark is implemented"

config:
	$(COMPOSE) config --quiet
	$(COMPOSE) --profile integration config --quiet
	$(COMPOSE) --profile apps config --quiet

check: config
	@set -e; for file in data/data.json data/cedar/cedar_entities.json data/keycloak/realm-k6-lab.json apps/moodle/request.json apps/ctdt/request.json; do \
		$(PYTHON) -m json.tool "$$file" >/dev/null; \
	done
	@echo "Compose profiles and JSON syntax checked."

lint: check

test: check
	@test -d services/decision-api/tests && find services/decision-api/tests -name 'test_*.py' | grep -q . || { echo "No Decision API tests available yet."; exit 1; }
	$(PYTHON) -m unittest discover -s services/decision-api/tests

up: check
	$(COMPOSE) up -d

integration apps: check
	@for service in services/cedar services/decision-api $(if $(filter apps,$@),apps/moodle apps/ctdt); do \
		test -f "$$service/Dockerfile" || { echo "Missing $$service/Dockerfile. See docs/configuration.md."; exit 1; }; \
	done
	$(COMPOSE) --profile $@ up -d --build

down:
	$(COMPOSE) --profile '*' down

run-cases:
	$(PYTHON) tools/run_cases.py

bench:
	$(PYTHON) tools/bench.py

clean:
	find apps services tools -type d -name __pycache__ -prune -exec rm -rf {} +
