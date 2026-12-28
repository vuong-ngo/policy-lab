from typing import Any, Dict, Optional


class ReasonHelper:
    """
    Sinh lý do quyết định chung chung, khách quan theo NFR-04.
    Đọc dữ kiện từ PostgreSQL (qua facts), tuyệt đối không liệt kê người dùng khác.
    """

    def evaluate_reason(
        self,
        subject: str,
        action: str,
        resource_type: str,
        resource_id: str,
        decision: str,
        facts: Optional[Dict[str, Any]] = None,
    ) -> str:
        if decision == "allow":
            return "Hợp lệ / Cho phép truy cập"

        if facts is None:
            from app.facts import fetch_facts

            facts = fetch_facts(subject, resource_type, resource_id)

        user = facts.get("user")
        if not user:
            return "Chủ thể không tồn tại trong hệ thống"

        user_role = user.get("role", "")
        user_khoa = user.get("khoa", "")
        user_khoa_phu = user.get("khoa_phu", [])
        res_type_lower = resource_type.lower()
        res = facts.get("resource")

        if res_type_lower == "syllabus":
            if not res:
                return "Syllabus does not exist"
            syl_khoa = res.get("khoa", "")
            syl_status = res.get("status", "draft")
            if user_role not in ("giang_vien", "truong_khoa"):
                return "Only lecturers or department heads can access syllabi"
            if user_khoa != syl_khoa:
                if syl_khoa in user_khoa_phu:
                    return "Only the primary department can access this syllabus (CT06)"
                return "Different managing department"
            if action in ("edit", "submit"):
                if user_role != "giang_vien":
                    return "Only lecturers can edit or submit a syllabus"
                if syl_status != "draft":
                    return "Syllabus can only be edited or submitted while in draft status"
            if action in ("approve", "reject"):
                if user_role != "truong_khoa":
                    return "Only a department head can approve or reject a syllabus"
                if syl_status != "pending":
                    return "Syllabus can only be approved or rejected while in pending status"
            if action == "revise":
                if user_role != "truong_khoa":
                    return "Only a department head can revise an approved syllabus"
                if syl_status != "approved":
                    return "Syllabus can only be revised while in approved status"
            return "Access to syllabus denied"

        if res_type_lower == "course":
            if not res:
                return "Khóa học không tồn tại"
            instructors = res.get("instructors", [])
            enrolled = res.get("enrolled", [])
            cancelled = res.get("cancelled", [])

            if action == "edit" and subject not in instructors:
                return "Không thuộc danh sách giảng viên phụ trách khóa học"

            if action == "view":
                if subject in cancelled:
                    return "Đã hủy ghi danh khóa học"
                if subject not in enrolled and subject not in instructors:
                    if user_role == "sinh_vien":
                        return "Chưa ghi danh vào khóa học"
                    if user_role == "giang_vien":
                        return "Không phụ trách khóa học này"
                    return "Không thuộc danh sách được xem khóa học"

        return "Yêu cầu bị từ chối theo chính sách mặc định (Default Deny)"
