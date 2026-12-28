package authz

import rego.v1

default allow := false

# Approach A: OPA receives normalized facts from PostgreSQL via input.facts
user := input.facts.user if {
    input.facts.user != null
}

res := input.facts.resource if {
    input.facts.resource != null
}

# Syllabus view: lecturer or department head in the same primary department (any status)
allow if {
    input.resource.type == "syllabus"
    input.action == "view"
    user.role in {"giang_vien", "truong_khoa"}
    user.khoa == res.khoa
}

# Syllabus edit/submit: lecturer in the same primary department while draft
allow if {
    input.resource.type == "syllabus"
    input.action in {"edit", "submit"}
    user.role == "giang_vien"
    user.khoa == res.khoa
    res.status == "draft"
}

# Syllabus approve/reject: department head in the same department while pending
allow if {
    input.resource.type == "syllabus"
    input.action in {"approve", "reject"}
    user.role == "truong_khoa"
    user.khoa == res.khoa
    res.status == "pending"
}

# Syllabus revise: department head in the same department while approved
allow if {
    input.resource.type == "syllabus"
    input.action == "revise"
    user.role == "truong_khoa"
    user.khoa == res.khoa
    res.status == "approved"
}

# Course view: active enrolled student or assigned instructor
allow if {
    input.resource.type == "course"
    input.action == "view"
    input.subject in res.enrolled
}

allow if {
    input.resource.type == "course"
    input.action == "view"
    input.subject in res.instructors
}

# Course edit: assigned instructor only
allow if {
    input.resource.type == "course"
    input.action == "edit"
    input.subject in res.instructors
}
