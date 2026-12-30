FROM python:3.12-slim AS base
WORKDIR /app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=/app:/app/services/decision-api
COPY services/decision-api/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY services/decision-api/app/ services/decision-api/app/
COPY services/keycloak/ services/keycloak/

FROM base AS verification
ENV PYTHONPATH=/app:/app/services/decision-api:/app/apps/ctdt/backend
COPY services/decision-api/requirements-verification.txt ./
RUN pip install --no-cache-dir -r requirements-verification.txt
COPY pytest.ini ./
COPY services/decision-api/tests/ services/decision-api/tests/
COPY services/postgres/ services/postgres/
COPY tools/runner/ tools/runner/
COPY apps/ctdt/src/ apps/ctdt/src/
COPY apps/ctdt/backend/ apps/ctdt/backend/

FROM base AS runtime
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
