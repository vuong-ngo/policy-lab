# CI/CD Pipeline Guide

[Project home](../README.md) · [GitHub workflow rules](rules/github-rules.md) · [Security guide](../SECURITY.md)

Policy Lab uses two focused GitHub Actions workflows—**CI** and **CD Release**—backed by stdlib-only Python scripts in [tools/ci/](../tools/ci/).

## Workflow overview

| Workflow | File | Triggers | Purpose |
|---|---|---|---|
| **CI** | [.github/workflows/ci.yml](../.github/workflows/ci.yml) | Push & PR (`opened`, `edited`, `synchronize`, `reopened`) to `develop`/`main`, weekly Monday 02:00 UTC, manual | Unified fast-fail pipeline: PR governance, security/Gitleaks/OPA/theme baseline, path-filtered component jobs (`decision-api`, `cedar`, `ctdt`, `moodle`), fail-fast live integration & E2E, aggregated into a single `CI Quality Gate` status check |
| **CD Release** | [.github/workflows/cd-release.yml](../.github/workflows/cd-release.yml) | Tags `v*.*.*`, manual | Full verification + FR-08 p95 benchmark (optional Moodle probe), Buildx image build/push to GHCR (`decision-api`, `cedar`, `ctdt`), and GitHub Release with attached FR-06 & FR-08 evidence |

## Pipeline topology

```mermaid
flowchart LR
  subgraph CI["CI (ci.yml)"]
    BASE["baseline\n(detect_changes · PR rules · make ci-check\nOPA strict · Gitleaks · npm audit)"]
    API["decision-api\n(pytest + NFR)"]
    CED["cedar\n(clippy · --check · safety tests)"]
    FE["ctdt\n(npm ci · vite build)"]
    MD["moodle\n(PHP 8.3 lint)"]
    E2E["integration\n(make ctdt · verify-live · sync\nrun-cases · extended · e2e)"]
    GATE["CI Quality Gate"]
    BASE --> API & CED & FE & MD
    BASE & API & CED & FE --> E2E
    BASE & API & CED & FE & MD & E2E --> GATE
  end

  subgraph CD["CD Release (cd-release.yml · tag v*.*.*)"]
    REL["release-verify\n(FR-06 + FR-08 p95)"]
    IMG["publish-images\n(GHCR Buildx matrix)"]
    GHR["github-release\n(evidence bundle)"]
    REL --> IMG --> GHR
  end
```

## Reusable CI scripts (`tools/ci/`)

| Script | Responsibility |
|---|---|
| `check_governance.py` | Enforces `docs/rules/github-rules.md` branch rules and Conventional Commit PR titles |
| `check_security.py` | Checks forbidden tracked files, Keycloak realm hygiene, and NFR-01 patterns |
| `check_themes.py` | Validates Moodle Boost SCSS braces and custom Keycloak `loginTheme` files (passes cleanly on built-in themes) |
| `detect_changes.py` | Classifies changed PR files into affected component outputs (`api`, `cedar`, `ctdt`, `moodle`, `integration`) |
| `verify_live_stack.py` | Verifies `/health` endpoints and live Keycloak PKCE login rendering for both custom and built-in themes |

## Key optimizations & design decisions

- **Single baseline VM for fast checks**: PR governance, change detection, `make ci-check`, strict OPA Rego, and Gitleaks run in one `baseline` job instead of three separate workflows, avoiding redundant checkouts and VM boot overhead.
- **Fail-fast, path-filtered live integration**: `integration` only runs when `detect_changes.py` reports `integration=true` (skipping docs-only and Moodle-only PRs) and only after `baseline`, `decision-api`, `cedar`, and `ctdt` succeed—avoiding wasted Docker Compose runs on broken lint or unit tests.
- **No duplicate test execution**: `moodle` only runs PHP 8.3 syntax lint (`make test-moodle` already ran in `baseline`), and `integration` skips re-running `make test-api` (`decision-api` already runs `pytest`).
- **Cedar verification**: `cedar` enforces `cargo clippy --locked --all-targets -- -D warnings`, `--check`, and baseline safety tests; full `make test-cedar` runs as a non-blocking diagnostic step until `refactor/cedar-service` merges into `develop`.
- **Lightweight weekly schedule**: Monday 02:00 UTC cron runs `baseline` (security, Gitleaks, `make ci-check`, advisory `npm audit`) without booting the live integration stack.
- **Single branch-protection gate**: `CI Quality Gate` aggregates every job result cleanly via `toJSON(needs.*.result)`.

## Recommended GitHub branch protection rules

Configure branch protection on GitHub (`Settings -> Branches`) for both `develop` and `main`:

- Require a pull request before merging (at least 1 approving review).
- Require the single stable status check:
  - `CI Quality Gate`
- Disallow force pushes and branch deletion.

## Reproduce CI/CD locally

```bash
# Static, security, theme & unit checks
make ci-check
make test-cedar
make test-api

# Full live stack verification
make ctdt
make verify-live
make sync
make run-cases
make extended
make e2e
```

## Trigger a release (CD)

- Merge verified work from `develop` into `main` via PR.
- Tag and push a semantic version tag on `main`:

```bash
git checkout main && git pull origin main
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0
```
