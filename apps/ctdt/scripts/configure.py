"""Generate private credentials and local .env for the standalone CTDT Compose stack."""
import os
from pathlib import Path
import secrets

base = Path(__file__).resolve().parents[1]
target = base / ".env"


def configure():
    if target.exists():
        raise SystemExit("Existing .env preserved; edit it manually if needed.")
    passwords = {
        "POSTGRES_PASSWORD": secrets.token_hex(24),
    }
    lines = (base / ".env.example").read_text(encoding="utf-8").splitlines()
    fd = os.open(target, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as stream:
        for line in lines:
            key = line.partition("=")[0]
            stream.write((f"{key}={passwords[key]}" if key in passwords else line) + "\n")
    print("Created private apps/ctdt/.env; credentials are not printed.")


if __name__ == "__main__":
    configure()
