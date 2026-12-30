"""Check that the CTDT web gateway, /env-config.js, and standalone backend /health are reachable."""

import json
import sys
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import ProxyHandler, build_opener


def main(base_url: str) -> None:
    url = base_url.rstrip("/")
    parts = urlsplit(url)
    if (
        parts.scheme not in ("http", "https")
        or not parts.hostname
        or parts.path
        or parts.query
        or parts.fragment
    ):
        raise SystemExit("CTDT URL must be a root HTTP or HTTPS URL.")

    opener = build_opener(ProxyHandler({}))
    for path, needle in (("/", "root"), ("/env-config.js", "window.__APP_CONFIG__")):
        endpoint = url + path
        try:
            with opener.open(endpoint, timeout=12) as response:
                body = response.read(512 * 1024).decode("utf-8", errors="replace")
                if response.status != 200:
                    raise SystemExit(f"CTDT {path} returned HTTP {response.status}.")
                if needle not in body:
                    raise SystemExit(f"CTDT {path} response missing expected marker '{needle}'.")
        except (URLError, TimeoutError) as error:
            raise SystemExit(f"CTDT HTTP check failed at {endpoint}: {error}") from error

    health_url = url + "/health"
    try:
        with opener.open(health_url, timeout=12) as response:
            payload = json.loads(response.read(64 * 1024).decode("utf-8", errors="replace"))
            if response.status != 200 or payload.get("db") is not True:
                raise SystemExit(f"CTDT /health not ready: HTTP {response.status} {payload}")
    except (URLError, TimeoutError, ValueError) as error:
        raise SystemExit(f"CTDT /health check failed at {health_url}: {error}") from error

    print(f"PASS: CTDT frontend, /env-config.js and backend /health are reachable at {url}.")


if __name__ == "__main__":
    main(sys.argv[1])
