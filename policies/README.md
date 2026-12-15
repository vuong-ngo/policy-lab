# Authorization policies

> The original OPA and Cedar rules are loaded from this tree. [Local initialization](../docs/configuration.md) adds the Keycloak authorization settings to a private realm import.

Keep both business domains in each implementation. The sample clients supply the same typed resource and action through the [Decision API](../services/decision-api/README.md).

| Guide | Policy location | Runtime input |
|---|---|---|
| [OPA](../services/opa/README.md) | `opa/policy.rego` | Shared business data and the structured query |
| [Cedar](../services/cedar/README.md) | `cedar/policies.cedar` | Typed entities and the evaluation request |
| [Keycloak](../services/keycloak/README.md) | `keycloak/` | Permission definitions applied to the synthetic lab realm |

Paths in the table are relative to this directory. The Compose mounts for OPA and Cedar use the corresponding directories. Keep expected answers in the [case table](../data/cases.yaml) and tests outside the runtime policy bundle where possible.
