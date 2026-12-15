# CTDT sample

> **[Initialization](../../docs/initialization.md)** · This sample currently consists of a guide and a JSON request. The application and database are planned.

[Project home](../../README.md) · [Configuration](../../docs/configuration.md) · [Decision contract](../../services/decision-api/README.md)

CTDT is the curriculum management sample for FR-01 and FR-02. Use the [sample request](request.json) to review CT01.

## Integration boundary

Map the local syllabus to its shared resource ID. For CT01, the subject is `gv_cntt_01` and the resource is `DC-CNTT-001`. Derive the subject from the lab session. Ask the Decision API before reading or modifying a syllabus, including direct update requests.

| Operation | Action | Cases |
|---|---|---|
| Edit a syllabus in the primary department | `edit` | CT01 |
| View a syllabus in the primary department | `view` | CT02 |
| Edit across departments | `edit` | CT03, CT04 |
| Attempt to edit as a student | `edit` | CT05 |
| Edit in a secondary department | `edit` | CT06, pending instructor confirmation |

Use `resource.type = syllabus`. The authorization service resolves department membership from [shared facts](../../data/README.md). Keep the department comparison out of the application.

## Add the application

Place application source, a reproducible build description, synthetic seed instructions, and tests here. Use isolated lab storage. Keep database dumps, local credentials, uploaded documents, and real curriculum records out of the repository.

The planned container listens on port 8000. Compose supplies `DECISION_API_URL` and `DEFAULT_ENGINE`. The default host port is 8082. Enforce a grant only for a successful `allow`. On service failure, prevent the update and retain the error for diagnosis.

Use [the request example](../../docs/configuration.md#sample-requests) to exercise IF-01 before wiring a UI.
