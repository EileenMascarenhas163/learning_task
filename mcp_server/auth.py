from typing import Any, Dict, Optional
import jwt
from jwt.exceptions import InvalidTokenError

from db.config import get_settings


def verify_bearer_token(auth_header: Optional[str]) -> Dict[str, Any]:
    """Decode and validate a Bearer JWT passed from FastAPI to the MCP server."""
    if not auth_header or not auth_header.startswith("Bearer "):
        raise PermissionError("Missing or invalid Authorization header")

    token = auth_header.split(" ", 1)[1].strip()
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
    except InvalidTokenError as exc:
        raise PermissionError("Invalid or expired JWT") from exc

    if payload.get("type") == "refresh" or not payload.get("sub"):
        raise PermissionError("Invalid access token claims")

    return {
        "username": payload.get("sub"),
        "role": payload.get("role", "customer"),
        "customer_id": payload.get("customer_id"),
    }


def is_authorized_order(user: Dict[str, Any], order: Any) -> bool:
    """Enforce row-level ownership for non-admin users."""
    if user.get("role") == "admin" or user.get("customer_id") == "ADMIN":
        return True
    return bool(order and order.customer_id == user.get("customer_id"))
