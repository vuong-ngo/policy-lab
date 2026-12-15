# Repository layout

[Architecture](README.md) · [Project structure guide](../project-structure.md) · [Contribution guide](../../CONTRIBUTING.md) · [GitHub workflow rules](../rules/github-rules.md)

## Current snapshot

The [project structure](../project-structure.md) describes the intended layout. This scaffold includes two sample clients, four service guides, synthetic data, Compose configuration, static checks and the [DACN migration plan](../migration/migration-plan.md). The source applications and the final evidence are pending.

Git omits empty directories. The [GitHub tracker](https://github.com/vuong-ngo/policy-lab/issues) holds the initialization assignments. The [path inventory](../migration/path-mapping.csv) records where original DACN files would go after review.

## Placement rules

| Change | Location | Example |
|---|---|---|
| Sample application | `apps/<application>/` | Course or syllabus operation, server-side enforcement, and application tests |
| A business rule | `policies/<service>/` | `policies/opa/policy.rego`, `policies/cedar/policies.cedar`, `policies/keycloak/` |
| Service startup or provisioning | `services/<service>/` | A script that applies Keycloak permissions or the Cedar HTTP wrapper |
| Service-specific integration test | `services/<service>/tests/` | Verify that the Cedar evaluator loads its entities |
| Protocol conversion | `services/decision-api/app/engines/` | `keycloak.py` converts the shared request to a permission check |
| Cross-service acceptance case | `data/cases.yaml` | LM06 exercises course editing in all three services |
| Test output for review | `evidence/FR-xx/` | `evidence/FR-06/comparison.md` |
| GitHub workflow conventions | `docs/rules/` | [docs/rules/github-rules.md](../rules/github-rules.md) |
| Planning issue drafts | `docs/issues/` | `docs/issues/INIT-07-decision-contract.md` |

Keep policy files independent of deployment settings. Keep native clients in the shared API's adapters. Service directories own startup and execution. A generated realm or entity export must be traceable to the shared fixtures. Avoid maintaining a second hand-edited copy of a rule or case.

## Naming

- Use lowercase service IDs `opa`, `cedar`, and `keycloak` everywhere a service is selected. Use `decision-api` for shared infrastructure.
- Use English prose, file names, and new identifiers. Preserve externally supplied IDs and source keys when importing fixtures.
- Use `snake_case` for Python modules and functions. Name tests by behavior, for example `test_timeout_returns_error`.
- Keep `CT` and `LM` case IDs stable. Preserve requirements such as `FR-06`, `NFR-04`, `IF-01`, and `DR-04` in reports.
- Follow [EditorConfig](../../.editorconfig). Use UTF-8, LF, four spaces for Python and two spaces for Markdown, YAML, and JSON.
- Link to the owning guide with relative paths. When moving a file, check consumers in Compose, Makefile, CI, and documentation.
