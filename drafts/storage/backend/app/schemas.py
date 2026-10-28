import uuid
from datetime import datetime
from enum import Enum

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class Category(str, Enum):
    POTHOLE = "pothole"
    LONGITUDINAL_CRACK = "longitudinal_crack"
    TRANSVERSE_CRACK = "transverse_crack"
    ALLIGATOR_CRACK = "alligator_crack"
    BROKEN_PAVEMENT = "broken_pavement"
    ROAD_EDGE = "road_edge"
    OPEN_MANHOLE = "open_manhole"
    WATERLOGGING = "waterlogging"
    OTHER = "other"


class Severity(str, Enum):
    UNSPECIFIED = "unspecified"
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"


class IssueStatus(str, Enum):
    OPEN = "open"
    UNDER_REVIEW = "under_review"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    email: EmailStr
    full_name: str
    role: str


class RegisterIn(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    password: str = Field(min_length=10, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class IssueSummary(BaseModel):
    id: uuid.UUID
    category: str
    description: str
    latitude: float
    longitude: float
    severity: str
    status: str
    report_count: int = 1
    created_at: datetime
    updated_at: datetime


class ReportOut(BaseModel):
    id: uuid.UUID
    category: str
    description: str
    latitude: float
    longitude: float
    severity: str
    image_url: str
    status: str
    issue_id: uuid.UUID | None
    reviewer_note: str | None
    created_at: datetime
    candidate_issues: list[IssueSummary] = Field(default_factory=list)


class ReviewDecision(str, Enum):
    VERIFY = "verify"
    REJECT = "reject"


class ReviewIn(BaseModel):
    decision: ReviewDecision
    note: str | None = Field(default=None, max_length=1000)
    duplicate_of_issue_id: uuid.UUID | None = None


class StatusUpdateIn(BaseModel):
    status: IssueStatus
    note: str | None = Field(default=None, max_length=1000)


class StatusEventOut(BaseModel):
    id: int
    from_status: str | None
    to_status: str
    note: str | None
    created_at: datetime


class IssueDetailOut(IssueSummary):
    events: list[StatusEventOut]
