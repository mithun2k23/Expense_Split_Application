"""Anonymous device identity: a signed bearer token that names a user id.

No passwords are involved. Tokens are HMAC-SHA256 signed with SECRET_KEY, so they
cannot be forged. Authentication can be swapped for real logins later: everything
else only depends on `get_current_user` returning a user id.
"""
import base64
import hashlib
import hmac
import secrets

from app import config


def _sig(payload: str) -> str:
    return hmac.new(config.SECRET_KEY.encode(), payload.encode(), hashlib.sha256).hexdigest()[:40]


def issue_token(user_id: str) -> str:
    payload = base64.urlsafe_b64encode(user_id.encode()).decode().rstrip("=")
    return f"{payload}.{_sig(payload)}"


def verify_token(token: str) -> str | None:
    try:
        payload, sig = token.split(".", 1)
        if not hmac.compare_digest(sig, _sig(payload)):
            return None
        return base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)).decode()
    except Exception:
        return None


def new_invite_token() -> str:
    return secrets.token_urlsafe(16)  # 128 bits of CSPRNG randomness
