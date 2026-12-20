# CI/CD Pipeline Guide

[Project home](../README.md) · [GitHub workflow rules](rules/github-rules.md) · [Security guide](../SECURITY.md)

Policy Lab uses GitHub Actions for continuous integration, security/PR governance, and release verification/delivery.

## Workflow overview

| Workflow | File | Triggers | Purpose |
|---|---|---|---|
| **CI** | [.github/workflows/ci.yml](../.github/workflows/ci.yml) | Push & PR to `develop`/`main`, manual | Static checks, OPA Rego, Keycloak theme, Decision API pytest, Cedar Rust checks, CTDT Vite build, Moodle PHP/SCSS checks, and full live Docker integration (`run-cases`, `extended`, `e2e`, `sync`, SSO theme probe) |
| **Security & PR Hygiene** | [.github/workflows/security-hygiene.yml](../.github/workflows/security-hygiene.yml) | Push & PR to `develop`/`main`, weekly Monday 02:00 UTC, manual | Enforces `docs/rules/github-rules.md` branch/PR conventions, tracked secret/file guard, NFR-01 scan, `git diff --check`, Gitleaks working-tree scan, and advisory npm audit |
| **CD & Release Verification** | [.github/workflows/cd-release.yml](../.github/workflows/cd-release.yml) | Tags `v*.*.*`, manual | Runs full verification + FR-08 p95 benchmark (optional full Moodle stack check), builds & pushes `decision-api`/`cedar`/`ctdt` images to GHCR, and creates a GitHub Release with attached FR-06 & FR-08 evidence |

## Pipeline topology

```mermaid
flowchart LR
  subgraph FastChecks["Parallel Fast Checks (CI)"]
    S["static-checks\n(make check · OPA · KC theme)"]
    A["decision-api\n(pytest + NFR)"]
    C["cedar-service\n(cargo check · --check · safety tests)"]
    F["ctdt-frontend\n(npm ci · vite build)"]
    M["moodle-checks\n(PHP 8.3 lint · SCSS · unit tests)"]
  end

  E["integration-e2e\n(make ctdt · verify_live_stack · sync\nrun-cases · extended · e2e · test-api)"]

  S --> E
  A --> E
  C --> E
  F --> E
  M --> E
```

## Notes on Cedar tests and Gitleaks scope

- **Cedar service**: `ci.yml` blocks merges on `cargo check --locked --all-targets`, `k6-cedar-service --check`, and the two baseline safety tests. Full `cargo test --locked` currently runs as a diagnostic step (`continue-on-error: true`) because of the three inherited DACN assertion mismatches documented in [migration results](migration/results.md). Remove `continue-on-error: true` once `policies.cedar` and `services/cedar/src/main.rs` are reconciled.
- **Gitleaks**: `security-hygiene.yml` scans the checked-out working tree (`--no-git`) to block new secrets on PRs without failing on historical DACN commits noted in [migration results](migration/results.md).

## Recommended GitHub branch protection rules

Configure branch protection on GitHub (`Settings -> Branches`):

- **`develop`**:
  - Require a pull request before merging (at least 1 approving review).
  - Require status checks to pass before merging:
    - `Static checks, OPA & Keycloak theme`
    - `Decision API unit & NFR tests`
    - `Cedar Rust service checks`
    - `CTDT frontend build`
    - `Moodle PHP lint, SCSS & fixtures`
    - `Integration stack, FR-06 cases & E2E`
    - `PR branch & Conventional Commit checks`
    - `Privacy, secrets & hygiene scan`
  - Disallow force pushes and branch deletion.
- **`main`**:
  - Same required checks as `develop`, plus `PR branch & Conventional Commit checks` enforces that PRs into `main` must come from `develop`.

## Reproduce CI locally

```bash
# Fast host & Docker checks (matches CI static + API + live verification)
make check
make test-api
make ctdt
make verify-live
make sync
make run-cases
make extended
make e2e
```

## Trigger a release (CD)

1. Merge verified work from `develop` into `main` via PR.
2. Tag and push a semantic version tag on `main`:

```bash
git checkout main && git pull origin main
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0
```

`cd-release.yml` will run the full verification + FR-08 p95 benchmark, push `ghcr.io/<owner>/policy-lab-{decision-api,cedar,ctdt}:1.0.0` images, and publish the GitHub Release with attached evidence files.
