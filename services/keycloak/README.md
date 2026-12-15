# Keycloak Authorization Services

> Run `make init` to assemble a private realm from [shared data](../../data/keycloak/realm-k6-lab.json) and [permissions](../../policies/keycloak/authorization.json). Run `make sync` against a running integration stack to synchronize assignments.

[Architecture](../../docs/architecture/README.md) · [Shared data](../../data/README.md) · [Decision API](../decision-api/README.md)

**IF-02** · Engine ID `keycloak` · Primary maintainer Phan Ngọc My

Implement both business problems in a dedicated lab realm. Use Keycloak's resource, scope, policy, and permission configuration to decide access for the requested subject.

## Implementation map

| Path from repository root | Responsibility |
|---|---|
| `data/keycloak/realm-k6-lab.json` | Synthetic realm, lab identities, roles, and client bootstrap |
| `policies/keycloak/` | Resource definitions, scopes, policies, and permission mappings |
| `services/keycloak/` | Repeatable provisioning, readiness checks, and integration tests |
| `services/decision-api/app/engines/engine_keycloak.py` | Resolve lab identity and request an authorization decision |

## Proposed integration

1. Provision realm `k6-lab` and authorization client `k6-decision-api`. The checked-in realm enables authorization on the client and omits credentials. Follow [local provisioning](../../docs/configuration.md) before testing identities. The generated import includes the business permissions.
2. Map each syllabus and course to a distinct resource. Record the mapping from the shared resource type and ID to the native resource ID. Define `view` and `edit` scopes.
3. Model department membership, active enrollment, and instructor assignments from the shared fixtures. Bind the resulting policies to the appropriate resource and scope. Verify that no broad grant bypasses these checks.
4. Evaluate as the requested lab user. Keep provisioning credentials separate from the subject's authorization context. Never substitute an administrator for an unresolved user.

For the lab integration, request a single permission through `POST /realms/{realm}/protocol/openid-connect/token`. Use the following proposed UMA request fields and verify them against the selected lab version.

| Field | Lab value |
|---|---|
| `grant_type` | `urn:ietf:params:oauth:grant-type:uma-ticket` |
| `audience` | `k6-decision-api` |
| `permission` | `<mapped-resource-id>#<scope>` |
| `response_mode` | `decision` |

Use an explicit policy decision as the result. Distinguish an authorization denial from a client authentication error, failed token acquisition, misconfigured resource, or unavailable service. Keep tokens out of logs and reports.

## Verify the boundary

- CT01 and CT03 must resolve to different resources for the same instructor and action.
- LM01 and LM02 must evaluate as different students on the same resource.
- LM06 and LM08 check instructor assignments independently of the instructor role.
- Document how the lab represents LM09. If no valid decision can be obtained for an unknown subject, record an integration gap.

Recreate the realm from the documented inputs before running the [shared comparison](../../tools/README.md).
