# Verification and benchmarking

> **[Initialization](../docs/initialization.md)** · The Makefile supports static checks. The comparison runner, benchmark, and audit checks below are specifications for future work.

[Requirements](../docs/srs-policy-lab.md) · [Shared data](../data/README.md) · [Decision API](../services/decision-api/README.md)

The planned runner and benchmark share one case loader and one HTTP client. Both use the public Decision API. Direct service calls belong in service integration tests.

## Local tasks

| Command from repository root | Purpose | Current status |
|---|---|---|
| `docker compose config --quiet` | Validate Compose structure | Static check only |
| `make check` or `make lint` | Validate Compose profiles and JSON syntax | Static checks only |
| `make test` | Run Decision API unit tests | Requires test modules |
| `make up` | Start OPA and Keycloak | Requires images and [local setup](../docs/configuration.md) |
| `make integration` | Add Cedar and the Decision API | Requires local builds and policies |
| `make apps` | Include Moodle and CTDT | Requires sample application builds |
| `make run-cases` | Compare authorization outcomes | Requires `tools/run_cases.py` |
| `make bench` | Measure end-to-end latency | Requires `tools/bench.py` and a working lab |

As each task becomes available, update this table and the [project README](../README.md) with tested setup steps, tool versions, and expected output.

## Comparison and audit checks

1. Load `data/cases.yaml` once. For each case, send the same input to `POST /v1/decisions` with `opa`, `cedar`, and `keycloak` in turn. Only the engine field changes.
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
