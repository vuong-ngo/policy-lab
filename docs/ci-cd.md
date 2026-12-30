# CI/CD Pipeline Guide

[Project home](../README.md) · [GitHub workflow rules](rules/github-rules.md) · [Security guide](../SECURITY.md)

Policy Lab keeps GitHub Actions intentionally simple with two workflows—**CI Test** and **CD Release**—plus structured GitHub Issue Forms under [.github/ISSUE_TEMPLATE/](../.github/ISSUE_TEMPLATE/).

## Workflow overview

| Workflow | File | Triggers | Purpose |
|---|---|---|---|
| **CI Test** | [.github/workflows/ci-test.yml](../.github/workflows/ci-test.yml) | Push & PR to `develop`/`main` (skipping docs-only edits), manual | Runs fast unit/build/lint jobs in parallel (`api-and-static`, `cedar`, `frontend-and-moodle`), then boots the live stack for `integration` (FR-06 core/extended + E2E) only if all fast checks pass |
| **CD Release** | [.github/workflows/cd-release.yml](../.github/workflows/cd-release.yml) | Tags `v*.*.*`, manual | Runs full verification + FR-08 p95 benchmark (optional Moodle check), builds & pushes GHCR images (`decision-api`, `cedar`, `ctdt-backend`, `ctdt`), and publishes a GitHub Release with FR-06 & FR-08 evidence |

## Pipeline topology

```mermaid
flowchart LR
  subgraph CI["CI Test (ci-test.yml)"]
    API["api-and-static\n(make check · OPA strict · pytest)"]
    CED["cedar\n(fmt · clippy · --check · cargo test)"]
    FE["frontend-and-moodle\n(CTDT Vite build · Moodle PHP 8.3 lint)"]
    E2E["integration\n(make ctdt · verify-live · sync\nrun-cases · extended · e2e)"]
    API & CED & FE --> E2E
  end

  subgraph CD["CD Release (cd-release.yml · tag v*.*.*)"]
    REL["release-verify\n(FR-06 + FR-08 p95)"]
    IMG["publish-images\n(GHCR Buildx matrix)"]
    GHR["github-release\n(evidence bundle)"]
    REL --> IMG --> GHR
  end
```

## GitHub templates

- **Pull Request template:** [.github/PULL_REQUEST_TEMPLATE.md](../.github/PULL_REQUEST_TEMPLATE.md)
- **Issue templates:** [.github/ISSUE_TEMPLATE/](../.github/ISSUE_TEMPLATE/)
  - `bug_report.yml` — Bug reports (component, reproduction steps, expected vs actual, privacy check)
  - `feature_request.yml` — Feature & policy proposals (motivation, proposed solution, acceptance criteria)
  - `task.yml` — Refactors, chores, and engineering tasks
  - `config.yml` — Disables blank issues and links to [SECURITY.md](../SECURITY.md)

## Reproduce locally

```bash
# Fast static, unit & build checks
make check
make test-cedar
make test-api

# Full live integration & E2E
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
