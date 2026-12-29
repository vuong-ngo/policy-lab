# CTDT sample

> See [local configuration](../../docs/configuration.md) for browser URLs, credentials and service prerequisites.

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
| Edit in a secondary department | `edit` | CT06 (`deny` — primary department only) |

Use `resource.type = syllabus`. The authorization service resolves department membership from [shared facts](../../data/README.md). Keep the department comparison out of the application.

## Local startup

Run `make ctdt` and open http://localhost:8082. Nginx serves the React + Ant Design build on port 80 and proxies `/api/` and `/health` to the Decision API. The entrypoint writes browser settings to `env-config.js`. CTDT displays and edits the 9-section university syllabus template within the `view`/`edit` authorization scope; decision logs and latency dashboards live separately in [Grafana](../../services/grafana/README.md) at http://localhost:3000.

Use [the request example](../../docs/configuration.md#sample-requests) to test the lab endpoint directly.
