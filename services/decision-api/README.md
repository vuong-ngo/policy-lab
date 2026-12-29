# Shared Decision API

> The [imported API](app/main.py) exposes `GET /health`, `POST /authorize` for the lab runner (enabled only when `LAB_MODE=true`; returns `404` when `LAB_MODE=false`), and `POST /api/authorize` for authenticated requests (deriving the subject from a bearer JWT). Cedar is evaluated strictly over HTTP via [`services/cedar`](../cedar/README.md), and verification/test-only Python packages live in `requirements-verification.txt`. See [working request paths](../../docs/configuration.md#sample-requests). The IF-01 contract below describes the target interface. `/v1/decisions` remains a proposal.

[Architecture](../../docs/architecture/README.md) · [Data contract](../../data/README.md) · [Verification](../../tools/README.md)

**IF-01** provides a single HTTP contract for [OPA](../opa/README.md), [Cedar](../cedar/README.md), and [Keycloak](../keycloak/README.md). The API validates, dispatches, normalizes, and records requests. Each selected service owns the authorization decision.

The [Moodle](../../apps/moodle/README.md) and [CTDT](../../apps/ctdt/README.md) samples and verification tools will share this interface. Compose expects a local Dockerfile in this directory and an HTTP listener on port 8000. The examples illustrate formats and expected behavior.

## Proposed request

`POST /v1/decisions` with `Content-Type: application/json`. The following request exercises LM01 through OPA.

```json
{
  "subject": "sv_01",
  "action": "view",
  "resource": {"type": "course", "id": "LMS-ATTT01"},
  "engine": "opa"
}
```

| Required field | Accepted values |
|---|---|
| `subject` | Nonempty, case-sensitive synthetic user ID |
| `action` | `view` or `edit` |
| `resource.type` | `syllabus` or `course` |
| `resource.id` | Nonempty, case-sensitive resource ID |
| `engine` | `opa`, `cedar`, or `keycloak` |

The runner sends only these fields. Do not accept caller-supplied roles, departments, enrollment lists, or expected decisions as policy facts. Direct subject selection is a lab simulation.

## Response

Return HTTP 200 for both valid outcomes. Generate a unique `request_id` for each call. Echo the selected engine and include a safe, nonempty reason.

```json
{
  "request_id": "lab-001",
  "engine": "opa",
  "decision": "allow",
  "reason": "Access granted."
}
```

```json
{
  "request_id": "lab-002",
  "engine": "opa",
  "decision": "deny",
  "reason": "You do not have permission to perform this action."
}
```

Use a more specific reason only when the service supplies safe information. Never list other users, disclose their attributes, or reconstruct the business rule in the API.

## Errors

| HTTP status | Error code | Meaning |
|---|---|---|
| 400 | `invalid_request` | Missing field, incorrect type, or unsupported selector |
| 502 | `engine_error` | The selected service failed to return a valid decision |
| 504 | `engine_timeout` | The selected service exceeded its time limit |
| 500 | `internal_error` | API processing or required audit persistence failed |

```json
{"request_id": "lab-003", "error": "engine_timeout"}
```

An error response omits `decision`. Never retry against a different service. An unknown but well-formed subject is a valid test input. Send LM09 to the selected integration and record an error if it cannot evaluate the case.

## Audit record

**IF-05 / DR-04.** Write one JSON Lines record per call. The example is expanded for readability. Its timestamps and latency are illustrative.

```json
{
  "request_id": "lab-001",
  "ts": "2026-12-14T03:00:00Z",
  "subject": "sv_01",
  "action": "view",
  "resource": {"type": "course", "id": "LMS-ATTT01"},
  "engine": "opa",
  "decision": "allow",
  "reason": "Access granted.",
  "latency_ms": 4.2
}
```

Use UTC for `ts`. Measure `latency_ms` with a monotonic clock from request receipt to normalized outcome. On failure, record `error` in place of `decision` and `reason` and retain validated fields only. Exclude credentials and raw upstream responses. Report audit write failures to the caller. A missing record fails audit verification.

The benchmark measures end-to-end latency separately at the caller.

## Implementation boundaries

| Path under `services/decision-api/` | Responsibility |
|---|---|
| `app/main.py` | Register the three adapters and initialize shared dependencies |
| `app/routers/` and `app/models.py` | Parse requests, validate fields, and map outcomes to HTTP |
| `app/decision_core.py` | Dispatch one request through one adapter |
| `app/errors.py` | Define shared errors |
| `app/engines/engine_*.py` | Translate native protocols |
| `app/audit.py` | Write the normalized event at one point in the request lifecycle |
| `tests/` | Check validation, dispatch, denial, failure handling, and audit correlation |

Keep the dependency direction from routes to orchestration to the adapter interface. Register concrete adapters during startup so tests can substitute controlled responses.
