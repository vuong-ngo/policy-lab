"""Run syllabus workflow cases across all three live engines (OPA, Cedar, Keycloak).

Sets each syllabus's status in PostgreSQL before evaluating the case, calls POST /authorize
for every engine, prints a comparison table, and always restores all touched syllabi to 'draft'.
"""
import argparse
import os
import sys

import httpx
import psycopg
import yaml
from tabulate import tabulate


def _normalize_dsn(raw_url: str) -> str:
    if raw_url.startswith("postgresql+psycopg://"):
        return "postgresql://" + raw_url[len("postgresql+psycopg://"):]
    return raw_url


def _set_syllabus_status(conn: psycopg.Connection, syllabus_id: str, status: str) -> None:
    with conn.cursor() as cur:
        cur.execute("UPDATE syllabus SET status = %s WHERE id = %s", (status, syllabus_id))
    conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="Run syllabus workflow cases on live engines")
    parser.add_argument("--api-url", default=os.getenv("API_URL", "http://localhost:8000"))
    parser.add_argument(
        "--cases-file", default=os.getenv("WORKFLOW_CASES_FILE", "/app/data/cases_workflow.yaml")
    )
    parser.add_argument("--engines", default="opa,cedar,keycloak")
    args = parser.parse_args()

    cases_file = args.cases_file
    if not os.path.exists(cases_file) and os.path.exists("data/cases_workflow.yaml"):
        cases_file = "data/cases_workflow.yaml"

    with open(cases_file, "r", encoding="utf-8") as f:
        cases = list((yaml.safe_load(f) or {}).get("cases", []))

    engines = [e.strip() for e in args.engines.split(",") if e.strip()]
    dsn = _normalize_dsn(os.getenv("DATABASE_URL", ""))
    if not dsn:
        print("DATABASE_URL is required to set syllabus status between workflow cases.", file=sys.stderr)
        sys.exit(1)

    touched_syllabi = sorted({c["resource"]["id"] for c in cases if c["resource"]["type"] == "syllabus"})
    client = httpx.Client(timeout=50.0)

    table_data = []
    headers = ["CaseID", "Status", "Subject", "Action", "Resource", "Expected"] + [
        e.upper() for e in engines
    ] + ["Result"]
    total_matched = 0

    with psycopg.connect(dsn) as conn:
        try:
            for c in cases:
                res = c["resource"]
                _set_syllabus_status(conn, res["id"], c["status"])

                row = [
                    c["id"],
                    c["status"],
                    c["subject"],
                    c["action"],
                    f"{res['type']}:{res['id']}",
                    c["expected"],
                ]
                case_matched = True

                for engine in engines:
                    payload = {
                        "subject": c["subject"],
                        "action": c["action"],
                        "resource": {"type": res["type"], "id": res["id"]},
                        "engine": engine,
                    }
                    try:
                        resp = client.post(f"{args.api_url}/authorize", json=payload)
                        dec = (
                            resp.json().get("decision", "error")
                            if resp.status_code == 200
                            else f"err_{resp.status_code}"
                        )
                    except Exception:
                        dec = "conn_err"

                    row.append(dec)
                    if dec != c["expected"]:
                        case_matched = False

                if case_matched:
                    total_matched += 1
                row.append("PASS" if case_matched else "MISMATCH")
                table_data.append(row)
        finally:
            for sid in touched_syllabi:
                _set_syllabus_status(conn, sid, "draft")

    print(tabulate(table_data, headers=headers, tablefmt="grid"))
    print(f"\nWorkflow cases matched across all {len(engines)} engines: {total_matched}/{len(cases)}")
    print(f"Restored syllabi to 'draft': {', '.join(touched_syllabi)}")

    if total_matched != len(cases):
        sys.exit(1)


if __name__ == "__main__":
    main()
