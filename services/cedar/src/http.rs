use crate::audit;
use crate::engine::CedarEngine;
use crate::error::AuthzError;
use crate::types::AuthorizeRequest;
use axum::{
    extract::{DefaultBodyLimit, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use serde::Serialize;
use std::sync::Arc;
use std::time::Instant;

/// Maximum JSON request payload accepted by `POST /v1/authorize` (16 KiB).
pub const MAX_BODY_LIMIT_BYTES: usize = 16 * 1024;

#[derive(Serialize)]
struct ErrorBody {
    error: &'static str,
    detail: String,
}

impl IntoResponse for AuthzError {
    fn into_response(self) -> Response {
        match self {
            Self::EngineFailure => (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(ErrorBody {
                    error: "ENGINE_ERROR",
                    detail: "Cedar did not return a reliable decision.".to_string(),
                }),
            )
                .into_response(),
            Self::InvalidInput(detail) => (
                StatusCode::UNPROCESSABLE_ENTITY,
                Json(ErrorBody {
                    error: "INVALID_INPUT",
                    detail,
                }),
            )
                .into_response(),
        }
    }
}

/// Construct the Axum HTTP router serving `GET /health` and `POST /v1/authorize`.
pub fn build_router(state: Arc<CedarEngine>) -> Router {
    Router::new()
        .route("/health", get(health_handler))
        .route("/v1/authorize", post(authorize_handler))
        .layer(DefaultBodyLimit::max(MAX_BODY_LIMIT_BYTES))
        .with_state(state)
}

async fn health_handler(State(engine): State<Arc<CedarEngine>>) -> impl IntoResponse {
    Json(engine.health().clone())
}

async fn authorize_handler(
    State(engine): State<Arc<CedarEngine>>,
    Json(mut payload): Json<AuthorizeRequest>,
) -> Result<impl IntoResponse, AuthzError> {
    let start = Instant::now();
    // Move dynamic entities out of payload to avoid cloning the JSON entity tree per request.
    let dynamic_entities = payload.entities.take();
    let result = engine.authorize_with_entities(
        &payload.subject,
        &payload.action,
        &payload.resource,
        dynamic_entities,
    );
    audit::record_authorization(&payload, &result, start.elapsed());
    result.map(Json)
}
