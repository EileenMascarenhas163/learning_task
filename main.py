import logging
from datetime import timedelta
from typing import Annotated

from fastapi import Cookie, Depends, FastAPI, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.security import OAuth2PasswordRequestForm

from app.api.v1.auth import (
    authenticate_user,
    create_access_token,
    create_refresh_token,
    verify_refresh_token,
)
from app.api.v1.endpoints import (
    analytics,
    customer,
    fullfillment_center,
    inventory,
    order,
    payment,
    product,
    shipment,
    support,
      ticket,
)
from db.config import get_settings

settings = get_settings()

app = FastAPI(
    title="RetailCo E-commerce API",
    version="1.0.0",
    description="API for managing customers, products, orders, inventory, and shipments.",
)



# CORS middleware for Cloud Run ingress and local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

REFRESH_COOKIE_NAME = "refresh_token"
REFRESH_COOKIE_PATH = "/"


def _issue_session_tokens(response: Response, user: dict) -> dict:
    """Create access & refresh tokens and attach the HTTP-only refresh cookie."""
    claims = {
        "sub": user["username"],
        "role": user["role"],
        "name": user["name"],
        "customer_id": user.get("customer_id"),
    }
    access_token = create_access_token(
        data=claims,
        expires_delta=timedelta(minutes=settings.access_token_expire_minutes),
    )
    refresh_token = create_refresh_token(data={"sub": user["username"]})
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.is_prod,
        samesite="lax",
        path=REFRESH_COOKIE_PATH,
        max_age=settings.refresh_token_expire_days * 24 * 60 * 60,
    )
    return {"access_token": access_token, "token_type": "bearer"}


@app.post("/api/v1/login")
async def login(
    response: Response,
    form_data: Annotated[OAuth2PasswordRequestForm, Depends()],
):
    user = authenticate_user(form_data.username, form_data.password)
    if not user:
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    return _issue_session_tokens(response, user)


@app.post("/api/v1/auth/refresh")
async def refresh_access_token(
    response: Response,
    refresh_token: Annotated[str | None, Cookie()] = None,
):
    if not refresh_token:
        raise HTTPException(status_code=401, detail="Missing refresh token")
    user = verify_refresh_token(refresh_token)
    return _issue_session_tokens(response, user)


@app.post("/api/v1/auth/logout")
async def logout(response: Response):
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        secure=settings.is_prod,
        samesite="lax",
    )
    return {"detail": "Logged out"}


# Include retail routers
app.include_router(customer.router, prefix="/v1")
app.include_router(product.router, prefix="/v1")
app.include_router(inventory.router, prefix="/v1")
app.include_router(order.router, prefix="/v1")
app.include_router(shipment.router, prefix="/v1")
app.include_router(fullfillment_center.router, prefix="/v1")
app.include_router(payment.router, prefix="/v1")
app.include_router(analytics.router, prefix="/v1")
app.include_router(ticket.router, prefix="/api/v1")
app.include_router(support.router, prefix="/api/v1")


@app.get("/health")
def health():
    """Liveness & readiness probe endpoint."""
    return {"status": "ok"}


@app.on_event("startup")
def warmup_policy_retriever():
    try:
        from knowledge.retriever import PolicyRetriever
        PolicyRetriever.get_instance()
    except Exception as exc:
        logging.warning("PolicyRetriever warmup skipped: %s", exc)




@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logging.exception("Unhandled error on %s %s", request.method, request.url.path, exc_info=exc)
    response = JSONResponse(status_code=500, content={"detail": "Internal server error"})
    origin = request.headers.get("origin")
    if origin and origin in settings.cors_origin_list:
        response.headers["Access-Control-Allow-Origin"] = origin
        response.headers["Access-Control-Allow-Credentials"] = "true"
    return response


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=settings.host, port=settings.port)