"""What the API accepts and returns. Pydantic checks every request against these."""

import datetime as dt
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

OPENS = 9 * 60
CLOSES = 18 * 60

Status = Literal["booked", "arrived", "completed", "no-show", "cancelled"]
Patient = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]


class Doctor(BaseModel):
    id: int
    name: str
    specialty: str


class VisitIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    doctor_id: int
    patient: Patient
    reason: Reason = ""
    date: dt.date
    start: int = Field(description="Minutes after midnight, so 600 is 10:00", examples=[600])
    duration: int = Field(default=30, ge=5, le=240, description="Minutes")
    status: Status = "booked"

    @model_validator(mode="after")
    def fits_opening_hours(self) -> Self:
        if self.date.weekday() >= 5:
            raise ValueError("The clinic is closed at weekends.")
        if self.start < OPENS or self.start + self.duration > CLOSES:
            raise ValueError("Visits must fit between 09:00 and 18:00.")
        return self


class VisitPatch(BaseModel):
    """Only the fields that should change."""

    model_config = ConfigDict(extra="forbid")

    doctor_id: int | None = None
    patient: str | None = None
    reason: str | None = None
    date: dt.date | None = None
    start: int | None = None
    duration: int | None = None
    status: Status | None = None


class Visit(BaseModel):
    id: int
    doctor_id: int
    patient: str
    reason: str
    date: dt.date
    start: int
    duration: int
    status: Status
