# Moodle sample

> See [local configuration](../../docs/configuration.md) for browser URLs, credentials and service prerequisites.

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

## Local startup

Run `make moodle` (Moodle only) or `make apps` / `make both` (Moodle + CTDT) and open http://localhost:8081. The gateway publishes port 8080. The integrated override mounts `auth_k6/` as the Moodle authentication plugin and joins the application to the Policy Lab network. Use `bash tools/moodle.sh ps` for status.

CTDT and Moodle share the same Keycloak lab accounts, but `auth_k6/login.php` sends `prompt=login` to Keycloak so navigating from CTDT to Moodle still requires an explicit Moodle sign-in rather than silently reusing the CTDT SSO session.

Use [the request example](../../docs/configuration.md#sample-requests) to test the lab endpoint directly.
