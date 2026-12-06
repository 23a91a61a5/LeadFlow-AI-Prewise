from datetime import datetime, timezone
from typing import Literal, Optional
from pydantic import BaseModel, Field, EmailStr, ConfigDict

LeadSource = Literal["instagram", "website"]
LeadScore = Literal["Hot", "Warm", "Cold"]
LeadStatus = Literal["New", "Qualifying", "Scored", "Follow-up Sent", "Handed Over", "Closed", "Opted-out", "Parked"]

class LeadIn(BaseModel):
    source: LeadSource
    event_id: str = Field(min_length=1, max_length=120)
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    message: str = Field(min_length=1, max_length=5000)
    company: Optional[str] = None
    location: Optional[str] = None

class Qualification(BaseModel):
    need: Optional[str] = None
    budget: Optional[str] = None
    timeline: Optional[str] = None
    decision_maker: Optional[bool] = None
    company: Optional[str] = None
    location: Optional[str] = None
    contact: Optional[str] = None
    missing_fields: list[str] = Field(default_factory=list)
    clarifying_questions: list[str] = Field(default_factory=list, max_length=2)

class LeadRecord(BaseModel):
    id: str
    source: str
    name: Optional[str]
    email: Optional[str]
    phone: Optional[str]
    message: str
    qualification: dict
    score: Optional[str]
    reason: Optional[str]
    confidence: float
    status: str
    owner: str
    created_at: str
    updated_at: str
    history: list[dict]
    model_version: str
    prompt_version: str
    automated_messages: int
    opted_out: bool
    signals: list[str] = Field(default_factory=list)
