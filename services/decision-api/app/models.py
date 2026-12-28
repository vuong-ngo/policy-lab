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


class SyllabusUpdateRequest(BaseModel):
    ten: Optional[str] = Field(default=None, max_length=255)
    noi_dung: Optional[str] = Field(default=None, description="Updated syllabus content")
    credits: Optional[int] = Field(default=None, ge=0, le=30)
    semester: Optional[str] = Field(default=None, max_length=64)
    prerequisite: Optional[str] = Field(default=None)
    objectives: Optional[str] = Field(default=None)
    clos: Optional[List[SyllabusCLO]] = Field(default=None)
    weekly_plan: Optional[List[SyllabusWeekItem]] = Field(default=None)
    assessments: Optional[List[SyllabusAssessment]] = Field(default=None)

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


class SyllabusRejectRequest(BaseModel):
    reason: str = Field(..., min_length=1, description="Mandatory rejection reason")

    @model_validator(mode="after")
    def validate_non_empty_reason(self) -> "SyllabusRejectRequest":
        self.reason = self.reason.strip()
        if not self.reason:
            raise ValueError("Rejection reason must not be blank.")
        return self


class SyllabusReviseRequest(BaseModel):
    doc_no: str = Field(..., min_length=1, max_length=128, description="Official document number")
    reason: str = Field(..., min_length=1, description="Mandatory revision reason")
    semester: str = Field(..., min_length=1, max_length=64, description="Effective semester")

    @model_validator(mode="after")
    def validate_non_empty_fields(self) -> "SyllabusReviseRequest":
        self.doc_no = self.doc_no.strip()
        self.reason = self.reason.strip()
        self.semester = self.semester.strip()
        if not self.doc_no or not self.reason or not self.semester:
            raise ValueError("doc_no, reason, and semester must not be blank.")
        return self
