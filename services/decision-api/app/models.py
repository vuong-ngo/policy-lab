from typing import List, Literal, Optional
from pydantic import BaseModel, Field, model_validator


class ResourceModel(BaseModel):
    type: str = Field(..., description="Loại resource: 'syllabus' hoặc 'course'")
    id: str = Field(..., description="ID resource: ví dụ 'DC-CNTT-001', 'LMS-ATTT01'")


class DecisionRequest(BaseModel):
    subject: str = Field(..., description="Username chủ thể (dùng cho runner/benchmark)")
    action: str = Field(..., description="Hành động: 'view' hoặc 'edit'")
    resource: ResourceModel
    engine: Literal["opa", "cedar", "keycloak"] = Field(..., description="Engine xử lý phân quyền")


class AuthenticatedDecisionRequest(BaseModel):
    action: str = Field(..., description="Hành động: 'view' hoặc 'edit'")
    resource: ResourceModel
    engine: Optional[Literal["opa", "cedar", "keycloak"]] = Field(
        default=None, description="Engine xử lý phân quyền (mặc định dùng AUTH_ENGINE)"
    )
    purpose: Literal["app", "list_filter"] = Field(
        default="app",
        description="Mục đích kiểm tra quyền ('app' cho truy cập trực tiếp, 'list_filter' cho lọc danh sách/UI)",
    )


class DecisionResponse(BaseModel):
    decision: Literal["allow", "deny"]
    reason: str
    engine: str
    latency_ms: float
    end_to_end_ms: Optional[float] = None


class ContentUpdateRequest(BaseModel):
    ten: Optional[str] = Field(default=None, max_length=255)
    noi_dung: str = Field(..., description="Nội dung mới")


class SyllabusCLO(BaseModel):
    code: str = Field(..., min_length=1, max_length=32)
    description: str = Field(..., min_length=1)


class SyllabusWeekItem(BaseModel):
    week: int = Field(..., ge=1)
    topic: str = Field(..., min_length=1)
    activities: str = Field(default="")


class SyllabusAssessment(BaseModel):
    name: str = Field(..., min_length=1)
    weight: float = Field(..., ge=0, le=100)
    description: str = Field(default="")


class SyllabusCloPloLink(BaseModel):
    clo: str = Field(..., min_length=1, max_length=32)
    plo: str = Field(..., min_length=1, max_length=32)
    level: Literal["I", "R", "M"] = Field(default="I")


class SyllabusUpdateRequest(BaseModel):
    ten: Optional[str] = Field(default=None, max_length=255)
    noi_dung: Optional[str] = Field(default=None, description="Updated syllabus content")
    credits: Optional[int] = Field(default=None, ge=0, le=30)
    semester: Optional[str] = Field(default=None, max_length=64)
    course_code: Optional[str] = Field(default=None, max_length=32)
    english_name: Optional[str] = Field(default=None, max_length=255)
    knowledge_block: Optional[str] = Field(default=None, max_length=128)
    course_type: Optional[Literal["required", "elective"]] = Field(default=None)
    degree_level: Optional[str] = Field(default=None, max_length=64)
    major: Optional[str] = Field(default=None, max_length=128)
    hours_theory: Optional[int] = Field(default=None, ge=0, le=300)
    hours_practice: Optional[int] = Field(default=None, ge=0, le=300)
    hours_self_study: Optional[int] = Field(default=None, ge=0, le=600)
    room_equipment: Optional[str] = Field(default=None)
    prerequisite: Optional[str] = Field(default=None)
    subsequent_course: Optional[str] = Field(default=None)
    corequisite: Optional[str] = Field(default=None)
    summary: Optional[str] = Field(default=None)
    objectives: Optional[str] = Field(default=None)
    clos: Optional[List[SyllabusCLO]] = Field(default=None)
    clo_plo_matrix: Optional[List[SyllabusCloPloLink]] = Field(default=None)
    textbooks: Optional[List[str]] = Field(default=None)
    references: Optional[List[str]] = Field(default=None)
    weekly_plan: Optional[List[SyllabusWeekItem]] = Field(default=None)
    assessments: Optional[List[SyllabusAssessment]] = Field(default=None)
    compiled_by: Optional[str] = Field(default=None, max_length=128)
    responsible_lecturer: Optional[str] = Field(default=None, max_length=128)
    compiled_date: Optional[str] = Field(default=None, max_length=32)
    approved_date: Optional[str] = Field(default=None, max_length=32)
    approver_name: Optional[str] = Field(default=None, max_length=128)

    @model_validator(mode="after")
    def validate_assessment_weights(self) -> "SyllabusUpdateRequest":
        if self.assessments is not None and len(self.assessments) > 0:
            total_weight = sum(item.weight for item in self.assessments)
            if abs(total_weight - 100.0) > 1e-6:
                raise ValueError(
                    f"Assessment weights must sum to 100 (got {total_weight})."
                )
        return self


class EnrollmentUpdateRequest(BaseModel):
    course_id: str
    username: str
    status: Literal["active", "cancelled"]
