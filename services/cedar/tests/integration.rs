use axum::body::Body;
use axum::http::{Request as HttpRequest, StatusCode};
use http_body_util::BodyExt;
use k6_cedar_service::audit::build_audit_event;
use k6_cedar_service::config::{repo_root, CliMode, CliUsageError};
use k6_cedar_service::domain;
use k6_cedar_service::{
    build_router, AuthorizeRequest, AuthorizeResponse, CedarEngine, ResourceRef,
};
use serde::Deserialize;
use std::sync::Arc;
use std::time::Duration;
use tower::ServiceExt;

#[derive(Debug, Deserialize)]
struct CasesFile {
    cases: Vec<TestCase>,
    #[serde(default)]
    extended_cases: Vec<TestCase>,
}

#[derive(Debug, Deserialize)]
struct TestCase {
    id: String,
    subject: String,
    action: String,
    resource: ResourceRef,
    expected: String,
}

fn load_sample_engine() -> CedarEngine {
    let root = repo_root();
    CedarEngine::from_files(
        &root.join("policies/cedar/schema.cedarschema"),
        &root.join("policies/cedar/policies.cedar"),
        &root.join("data/data.json"),
        false,
    )
    .expect("sample CedarEngine must load and validate cleanly")
}

fn load_cases_file() -> CasesFile {
    let root = repo_root();
    let yaml_src =
        std::fs::read_to_string(root.join("data/cases.yaml")).expect("cases.yaml must exist");
    serde_yaml::from_str(&yaml_src).expect("cases.yaml must parse cleanly")
}

#[test]
fn shared_cases_match_expected() {
    let engine = load_sample_engine();
    let parsed = load_cases_file();

    assert!(!parsed.cases.is_empty(), "shared cases must not be empty");

    let all_known_users = [
        "gv_cntt_01",
        "gv_toan_01",
        "gv_kiem_2khoa",
        "sv_01",
        "sv_02",
        "sv_huy",
    ];

    for case in &parsed.cases {
        let req = AuthorizeRequest {
            subject: case.subject.clone(),
            action: case.action.clone(),
            resource: case.resource.clone(),
            entities: None,
        };
        let res = engine
            .authorize(&req)
            .unwrap_or_else(|e| panic!("case {} failed validation: {:?}", case.id, e));

        assert_eq!(
            res.decision, case.expected,
            "case {} mismatch: got {:?}, expected {}",
            case.id, res, case.expected
        );
        assert_eq!(res.allow, case.expected == "allow");

        // Verify expected reason_code mapping for allow cases
        if res.allow {
            let expected_reason = match case.id.as_str() {
                "CT01" | "CT02" => Some("ALLOW_SYLLABUS_SAME_FACULTY"),
                "LM01" => Some("ALLOW_COURSE_ENROLLED"),
                "LM05" | "LM06" => Some("ALLOW_COURSE_INSTRUCTOR"),
                _ => None,
            };
            if let Some(expected) = expected_reason {
                assert_eq!(
                    res.reason_code, expected,
                    "case {} reason_code mismatch",
                    case.id
                );
            }
        } else {
            // NFR-04: deny reason_code must never leak other users' identifiers
            for other_user in &all_known_users {
                assert!(
                    !res.reason_code.contains(other_user),
                    "case {} leaked user '{}' in reason_code '{}'",
                    case.id,
                    other_user,
                    res.reason_code
                );
            }
        }
    }
}

#[test]
fn extended_cases_match_expected() {
    let engine = load_sample_engine();
    let parsed = load_cases_file();
    assert!(
        !parsed.extended_cases.is_empty(),
        "extended_cases must not be empty"
    );

    for case in &parsed.extended_cases {
        let req = AuthorizeRequest {
            subject: case.subject.clone(),
            action: case.action.clone(),
            resource: case.resource.clone(),
            entities: None,
        };
        let res = engine
            .authorize(&req)
            .unwrap_or_else(|e| panic!("extended case {} failed: {:?}", case.id, e));
        assert_eq!(
            res.decision, case.expected,
            "extended case {} mismatch: got {:?}, expected {}",
            case.id, res, case.expected
        );
        assert_eq!(res.allow, case.expected == "allow");
    }
}

#[test]
fn conflicting_enrolment_is_rejected_on_load() {
    let mut data: serde_json::Value =
        serde_json::from_str(include_str!("../../../data/data.json")).unwrap();
    data["courses"]["LMS-ATTT01"]["unenrolled"] = serde_json::json!(["sv_01"]);
    let result = domain::entities_json(&data.to_string());
    assert!(result
        .unwrap_err()
        .to_string()
        .contains("conflicting enrolment"));
}

#[test]
fn invalid_role_membership_is_rejected_on_load() {
    let mut data: serde_json::Value =
        serde_json::from_str(include_str!("../../../data/data.json")).unwrap();
    data["courses"]["LMS-ATTT01"]["instructors"] = serde_json::json!(["sv_01"]);
    let err = domain::entities_value(&data.to_string())
        .unwrap_err()
        .to_string();
    assert!(err.contains("invalid giang_vien membership"), "got: {err}");
}

#[tokio::test]
async fn policy_evaluation_error_cannot_grant_access() {
    let schema = include_str!("../../../policies/cedar/schema.cedarschema");
    let entities = include_str!("../../../data/cedar/cedar_entities.json");
    let policies = r#"
        permit (principal, action == Action::"edit", resource is Syllabus);
        forbid (principal, action == Action::"edit", resource is Syllabus)
        when { 9223372036854775807 + 1 > 0 };
    "#;
    let app = build_router(Arc::new(
        CedarEngine::from_sources(schema, policies, entities).unwrap(),
    ));
    let response = app
        .oneshot(
            HttpRequest::post("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"subject":"gv_cntt_01","action":"edit","resource":{"type":"syllabus","id":"DC-CNTT-001"}}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(response.status(), StatusCode::INTERNAL_SERVER_ERROR);
    let body = response.into_body().collect().await.unwrap().to_bytes();
    let error: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(error["error"], "ENGINE_ERROR");
}

#[test]
fn unknown_resource_and_subject_are_denied_safely() {
    let engine = load_sample_engine();

    let unknown_syllabus = engine
        .authorize(&AuthorizeRequest {
            subject: "gv_cntt_01".to_string(),
            action: "edit".to_string(),
            resource: ResourceRef {
                resource_type: "syllabus".to_string(),
                id: "DC-UNKNOWN-999".to_string(),
            },
            entities: None,
        })
        .expect("valid request shape");
    assert!(!unknown_syllabus.allow);
    assert_eq!(unknown_syllabus.reason_code, "DENY_UNKNOWN_RESOURCE");

    let unknown_course = engine
        .authorize(&AuthorizeRequest {
            subject: "sv_01".to_string(),
            action: "view".to_string(),
            resource: ResourceRef {
                resource_type: "course".to_string(),
                id: "LMS-UNKNOWN-999".to_string(),
            },
            entities: None,
        })
        .expect("valid request shape");
    assert!(!unknown_course.allow);
    assert_eq!(unknown_course.reason_code, "DENY_UNKNOWN_RESOURCE");

    let unknown_subj = engine
        .authorize(&AuthorizeRequest {
            subject: "khach_la".to_string(),
            action: "view".to_string(),
            resource: ResourceRef {
                resource_type: "course".to_string(),
                id: "LMS-ATTT01".to_string(),
            },
            entities: None,
        })
        .expect("valid request shape");
    assert!(!unknown_subj.allow);
    assert_eq!(unknown_subj.reason_code, "DENY_UNKNOWN_SUBJECT");

    // CT06 boundary: gv_kiem_2khoa may edit primary faculty (CNTT) but not secondary (TOAN)
    let primary_ok = engine
        .authorize(&AuthorizeRequest {
            subject: "gv_kiem_2khoa".to_string(),
            action: "edit".to_string(),
            resource: ResourceRef {
                resource_type: "syllabus".to_string(),
                id: "DC-CNTT-001".to_string(),
            },
            entities: None,
        })
        .expect("valid request shape");
    assert!(primary_ok.allow);
    assert_eq!(primary_ok.reason_code, "ALLOW_SYLLABUS_SAME_FACULTY");
}

#[tokio::test]
async fn http_health_authorize_and_422_endpoints() {
    let app = build_router(Arc::new(load_sample_engine()));

    // GET /health
    let health_resp = app
        .clone()
        .oneshot(
            HttpRequest::builder()
                .uri("/health")
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(health_resp.status(), StatusCode::OK);
    let body = health_resp.into_body().collect().await.unwrap().to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(json["status"], "ok");
    assert_eq!(json["engine"], "cedar");
    assert_eq!(json["policies_count"], 5);
    // 10 domain entities (6 User + 2 Syllabus + 2 Course) + 2 Action entities from schema
    assert_eq!(json["entities_count"], 12);

    // POST /v1/authorize (CT01 -> allow)
    let auth_resp = app
        .clone()
        .oneshot(
            HttpRequest::builder()
                .method("POST")
                .uri("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"subject":"gv_cntt_01","action":"edit","resource":{"type":"syllabus","id":"DC-CNTT-001"}}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(auth_resp.status(), StatusCode::OK);
    let auth_bytes = auth_resp.into_body().collect().await.unwrap().to_bytes();
    let parsed: AuthorizeResponse = serde_json::from_slice(&auth_bytes).unwrap();
    assert!(parsed.allow);
    assert_eq!(parsed.decision, "allow");
    assert_eq!(parsed.reason_code, "ALLOW_SYLLABUS_SAME_FACULTY");
    assert_eq!(parsed.determining_policies, vec!["fr01_syllabus_edit"]);

    // POST /v1/authorize (invalid action -> 422)
    let bad_action = app
        .clone()
        .oneshot(
            HttpRequest::builder()
                .method("POST")
                .uri("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"subject":"gv_cntt_01","action":"delete","resource":{"type":"syllabus","id":"DC-CNTT-001"}}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(bad_action.status(), StatusCode::UNPROCESSABLE_ENTITY);

    // POST /v1/authorize (invalid resource.type -> 422)
    let bad_type = app
        .clone()
        .oneshot(
            HttpRequest::builder()
                .method("POST")
                .uri("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"subject":"gv_cntt_01","action":"view","resource":{"type":"grade","id":"G-1"}}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(bad_type.status(), StatusCode::UNPROCESSABLE_ENTITY);

    // POST /v1/authorize (empty subject -> 422)
    let empty_subject = app
        .clone()
        .oneshot(
            HttpRequest::builder()
                .method("POST")
                .uri("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"subject":"   ","action":"view","resource":{"type":"course","id":"LMS-ATTT01"}}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(empty_subject.status(), StatusCode::UNPROCESSABLE_ENTITY);

    // POST /v1/authorize (empty resource.id -> 422)
    let empty_resource_id = app
        .oneshot(
            HttpRequest::builder()
                .method("POST")
                .uri("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(
                    r#"{"subject":"sv_01","action":"view","resource":{"type":"course","id":"  "}}"#,
                ))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(empty_resource_id.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[tokio::test]
async fn http_dynamic_entities_override_default_store() {
    let app = build_router(Arc::new(load_sample_engine()));

    // Dynamic entity payload matching Decision API's EngineCedar.build_entities format
    let dynamic_allow = serde_json::json!({
        "subject": "sv_dynamic",
        "action": "view",
        "resource": { "type": "course", "id": "LMS-DYN-01" },
        "entities": [
            {
                "uid": { "type": "User", "id": "sv_dynamic" },
                "attrs": { "role": "sinh_vien", "khoa": "CNTT" },
                "parents": []
            },
            {
                "uid": { "type": "Course", "id": "LMS-DYN-01" },
                "attrs": {
                    "instructors": [],
                    "enrolled": [{ "__entity": { "type": "User", "id": "sv_dynamic" } }]
                },
                "parents": []
            }
        ]
    });

    let resp = app
        .clone()
        .oneshot(
            HttpRequest::post("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(dynamic_allow.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(resp.status(), StatusCode::OK);
    let body = resp.into_body().collect().await.unwrap().to_bytes();
    let parsed: AuthorizeResponse = serde_json::from_slice(&body).unwrap();
    assert!(parsed.allow);
    assert_eq!(parsed.decision, "allow");
    assert_eq!(parsed.reason_code, "ALLOW_COURSE_ENROLLED");
    assert_eq!(
        parsed.determining_policies,
        vec!["fr03_course_view_enrolled"]
    );

    // Malformed dynamic entities must return 422 INVALID_INPUT
    let malformed = serde_json::json!({
        "subject": "sv_01",
        "action": "view",
        "resource": { "type": "course", "id": "LMS-ATTT01" },
        "entities": { "not": "a-valid-entity-array" }
    });
    let err_resp = app
        .oneshot(
            HttpRequest::post("/v1/authorize")
                .header("content-type", "application/json")
                .body(Body::from(malformed.to_string()))
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(err_resp.status(), StatusCode::UNPROCESSABLE_ENTITY);
}

#[test]
fn cli_mode_and_audit_event_contract() {
    assert_eq!(
        CliMode::parse_args::<[&str; 0], &str>([]),
        Ok(CliMode::Serve)
    );
    assert_eq!(CliMode::parse_args(["--check"]), Ok(CliMode::Check));
    assert_eq!(CliMode::parse_args(["--unknown"]), Err(CliUsageError));
    assert_eq!(
        CliMode::parse_args(["--check", "extra"]),
        Err(CliUsageError)
    );

    let req = AuthorizeRequest {
        subject: "gv_cntt_01".to_string(),
        action: "edit".to_string(),
        resource: ResourceRef {
            resource_type: "syllabus".to_string(),
            id: "DC-CNTT-001".to_string(),
        },
        entities: None,
    };
    let ok_res = Ok(AuthorizeResponse {
        allow: true,
        decision: "allow".to_string(),
        reason_code: "ALLOW_SYLLABUS_SAME_FACULTY".to_string(),
        determining_policies: vec!["fr01_syllabus_edit".to_string()],
        engine_latency_ms: 0.123,
    });
    let event = build_audit_event(&req, &ok_res, Duration::from_micros(250));
    let json = serde_json::to_value(&event).expect("audit event serializes");
    assert_eq!(json["event"], "authorization");
    assert_eq!(json["engine"], "cedar");
    assert_eq!(json["subject"], "gv_cntt_01");
    assert_eq!(json["decision"], "allow");
    assert_eq!(json["reason_code"], "ALLOW_SYLLABUS_SAME_FACULTY");
    assert_eq!(
        json["determining_policies"],
        serde_json::json!(["fr01_syllabus_edit"])
    );
    assert!(json["request_id"].as_str().unwrap().starts_with("cedar-"));
}
