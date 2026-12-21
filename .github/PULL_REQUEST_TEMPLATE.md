## Purpose

<!-- Briefly explain what this PR changes and link the related issue, e.g. Closes #12 -->

## Changed paths

-

## Checks run

- [ ] `make check`
- [ ] `make test-api`
- [ ] `make run-cases` / `make extended` / `make e2e` (if runtime behavior changed)
- [ ] `python3 tools/ci/verify_live_stack.py` (if HTTP/UI/Keycloak theme changed)

## Security & hygiene checklist

- [ ] No `.env`, `.runtime/`, passwords, client secrets, tokens, or `*.jsonl` audit logs included ([SECURITY.md](SECURITY.md))
- [ ] No real school domains or real user data introduced (NFR-01)
- [ ] Branch name follows `<type>/<short-desc>` and targets `develop` (or `develop` -> `main` for release)

## Open questions / remaining gaps

- None
