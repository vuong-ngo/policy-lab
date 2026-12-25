use crate::error::AuthzError;
use crate::types::{AuthorizeRequest, AuthorizeResponse, ResourceRef};
use serde::Serialize;
use std::io::{self, Write};
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

static REQUEST_SEQUENCE: AtomicU64 = AtomicU64::new(1);

/// Structured JSON log event emitted for every authorization decision.
#[derive(Debug, Serialize)]
pub struct AuditEvent<'a> {
    pub event: &'static str,
    pub request_id: String,
    pub timestamp_unix_ms: u128,
    pub engine: &'static str,
    pub subject: &'a str,
    pub action: &'a str,
    pub resource: &'a ResourceRef,
    pub decision: &'a str,
    pub reason_code: &'a str,
    pub determining_policies: &'a [String],
    pub latency_ms: f64,
}

/// Build an [`AuditEvent`] directly from request inputs and the evaluation outcome
/// without constructing an intermediate dynamic JSON `Value` map.
pub fn build_audit_event<'a>(
    payload: &'a AuthorizeRequest,
    result: &'a Result<AuthorizeResponse, AuthzError>,
    elapsed: Duration,
) -> AuditEvent<'a> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let sequence = REQUEST_SEQUENCE.fetch_add(1, Ordering::Relaxed);

    let (decision, reason_code, determining_policies): (&str, &str, &[String]) = match result {
        Ok(value) => (
            value.decision.as_str(),
            value.reason_code.as_str(),
            value.determining_policies.as_slice(),
        ),
        Err(AuthzError::InvalidInput(_)) => ("error", "INVALID_INPUT", &[]),
        Err(AuthzError::EngineFailure) => ("error", "ENGINE_ERROR", &[]),
    };

    AuditEvent {
        event: "authorization",
        request_id: format!("cedar-{}-{sequence}", now.as_nanos()),
        timestamp_unix_ms: now.as_millis(),
        engine: "cedar",
        subject: payload.subject.as_str(),
        action: payload.action.as_str(),
        resource: &payload.resource,
        decision,
        reason_code,
        determining_policies,
        latency_ms: elapsed.as_secs_f64() * 1000.0,
    }
}

/// Emit a single-line JSON authorization audit record to stderr in a single write call.
pub fn record_authorization(
    payload: &AuthorizeRequest,
    result: &Result<AuthorizeResponse, AuthzError>,
    elapsed: Duration,
) {
    let event = build_audit_event(payload, result, elapsed);
    let mut buf = Vec::with_capacity(256);
    if serde_json::to_writer(&mut buf, &event).is_ok() {
        buf.push(b'\n');
        let mut stderr = io::stderr().lock();
        let _ = stderr.write_all(&buf);
    }
}
