# Keycloak authorization policies

[Policies](../README.md) · [Keycloak service guide](../../services/keycloak/README.md)

`authorization.json` defines the UMA resources, scopes, policies, and permissions imported into the `k6-decision-api` client in realm `k6-lab`.

## Syllabus workflow scopes (`<action>:<status>`)

For stateful syllabus workflow actions (`edit`, `submit`, `approve`, `reject`, `revise`), each syllabus resource registers `<action>:<status>` scopes across `draft`, `pending`, and `approved`, and grants permissions only on the valid state transitions:

- `view`: `pol-khoa-<dept>` AND `pol-gv-or-tk` (lecturer or department head)
- `edit:draft`, `submit:draft`: `pol-khoa-<dept>` AND `pol-giang-vien`
- `approve:pending`, `reject:pending`: `pol-khoa-<dept>` AND `pol-truong-khoa`
- `revise:approved`: `pol-khoa-<dept>` AND `pol-truong-khoa`

## Comparison limitation

In this integration, the Decision API reads the syllabus `status` from PostgreSQL and maps the request to the corresponding `<action>:<status>` UMA scope before calling Keycloak. **Keycloak does not evaluate resource state directly** (unlike OPA and Cedar, which evaluate `resource.status` natively inside their policy rules). This is a documented architectural limitation when comparing Keycloak Authorization Services against OPA and Cedar for state-dependent ABAC workflows.
