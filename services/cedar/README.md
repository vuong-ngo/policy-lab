# Cedar authorization service

> **[Initialization](../../docs/initialization.md)** · The entity fixture and planned mount paths are available. Policies, an evaluator, a container build, and the adapter are pending.

[Architecture](../../docs/architecture/README.md) · [Shared data](../../data/README.md) · [Decision API](../decision-api/README.md)

**IF-04** · Engine ID `cedar` · Primary maintainer Ngô Đức Vương

Implement both business problems in Cedar. A thin HTTP service invokes the Cedar evaluator with the loaded policies and entities. Keep authorization rules in Cedar and protocol conversion in the adapter.

## Implementation map

| Path from repository root | Responsibility |
|---|---|
| `policies/cedar/policies.cedar` | Syllabus and course grants, plus explicit prohibitions if needed |
| `data/cedar/cedar_entities.json` | User, syllabus, and course entities derived from shared data |
| `services/cedar/` | HTTP evaluation service, dependencies, startup, and integration tests |
| `services/decision-api/app/engines/cedar.py` | Translate the request and normalize the result |

## Proposed integration

The HTTP evaluator is a planned lab component. The integration and apps profiles expect a local Dockerfile here. Read the mounted paths from `CEDAR_ENTITIES` and `CEDAR_POLICIES` and listen on port 8000. Select an evaluator, document its version, and verify policy and entity loading during startup.

Use the following mapping for the internal evaluation call. The public route remains the shared Decision API route.

| Shared field | Cedar value | LM01 example |
|---|---|---|
| `subject` | User principal | `User::"sv_01"` |
| `action` | Action entity | `Action::"view"` |
| `resource` | Syllabus or Course entity | `Course::"LMS-ATTT01"` |
| Context | Empty for baseline cases | `{}` |

Scope each `permit` or `forbid` to its principal, action, and resource. Put relationship checks in `when` or `unless` conditions. A matching prohibition takes precedence over a grant. A valid evaluation with no applicable grant denies access.

Keep entity references typed. Use active enrollment and instructor relationships for course membership. The baseline entities hold only the primary department. Track the pending CT06 rule in the [requirements](../../docs/srs-policy-lab.md).

## Verify the boundary

- LM05 and LM06 check that an assigned instructor can view and edit.
- LM07 and LM08 exercise unassigned instructors. LM03 checks canceled enrollment.
- CT01 and CT03 exercise matching and different departments.
- Exercise invalid policies, missing entity data, and evaluation errors separately. Report failed evaluations as technical errors.

Run the [shared comparison](../../tools/README.md) after native tests pass.
