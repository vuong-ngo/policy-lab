use cedar_policy::{PolicyId, PolicySet, Response};
use std::collections::HashMap;

pub const REASON_ALLOW_SYLLABUS_SAME_FACULTY: &str = "ALLOW_SYLLABUS_SAME_FACULTY";
pub const REASON_ALLOW_COURSE_ENROLLED: &str = "ALLOW_COURSE_ENROLLED";
pub const REASON_ALLOW_COURSE_INSTRUCTOR: &str = "ALLOW_COURSE_INSTRUCTOR";
pub const REASON_ALLOW_POLICY_GRANTED: &str = "ALLOW_POLICY_GRANTED";

pub const REASON_DENY_UNKNOWN_SUBJECT: &str = "DENY_UNKNOWN_SUBJECT";
pub const REASON_DENY_UNKNOWN_RESOURCE: &str = "DENY_UNKNOWN_RESOURCE";
pub const REASON_DENY_POLICY_REJECTED: &str = "DENY_POLICY_REJECTED";

#[derive(Debug, Clone)]
struct PolicyMeta {
    display_id: String,
    allow_reason: Option<&'static str>,
}

/// Pre-indexed metadata for all policies in a `PolicySet`.
/// Enables O(1) display-ID and reason-code resolution on the authorization hot path.
#[derive(Debug)]
pub struct PolicyCatalog {
    entries: HashMap<PolicyId, PolicyMeta>,
}

impl PolicyCatalog {
    pub fn from_policy_set(policies: &PolicySet) -> Self {
        let mut entries = HashMap::new();
        for policy in policies.policies() {
            let pid = policy.id().clone();
            let display_id = policy
                .annotation("id")
                .map(str::to_string)
                .unwrap_or_else(|| pid.to_string());
            let allow_reason = map_policy_id_to_reason(&display_id);
            entries.insert(
                pid,
                PolicyMeta {
                    display_id,
                    allow_reason,
                },
            );
        }
        Self { entries }
    }

    pub fn count(&self) -> usize {
        self.entries.len()
    }

    /// Extract deterministically sorted policy identifiers and the mapped reason code.
    pub fn resolve_outcome(&self, response: &Response, allow: bool) -> (Vec<String>, &'static str) {
        let mut matched: Vec<(&str, Option<&'static str>)> = response
            .diagnostics()
            .reason()
            .map(|pid| match self.entries.get(pid) {
                Some(meta) => (meta.display_id.as_str(), meta.allow_reason),
                None => ("", None),
            })
            .filter(|(id, _)| !id.is_empty())
            .collect();

        matched.sort_unstable_by(|a, b| a.0.cmp(b.0));

        let reason_code = if allow {
            matched
                .iter()
                .find_map(|(_, reason)| *reason)
                .unwrap_or(REASON_ALLOW_POLICY_GRANTED)
        } else {
            REASON_DENY_POLICY_REJECTED
        };

        let determining_policies = matched.into_iter().map(|(id, _)| id.to_string()).collect();
        (determining_policies, reason_code)
    }
}

fn map_policy_id_to_reason(policy_id: &str) -> Option<&'static str> {
    match policy_id {
        "fr01_syllabus_edit" | "fr01_syllabus_view" => Some(REASON_ALLOW_SYLLABUS_SAME_FACULTY),
        "fr03_course_view_enrolled" => Some(REASON_ALLOW_COURSE_ENROLLED),
        "fr05_course_view_instructor" | "fr05_course_edit_instructor" => {
            Some(REASON_ALLOW_COURSE_INSTRUCTOR)
        }
        _ => None,
    }
}
