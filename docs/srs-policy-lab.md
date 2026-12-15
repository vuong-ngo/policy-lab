# Requirements and acceptance criteria

[Project home](../README.md) · [Architecture](architecture/README.md) · [Verification](../tools/README.md)

This English summary follows SRS-TTTN-K6 v0.9, dated 25 October 2026. The original specification and instructor-approved amendments govern scope. The case IDs refer to the supplied baseline.

The project is in [initialization](initialization.md). Each row below describes required future behavior. The case IDs identify expected outcomes, and the checkboxes remain open until reviewed evidence exists.

## Functional requirements

| ID | Required behavior | Baseline cases or evidence |
|---|---|---|
| FR-01 | Instructors can edit syllabi in their department. | CT01. CT02 adds a same-department view case. |
| FR-02 | The same instructor cannot edit a syllabus in another department. Include a denial reason. | CT03 and CT04. CT05 covers a student and CT06 a secondary department. |
| FR-03 | An enrolled student can view a course. | LM01 |
| FR-04 | A student without active enrollment cannot view the course. | LM02 and LM03. LM04 adds a student editing attempt. |
| FR-05 | Assigned instructors can view and edit their course. Other instructors are denied. | LM05 through LM08 |
| FR-06 | All three services agree with the expected result for every case. | Full comparison including LM09 |
| FR-07 | Record the subject, action, resource, result, service, and timestamp for each call. | Correlate each request with a DR-04 record including reason and latency. |
| FR-08 | Report p95 latency for each service using the same repeated cases. | Record equal repetition counts and measurement conditions. |

## Nonfunctional requirements

| ID | Constraint | Verification |
|---|---|---|
| NFR-01 | Isolate the lab from production. | Review configuration for production Keycloak addresses. |
| NFR-02 | Use one case table across services. | Inspect the shared case loader and generated requests. |
| NFR-03 | Reproduce the lab from the README. | Demonstrate a clean setup including the realm, OPA, Cedar, and the complete case run. |
| NFR-04 | Denial reasons must protect other users' data. | Test actual denial responses for unintended disclosures. |

## Baseline and open questions

The baseline contains six syllabus cases and nine course cases. Five expect `allow` and ten expect `deny`. Derive counts from the table when extending it.

- **CT06 needs instructor confirmation.** The baseline denies editing a syllabus owned by the instructor's secondary department. The sample realm and Cedar entities contain only the primary department. Preserve the baseline expectation until the rule is confirmed.
- **LM03** covers canceled enrollment. Grant student access only through active enrollment.
- **LM09** tests default denial for an unknown subject. A technical failure does not satisfy this case.

The [Decision API](../services/decision-api/README.md) defines IF-01 and audit behavior. The [architecture](architecture/README.md) maps IF-02 through IF-05. The [data contract](../data/README.md) maps DR-01 through DR-04.

## Acceptance checklist

SRS section 4.1 requires all four conditions together.

- [ ] FR-01 through FR-05 match across all three services.
- [ ] Each call has a corresponding audit record.
- [ ] All three p95 values use and report the same repetition count.
- [ ] A new machine can reproduce the lab from the README.

Link each requirement to its tests and reviewed evidence. For scope changes, record the requirement ID, previous wording, proposed wording, reason, and instructor confirmation under SRS section 4.3 before applying the change.
