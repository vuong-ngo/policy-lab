# Migration from DACN to Policy Lab

This document preserves the planning baseline. See [migration results](results.md) to verify the completed move and subsequent configuration changes.

[Project home](../../README.md) · [Target structure](../project-structure.md) · [Inventory](path-mapping.csv) · [Verification](source-integrity.md)

**Decision requested in INIT-02.** Agree on a target path and a responsible reviewer for each source file before importing the history. No source code or Git objects from DACN are included in this planning change.

| Baseline | Revision | Reachable commits | Tracked files |
|---|---|---:|---:|
| [DACN main](https://github.com/PhanngocmY/DACN/commit/24bce603a3a4c957785af023001623758f37ef9a) | `24bce60` | 60 | 135 |
| [Policy Lab develop](https://github.com/vuong-ngo/policy-lab/commit/84ef54a11fda071f2493bf0e7747890d1782a2bf) | `84ef54a` | 5 | 4 |

These are the planning baselines on 15 December 2026. The two histories have no common ancestor. If either tip changes, compare the new tree with the inventory before proceeding.

## Order of work

1. **INIT-02.** Review the inventory, destinations and exclusions. Preserve the INIT-01 setup, root license, editor settings and workflow. The published issue also asks for a scaffold. If the team chooses to defer it, update the issue scope and track the remaining work before closing it.
2. **MIG-01.** Inspect all reachable history in a private clone. Review the four local-only files, seven source or test files with embedded defaults, the Moodle environment template and historical versions of removed files. Follow the [security guide](../../SECURITY.md). Record the review decision before any import is pushed.
3. **MIG-02.** If the complete history is approved for publication, import the reviewed DACN revision once under `legacy/dacn/` with Git subtree without squashing. Preserve both parent histories through merge commits. If sensitive material must be removed, prepare a separate reviewed history and regenerate the manifest for that revision. The original commit IDs cannot be promised after rewriting. Keep the original backup private.
4. **MIG-03 through MIG-10.** Start from the merged import. Use separate PRs to move approved paths out of `legacy/dacn/`. Each source starts at the prefix plus the CSV source path. Inspect the proposed destination before moving it. Pause on unexpected collisions.
5. **MIG-11.** Reconcile the original inventory with moved, deferred and excluded paths. Keep unresolved files under review. Do not delete the import directory recursively. Review path repairs for Python, Rust, Docker, Moodle and the test runners separately from moves.

## Proposed work assignments

Vương means Ngô Đức Vương. My means Phan Ngọc My. The other contributor reviews each PR. Work IDs describe the plan and do not reserve issue numbers.

| ID | Lead | Paths or decision | Source files | Completion evidence |
|---|---|---|---:|---|
| MIG-01 | Vương | Private history review | All revisions | Reviewed disposition and any new baseline |
| MIG-02 | Vương | Import and preserve DACN license | 1 license | Ancestry, tree comparison and notice review |
| MIG-03 | My | `fe/` to `apps/ctdt/` | 19 | Client moves and review of one embedded default |
| MIG-04 | Vương | `moodle/` to `apps/moodle/`, launcher to `tools/` | 45 | Plugin, build files, launcher and template review |
| MIG-05 | My | API, engine adapters, tests and build files to `services/decision-api/` | 25 | File comparison and review of four flagged paths |
| MIG-06 | Vương | Cedar service, policies and entities | 11 | Rust and policy files compared, entity source reconciled |
| MIG-07 | My | OPA Rego policy | 1 | Original policy bytes confirmed |
| MIG-08 | Vương | Keycloak synchronization script and private realm | 2 | Reviewed defaults and excluded realm record |
| MIG-09 | My | PostgreSQL scripts and shared fixtures | 5 | SQL comparison and fixture ownership decision |
| MIG-10 | Vương | `runner/` to `tools/runner/` | 4 | Runner comparisons and E2E default review |
| MIG-11 | Vương | Remaining root files, documents and evidence | 22 | Both contributors account for all 135 paths |

## Resolve overlaps before moving

The proposed location of a file in the local path-only preview is its `candidate_path`. A single path conflicts with the four tracked files on develop. Nine more conflict with the prepared 42-file scaffold. The `collision` column refers to that initial comparison. The `proposed_path` column gives the reviewed destination proposal. An empty cell means no publication target.

| Candidate paths | Handling |
|---|---|
| `LICENSE` | Preserve the Policy Lab root license and retain the original under `docs/licenses/DACN/LICENSE`. |
| `README.md`, `.gitignore`, `apps/moodle/README.md` | Retain the Policy Lab guides and ignore rules. Review the originals as references under `docs/reference/dacn/`. |
| `data/cases.yaml`, `data/data.json`, `data/cedar/cedar_entities.json` | Reconcile with the synthetic baseline in INIT-05. Reference copies must never become a second runtime dataset. |
| `.env.example`, `docker-compose.yml`, `data/keycloak/realm-k6-lab.json` | Retain the reviewed Policy Lab samples. Keep the unmodified DACN versions private. |

The fourth local-only file is the original audit JSONL. Archive old reports as historical references only after review. Keep the published evidence tree for measurements from the new checkout.

## Links to initialization work

[INIT-03](https://github.com/vuong-ngo/policy-lab/issues/3) covers peer review. [INIT-04](https://github.com/vuong-ngo/policy-lab/issues/4) reviews boundaries. [INIT-05](https://github.com/vuong-ngo/policy-lab/issues/5) reviews fixtures, with the CT06 decision tracked in [INIT-06](https://github.com/vuong-ngo/policy-lab/issues/6). [INIT-07](https://github.com/vuong-ngo/policy-lab/issues/7), [INIT-08](https://github.com/vuong-ngo/policy-lab/issues/8) and [INIT-09](https://github.com/vuong-ngo/policy-lab/issues/9) cover contracts and application mappings. [INIT-10](https://github.com/vuong-ngo/policy-lab/issues/10) checks Compose. [INIT-11](https://github.com/vuong-ngo/policy-lab/issues/11) records the handoff. Keep original sample publication and review criteria open until independently verified.
