# Shared data contract

[Architecture](../docs/architecture/README.md) · [Requirements](../docs/srs-policy-lab.md) · [Decision API](../services/decision-api/README.md)

The proposed architecture requires all three services to use the same synthetic business facts. Only the verification tools read expected answers. The repository includes the synthetic baseline from the N06 K6 sample archive. No parent-directory files are required at runtime. The active case table preserves the original DACN text, 15 baseline cases, eight extended cases and three authentication errors. User IDs, resource IDs, source keys, relationships, and expected decisions were preserved.

The [Moodle request](../apps/moodle/request.json) and [CTDT request](../apps/ctdt/request.json) are examples for manual integration. Keep their corresponding expectations in [cases.yaml](cases.yaml).

## Fixture provenance

| Sample file | Repository destination or purpose |
|---|---|
| `data.json` | `data/data.json`, the canonical business data |
| `cases.yaml` | `data/cases.yaml`, the single acceptance table |
| `cedar_entities.json` | `data/cedar/cedar_entities.json`, a derived entity representation |
| `realm-k6-lab.json` | `data/keycloak/realm-k6-lab.json` with all user credentials and the client secret removed. See [local provisioning](../docs/configuration.md). |
| Sample Cedar policy | External reference only. Implement and test the project policy separately. |
| Sample README | Source notes. Preserve the repository README. |

## Canonical records

The baseline contains six users, two syllabi in different departments, and two courses. Keep original identifiers and machine-readable keys at the import boundary. The following table translates source terminology for contributors.

| ID | Record | Source keys and meaning |
|---|---|---|
| DR-01 | `users[id]` | `role` uses `giang_vien` for instructor and `sinh_vien` for student. `khoa` is the primary department. Optional `khoa_phu` lists secondary departments. `courses_teach` lists teaching assignments. |
| DR-02 | `syllabi[id]` | `khoa` identifies the owning department. `ten` is a display name. |
| DR-03 | `courses[id]` | `instructors` contains assigned instructors. `enrolled` and `unenrolled` distinguish active and canceled enrollment. |
| DR-04 | Decision event | See the [audit record](../services/decision-api/README.md#audit-record). |

## Acceptance table

Preserve the source schema. In the supplied YAML, `yeu_cau` is a free-text requirement note. Use `id` as the stable case key.

```yaml
cases:
  - id: LM01
    subject: sv_01
    action: view
    resource:
      type: course
      id: LMS-ATTT01
    expected: allow
    yeu_cau: FR-03
```

The runner retains the case ID, expected outcome, and note. It sends only the business fields and selected engine to the API. Join results by case ID, engine, and request ID.

## Validate before loading

1. Check unique case IDs, resource types, and references. LM09 intentionally uses an unknown subject.
2. Compare each instructor's teaching assignments with the corresponding course records. Active and canceled enrollment must be disjoint per course.
3. Check roles and primary departments across all three representations. Compare Cedar course relationships and Keycloak permissions with the canonical assignments.
4. Record the source revision. Regenerate or reconcile derived data whenever the source changes. Keep CT06's open department question visible in the [requirements](../docs/srs-policy-lab.md).
