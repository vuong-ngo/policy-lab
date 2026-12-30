"""External PEP client calling Policy Lab Decision API (POST /api/authorize)."""

from dataclasses import dataclass
import os
from typing import Optional

from fastapi import HTTPException, status
import httpx


@dataclass
class AuthzDecision:
    decision: str
    reason: str
    engine: str
    latency_ms: float
    end_to_end_ms: Optional[float] = None


class DecisionApiClient:
    """Thin HTTP client mirroring Moodle's auth_k6 course_access.php integration."""

    def __init__(self, base_url: Optional[str] = None, timeout: float = 15.0) -> None:
        self.base_url = (base_url or os.getenv("K6_API_URL", "http://decision-api:8000")).rstrip("/")
        self.client = httpx.Client(timeout=timeout)

    def authorize(
        self,
        *,
        bearer_token: str,
        action: str,
        resource_type: str,
        resource_id: str,
        engine: Optional[str] = None,
        purpose: str = "app",
    ) -> AuthzDecision:
        headers = {"Authorization": f"Bearer {bearer_token}"}
        payload: dict = {
            "action": action,
            "resource": {"type": resource_type, "id": resource_id},
            "purpose": purpose,
        }
        if engine:
            payload["engine"] = engine

        try:
            resp = self.client.post(f"{self.base_url}/api/authorize", json=payload, headers=headers)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "decision": "error",
                    "allow": False,
                    "reason_code": "ENGINE_UNAVAILABLE",
                    "detail": f"Unable to reach Decision API: {exc.__class__.__name__}",
                },
            ) from exc

        if resp.status_code == 401:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication rejected by Decision API.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        if resp.status_code >= 500 or resp.status_code != 200:
            detail_msg = f"Decision API returned HTTP {resp.status_code}"
            try:
                body = resp.json()
                if isinstance(body, dict) and body.get("detail"):
                    detail_msg = str(body["detail"])
            except Exception:
                pass
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "decision": "error",
                    "allow": False,
                    "reason_code": "ENGINE_UNAVAILABLE",
                    "detail": detail_msg,
                },
            )

        data = resp.json()
        decision = data.get("decision")
        if decision not in ("allow", "deny"):
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail={
                    "decision": "error",
                    "allow": False,
                    "reason_code": "ENGINE_UNAVAILABLE",
                    "detail": "Decision API returned an invalid decision payload.",
                },
            )

        return AuthzDecision(
            decision=decision,
            reason=str(data.get("reason", "")),
            engine=str(data.get("engine", engine or "opa")),
            latency_ms=float(data.get("latency_ms", 0.0)),
            end_to_end_ms=(
                float(data["end_to_end_ms"]) if data.get("end_to_end_ms") is not None else None
            ),
        )

    def get_active_engine(self) -> str:
        try:
            resp = self.client.get(f"{self.base_url}/lab/status", timeout=3.0)
            if resp.status_code == 200:
                eng = resp.json().get("engine")
                if isinstance(eng, str) and eng:
                    return eng
        except Exception:
            pass
        return os.getenv("DEFAULT_ENGINE", "opa").strip().lower() or "opa"


decision_client = DecisionApiClient()
