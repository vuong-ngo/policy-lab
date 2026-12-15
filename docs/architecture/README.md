# Target system architecture

> The diagram shows the target decision flow. The imported API loads facts from PostgreSQL, passes them to OPA or builds typed entities for Cedar, and uses Keycloak for identity and UMA authorization. See [runtime checks](../migration/results.md).

[Project home](../../README.md) · [Repository layout](repository-layout.md) · [Requirements](../srs-policy-lab.md)

## Two application clients

[Moodle](../../apps/moodle/README.md) requests access to courses. [CTDT](../../apps/ctdt/README.md) requests access to syllabi. Each application maps a local operation to one shared request and enforces the result. Only an explicit grant permits the operation. An unavailable API blocks the operation and surfaces a technical error.

## Three independent authorization services

[OPA](../../services/opa/README.md), [Cedar](../../services/cedar/README.md), and [Keycloak](../../services/keycloak/README.md) evaluate the same subject, action, and resource against equivalent lab data. Each service owns its policy implementation. No service calls another to obtain a decision.

The [Decision API](../../services/decision-api/README.md) is the shared HTTP boundary for the two applications and both verification tools. Only the API calls the authorization services.

```mermaid
flowchart TB
  Moodle["Moodle · courses"] --> API["IF-01 · Decision API"]
  CTDT["CTDT · syllabi"] --> API
  Cases["Shared cases"] --> Runner["Case runner"]
  Cases --> Bench["Benchmark"]
  Runner --> API
  Bench --> API
  subgraph Services["Authorization services"]
    direction LR
    OPA["IF-03 · OPA"]
    Cedar["IF-04 · Cedar"]
    KC["IF-02 · Keycloak"]
  end
  API -->|opa| OPA
  API -->|cedar| Cedar
  API -->|keycloak| KC
  API --> Audit["IF-05 · Audit records"]
  Runner --> Report["IF-05 · Comparison report"]
  Bench --> Metrics["IF-05 · Latency report"]
```

The diagram shows possible request paths. Each call takes exactly one of the three branches. The runner calls all three services through the API once per case. Each application requests a single decision per operation.

## Architecture review during initialization

| Boundary | Decision to review | Leads |
|---|---|---|
| Applications to IF-01 | Both clients submit the same request shape. Only an explicit grant permits the operation. | My for CTDT, Vương for Moodle |
| IF-01 to authorization services | One adapter per engine translates the request. Business rules remain in each service. | My for OPA and Keycloak, Vương for Cedar |
| Verification to IF-05 | Only the runner sees expected results. Request IDs connect outcomes to audit records. | Both members |
| Configuration to runtime | Each Compose profile lists its prerequisites and required builds. | Both members |

Use the [GitHub workflow rules](../rules/github-rules.md) to coordinate peer review between the two team members. Capture agreements and remaining questions in the PR.

## Before a future run

1. Validate [shared fixtures](../../data/README.md) against the user, syllabus, and course requirements. Keep expected decisions in the case table.
2. Load the same data revision into OPA, generate or verify Cedar entities, and provision the corresponding Keycloak identities, resources, and relationships.
3. Check each service independently with one known allow and one known deny. Record the policy and fixture versions before comparing results.

## During a request

| Boundary | Owns | Must keep out |
|---|---|---|
| Moodle and CTDT | Mapping local operations to shared IDs and enforcing responses | Policy logic, expected results, and engine credentials |
| Runner and benchmark | Case selection, service selection, expected outcomes, timing, reports | Native service calls during comparison |
| Decision API | Input validation, dispatch, response normalization, one audit event per call | Department, enrollment, or assignment rules |
| Service adapter | Native identifiers, protocol translation, error classification | Expected answers, fallback to another service |
| Authorization service | Its own rules, data lookup, and policy result | Other services' decisions and case IDs |

Apply default deny when no grant matches a valid policy evaluation. Preserve infrastructure failures as errors. A missing policy, an unavailable service, or an invalid response cannot establish a valid denial.

## Deployment boundaries

The [configuration guide](../configuration.md) defines the three Compose selections, ports, runtime variables, and remaining build prerequisites. Applications receive the internal API URL. Keep engine credentials inside the integration layer. The [shared dataset](../../data/README.md) is mounted only where needed. Expected outcomes stay outside application and authorization containers.

## Architecture changes

Change a service guide when only its native integration changes. Change the shared contract first when a proposal affects multiple services. Include the reason, migration steps, affected cases, and verification plan in the pull request. Keep SRS interface and data IDs stable.
