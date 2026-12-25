use crate::error::ConfigError;
use std::env;
use std::net::SocketAddr;
use std::path::{Path, PathBuf};

const DEFAULT_SCHEMA_REL_PATH: &str = "policies/cedar/schema.cedarschema";
const DEFAULT_POLICIES_REL_PATH: &str = "policies/cedar/policies.cedar";
const DEFAULT_DATA_REL_PATH: &str = "data/data.json";
const DEFAULT_BIND_ADDR: &str = "127.0.0.1:8182";

/// Error returned when unsupported command-line arguments are supplied.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CliUsageError;

impl std::fmt::Display for CliUsageError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "Usage: k6-cedar-service [--check]")
    }
}

impl std::error::Error for CliUsageError {}

/// Supported CLI execution modes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CliMode {
    Serve,
    Check,
}

impl CliMode {
    pub fn parse_args<I, S>(args: I) -> Result<Self, CliUsageError>
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        let collected: Vec<String> = args.into_iter().map(|s| s.as_ref().to_string()).collect();
        match collected.as_slice() {
            [] => Ok(Self::Serve),
            [flag] if flag == "--check" => Ok(Self::Check),
            _ => Err(CliUsageError),
        }
    }
}

/// Source used to initialize default Cedar entities at startup.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum EntitySource {
    LabDomain(PathBuf),
    RawEntities(PathBuf),
}

/// Runtime service configuration resolved from environment variables.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ServiceConfig {
    pub schema_path: PathBuf,
    pub policies_path: PathBuf,
    pub entity_source: EntitySource,
    pub bind_addr: String,
}

impl ServiceConfig {
    pub fn from_env() -> Self {
        let schema_path = configured_path("CEDAR_SCHEMA_PATH", DEFAULT_SCHEMA_REL_PATH);
        let policies_path = configured_path("CEDAR_POLICIES_PATH", DEFAULT_POLICIES_REL_PATH);
        let entity_source = match env::var_os("CEDAR_ENTITIES_PATH") {
            Some(raw_path) => EntitySource::RawEntities(PathBuf::from(raw_path)),
            None => {
                EntitySource::LabDomain(configured_path("CEDAR_DATA_PATH", DEFAULT_DATA_REL_PATH))
            }
        };
        let bind_addr =
            env::var("CEDAR_BIND_ADDR").unwrap_or_else(|_| DEFAULT_BIND_ADDR.to_string());

        Self {
            schema_path,
            policies_path,
            entity_source,
            bind_addr,
        }
    }

    pub fn parse_bind_addr(&self) -> Result<SocketAddr, ConfigError> {
        self.bind_addr
            .parse()
            .map_err(|source| ConfigError::InvalidBindAddr {
                addr: self.bind_addr.clone(),
                source,
            })
    }
}

fn configured_path(var_name: &str, repo_rel_default: &str) -> PathBuf {
    env::var_os(var_name)
        .map(PathBuf::from)
        .unwrap_or_else(|| repo_root().join(repo_rel_default))
}

pub fn repo_root() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../..")
}
