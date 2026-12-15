# OPA authorization service

> The [Rego module](../../policies/opa/policy.rego) receives facts from PostgreSQL through the Decision API.

[Architecture](../../docs/architecture/README.md) · [Shared data](../../data/README.md) · [Decision API](../decision-api/README.md)

**IF-03** · Engine ID `opa` · Primary maintainer Phan Ngọc My

Implement both business problems in Rego. The OPA adapter submits the subject ID, action, and typed resource. Rego reads roles and relationships from `input.facts`.

## Implementation map

| Path from repository root | Responsibility |
|---|---|
| `policies/opa/policy.rego` | Entry rule and policy helpers |
| `data/data.json` | Users, syllabi, courses, and their relationships |
| `services/opa/` | Startup configuration and integration tests |
| `services/decision-api/app/engines/engine_opa.py` | Query OPA and translate the Boolean result |

## Current integration

Compose mounts the policy directory read-only. The adapter sends the subject, action, resource and facts under `input` to `POST /v1/data/authz/allow`. A 200 response with Boolean `result: true` permits the request. Use the [sample requests](../../docs/configuration.md#sample-requests) to exercise the adapter.

## Verify the boundary

- CT01 and CT03 exercise the same instructor editing syllabi in different departments.
- LM01 and LM04 keep the student and course fixed while changing the action.
- LM09 exercises an unknown subject. The loaded policy should return an explicit denial.
- Test a missing query path separately. Record whether the adapter distinguishes the missing path from a denial.

Run the [shared comparison](../../tools/README.md) after native tests pass.
