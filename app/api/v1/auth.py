
from datetime import datetime, timedelta, timezone
from typing import Annotated

import jwt
from jwt.exceptions import InvalidTokenError
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from pwdlib import PasswordHash
from db.config import get_settings

from app.models.orm import Customer
from db.session import SessionLocal

settings = get_settings()

password_hash = PasswordHash.recommended()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/login")

# FAKE DATABASE loaded from settings
fake_users_db = {
    settings.auth_username: {
        "username": settings.auth_username,
        "full_name": settings.auth_full_name,
        "hashed_password": password_hash.hash(settings.auth_password),
    }
}

def verify_password(plain_password, hashed_password):
    return password_hash.verify(plain_password, hashed_password)



def authenticate_user(username: str, password: str):
    clean_user = username.strip().lower()
    admin_user = settings.auth_username.strip().lower()
    admin_prefix = admin_user.split('@')[0] if '@' in admin_user else admin_user
    support_user = settings.support_username.strip().lower()

    with SessionLocal() as db:
        # Admin check: supports exact match, case-insensitivity, or username prefix
        if clean_user == admin_user or clean_user == admin_prefix or clean_user == f"{admin_prefix}@gmail.com":
            if password == settings.auth_password or verify_password(password, password_hash.hash(settings.auth_password)):
                return {"username": settings.auth_username, "role": "admin", "name": settings.auth_full_name, "customer_id": "ADMIN"}

        # Support team check
        if clean_user == support_user and password == settings.support_password:
            return {"username": settings.support_username, "role": "support", "name": settings.support_full_name, "customer_id": "SUPPORT"}
        
        # Real DB check for customers
        customer = db.query(Customer).filter(Customer.email == username).first()
        if customer and verify_password(password, customer.hashed_password):
            return {
                "username": customer.email, 
                "role": "customer", 
                "name": customer.name,
                "customer_id": customer.customer_id
            }
    return None


def _create_token(data: dict, expires_delta: timedelta, token_type: str) -> str:
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + expires_delta
    to_encode.update({"exp": expire, "type": token_type})
    return jwt.encode(to_encode, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    delta = expires_delta or timedelta(minutes=settings.access_token_expire_minutes)
    return _create_token(data, delta, token_type="access")


def create_refresh_token(data: dict, expires_delta: timedelta | None = None) -> str:
    delta = expires_delta or timedelta(days=settings.refresh_token_expire_days)
    return _create_token(data, delta, token_type="refresh")


def _lookup_user(username: str) -> dict | None:
    if username == settings.auth_username:
        return {
            "username": settings.auth_username,
            "role": "admin",
            "name": settings.auth_full_name,
            "customer_id": "ADMIN",
        }
    if username == settings.support_username:
        return {
            "username": settings.support_username,
            "role": "support",
            "name": settings.support_full_name,
            "customer_id": "SUPPORT",
        }
    with SessionLocal() as db:
        customer = db.query(Customer).filter(Customer.email == username).first()
        if not customer:
            return None
        return {
            "username": customer.email,
            "role": "customer",
            "name": customer.name,
            "customer_id": customer.customer_id,
        }


def verify_refresh_token(token: str) -> dict:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired refresh token",
    )
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        username: str | None = payload.get("sub")
        if not username or payload.get("type") != "refresh":
            raise credentials_exception
        user = _lookup_user(username)
        if not user:
            raise credentials_exception
        return user
    except InvalidTokenError:
        raise credentials_exception


async def get_current_user(token: Annotated[str, Depends(oauth2_scheme)]):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
        username: str = payload.get("sub")
        role: str = payload.get("role")
        customer_id: str = payload.get("customer_id")
        if username is None or payload.get("type") == "refresh":
            raise credentials_exception
        if not _lookup_user(username):
            raise credentials_exception
    except InvalidTokenError:
        raise credentials_exception

    return {"username": username, "role": role, "customer_id": customer_id}


def ensure_customer_or_admin(current_user: dict, target_customer_id: str | None) -> None:
    """Rejects requests where a non-admin/non-support user attempts to access another customer's resource."""
    if current_user.get("role") in {"admin", "support"}:
        return
    if not target_customer_id or current_user.get("customer_id") != target_customer_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this customer resource",
        )