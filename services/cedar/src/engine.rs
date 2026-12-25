use crate::config::{EntitySource, ServiceConfig};
use crate::domain;
use crate::error::{AuthzError, ConfigError};
use crate::policy::{PolicyCatalog, REASON_DENY_UNKNOWN_RESOURCE, REASON_DENY_UNKNOWN_SUBJECT};
use crate::types::{
    AuthorizeRequest, AuthorizeResponse, HealthResponse, ResourceRef, ValidatedInput,
};
use cedar_policy::{
    Authorizer, Context, Decision, Entities, EntityUid, PolicySet, Request, Schema, ValidationMode,
    Validator,
};
use serde_json::Value;
use std::fs;
use std::path::Path;
use std::str::FromStr;
use std::time::Instant;

enum ActiveEntities<'a> {
    Default(&'a Entities),
    Dynamic(Entities),
}

impl ActiveEntities<'_> {
    fn as_ref(&self) -> &Entities {
        match self {
            Self::Default(entities) => entities,
            Self::Dynamic(entities) => entities,
        }
    }
}

/// Thread-safe Cedar authorization engine holding validated schema, policies, and default entities.
pub struct CedarEngine {
    authorizer: Authorizer,
    schema: Schema,
    policies: PolicySet,
    policy_catalog: PolicyCatalog,
    default_entities: Entities,
    health: HealthResponse,
}

impl CedarEngine {
    /// Load and validate `CedarEngine` from a resolved [`ServiceConfig`].
    pub fn from_config(config: &ServiceConfig) -> Result<Self, ConfigError> {
        match &config.entity_source {
            EntitySource::RawEntities(path) => {
                Self::from_files(&config.schema_path, &config.policies_path, path, true)
            }
            EntitySource::LabDomain(path) => {
                Self::from_files(&config.schema_path, &config.policies_path, path, false)
            }
        }
    }

    /// Load and validate `CedarEngine` from filesystem paths.
    pub fn from_files(
        schema_path: &Path,
        policies_path: &Path,
        source_path: &Path,
        raw_entities: bool,
    ) -> Result<Self, ConfigError> {
        let schema_src = read_file(schema_path)?;
        let policies_src = read_file(policies_path)?;
        let entity_source = read_file(source_path)?;

        if raw_entities {
            Self::from_sources(&schema_src, &policies_src, &entity_source)
        } else {
            let entities_val = domain::entities_value(&entity_source)?;
            Self::from_parsed_entities(&schema_src, &policies_src, |schema| {
                Entities::from_json_value(entities_val, Some(schema))
                    .map_err(|e| ConfigError::InvalidEntities(e.to_string()))
            })
        }
    }

    /// Load and validate `CedarEngine` from in-memory schema, policy, and raw Cedar entity strings.
    pub fn from_sources(
        schema_src: &str,
        policies_src: &str,
        entities_src: &str,
    ) -> Result<Self, ConfigError> {
        Self::from_parsed_entities(schema_src, policies_src, |schema| {
            Entities::from_json_str(entities_src, Some(schema))
                .map_err(|e| ConfigError::InvalidEntities(e.to_string()))
        })
    }

    fn from_parsed_entities<F>(
        schema_src: &str,
        policies_src: &str,
        parse_entities: F,
    ) -> Result<Self, ConfigError>
    where
        F: FnOnce(&Schema) -> Result<Entities, ConfigError>,
    {
        let (schema, _warnings) = Schema::from_cedarschema_str(schema_src)
            .map_err(|e| ConfigError::InvalidSchema(e.to_string()))?;

        let policies = PolicySet::from_str(policies_src)
            .map_err(|e| ConfigError::InvalidPolicies(e.to_string()))?;

        let validator = Validator::new(schema.clone());
        let validation = validator.validate(&policies, ValidationMode::Strict);
        if !validation.validation_passed() {
            let errs: Vec<String> = validation
                .validation_errors()
                .map(|e| e.to_string())
                .collect();
            return Err(ConfigError::PolicyValidation(errs.join("; ")));
        }

        let default_entities = parse_entities(&schema)?;
        let policy_catalog = PolicyCatalog::from_policy_set(&policies);
        let health = HealthResponse {
            status: "ok",
            engine: "cedar",
            cedar_lang_version: cedar_policy::get_lang_version().to_string(),
            policies_count: policy_catalog.count(),
            entities_count: default_entities.iter().count(),
        };

        Ok(Self {
            authorizer: Authorizer::new(),
            schema,
            policies,
            policy_catalog,
            default_entities,
            health,
        })
    }

    /// Returns cached engine health and loaded artifact counts.
    pub fn health(&self) -> &HealthResponse {
        &self.health
    }

    /// Evaluate an authorization request by reference (clones dynamic `entities` only if supplied).
    pub fn authorize(&self, req: &AuthorizeRequest) -> Result<AuthorizeResponse, AuthzError> {
        self.authorize_with_entities(
            &req.subject,
            &req.action,
            &req.resource,
            req.entities.clone(),
        )
    }

    /// Evaluate an authorization request taking ownership of optional dynamic `entities`
    /// to avoid deep-cloning the JSON entity tree on the HTTP hot path.
    pub fn authorize_with_entities(
        &self,
        subject: &str,
        action: &str,
        resource: &ResourceRef,
        dynamic_entities: Option<Value>,
    ) -> Result<AuthorizeResponse, AuthzError> {
        let validated = ValidatedInput::parse(subject, action, resource)?;
        let principal_uid = validated.principal_uid();
        let action_uid = validated.action_uid();
        let resource_uid = validated.resource_uid();

        let active_entities = self.resolve_entities(dynamic_entities)?;
        let entities_ref = active_entities.as_ref();

        // The lab only authorizes known users and resources, even with permissive policies.
        if let Some(reason_code) = check_known_entities(entities_ref, &principal_uid, &resource_uid)
        {
            return Ok(deny_response(reason_code));
        }

        let cedar_request = Request::new(
            principal_uid,
            action_uid,
            resource_uid,
            Context::empty(),
            Some(&self.schema),
        )
        .map_err(|e| AuthzError::InvalidInput(format!("invalid Cedar request: {e}")))?;

        let started = Instant::now();
        let response = self
            .authorizer
            .is_authorized(&cedar_request, &self.policies, entities_ref);
        let elapsed_ms = started.elapsed().as_secs_f64() * 1000.0;

        // Cedar can skip an errored policy. Treat even an apparent allow as an engine failure.
        if response.diagnostics().errors().next().is_some() {
            return Err(AuthzError::EngineFailure);
        }

        let allow = response.decision() == Decision::Allow;
        let (determining_policies, reason_code) =
            self.policy_catalog.resolve_outcome(&response, allow);

        Ok(AuthorizeResponse {
            allow,
            decision: if allow { "allow" } else { "deny" }.to_string(),
            reason_code: reason_code.to_string(),
            determining_policies,
            engine_latency_ms: round_millis(elapsed_ms),
        })
    }

    fn resolve_entities(
        &self,
        dynamic_entities: Option<Value>,
    ) -> Result<ActiveEntities<'_>, AuthzError> {
        match dynamic_entities {
            Some(raw_entities) => {
                let parsed =
                    Entities::from_json_value(raw_entities, Some(&self.schema)).map_err(|e| {
                        AuthzError::InvalidInput(format!("invalid Cedar entities: {e}"))
                    })?;
                Ok(ActiveEntities::Dynamic(parsed))
            }
            None => Ok(ActiveEntities::Default(&self.default_entities)),
        }
    }
}

fn read_file(path: &Path) -> Result<String, ConfigError> {
    fs::read_to_string(path).map_err(|source| ConfigError::Io {
        path: path.to_path_buf(),
        source,
    })
}

fn check_known_entities(
    entities: &Entities,
    principal_uid: &EntityUid,
    resource_uid: &EntityUid,
) -> Option<&'static str> {
    if entities.get(principal_uid).is_none() {
        Some(REASON_DENY_UNKNOWN_SUBJECT)
    } else if entities.get(resource_uid).is_none() {
        Some(REASON_DENY_UNKNOWN_RESOURCE)
    } else {
        None
    }
}

fn deny_response(reason_code: &'static str) -> AuthorizeResponse {
    AuthorizeResponse {
        allow: false,
        decision: "deny".to_string(),
        reason_code: reason_code.to_string(),
        determining_policies: Vec::new(),
        engine_latency_ms: 0.0,
    }
}

fn round_millis(elapsed_ms: f64) -> f64 {
    (elapsed_ms * 1000.0).round() / 1000.0
}
