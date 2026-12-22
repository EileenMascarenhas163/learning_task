from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatMessage(BaseModel):
    role: str = Field(..., description="'user' or 'assistant'")
    message: str


class SupportChatRequest(BaseModel):
    customer_id: str = Field(..., max_length=50)
    session_id: str = Field(..., max_length=100)
    message: str = Field(..., min_length=1)
    history: Optional[List[ChatMessage]] = Field(default_factory=list)


class SupportChatResponse(BaseModel):
    session_id: str
    customer_id: str
    reply: str
    actions_taken: List[Dict[str, Any]] = Field(default_factory=list)
    guardrail_checks: List[Dict[str, Any]] = Field(default_factory=list)
    escalated: bool = False
    ticket_id: Optional[str] = None