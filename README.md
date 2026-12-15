# Policy Lab

Policy Lab compares fine-grained access decisions for syllabus editing in CTDT and course access in Moodle. The target design connects both applications to one Decision API with separate OPA, Cedar and Keycloak adapters.

**Current stage · Scaffold and migration review** — This checkout contains client guides, service designs, synthetic fixtures and static checks. The DACN application, its Git history and runtime verification are still pending.

## Review the scaffold

| Available now | Planned implementation |
|---|---|
| [CTDT](apps/ctdt/README.md) and [Moodle](apps/moodle/README.md) sample requests | Client integration and enforcement |
| [Decision API contract](services/decision-api/README.md) | Running API, adapters and audit writer |
| [OPA](services/opa/README.md), [Cedar](services/cedar/README.md) and [Keycloak](services/keycloak/README.md) guides | Executable policies and provisioning |
| [Synthetic data](data/README.md) and [15 baseline cases](data/cases.yaml) | Verified cross-engine decisions |
| [Configuration](docs/configuration.md) and [Makefile](Makefile) | Verified image builds and deployment |

Run `make check` from the repository root with Python 3, Make and Docker Compose. The command checks three Compose selections and five JSON files without starting services. See [architecture](docs/architecture/README.md), [requirements](docs/srs-policy-lab.md) and [initialization](docs/initialization.md) for the review scope.

## Plan the migration

| To review | Open |
|---|---|
| Where components belong | [Project structure](docs/project-structure.md) |
| Import order, ownership and path conflicts | [Migration plan](docs/migration/migration-plan.md) |
| Source paths, destinations and file hashes | [135-file inventory](docs/migration/path-mapping.csv) |
| How to reproduce the checks | [Source integrity](docs/migration/source-integrity.md) |
| How to contribute | [Contribution guide](CONTRIBUTING.md) · [GitHub rules](docs/rules/github-rules.md) |
| What stays private | [Security guide](SECURITY.md) |

[INIT-02](https://github.com/vuong-ngo/policy-lab/issues/2) tracks the first shared baseline. Keep the existing [Policy Lab license](LICENSE). The migration plan reserves a separate location for the DACN license.
