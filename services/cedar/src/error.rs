use std::fmt;
use std::net::AddrParseError;
use std::path::PathBuf;

/// Errors raised while parsing or validating the shared lab domain fixture (`data.json`).
#[derive(Debug)]
pub enum DomainError {
    InvalidJson(String),
    ConflictingEnrolment {
        course_id: String,
    },
    InvalidMembership {
        course_id: String,
        role: &'static str,
    },
    Serialization(String),
}

impl fmt::Display for DomainError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidJson(err) => write!(f, "Invalid lab domain JSON: {err}"),
            Self::ConflictingEnrolment { course_id } => {
                write!(f, "Course {course_id} has conflicting enrolment records")
            }
            Self::InvalidMembership { course_id, role } => write!(
                f,
                "Course {course_id} has an unknown user or invalid {role} membership"
            ),
            Self::Serialization(err) => write!(f, "Failed to serialize Cedar entities: {err}"),
        }
    }
}

impl std::error::Error for DomainError {}

/// Errors raised while loading configuration, schema, policies, or initial entities.
#[derive(Debug)]
pub enum ConfigError {
    Io {
        path: PathBuf,
        source: std::io::Error,
    },
    InvalidSchema(String),
    InvalidPolicies(String),
    PolicyValidation(String),
    InvalidEntities(String),
    Domain(DomainError),
    InvalidBindAddr {
        addr: String,
        source: AddrParseError,
    },
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Io { path, source } => write!(f, "Failed to read {}: {source}", path.display()),
            Self::InvalidSchema(err) => write!(f, "Invalid Cedar schema: {err}"),
            Self::InvalidPolicies(err) => write!(f, "Invalid Cedar policies: {err}"),
            Self::PolicyValidation(err) => {
                write!(f, "Cedar policy validation failed against schema: {err}")
            }
            Self::InvalidEntities(err) => write!(f, "Invalid Cedar entities JSON: {err}"),
            Self::Domain(err) => write!(f, "{err}"),
            Self::InvalidBindAddr { addr, source } => {
                write!(f, "Invalid CEDAR_BIND_ADDR '{addr}': {source}")
            }
        }
    }
}

impl std::error::Error for ConfigError {}

impl From<DomainError> for ConfigError {
    fn from(value: DomainError) -> Self {
        Self::Domain(value)
    }
}

/// Errors raised while validating or evaluating an authorization request.
#[derive(Debug)]
pub enum AuthzError {
    InvalidInput(String),
    EngineFailure,
}

impl fmt::Display for AuthzError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidInput(detail) => write!(f, "Invalid input: {detail}"),
            Self::EngineFailure => write!(f, "Cedar did not return a reliable decision."),
        }
    }
}

impl std::error::Error for AuthzError {}
