# Verification and benchmarking

[Setup](../docs/configuration.md) · [Migration results](../docs/migration/results.md) · [Shared data](../data/README.md)

## Local tasks

Run from the repository root. The [runner scripts](runner/) execute in the verification image on the Policy Lab network.

| Command | Purpose |
|---|---|
| `make check` | Validate Compose, fixtures, sources and Moodle configuration without launching services |
| `python3 tools/verify_migration.py` | Compare Git ancestry, file contents and modes at the move checkpoint |
| `make test-cedar` | Run Rust tests with Cargo |
| `make test-api` | Run pytest in a Docker container (using `requirements-verification.txt`) |
| `make integration` | Start the three engines, database, Decision API and Grafana, then run `make migrate` and `make sync` |
| `make migrate` | Apply idempotent PostgreSQL migrations and ensure the `grafana_ro` role |
| `make sync` | Synchronize PostgreSQL data to Keycloak Authorization Services |
| `make run-cases` | Compare 15 baseline cases across three engines via `/authorize` |
| `make extended` | Include eight additional cases |
| `make e2e` | Exercise authenticated resource routes and three authentication error cases |
| `make bench` | Measure the lab endpoint and write reports under `evidence/` |

Start the integration stack before running comparisons, E2E or benchmarks. Review generated reports before sharing them.

## Comparison and audit checks

These are acceptance criteria for review. Verify correlation separately from the runner summary.

1. Load `data/cases.yaml` once. For each case, send the same input to `POST /authorize` with `opa`, `cedar`, and `keycloak` in turn. Only the engine field changes.
2. Record the case ID, engine, expected decision, actual outcome, safe reason or error, and request ID. Check that each case and engine pair has exactly one result. The baseline requires 45 valid decisions.
3. Compare each decision with the expected value and check agreement across all three services. Report mismatches, errors, and missing results separately. Return a nonzero exit status for any failed or incomplete run.
4. Match each request ID to exactly one audit record. Check the required fields and verify that denial reasons contain no other users' details. Review all exported evidence for sensitive data.

| Evidence | Planned destination |
|---|---|
| Business cases | Corresponding directories from `evidence/FR-01/` through `evidence/FR-05/` |
| Comparison and discrepancies | `evidence/FR-06/` |
| Reviewed audit samples and correlation results | `evidence/FR-07/` |
| Benchmark report | `evidence/FR-08/` |
| Requirement, case, implementation, and evidence links | `docs/traceability.csv` |
| Final acceptance checklist | `evidence/acceptance.md` |

## Benchmark protocol

Measure after the comparison passes. Use the same machine, fixture revision, API route, case order, concurrency, and round count for each service. Warm up each service separately and exclude warm-up requests from the measured population.

One round covers every case once per service. For example, 100 rounds of 15 cases yield 1,500 measured calls per service. Time each call with a monotonic clock from the client sending the request through receipt of the response.

Compute p95 over the individual end-to-end observations for each service. Keep API-internal latency separate. Record the percentile method, hardware, versions, warm-up count, rounds, valid sample counts, errors, and p95 in milliseconds. Include p50 if useful. Report errors and repeat incomplete runs before drawing comparisons.

## Suggested delivery sequence

Based on HD-TTTN-K6, dated 5 November 2026.

| Weeks | Milestone |
|---|---|
| 1–2 | Confirm business rules, fixture mappings, the case table, and the shared contract. |
| 3–4 | Exercise syllabus cases in OPA and course cases in Cedar. |
| 5–6 | Provision Keycloak and verify syllabus behavior across all three services. |
| 7–8 | Complete course policies, API integration, decision comparison, and audit checks. |
| 9–10 | Measure latency and reproduce the lab on a clean machine. |
| 11–12 | Compare expressiveness, testing, and traceability. Assemble acceptance evidence. |
