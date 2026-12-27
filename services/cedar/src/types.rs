use crate::error::AuthzError;
use cedar_policy::{EntityId, EntityTypeName, EntityUid};
use serde::{Deserialize, Serialize};
use std::str::FromStr;
use std::sync::OnceLock;

/// Reference to a protected domain resource in an authorization request.
#[derive(Debug, Clone, Deserialize, Serialize, PartialEq, Eq)]
pub struct ResourceRef {
    #[serde(rename = "type")]
    pub resource_type: String,
    pub id: String,
}

/// Payload accepted by `POST /v1/authorize`.
#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct AuthorizeRequest {
    pub subject: String,
    pub action: String,
    pub resource: ResourceRef,
    #[serde(default)]
    pub entities: Option<serde_json::Value>,
}

/// Response returned by `POST /v1/authorize`.
#[derive(Debug, Clone, Deserialize, Serialize, PartialEq)]
pub struct AuthorizeResponse {
    pub allow: bool,
    pub decision: String,
    pub reason_code: String,
    pub determining_policies: Vec<String>,
    pub engine_latency_ms: f64,
}

/// Response returned by `GET /health` and `--check`.
#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct HealthResponse {
    pub status: &'static str,
    pub engine: &'static str,
    pub cedar_lang_version: String,
    pub policies_count: usize,
    pub entities_count: usize,
}

/// Supported actions in the Cedar authorization schema.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ActionKind {
    View,
    Edit,
    Submit,
    Approve,
    Reject,
    Revise,
}

impl ActionKind {
    pub fn parse(raw: &str) -> Result<Self, AuthzError> {
        match raw {
            "view" => Ok(Self::View),
            "edit" => Ok(Self::Edit),
            "submit" => Ok(Self::Submit),
            "approve" => Ok(Self::Approve),
            "reject" => Ok(Self::Reject),
            "revise" => Ok(Self::Revise),
            other => Err(AuthzError::InvalidInput(format!(
                "unsupported action '{other}'; expected one of 'view', 'edit', 'submit', 'approve', 'reject', 'revise'"
            ))),
        }
    }

    /// Returns a cached `Action::"..."` UID to avoid per-request parsing and allocations.
    pub fn entity_uid(self) -> &'static EntityUid {
        static VIEW_UID: OnceLock<EntityUid> = OnceLock::new();
        static EDIT_UID: OnceLock<EntityUid> = OnceLock::new();
        static SUBMIT_UID: OnceLock<EntityUid> = OnceLock::new();
        static APPROVE_UID: OnceLock<EntityUid> = OnceLock::new();
        static REJECT_UID: OnceLock<EntityUid> = OnceLock::new();
        static REVISE_UID: OnceLock<EntityUid> = OnceLock::new();

        match self {
            Self::View => VIEW_UID.get_or_init(|| {
                EntityUid::from_type_name_and_id(
                    action_entity_type().clone(),
                    EntityId::new("view"),
                )
            }),
            Self::Edit => EDIT_UID.get_or_init(|| {
                EntityUid::from_type_name_and_id(
                    action_entity_type().clone(),
                    EntityId::new("edit"),
                )
            }),
            Self::Submit => SUBMIT_UID.get_or_init(|| {
                EntityUid::from_type_name_and_id(
                    action_entity_type().clone(),
                    EntityId::new("submit"),
                )
            }),
            Self::Approve => APPROVE_UID.get_or_init(|| {
                EntityUid::from_type_name_and_id(
                    action_entity_type().clone(),
                    EntityId::new("approve"),
                )
            }),
            Self::Reject => REJECT_UID.get_or_init(|| {
                EntityUid::from_type_name_and_id(
                    action_entity_type().clone(),
                    EntityId::new("reject"),
                )
            }),
            Self::Revise => REVISE_UID.get_or_init(|| {
                EntityUid::from_type_name_and_id(
                    action_entity_type().clone(),
                    EntityId::new("revise"),
                )
            }),
        }
    }
}

/// Supported resource types in the Cedar authorization schema.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ResourceKind {
    Syllabus,
    Course,
}

impl ResourceKind {
    pub fn parse(raw: &str) -> Result<Self, AuthzError> {
        match raw {
            "syllabus" => Ok(Self::Syllabus),
            "course" => Ok(Self::Course),
            other => Err(AuthzError::InvalidInput(format!(
                "unsupported resource.type '{other}'; expected 'syllabus' or 'course'"
            ))),
        }
    }

    /// Returns a cached Cedar `EntityTypeName` for this resource kind.
    pub fn entity_type_name(self) -> &'static EntityTypeName {
        static SYLLABUS_TYPE: OnceLock<EntityTypeName> = OnceLock::new();
        static COURSE_TYPE: OnceLock<EntityTypeName> = OnceLock::new();

        match self {
            Self::Syllabus => SYLLABUS_TYPE
                .get_or_init(|| EntityTypeName::from_str("Syllabus").expect("valid Syllabus type")),
            Self::Course => COURSE_TYPE
                .get_or_init(|| EntityTypeName::from_str("Course").expect("valid Course type")),
        }
    }
}

/// Returns the cached `User` entity type name.
pub fn user_entity_type() -> &'static EntityTypeName {
    static USER_TYPE: OnceLock<EntityTypeName> = OnceLock::new();
    USER_TYPE.get_or_init(|| EntityTypeName::from_str("User").expect("valid User type"))
}

fn action_entity_type() -> &'static EntityTypeName {
    static ACTION_TYPE: OnceLock<EntityTypeName> = OnceLock::new();
    ACTION_TYPE.get_or_init(|| EntityTypeName::from_str("Action").expect("valid Action type"))
}

/// Validated, normalized request fields ready for Cedar entity construction.
#[derive(Debug, Clone, Copy)]
pub struct ValidatedInput<'a> {
    pub subject_id: &'a str,
    pub action: ActionKind,
    pub resource_kind: ResourceKind,
    pub resource_id: &'a str,
}

impl<'a> ValidatedInput<'a> {
    pub fn parse(
        subject: &'a str,
        action: &'a str,
        resource: &'a ResourceRef,
    ) -> Result<Self, AuthzError> {
        let subject_id = subject.trim();
        if subject_id.is_empty() {
            return Err(AuthzError::InvalidInput(
                "subject must not be empty".to_string(),
            ));
        }

        let resource_id = resource.id.trim();
        if resource_id.is_empty() {
            return Err(AuthzError::InvalidInput(
                "resource.id must not be empty".to_string(),
            ));
        }

        Ok(Self {
            subject_id,
            action: ActionKind::parse(action)?,
            resource_kind: ResourceKind::parse(&resource.resource_type)?,
            resource_id,
        })
    }

    pub fn principal_uid(&self) -> EntityUid {
        EntityUid::from_type_name_and_id(user_entity_type().clone(), EntityId::new(self.subject_id))
    }

    pub fn action_uid(&self) -> EntityUid {
        self.action.entity_uid().clone()
    }

    pub fn resource_uid(&self) -> EntityUid {
        EntityUid::from_type_name_and_id(
            self.resource_kind.entity_type_name().clone(),
            EntityId::new(self.resource_id),
        )
    }
}
