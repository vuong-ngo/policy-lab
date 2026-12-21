"""Validate Pull Request branch naming and Conventional Commit title rules."""
import os
import re
import sys
from typing import List

DEVELOP_BRANCH_RE = re.compile(
    r"^(docs|chore|feat|fix|test|refactor|ci|dependabot)/[a-z0-9][a-z0-9._/-]*$"
)
CONVENTIONAL_TITLE_RE = re.compile(
    r"^(feat|fix|docs|chore|refactor|test|ci|build|perf|merge)(\([a-z0-9._-]+\))?!?: .+"
)


def validate_pr(base_ref: str, head_ref: str, title: str) -> List[str]:
    errors: List[str] = []
    clean_title = title.strip()

    if base_ref == "main":
        if head_ref != "develop":
            errors.append(
                f"PRs targeting 'main' must come from 'develop' (got '{head_ref}'). "
                "See docs/rules/github-rules.md."
            )
    elif base_ref == "develop":
        if not DEVELOP_BRANCH_RE.match(head_ref):
            errors.append(
                f"Branch '{head_ref}' must match '<type>/<short-desc>' "
                "(allowed prefixes: docs, chore, feat, fix, test, refactor, ci)."
            )

    if not CONVENTIONAL_TITLE_RE.match(clean_title):
        errors.append(
            f"PR title '{clean_title}' must follow Conventional Commits: '<type>(<scope>): <summary>'."
        )

    return errors


def main() -> int:
    base_ref = os.environ.get("BASE_REF", "")
    head_ref = os.environ.get("HEAD_REF", "")
    title = os.environ.get("PR_TITLE", "")

    errors = validate_pr(base_ref, head_ref, title)
    if errors:
        for err in errors:
            print(f"::error::{err}")
        return 1

    print(f"[PASS] PR governance verified: {head_ref} -> {base_ref} | '{title.strip()}'")
    return 0


if __name__ == "__main__":
    sys.exit(main())
