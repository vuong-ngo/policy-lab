# Project structure guide

[GitHub workflow rules](rules/github-rules.md)

This guide explains how the repository folders are organized and where to place files when developing, testing, or documenting the project.

## Directory tree

```text
policy-lab/
├── README.md                        Project overview and entry links
├── CONTRIBUTING.md                  Quick contribution steps and local checks
├── SECURITY.md                      Isolation and secret-handling guidelines
├── docker-compose.yml               Local container topology and service profiles
├── .env.example                     Template for local environment variables
├── Makefile                         Shortcuts for common local commands
├── .editorconfig                    Shared formatting rules (UTF-8, LF, indentation)
├── .gitattributes                   Git line-ending and binary file settings
├── .gitignore                       Files and folders excluded from Git
├── LICENSE                          Policy Lab license
│
├── apps/                            Sample client applications
│   ├── ctdt/                        Standalone CTDT app (own Postgres DB, FastAPI backend, React+Nginx gateway, Compose, tests)
│   └── moodle/                      Standalone Moodle LMS (own Postgres DB, PHP app, Cron, Nginx gateway, Compose, tests)
│
├── services/                        Runtime services, Docker builds, and adapters
│   ├── decision-api/                Shared HTTP API service (requirements.txt + requirements-verification.txt)
│   │   ├── app/                     API application source code
│   │   │   └── engines/             Per-engine protocol adapters (OPA, Cedar HTTP, Keycloak UMA)
│   │   └── tests/                   API unit tests
│   ├── opa/                         OPA configuration guide
│   ├── cedar/                       Cedar HTTP evaluator service, build, and tests
│   ├── keycloak/                    Keycloak synchronization script and custom k6-portal login theme
│   ├── postgres/                    Schema, seed, Grafana read-only role script and migrations
│   └── grafana/                     Grafana guide, datasource and dashboard provisioning
│
├── policies/                        Policy definitions separated from deployment config
│   ├── opa/                         Rego policy files and native policy tests
│   ├── cedar/                       Cedar policy files and optional schema
│   └── keycloak/                    Keycloak authorization definitions and mappings
│
├── data/                            Shared input files used by services and tools
│   ├── cedar/                       Entity files formatted for Cedar
│   └── keycloak/                    Sanitized realm import files for Keycloak
│
├── tools/                           Configuration, checks and Moodle launcher
│   └── runner/                      Comparison, E2E and benchmark scripts
│
├── evidence/                        Reviewed outputs and reports grouped by requirement
│
├── docs/                            Project documentation
│   ├── project-structure.md         This folder-usage guide
│   ├── architecture/                Architecture diagrams and layout specifications
│   ├── rules/                       GitHub workflow rules
│   ├── migration/                   Path inventory and migration results
│   ├── licenses/                    Original DACN license
│   └── reference/                   Archived DACN files
│
└── .github/
    └── workflows/                   Automated CI/CD workflows (ci-test.yml, cd-release.yml)
```

## How to use each directory

| Directory | Purpose | What belongs here |
|---|---|---|
| `apps/` | Client-side sample applications | App source code, `Dockerfile`, sample request files, and app tests |
| `services/` | Runtime infrastructure and API | Shared HTTP API, engine adapters, evaluator wrappers, provisioning scripts, and service tests |
| `policies/` | Authorization rules | Declarative policy files and native policy tests, kept independent of host/port settings |
| `data/` | Shared inputs | Reusable configuration/input files consumed by engines and verification tools |
| `tools/` | Verification & measurement scripts | Automated runners, benchmarking scripts, and static validation helpers |
| `evidence/` | Reviewable results | Clean, reviewed test outputs, comparison tables, and performance reports |
| `docs/` | Documentation | Guides, architecture notes, configuration steps, workflow rules, and task drafts |
| `.github/workflows/` | CI/CD automation | Automated check/test (`ci-test.yml`) and release (`cd-release.yml`) workflows |

## Where to put new files

| When you want to... | Place files in... | Keep out of... |
|---|---|---|
| Add or change an authorization rule | `policies/<engine>/` | `apps/` and `services/decision-api/` |
| Translate API requests for a specific engine | `services/decision-api/app/engines/` | `policies/` and `apps/` |
| Add a service `Dockerfile` or startup script | `services/<service>/` | Repository root |
| Add a client app `Dockerfile` or source code | `apps/<app>/` | `services/` |
| Add API unit tests | `services/decision-api/tests/` | `tools/` |
| Add service-specific integration tests | `services/<service>/tests/` | `evidence/` |
| Add a runner or benchmark script | `tools/` | `services/` |
| Save reviewed test or benchmark reports | `evidence/` | Raw temporary log folders |
| Update GitHub workflow rules | `docs/rules/github-rules.md` | Multiple duplicate rule files |

## Local-only files (do not commit)

The following items are ignored by [.gitignore](../.gitignore) and must stay local:

- Local environment files and secrets (`.env`, `.env.local`, `*.key`, `*.pem`, `secrets/`)
- Local reference archives (`docs/specifications/originals/`)
- Raw runtime logs and local app state (`*.jsonl`, `evidence/*/logs/`, local storage/uploads)
- Editor and environment directories (`.obsidian/`, `.vscode/`, `.idea/`, `.venv/`, `__pycache__/`)

## Historical files

See [migration results](migration/results.md) for the move checkpoint. The archived files in `docs/reference/dacn/` preserve original content. Use the active fixtures in `data/` for tests.
