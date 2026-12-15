# Lab security and privacy

[Project home](README.md) · [Migration plan](docs/migration/migration-plan.md)

Use synthetic identities, courses and assignments in an isolated lab. Never include private correspondence, real academic records, raw audit logs, access tokens, passwords, client secrets, environment files or database exports in PRs, screenshots or issue comments.

## Before importing history

Review every reachable source commit, including deleted paths, in a private local copy. The inventory covers one source snapshot. It cannot establish that the entire history is safe to publish. A subtree import makes its ancestors reachable from the new branch. Removing a file in a later commit or adding it to .gitignore leaves earlier versions accessible.

Keep original realm exports and audit logs private. Inspect embedded defaults in application code, scripts and tests as well as example environment files. For any exposed credentials, notify the maintainers privately and revoke or rotate them before proceeding.

Document the review outcome without values or raw logs. If content must be removed from history, work on a separate copy, retain a private original and review the rewritten history before publishing. Record the revised commit IDs and any changes to source bytes. The team must resolve this decision before pushing any import branch.

## Sample review

For a shared realm template, inspect user entries and clients for passwords, credentials and secrets. Verify that application requests use synthetic subjects and contain no expected outcomes. Keep generated credentials and runtime logs outside Git. Ask the other contributor to confirm the review in the PR.
