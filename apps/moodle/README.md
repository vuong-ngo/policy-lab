# Moodle sample

> **[Initialization](../../docs/initialization.md)** · This sample currently consists of a guide and a JSON request. The Moodle integration and database are planned.

[Project home](../../README.md) · [Configuration](../../docs/configuration.md) · [Decision contract](../../services/decision-api/README.md)

This directory holds the sample LMS integration for FR-03 through FR-05. Use the [sample request](request.json) to review LM01.

## Integration boundary

Map a local course to the shared course ID. For example, LM01 uses `LMS-ATTT01`. Derive the subject from the lab session and the action from the operation. The server selects the configured engine and asks the Decision API before displaying course content or applying edits.

| Operation | Action | Cases |
|---|---|---|
| Open a course as a student | `view` | LM01, LM02, LM03 |
| Attempt a student edit | `edit` | LM04 |
| View or edit as an instructor | `view` or `edit` | LM05 through LM08 |
| Unknown subject | `view` | LM09 |

Use `resource.type = course`. Keep enrollment and instructor assignments in the [shared fixtures](../../data/README.md). Do not send either relationship as a trusted request field.

## Add the application

Keep custom integration source, a reproducible build description, and application tests here. If using Moodle itself, document the upstream version, installation steps, database requirements, and plugin location. Keep generated `config.php`, uploads, course backups, and database state outside version control.

The planned container listens on port 8000. Compose supplies `DECISION_API_URL` and `DEFAULT_ENGINE`. The default host port is 8081. Enforce a grant only for a successful `allow`. On service failure, block the operation and report the integration error separately from a policy denial.

Use [the request example](../../docs/configuration.md#sample-requests) to exercise IF-01 before wiring a UI.
