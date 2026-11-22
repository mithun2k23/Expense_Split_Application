from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

Name = Field(min_length=1, max_length=60)
MAX_MINOR = 100_000_000_000  # 1 billion major units, keeps arithmetic far from any limit


class PurgeIn(BaseModel):
    password: str = Field(min_length=1, max_length=200)


class TripCreate(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    your_name: str = Name
    currency: str = Field(default="INR", min_length=3, max_length=3)
    start_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")

    @field_validator("name", "your_name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("must not be blank")
        return v


class TripUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=80)
    currency: Optional[str] = Field(default=None, min_length=3, max_length=3)
    start_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    end_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    simplify_debts: Optional[bool] = None
    allow_edit: Optional[bool] = None
    allow_delete: Optional[bool] = None


class JoinRequest(BaseModel):
    name: str = Name


class ClaimRequest(BaseModel):
    member_id: str


class MemberCreate(BaseModel):
    name: str = Name


class MemberUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=60)
    upi_id: Optional[str] = Field(default=None, max_length=80)
    color: Optional[str] = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")


class SplitEntry(BaseModel):
    member_id: str
    # equal: ignored | exact: minor units | percentage: basis points (20% = 2000) | shares: count
    value: int = Field(default=0, ge=0, le=MAX_MINOR)


class ExpenseIn(BaseModel):
    description: str = Field(min_length=1, max_length=120)
    amount_minor: int = Field(gt=0, le=MAX_MINOR)
    paid_by_member_id: str
    split_type: Literal["equal", "exact", "percentage", "shares"] = "equal"
    splits: list[SplitEntry] = Field(min_length=1, max_length=100)
    category: Optional[str] = None
    expense_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class SettlementIn(BaseModel):
    from_member_id: str
    to_member_id: str
    amount_minor: int = Field(gt=0, le=MAX_MINOR)
    payment_method: Optional[str] = "Cash"
    note: Optional[str] = Field(default=None, max_length=200)
    settlement_date: Optional[str] = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    allow_overpay: bool = False
