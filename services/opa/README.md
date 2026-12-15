# OPA authorization service

> **[Initialization](../../docs/initialization.md)** · The Compose mount and synthetic input are defined. The Rego module, adapter, and native tests are pending.

[Architecture](../../docs/architecture/README.md) · [Shared data](../../data/README.md) · [Decision API](../decision-api/README.md)

**IF-03** · Engine ID `opa` · Primary maintainer Phan Ngọc My

Implement both business problems in Rego. The OPA adapter submits the subject ID, action, and typed resource. Rego resolves roles and relationships from the loaded data.

## Implementation map

| Path from repository root | Responsibility |
|---|---|
| `policies/opa/policy.rego` | Entry rule and policy helpers |
| `policies/opa/policy_test.rego` | Native rule tests |
| `data/data.json` | Users, syllabi, courses, and their relationships |
| `services/opa/` | Startup configuration and integration tests |
| `services/decision-api/app/engines/opa.py` | Query OPA and translate the Boolean result |

## Proposed integration

1. Load the canonical JSON data and the Rego policy together. Compose mounts the shared JSON and the policy directory read-only. Add the Rego module before exercising the decision query. Verify both inputs before marking the service ready.
2. Use package `lab.authz` with `default allow := false`. Add explicit grants for permitted syllabus and course actions. Check both resource type and action before looking up relationships.
3. Send `POST /v1/data/lab/authz/allow` to OPA. The adapter removes the engine selector and wraps the business input once.

```json
{
  "input": {
    "subject": "sv_01",
    "action": "view",
    "resource": {"type": "course", "id": "LMS-ATTT01"}
  }
}
```

For LM01 the expected native result is `{"result": true}`. Map Boolean `true` to `allow` and `false` to `deny`. A missing or non-Boolean `result` is an integration error. Do not coerce an undefined query to `false`.

## Verify the boundary

- CT01 and CT03 exercise the same instructor editing syllabi in different departments.
- LM01 and LM04 keep the student and course fixed while changing the action.
- LM09 exercises an unknown subject. The loaded policy should return an explicit denial.
- Test a missing query path separately. It must produce an error in the adapter.

Run the [shared comparison](../../tools/README.md) after native tests pass.
