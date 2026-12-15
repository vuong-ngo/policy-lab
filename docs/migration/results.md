# DACN migration results

[Project home](../../README.md) · [Original plan](migration-plan.md) · [File inventory](path-mapping.csv)

## Local history

The import at `090d180` joins the Policy Lab scaffold and DACN main at `24bce603a3a4c957785af023001623758f37ef9a`. All 60 commits reachable from that DACN revision keep their IDs. A separate local branch, `archive/dacn/feat-moodle-cedar`, retains the additional commit `c65d40e` outside DACN main. Preserve that branch or a private full bundle when moving machines. A checkout of main alone omits that extra commit.

The restructuring uses direct local merges through develop into main. No publication or issue closure is part of this step. The original history contains raw logs and embedded credentials. Anyone with the history can recover them. Revoke or rotate credentials still in use and review historical data before any further publication.

## Verify the move

Use a full clone containing both histories.

```bash
python3 tools/verify_migration.py
git diff --shortstat -M100% 090d180 bb381a8
git merge-base --is-ancestor 24bce60 HEAD
```

The verifier checks the SHA-256, length and Git mode of each original file against the inventory. It compares the entire tree at the move checkpoint, including the Policy Lab files that needed to survive collisions.

| Checkpoint | What changed |
|---|---|
| `bb381a8` | 131 exact renames, zero lines added or removed. Four files remained under the import prefix. |
| `58c21a5` | The original environment template, Compose file, realm export and raw audit log were archived privately and removed from the active tree. |
| `7a29d4d` | Updated imports, path resolution and test roots. |
| `9f2d9ff` | Restored the DACN case table for the original runners. The shared course fixture uses `unenrolled` for canceled enrollment. |
| `1944523` | Wired Compose, builds, launchers, fixture paths and local Keycloak provisioning. |
| `c56f1b8` | Removed embedded credential defaults and isolated the admin key used by one test. |

The [original reference files](../reference/dacn/) retain their historical paths and instructions. Use the [current startup guide](../configuration.md) for this tree. The original Rego, Cedar policies, Keycloak authorization settings and PostgreSQL scripts retain their business rules.

## Verification limits

- `make check` passed 10 Moodle tests and four configuration tests, validated Compose models and checked shared data, SQL seed relationships and source paths.
- The Cedar startup check loaded four policies and 12 entities. A separate in-memory check of the evaluator matched all 15 baseline and eight extended allow/deny expectations. This check excluded reason codes, authentication and HTTP transport.
- `make test-cedar` passed two of five original tests. The same three failures occur on DACN. Tests expect five policies and specific reason codes such as `ALLOW_SYLLABUS_SAME_FACULTY` for CT01. The imported policy produces four rules and `ALLOW_POLICY_GRANTED` for CT01. The original assertions and policy remain in place.
- The migration environment lacked Docker daemon access and could not fetch missing Python and npm dependencies. CTDT passed an esbuild bundle check with external packages excluded. Full image builds, Python API tests, browser login, cross-engine comparison, audit correlation and latency measurements still require a running lab. No SRS acceptance is claimed.
