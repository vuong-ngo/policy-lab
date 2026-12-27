// Official Cedar policies covering FR-01..FR-05 and syllabus workflow transitions.
@id("fr01_syllabus_view")
permit (principal, action == Action::"view", resource is Syllabus)
when {
    (principal.role == "giang_vien" || principal.role == "truong_khoa")
    && principal.khoa == resource.khoa
};

@id("fr01_syllabus_edit")
permit (principal, action == Action::"edit", resource is Syllabus)
when {
    principal.role == "giang_vien"
    && principal.khoa == resource.khoa
    && resource.status == "draft"
};

@id("wf_syllabus_submit")
permit (principal, action == Action::"submit", resource is Syllabus)
when {
    principal.role == "giang_vien"
    && principal.khoa == resource.khoa
    && resource.status == "draft"
};

@id("wf_syllabus_approve")
permit (principal, action == Action::"approve", resource is Syllabus)
when {
    principal.role == "truong_khoa"
    && principal.khoa == resource.khoa
    && resource.status == "pending"
};

@id("wf_syllabus_reject")
permit (principal, action == Action::"reject", resource is Syllabus)
when {
    principal.role == "truong_khoa"
    && principal.khoa == resource.khoa
    && resource.status == "pending"
};

@id("wf_syllabus_revise")
permit (principal, action == Action::"revise", resource is Syllabus)
when {
    principal.role == "truong_khoa"
    && principal.khoa == resource.khoa
    && resource.status == "approved"
};

@id("fr03_course_view_enrolled")
permit (principal, action == Action::"view", resource is Course)
when { resource.enrolled.contains(principal) };

@id("fr05_course_view_instructor")
permit (principal, action == Action::"view", resource is Course)
when { resource.instructors.contains(principal) };

@id("fr05_course_edit_instructor")
permit (principal, action == Action::"edit", resource is Course)
when { resource.instructors.contains(principal) };
