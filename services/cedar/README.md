# Cedar authorization service

> Run `make test-cedar` from the project root to execute all Cedar unit and integration tests.

[Architecture](../../docs/architecture/README.md) · [Shared data](../../data/README.md) · [Decision API](../decision-api/README.md)

**IF-04** · Engine ID `cedar` · Primary maintainer Ngô Đức Vương

Implement both business problems in Cedar. A thin HTTP service invokes the Cedar evaluator with the loaded policies and entities. Keep authorization rules in Cedar and protocol conversion in the adapter.

## Implementation map

| Path from repository root | Responsibility |
|---|---|
| `policies/cedar/policies.cedar` | Annotated syllabus and course grants (`@id("fr01_...")`, `fr03_...`, `fr05_...`) |
| `policies/cedar/schema.cedarschema` | Strict Cedar entity and action schema |
| `data/cedar/cedar_entities.json` | User, syllabus, and course entities derived from shared data |
| `services/cedar/src/main.rs` | Thin binary entrypoint, CLI mode dispatch, and graceful shutdown |
| `services/cedar/src/config.rs` | Environment variable & CLI argument resolution (`ServiceConfig`, `CliMode`) |
| `services/cedar/src/domain.rs` | Shared `data.json` validation and direct Cedar entity conversion |
| `services/cedar/src/policy.rs` | Startup policy catalog (`PolicyId` → display ID & reason code index) |
| `services/cedar/src/engine.rs` | `CedarEngine` lifecycle, cached metadata, and zero-clone dynamic evaluation |
| `services/cedar/src/http.rs` | Axum router (`GET /health`, `POST /v1/authorize`) and HTTP error mapping |
| `services/cedar/src/audit.rs` | Structured JSON authorization audit logger |
| `services/cedar/src/types.rs` & `error.rs` | Wire DTOs, cached entity type/action UIDs, and typed errors |
| `services/cedar/tests/integration.rs` | Core/extended case verification, safety, dynamic entity, and HTTP tests |
| `services/decision-api/app/engines/engine_cedar.py` | Translate the request and normalize the result |

## Proposed integration

The Rust evaluator listens on port 8182 in Compose. It reads `CEDAR_SCHEMA_PATH`, `CEDAR_POLICIES_PATH` and `CEDAR_DATA_PATH`. The service exposes `GET /health` and `POST /v1/authorize`. Run `cargo run --locked --manifest-path services/cedar/Cargo.toml -- --check` from the project root to check startup inputs.

Use the following mapping for the internal evaluation call. The public route remains the shared Decision API route.

| Shared field | Cedar value | LM01 example |
|---|---|---|
| `subject` | User principal | `User::"sv_01"` |
| `action` | Action entity | `Action::"view"` |
| `resource` | Syllabus or Course entity | `Course::"LMS-ATTT01"` |
| Context | Empty for baseline cases | `{}` |

Scope each `permit` or `forbid` to its principal, action, and resource. Put relationship checks in `when` or `unless` conditions. A matching prohibition takes precedence over a grant. A valid evaluation with no applicable grant denies access.

Keep entity references typed. Use active enrollment and instructor relationships for course membership. The baseline entities hold only the primary department. Track the pending CT06 rule in the [requirements](../../docs/srs-policy-lab.md).

## Verify the boundary

- LM05 and LM06 check that an assigned instructor can view and edit.
- LM07 and LM08 exercise unassigned instructors. LM03 checks canceled enrollment.
- CT01 and CT03 exercise matching and different departments.
- Exercise invalid policies, missing entity data, and evaluation errors separately. Report failed evaluations as technical errors.

Run the [shared comparison](../../tools/README.md) after native tests pass.
