"""Audit the immutable DACN import and move checkpoints in a full local clone."""
import csv
import hashlib
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "24bce603a3a4c957785af023001623758f37ef9a"
IMPORT = "090d180889f119904b36a2ea2a4953b03362c090"
MOVED = "bb381a8a5a981b94a84d0c1f1e09cf740d3b05bd"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)


def tree(revision):
    files = {}
    for entry in git("ls-tree", "-rz", revision).split(b"\0"):
        if entry:
            header, path = entry.decode().split("\t", 1)
            mode, kind, oid = header.split()
            files[path] = (mode, oid)
    return files


def verify():
    for parent, child in [(SOURCE, IMPORT), (IMPORT, MOVED), (MOVED, "HEAD")]:
        git("merge-base", "--is-ancestor", parent, child)
    source, imported, moved = map(tree, (SOURCE, IMPORT, MOVED))
    with (ROOT / "docs/migration/path-mapping.csv").open(newline="") as f:
        inventory = list(csv.DictReader(f))
    if len(inventory) != 135 or set(source) != {r["source"] for r in inventory}:
        raise SystemExit("Inventory and source paths differ")
    expected = imported.copy()
    for row in inventory:
        name = row["source"]
        mode, oid = source[name]
        data = git("cat-file", "blob", oid)
        if (mode, len(data), hashlib.sha256(data).hexdigest()) != (
                row["git_mode"], int(row["bytes"]), row["sha256"]):
            raise SystemExit(f"Inventory mismatch at {name}")
        old = "legacy/dacn/" + name
        if imported.get(old) != source[name]:
            raise SystemExit(f"Import mismatch at {old}")
        dest = row["proposed_path"]
        if row["action"] == "local-only" and not dest:
            continue
        if not dest or dest in expected:
            raise SystemExit(f"Invalid destination for {name}")
        expected[dest] = expected.pop(old)
    if expected != moved:
        raise SystemExit("Unexpected file, content or mode change during moves")
    print("Verified DACN ancestry and 135 source files through the move checkpoint.")


if __name__ == "__main__":
    verify()
