# Contributing to Policy Lab

The [local DACN restructuring](docs/migration/results.md) uses direct merges without PRs. The workflow below applies to subsequent collaborative changes.

[Project home](README.md) · [GitHub rules](docs/rules/github-rules.md) · [Security guide](SECURITY.md)

Ngô Đức Vương and Phan Ngọc My work on separate topic branches. Each contributor reviews the other person's changes. Use the actual GitHub issue number in each PR. The MIG identifiers in the [plan](docs/migration/migration-plan.md) are planning IDs.

1. Confirm the worktree is clean and fetch the latest remote branches. Create the agreed topic branch from `origin/develop`.
2. Keep the import, file moves, reference repairs and behavior changes in separate reviews. A move preserves the filename, bytes and executable bit.
3. Stage only the paths in the issue. Inspect `git diff --cached --check` and `git diff --cached`. For file moves, follow the [integrity checks](docs/migration/source-integrity.md).
4. Run `make check` and the relevant service tests. Use `python3 tools/verify_migration.py` to reproduce the historical file comparison.
5. Commit using your own Git identity and an English Conventional Commit title. Open a PR to `develop` and request review. Include the tested revision, checks, exclusions and unresolved risks.
6. Record the merged PR and SHA in the issue. Use a separate PR from `develop` to `main` for each agreed milestone.

For a history-preserving import, use merge commits on both integration and release PRs. Verify ancestry at each step. If repository settings prevent that workflow, resolve the merge strategy before publishing the import.
