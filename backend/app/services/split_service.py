"""Expense split calculation. Pure integer arithmetic, deterministic.

Remainder rule (largest remainder method): every participant first gets
floor(amount * weight / total_weight). The leftover minor units are handed out
one each to the participants with the largest fractional remainder; ties go to
the participant listed first. So Rs 100 / 3 -> 3334, 3333, 3333.
"""
from __future__ import annotations

from typing import Iterable, Sequence

from app.utils.errors import SplitError
from app.utils.money import format_minor

SPLIT_TYPES = ("equal", "exact", "percentage", "shares")
BASIS_POINTS_TOTAL = 10000


def allocate(amount_minor: int, weights: Sequence[int]) -> list[int]:
    """Split amount_minor proportionally to integer weights, never losing a unit."""
    total = sum(weights)
    if total <= 0:
        raise SplitError("Total shares must be greater than zero.")
    base = [amount_minor * w // total for w in weights]
    remainders = [amount_minor * w % total for w in weights]
    leftover = amount_minor - sum(base)
    order = sorted(range(len(weights)), key=lambda i: (-remainders[i], i))
    for i in order[:leftover]:
        base[i] += 1
    return base


def calculate_expense_split(
    amount_minor: int,
    split_type: str,
    entries: Iterable[tuple[str, int]],
    currency: str = "INR",
) -> dict[str, int]:
    """Return {member_id: share_minor}.

    entries: (member_id, value) in display order.
      equal      -> value ignored (membership = participation)
      exact      -> value = share in minor units
      percentage -> value = basis points (20% == 2000)
      shares     -> value = integer share count
    Members with value 0 (exact / percentage / shares) are treated as not participating.
    """
    if split_type not in SPLIT_TYPES:
        raise SplitError("Unknown split type.", "INVALID_SPLIT_TYPE")
    if amount_minor <= 0:
        raise SplitError("Amount must be greater than zero.", "INVALID_AMOUNT")
    entries = list(entries)
    ids = [m for m, _ in entries]
    if len(set(ids)) != len(ids):
        raise SplitError("A member appears more than once in the split.")
    if split_type != "equal":
        if any(v < 0 for _, v in entries):
            raise SplitError("Split values cannot be negative.")
        entries = [(m, v) for m, v in entries if v > 0]
    if not entries:
        raise SplitError("Please select at least one participant.", "NO_PARTICIPANTS")

    ids = [m for m, _ in entries]
    if split_type == "equal":
        shares = allocate(amount_minor, [1] * len(ids))
    elif split_type == "shares":
        shares = allocate(amount_minor, [v for _, v in entries])
    elif split_type == "percentage":
        if sum(v for _, v in entries) != BASIS_POINTS_TOTAL:
            raise SplitError("Percentages must add up to 100%.")
        shares = allocate(amount_minor, [v for _, v in entries])
    else:  # exact
        if sum(v for _, v in entries) != amount_minor:
            raise SplitError(f"Split amounts must add up to {format_minor(amount_minor, currency)}.")
        shares = [v for _, v in entries]
    result = dict(zip(ids, shares))
    validate_split(amount_minor, result, currency)
    return result


def validate_split(amount_minor: int, splits: dict[str, int], currency: str = "INR") -> None:
    if not splits:
        raise SplitError("Please select at least one participant.", "NO_PARTICIPANTS")
    if any(v < 0 for v in splits.values()) or sum(splits.values()) != amount_minor:
        raise SplitError(f"Split amounts must add up to {format_minor(amount_minor, currency)}.")
