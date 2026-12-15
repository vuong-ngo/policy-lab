# Verify the DACN source inventory

This document preserves the planning baseline. See [migration results](results.md) to verify the completed move and subsequent configuration changes.

[Migration plan](migration-plan.md) · [Inventory](path-mapping.csv) · [Security guide](../../SECURITY.md)

## Baseline

The source is DACN main at `24bce603a3a4c957785af023001623758f37ef9a`. The 135 tracked files total 533,162 bytes. The local path-only preview moves 107 files and leaves 28 paths unchanged. All original filenames, bytes and Git modes match the source. One launcher has mode 100755 and the other 134 files have mode 100644. These counts describe the source preview before exclusions or conflict resolution.

| Action | Files | Meaning |
|---|---:|---|
| `move` | 107 | Candidate for an unchanged move after history review |
| `retain-license` | 1 | Retain the DACN license separately |
| `reference` | 15 | Review as archived material, outside the active data and report paths |
| `review-template` | 1 | Inspect the Moodle template before any publication |
| `review` | 7 | Check embedded defaults privately before moving source or tests |
| `local-only` | 4 | No publishable path for the original artifact |

The 107 proposed moves and 107 changed candidate paths are separate counts. Use the two path columns to see which specific rows differ. A local-only row has no destination. An inventory is a review record and must never be used as an automatic staging list.

## Reproduce the source check

Run from the Policy Lab root with Python 3 and a sibling DACN clone containing the pinned commit. This reads Git objects directly and does not check out or print their contents. The check stops on a missing file, changed digest, unexpected file mode, duplicate path or unassigned reviewer.

```bash
python3 - <<'PY'
import csv
import hashlib
from collections import Counter
from pathlib import Path
import subprocess

rev = "24bce603a3a4c957785af023001623758f37ef9a"

def git(*args):
    return subprocess.check_output(["git", "--no-optional-locks", "-C", "../DACN", *args])

def require(ok, message):
    if not ok:
        raise SystemExit(message)

tree = {}
for item in git("ls-tree", "-rz", rev).decode().rstrip("\0").split("\0"):
    meta, path = item.split("\t", 1)
    mode, kind, oid = meta.split()
    require(kind == "blob", path)
    tree[path] = (mode, oid)
with open("docs/migration/path-mapping.csv", encoding="utf-8", newline="") as f:
    rows = list(csv.DictReader(f))
require(len(rows) == len(tree) == 135, "Wrong file count")
require({r["source"] for r in rows} == set(tree), "Source inventory mismatch")
for field in ("candidate_path", "proposed_path"):
    paths = [r[field] for r in rows if r[field]]
    require(len(paths) == len(set(paths)), "Duplicate " + field)
    for p in paths:
        require(not Path(p).is_absolute() and ".." not in Path(p).parts, p)
for r in rows:
    name = r["source"]
    mode, oid = tree[name]
    data = git("cat-file", "blob", oid)
    require(mode == r["git_mode"] and len(data) == int(r["bytes"]), name)
    require(hashlib.sha256(data).hexdigest() == r["sha256"], name)
    require({r["owner"], r["reviewer"]} == {"My", "Vuong"}, name)
    require(bool(r["proposed_path"]) == (r["action"] != "local-only"), name)
    for key in ("candidate_path", "proposed_path"):
        require(not r[key] or Path(r[key]).name == Path(name).name, name)
require(Counter(r["collision"] for r in rows) == {"baseline": 1, "scaffold": 9, "none": 125}, "Overlap count")
require(Counter(r["action"] for r in rows) == {
    "move": 107, "retain-license": 1, "reference": 15,
    "review-template": 1, "review": 7, "local-only": 4
}, "Action counts")
print("Verified", len(rows), "source files and", sum(int(r["bytes"]) for r in rows), "bytes")
PY
```

## Later import and file moves

For an unchanged, privately approved import, run these checks immediately after importing and before relocating files. All checks must succeed. If history was rewritten, use the reviewed replacement revision and a new inventory.

```bash
src=24bce603a3a4c957785af023001623758f37ef9a
git merge-base --is-ancestor "$src" HEAD &&
git merge-base --is-ancestor 84ef54a11fda071f2493bf0e7747890d1782a2bf HEAD &&
git diff --exit-code --no-ext-diff --quiet "$src^{tree}" HEAD:legacy/dacn
```

For each move PR, compare the staged destination blob and Git mode to the original source. The following example checks one frontend file after it has been staged.

```bash
src=24bce603a3a4c957785af023001623758f37ef9a
dst=apps/ctdt/src/App.jsx
old=$(git rev-parse --verify "$src:fe/src/App.jsx") &&
new=$(git rev-parse --verify ":$dst") &&
test "$old" = "$new" &&
test "$(git ls-tree "$src" -- fe/src/App.jsx | cut -d' ' -f1)" = "$(git ls-files --stage -- "$dst" | cut -d' ' -f1)"
```

A matching Git blob establishes byte identity. Repeat for every moved path and verify that the source path was removed from the import prefix. Account for deferred files separately. Python imports, Docker build paths and relative paths in the Rust and Moodle tests may still require a later integration PR. Passing these checks makes no claim about runtime authorization outcomes.
