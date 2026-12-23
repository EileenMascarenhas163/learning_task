import json
from fastapi import APIRouter, Depends, HTTPException, status as http_status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.v1.auth import get_current_user
from app.schemas.support import SupportChatRequest, SupportChatResponse
from agent.core import SupportAgent
from db.session import get_db

router = APIRouter(
    prefix="/support",
    tags=["Autonomous Support Agent"],
    dependencies=[Depends(get_current_user)],
)


def _resolve_customer_id(payload: SupportChatRequest, current_user: dict) -> str:
    """Enforce that non-admin users can only query the support agent as themselves."""
    if current_user.get("role") == "admin":
        return payload.customer_id
    auth_customer_id = current_user.get("customer_id")
    if payload.customer_id and payload.customer_id != auth_customer_id:
        raise HTTPException(
            status_code=http_status.HTTP_403_FORBIDDEN,
            detail="Cannot access support chat for another customer",
        )
    return auth_customer_id


@router.post("/chat", response_model=SupportChatResponse, status_code=http_status.HTTP_200_OK)
def support_chat(
    payload: SupportChatRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    customer_id = _resolve_customer_id(payload, current_user)
    agent = SupportAgent(db=db, customer_id=customer_id)
    #SupportAgent(db=db, customer_id=customer_id, user_jwt=token).
    formatted_history = (
        [{"role": h.role, "message": h.message} for h in payload.history]
        if payload.history
        else None
    )
    result = agent.run(user_message=payload.message, session_history=formatted_history)

    return SupportChatResponse(
        session_id=payload.session_id,
        customer_id=customer_id,
        reply=result["reply"],
        actions_taken=result["actions_taken"],
        guardrail_checks=result["guardrail_checks"],
        escalated=result["escalated"],
        ticket_id=result["ticket_id"],
    )


@router.post("/chat/stream", status_code=http_status.HTTP_200_OK)
def support_chat_stream(
    payload: SupportChatRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    customer_id = _resolve_customer_id(payload, current_user)
    agent = SupportAgent(db=db, customer_id=customer_id)
    formatted_history = (
        [{"role": h.role, "message": h.message} for h in payload.history]
        if payload.history
        else None
    )

    def event_generator():
        for event in agent.stream(user_message=payload.message, session_history=formatted_history):
            yield f"data: {json.dumps(event)}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
