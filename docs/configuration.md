# Local configuration

[Project home](../README.md) · [Architecture](architecture/README.md) · [Verification](../tools/README.md)

Run commands at the root of `policy-lab`. Static checks require Docker Compose, Make, and Python 3. The [Compose file](../docker-compose.yml) defines the network topology. The [environment template](../.env.example) lists local overrides. The [Makefile](../Makefile) exposes the common tasks.

## Check the repository

```bash
make check
docker compose config --services
docker compose --profile integration config --services
docker compose --profile apps config --services
```

These commands do not launch containers. They validate the Compose models, list selected services, and check JSON syntax. They do not prove that the policies, images, or applications work.

## Runtime prerequisites for later work

The remaining sections describe planned startup and integration checks. During [initialization](initialization.md), contributors can review the architecture, configuration, and request examples without starting containers or creating credentials. There is no complete runnable profile for all three authorization services yet.

### Prepare a local environment

1. Copy `.env.example` to `.env` if a local file does not already exist. Keep `.env` private.
2. Choose a fresh `KEYCLOAK_ADMIN_PASSWORD` and a lab-only admin username before starting Keycloak. The checked-in realm has no user passwords or client secret. Provision lab user credentials and configure the client secret in Keycloak. Supply the matching value to `KEYCLOAK_CLIENT_SECRET` in the local file. Setting this variable configures the Decision API only.
3. Select `DEFAULT_ENGINE` from `opa`, `cedar`, or `keycloak` for manual sample requests. The comparison runner selects all three explicitly.
4. Adjust host port variables when needed. Internal service URLs stay fixed. Pin `OPA_IMAGE` and `KEYCLOAK_IMAGE` to tested image digests before collecting performance evidence.

## Compose profiles

| Selection | Services | Current prerequisites |
|---|---|---|
| Default · `make up` | OPA and Keycloak | Docker images and a local admin password. Data mounts are configured. Authorization rules and permissions still need provisioning. |
| `make integration` | Default plus Cedar and Decision API | Add Dockerfiles and implementations under `services/cedar/` and `services/decision-api/`. Supply the policies and client configuration. |
| `make apps` | Integration plus Moodle and CTDT | Add the two sample builds under `apps/moodle/` and `apps/ctdt/`, including any required isolated storage. |

The integration and apps targets check for build files before startup. `make down` stops all profiles. Compose dependencies establish startup order. Confirm each service can answer a known request before running comparisons.

## Addresses

All published ports bind to the local loopback address. Container callers use service names. Host callers use `127.0.0.1` and the configured host port.

| Component | Port variable | Default host port | Container address |
|---|---|---:|---|
| Moodle | `MOODLE_PORT` | 8081 | `http://moodle:8000` |
| CTDT | `CTDT_PORT` | 8082 | `http://ctdt:8000` |
| Decision API | `DECISION_API_PORT` | 8000 | `http://decision-api:8000` |
| OPA | `OPA_PORT` | 8181 | `http://opa:8181` |
| Cedar | `CEDAR_PORT` | 8282 | `http://cedar:8000` |
| Keycloak | `KEYCLOAK_PORT` | 8080 | `http://keycloak:8080` |

## Sample requests

Once IF-01 is running, use these commands from the host with the default port. They exercise the shared API directly, without requiring either UI.

```bash
curl -sS -H 'Content-Type: application/json' --data-binary @apps/moodle/request.json http://127.0.0.1:8000/v1/decisions
curl -sS -H 'Content-Type: application/json' --data-binary @apps/ctdt/request.json http://127.0.0.1:8000/v1/decisions
```

The [Moodle example](../apps/moodle/request.json) corresponds to LM01. The [CTDT example](../apps/ctdt/request.json) corresponds to CT01. Both explicitly select OPA and expect `allow` in the baseline. The sample files omit expected answers. Use the [single case table](../data/cases.yaml) for acceptance testing.
