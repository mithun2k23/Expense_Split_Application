"""Integer money helpers. Money is ALWAYS an int number of minor units (paise for INR)."""
from __future__ import annotations

import re
from decimal import Decimal, InvalidOperation

CURRENCY_SYMBOLS = {"INR": "₹", "USD": "$", "EUR": "€", "GBP": "£"}
_AMOUNT_RE = re.compile(r"^\s*[^\d\-.]*\s*(\d[\d,]*)?(?:\.(\d{1,2}))?\s*$")


def parse_amount(text: str) -> int:
    """'720', '720.5', '₹1,200.50' -> minor units (72000, 72050, 120050). No floats."""
    m = _AMOUNT_RE.match(str(text))
    if not m or (m.group(1) is None and m.group(2) is None):
        raise ValueError(f"Invalid amount: {text!r}")
    whole = int((m.group(1) or "0").replace(",", ""))
    frac = (m.group(2) or "").ljust(2, "0")
    return whole * 100 + int(frac or "0")


def _group_indian(n: int) -> str:
    s = str(n)
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts) + "," + tail


def _group_western(n: int) -> str:
    return f"{n:,}"


def format_minor(minor: int, currency: str = "INR", *, signed: bool = False) -> str:
    """72000 -> '₹720.00'; 12345678 -> '₹1,23,456.78' (INR grouping)."""
    sign = "-" if minor < 0 else ("+" if signed and minor > 0 else "")
    whole, frac = divmod(abs(minor), 100)
    grouped = _group_indian(whole) if currency == "INR" else _group_western(whole)
    symbol = CURRENCY_SYMBOLS.get(currency, currency + " ")
    return f"{sign}{symbol}{grouped}.{frac:02d}"


def decimal_to_minor(value: Decimal | str) -> int:
    try:
        d = Decimal(str(value))
    except InvalidOperation as e:  # pragma: no cover
        raise ValueError(str(e))
    return int((d * 100).to_integral_value())
