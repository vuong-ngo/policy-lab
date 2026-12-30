# Policy Lab

Policy Lab compares OPA, Cedar and Keycloak decisions for syllabus management in CTDT and course access in Moodle. Both clients use the [Decision API](services/decision-api/README.md). PostgreSQL supplies application data. [Policies](policies/README.md) and [test cases](data/cases.yaml) live in separate directories.

The local migration preserves the original DACN history. See the [migration results](docs/migration/results.md) for file checks, publication risks and outstanding runtime tests. The original history contains credentials and raw audit data. Keep local copies private and review exposure before publishing.

## Start locally

From the repository root, use Python 3, Make, Bash and Docker Compose with support for `!override`. The first command works without a Docker daemon. Startup requires Docker and access to the build dependencies.

```bash
make check
make init
make integration
make run-cases
```

Use `make ctdt` for [CTDT](apps/ctdt/README.md) only, `make moodle` for [Moodle](apps/moodle/README.md) only, or `make apps` to start both. Use `make down` to stop core, CTDT and Moodle stacks and retain volumes. Open [Grafana](services/grafana/README.md) at `http://localhost:3000` to view decision logs and latency dashboards. See [configuration](docs/configuration.md) for ports, credentials and sample requests.

## Work on the project

- [Architecture](docs/architecture/README.md) and [directory guide](docs/project-structure.md)
- [Requirements](docs/srs-policy-lab.md), [initialization checklist](docs/initialization.md) and [shared data](data/README.md)
- [Verification and benchmarks](tools/README.md), [CI/CD pipeline](docs/ci-cd.md) and [source inventory](docs/migration/path-mapping.csv)
- [Contribution guide](CONTRIBUTING.md), [GitHub rules](docs/rules/github-rules.md) and [security](SECURITY.md)
- [Policy Lab license](LICENSE) and [original DACN license](docs/licenses/DACN/LICENSE)
