# Initialization checklist

This checklist records the initial review scope. See [migration results](migration/results.md) for completed moves, verification and remaining runtime checks.

[Project home](../README.md) · [Target architecture](architecture/README.md) · [GitHub workflow rules](rules/github-rules.md)

## Purpose of this stage

Agree on what each person will build, where it belongs, and how the team will review it. A contributor should be able to trace one example from an application to the responsible service and explain how to test it later. Application deployment and SRS acceptance are later milestones.

## Materials already present

| Material | What it establishes | What it cannot establish |
|---|---|---|
| [Architecture diagram](architecture/README.md) and [placement rules](architecture/repository-layout.md) | Planned dependencies and directory responsibilities | Whether components are running |
| [API proposal](../services/decision-api/README.md) and two sample requests | Field names, service selection, and expected response shape | A live endpoint or a recorded audit event |
| [Shared data](../data/README.md) | Synthetic identities, resources, and baseline expectations | Correct policy execution |
| [Compose profiles](configuration.md) and [Makefile](../Makefile) | Planned topology and static validation | Successful builds or service availability |
| [GitHub workflow rules](rules/github-rules.md) | Two-person branch, commit, issue, and PR conventions | Verified remote branches or collaborator access |

## Open work assignments

Use the [existing initialization issues](https://github.com/vuong-ngo/policy-lab/issues) for assignments and dependencies. See the [migration plan](migration/migration-plan.md) for ownership of the later DACN moves.

The rows below are proposed first contributions. Check an item only when the review record is available.

| Lead | Task | Evidence for review |
|---|---|---|
| Phan Ngọc My | Trace CT01 and CT03 from CTDT to the OPA and Keycloak designs. | Document the subject, resource mapping, action, and reason the expected outcomes differ. |
| Ngô Đức Vương | Trace LM01, LM03, LM06, and LM08 from Moodle to the Cedar design. | Show how active enrollment and teaching assignments map to typed entities. |
| Both members | Review IF-01 and DR-04 together. | Agree on field names, denial reasons, error handling, and request correlation. Record the review in a PR. |
| Both members | Reconcile the shared cases with the requirements. | Record the instructor's answer for CT06 or leave the issue explicitly open. Keep the supplied expectation until confirmed. |
| Both members | Verify the shared Git repository and `develop` branch. | Confirm both contributors can push topic branches, open PRs into `develop`, and review each other's PRs. |

## Walk through one request

Use [CT01](../apps/ctdt/request.json) for the first design review.

1. CTDT supplies the instructor ID, the action `edit`, and the syllabus ID. The lab selects `opa`.
2. The proposed Decision API validates the request and routes it to the OPA adapter. The adapter translates the request. It never receives the expected answer.
3. OPA would look up the instructor and syllabus departments. CT01 expects `allow`. CT03 changes only the syllabus to one in another department and expects `deny`.
4. CTDT would apply the edit only on an explicit grant. The API would record one event. A timeout would block the edit and appear as an error in verification.
5. The future case runner would repeat the same inputs for Cedar and Keycloak. The application itself would call only the selected service through the API.

This walkthrough reviews a contract. It produces no runtime evidence.

## Before parallel implementation

- [ ] Both members have reviewed the boundaries of the two clients, shared API, and three authorization services.
- [ ] Each initial change has a lead, a different reviewer, a folder, and a verification method.
- [ ] The shared request and audit formats have a recorded team decision.
- [ ] The team has recorded unresolved business rules and identified who can resolve them.
- [ ] Both members have verified `main`, `develop`, and peer PR review per [docs/rules/github-rules.md](rules/github-rules.md).
- [ ] A contributor has reproduced `make check` and attached the result to the setup review.

Once the team records these decisions, update the stage in the root README and start the first implementation tasks. Track [functional acceptance](srs-policy-lab.md#acceptance-checklist) separately.
