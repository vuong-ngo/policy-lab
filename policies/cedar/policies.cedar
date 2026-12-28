// Chính sách Cedar chính thức — đã kiểm thử với 15 ca trong cases.yaml (CT06 giữ deny theo khoa chính)
@id("fr01_syllabus_edit")
permit (principal, action == Action::"edit", resource is Syllabus)
when { principal.role == "giang_vien" && principal.khoa == resource.khoa };

@id("fr01_syllabus_view")
permit (principal, action == Action::"view", resource is Syllabus)
when { principal.role == "giang_vien" && principal.khoa == resource.khoa };

@id("fr03_course_view_enrolled")
permit (principal, action == Action::"view", resource is Course)
when { resource.enrolled.contains(principal) };

@id("fr05_course_view_instructor")
permit (principal, action == Action::"view", resource is Course)
when { resource.instructors.contains(principal) };

@id("fr05_course_edit_instructor")
permit (principal, action == Action::"edit", resource is Course)
when { resource.instructors.contains(principal) };
