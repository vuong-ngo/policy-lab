# GitHub workflow rules

[Project structure](../project-structure.md)

Lightweight GitHub rules for a two-person team to keep branches, commits, issues, and pull requests consistent.

## 1. Branches

| Branch | Purpose | Rule |
|---|---|---|
| `main` | Stable milestones | Update only by PR from `develop` |
| `develop` | Shared working baseline | Create topic branches from `develop` and merge back via PR |
| `<type>/<short-desc>` | One focused task | Lowercase English with hyphens; delete after merge |

Allowed prefixes: `docs/`, `chore/`, `feat/`, `fix/`, `test/`, `refactor/`, `ci/`.

- Never force-push to or delete `main` or `develop`.
- Start every new branch from the latest `origin/develop`:

```bash
git fetch origin
git switch -c docs/update-guide origin/develop
```

## 2. Commits

Use short English Conventional Commits, with one focused change per commit:

```text
<type>(<scope>): <short imperative summary>
```

Examples:
- `docs(structure): update folder usage guide`
- `chore(compose): adjust local service ports`
- `feat(api): add request validation`
- `test(api): handle engine timeout errors`

Use `feat` only for implemented behavior and `docs` for documentation or design updates.

## 3. Issues

- Keep each issue focused on one task or decision, stating the problem, affected paths, and clear acceptance criteria.
- Never post passwords, secrets, tokens, or private/real records in public issues.

## 4. Pull requests and peer review

1. Push your topic branch and open a PR targeting `develop` (use `develop` → `main` only for milestone releases).
2. Link the related issue (for example, `Closes #1`) and briefly list:
   - **Purpose**
   - **Changed paths**
   - **Checks run** (for example, `make check`) and any remaining gaps
   - **Open questions** (if any)
3. Request review from the other team member. Avoid merging non-trivial changes without peer review.
4. Keep descriptions factual: distinguish planned work from verified runtime results.

## 5. Pre-push checks and hygiene

Before committing or pushing to GitHub:

- Run `make check` from the repository root and confirm it passes.
- Follow [.editorconfig](../../.editorconfig) (UTF-8, LF, final newline, 2 spaces for Markdown/YAML/JSON, 4 spaces for Python).
- Keep `.env`, credentials, secrets, raw logs (`*.jsonl`), `.obsidian/`, and local-only archives (`docs/specifications/originals/`) out of Git ([SECURITY.md](../../SECURITY.md)).
