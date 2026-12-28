use crate::error::DomainError;
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet};

const ROLE_LECTURER: &str = "giang_vien";
const ROLE_STUDENT: &str = "sinh_vien";

#[derive(Deserialize)]
struct DomainData {
    users: BTreeMap<String, UserRecord>,
    syllabi: BTreeMap<String, SyllabusRecord>,
    courses: BTreeMap<String, CourseRecord>,
}

#[derive(Deserialize)]
struct UserRecord {
    role: String,
    khoa: String,
}

fn default_syllabus_status() -> String {
    "draft".to_string()
}

#[derive(Deserialize)]
struct SyllabusRecord {
    khoa: String,
    #[serde(default = "default_syllabus_status")]
    status: String,
}

#[derive(Deserialize)]
struct CourseRecord {
    instructors: BTreeSet<String>,
    enrolled: BTreeSet<String>,
    #[serde(default)]
    unenrolled: BTreeSet<String>,
}

fn build_entity(kind: &str, id: &str, attrs: Value) -> Value {
    json!({
        "uid": { "type": kind, "id": id },
        "attrs": attrs,
        "parents": []
    })
}

fn build_user_refs(ids: &BTreeSet<String>) -> Vec<Value> {
    ids.iter()
        .map(|id| json!({ "__entity": { "type": "User", "id": id } }))
        .collect()
}

fn validate_course_memberships(
    course_id: &str,
    course: &CourseRecord,
    users: &BTreeMap<String, UserRecord>,
) -> Result<(), DomainError> {
    if !course.enrolled.is_disjoint(&course.unenrolled) {
        return Err(DomainError::ConflictingEnrolment {
            course_id: course_id.to_string(),
        });
    }

    for (members, expected_role) in [
        (&course.instructors, ROLE_LECTURER),
        (&course.enrolled, ROLE_STUDENT),
        (&course.unenrolled, ROLE_STUDENT),
    ] {
        for member in members {
            let is_valid = users
                .get(member)
                .is_some_and(|user| user.role == expected_role);
            if !is_valid {
                return Err(DomainError::InvalidMembership {
                    course_id: course_id.to_string(),
                    role: expected_role,
                });
            }
        }
    }

    Ok(())
}

/// Build a validated Cedar entity array `Value` directly from shared lab domain JSON (`data.json`).
/// Avoids an extra JSON stringify + re-parse round-trip when loading `CedarEngine`.
pub fn entities_value(source: &str) -> Result<Value, DomainError> {
    let domain: DomainData =
        serde_json::from_str(source).map_err(|e| DomainError::InvalidJson(e.to_string()))?;

    let mut entities =
        Vec::with_capacity(domain.users.len() + domain.syllabi.len() + domain.courses.len());

    for (id, user) in &domain.users {
        entities.push(build_entity(
            "User",
            id,
            json!({ "role": user.role, "khoa": user.khoa }),
        ));
    }

    for (id, syllabus) in &domain.syllabi {
        entities.push(build_entity(
            "Syllabus",
            id,
            json!({ "khoa": syllabus.khoa, "status": syllabus.status }),
        ));
    }

    for (id, course) in &domain.courses {
        validate_course_memberships(id, course, &domain.users)?;
        entities.push(build_entity(
            "Course",
            id,
            json!({
                "instructors": build_user_refs(&course.instructors),
                "enrolled": build_user_refs(&course.enrolled)
            }),
        ));
    }

    Ok(Value::Array(entities))
}

/// Build a validated Cedar entities JSON string from shared lab domain JSON (`data.json`).
pub fn entities_json(source: &str) -> Result<String, DomainError> {
    let value = entities_value(source)?;
    serde_json::to_string(&value).map_err(|e| DomainError::Serialization(e.to_string()))
}
