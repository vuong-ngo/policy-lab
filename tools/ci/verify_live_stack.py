"""Verify live Policy Lab HTTP endpoints and custom Keycloak SSO login theme."""
import base64
import hashlib
import json
import os
import re
import sys
import urllib.parse
import urllib.request


def fetch(url: str, accept_language: str = "vi"):
    req = urllib.request.Request(url, headers={"Accept-Language": accept_language})
    with urllib.request.urlopen(req, timeout=15) as resp:
        return resp.status, resp.geturl(), resp.read().decode("utf-8", errors="replace")


def check_health(api_url: str, cedar_url: str, ctdt_url: str) -> None:
    status, _, body = fetch(f"{api_url}/health")
    assert status == 200, f"Decision API /health returned HTTP {status}"
    payload = json.loads(body)
    assert payload.get("status") == "ok" and payload.get("db") is True, payload
    print(f"[PASS] Decision API /health: {payload}")

    status, _, body = fetch(f"{cedar_url}/health")
    assert status == 200, f"Cedar /health returned HTTP {status}"
    cedar = json.loads(body)
    assert cedar.get("status") == "ok" and cedar.get("engine") == "cedar", cedar
    print(f"[PASS] Cedar /health: {cedar}")

    if ctdt_url:
        for path in ("/", "/env-config.js", "/health"):
            st, _, _ = fetch(f"{ctdt_url}{path}")
            assert st == 200, f"CTDT {path} returned HTTP {st}"
        print(f"[PASS] CTDT frontend endpoints (/, /env-config.js, /health): HTTP 200")


def check_sso_theme(keycloak_url: str, ctdt_port: str, moodle_port: str) -> None:
    challenge = (
        base64.urlsafe_b64encode(hashlib.sha256(b"policy-lab-ci-pkce-verifier").digest())
        .rstrip(b"=")
        .decode("ascii")
    )
    auth_base = f"{keycloak_url}/realms/k6-lab/protocol/openid-connect/auth"

    cases = [
        (
            "CTDT SSO (vi)",
            {
                "client_id": "k6-demo-app",
                "redirect_uri": f"http://localhost:{ctdt_port}/",
                "response_type": "code",
                "scope": "openid",
                "code_challenge_method": "S256",
                "code_challenge": challenge,
            },
            ['data-client="ctdt"', "k6-sso-shell", "portal.css"],
        ),
        (
            "Moodle SSO (vi)",
            {
                "client_id": "k6-moodle",
                "redirect_uri": f"http://localhost:{moodle_port}/auth/k6/callback.php",
                "response_type": "code",
                "scope": "openid",
                "ui_locales": "vi",
                "code_challenge_method": "S256",
                "code_challenge": challenge,
            },
            ['data-client="moodle"', "k6-sso-shell", "portal.css"],
        ),
        (
            "Moodle SSO (en)",
            {
                "client_id": "k6-moodle",
                "redirect_uri": f"http://localhost:{moodle_port}/auth/k6/callback.php",
                "response_type": "code",
                "scope": "openid",
                "ui_locales": "en",
                "code_challenge_method": "S256",
                "code_challenge": challenge,
            },
            ['data-client="moodle"', "Moodle Learning Portal", "portal.css"],
        ),
    ]

    css_url = None
    for label, params, needles in cases:
        url = f"{auth_base}?{urllib.parse.urlencode(params)}"
        status, final_url, html = fetch(url)
        assert status == 200, f"{label}: HTTP {status}"
        assert "/protocol/openid-connect/" in final_url or "/login-actions/" in final_url, (
            f"{label}: unexpected redirect to {final_url}"
        )
        assert "FreeMarker" not in html and "Unexpected error" not in html, (
            f"{label}: FreeMarker rendering error"
        )
        for needle in needles:
            assert needle in html, f"{label}: missing '{needle}'"
        body_match = re.search(r"<body.*?>(.*)</body>", html, re.S)
        visible = re.sub(r"<[^>]+>", " ", body_match.group(1) if body_match else "")
        assert "keycloak" not in visible.lower(), f"{label}: visible body leaks 'keycloak'"
        match = re.search(r'href="([^"]*portal\.css[^"]*)"', html)
        assert match, f"{label}: portal.css link missing"
        css_url = f"{keycloak_url}{match.group(1)}"
        print(f"[PASS] {label}: HTTP 200, custom theme verified")

    assert css_url is not None
    css_status, _, css_body = fetch(css_url)
    assert css_status == 200 and 'data-client="moodle"' in css_body, "portal.css check failed"
    print(f"[PASS] Keycloak theme stylesheet: HTTP {css_status} ({len(css_body)} bytes)")


def main() -> int:
    api_url = os.getenv("API_URL", "http://127.0.0.1:8000").rstrip("/")
    cedar_url = os.getenv("CEDAR_URL", "http://127.0.0.1:8282").rstrip("/")
    keycloak_url = os.getenv("KEYCLOAK_PUBLIC_URL", "http://127.0.0.1:8080").rstrip("/")
    ctdt_url = os.getenv("CTDT_URL", "http://127.0.0.1:8082").rstrip("/")
    ctdt_port = os.getenv("CTDT_PORT", "8082")
    moodle_port = os.getenv("MOODLE_PORT", "8081")

    check_health(api_url, cedar_url, ctdt_url)
    check_sso_theme(keycloak_url, ctdt_port, moodle_port)
    print("All live stack checks passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
