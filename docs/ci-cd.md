# CI/CD Pipeline Guide

[Project home](../README.md) · [GitHub workflow rules](rules/github-rules.md) · [Security guide](../SECURITY.md)

Policy Lab organizes GitHub Actions into four focused workflows by responsibility—governance, component quality, live integration, and release delivery—backed by reusable, stdlib-only Python scripts in [tools/ci/](../tools/ci/).

## Workflow overview

| Workflow | File | Triggers | Purpose |
|---|---|---|---|
| **PR Governance & Security** | [.github/workflows/governance.yml](../.github/workflows/governance.yml) | PR (`opened`, `edited`, `synchronize`, `reopened`) & push to `develop`/`main`, weekly Monday 02:00 UTC, manual | Branch naming, Conventional Commit PR title, merge-base whitespace diff check, tracked secret/file guard, realm hygiene, NFR-01 scan, Gitleaks HEAD scan, and advisory npm audit |
| **Component CI & Quality Gate** | [.github/workflows/ci-components.yml](../.github/workflows/ci-components.yml) | Push & PR to `develop`/`main`, manual | Path-aware component CI (`api`, `cedar`, `ctdt`, `moodle`) plus always-on `static-baseline` (`make check`, strict OPA Rego, theme checks) aggregated into a single `Quality Gate` status check |
| **Live Integration & E2E** | [.github/workflows/ci-integration.yml](../.github/workflows/ci-integration.yml) | Push to `develop`/`main`, non-doc PRs, manual | Boots the live stack (`make ctdt`), verifies `/health` and Keycloak OIDC login (`make verify-live`), runs `make sync`, `run-cases`, `extended`, `e2e`, and `test-api`, uploads evidence/failure logs, and tears down cleanly |
| **CD Benchmark & Release** | [.github/workflows/cd-release.yml](../.github/workflows/cd-release.yml) | Tags `v*.*.*`, manual | Full verification + FR-08 p95 benchmark (optional full Moodle stack check), builds & pushes `decision-api`/`cedar`/`ctdt` images to GHCR (lowercasing owner), and publishes a GitHub Release with attached FR-06 & FR-08 evidence |

## Pipeline topology

```mermaid
flowchart LR
  subgraph Governance["Governance & Security"]
    PR["pr-rules\n(branch · title · diff --check)"]
    SEC["security-privacy\n(check_security · Gitleaks · npm audit)"]
  end

  subgraph Components["Component CI"]
    CHG["changes\n(detect_changes.py)"]
    SB["static-baseline\n(make check · OPA · themes)"]
    API["decision-api\n(pytest + NFR)"]
    CED["cedar-service\n(cargo check · --check · safety tests)"]
    FE["ctdt-frontend\n(npm ci · vite build)"]
    MD["moodle-service\n(PHP 8.3 lint · unit tests)"]
    QG["Quality Gate"]
    CHG --> API & CED & FE & MD
    SB & API & CED & FE & MD --> QG
  end

  subgraph Integration["Live Integration"]
    E2E["integration-e2e\n(make ctdt · verify-live · sync\nrun-cases · extended · e2e · test-api)"]
  end

  subgraph Release["CD Release (tag v*.*.*)"]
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

## Notable fixes & design decisions

- **Keycloak theme branch-order safety**: `check_themes.py` and `verify_live_stack.py` inspect `data/keycloak/realm-k6-lab.json`. When a custom `loginTheme` is configured, all theme files and custom HTML/CSS markers are enforced; when using a built-in theme, CI still validates PKCE OIDC rendering (`kc-form-login`, HTTP 200).
- **Writable audit log path on host runners**: `decision-api` sets `AUDIT_JSONL_PATH: ${{ runner.temp }}/audit.jsonl` and `CEDAR_POLICIES_PATH` so `pytest` never writes to `/app`.
- **Merge-base diff & PR title re-checks**: `governance.yml` triggers on `edited` PRs and uses three-dot `git diff --check "$BASE_SHA...$HEAD_SHA"`.
- **Cedar diagnostic step**: `ci-components.yml` blocks merges on `cargo check --locked --all-targets`, `--check`, and the two baseline safety tests. Full `cargo test --locked` runs with `continue-on-error: true` due to the three inherited DACN assertion mismatches documented in [migration results](migration/results.md).
- **Gitleaks HEAD scope**: `governance.yml` scans the working tree (`--no-git`) to block new secrets without failing on historical DACN commits noted in [migration results](migration/results.md).
- **Lowercased GHCR owner**: `cd-release.yml` normalizes `github.repository_owner` to lowercase before tagging images for GHCR.

## Recommended GitHub branch protection rules

Configure branch protection on GitHub (`Settings -> Branches`) for both `develop` and `main`:

- Require a pull request before merging (at least 1 approving review).
- Require these stable status checks to pass:
  - `PR branch & Conventional Commit rules`
  - `Privacy, secrets & NFR-01 scan`
  - `Quality Gate`
  - `Integration stack, FR-06 cases & E2E` (omit from hard requirement if docs-only PRs skip `ci-integration.yml`, or keep on `main` only)
- Disallow force pushes and branch deletion.

## Reproduce CI/CD locally

```bash
# Static, security, theme & unit checks
make ci-check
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
