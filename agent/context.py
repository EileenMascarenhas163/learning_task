import re
from typing import Any, Dict, List, Optional

from langchain_core.messages import AIMessage, AnyMessage, HumanMessage
from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.orm import Order, Shipment

_CONFIRM_RE = re.compile(
    r"\b(yes|yeah|yep|confirm|confirmed|proceed|go ahead|do it|ok|okay|sure|approve|approved)\b",
    re.IGNORECASE,
)


def extract_text(content: Any) -> str:
    """Normalize LangChain/Gemini message content into plain text."""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts = [
            block if isinstance(block, str) else str(block.get("text", ""))
            for block in content
            if isinstance(block, (str, dict))
        ]
        return "".join(p for p in parts if p)
    return str(content or "")


def to_langchain_messages(
    user_message: str,
    session_history: Optional[List[Dict[str, str]]] = None,
) -> List[AnyMessage]:
    """Convert raw session history dicts + latest user message into LangChain messages."""
    lc_messages: List[AnyMessage] = []
    for turn in session_history or []:
        text = turn.get("message", "")
        if not text:
            continue
        cls = AIMessage if turn.get("role") == "assistant" else HumanMessage
        lc_messages.append(cls(content=text))
    lc_messages.append(HumanMessage(content=user_message))
    return lc_messages


def is_explicit_confirmation(text: str) -> bool:
    return bool(_CONFIRM_RE.search(text or ""))


def get_customer_context(db: Session, customer_id: Optional[str]) -> str:
    """Fetch a read-only summary of the authenticated customer's latest 5 orders."""
    if not customer_id or customer_id == "ADMIN":
        return ""
    orders = list(
        db.scalars(
            select(Order)
            .where(Order.customer_id == customer_id)
            .order_by(desc(Order.created_at), desc(Order.order_id))
            .limit(5)
        ).all()
    )
    if not orders:
        return f"Authenticated Customer ID: {customer_id} (no recent orders)."

    lines = [f"Authenticated Customer ID: {customer_id}", "Recent Orders:"]
    for o in orders:
        ship = db.scalar(select(Shipment).where(Shipment.order_id == o.order_id))
        ship_info = f", shipment={ship.status} ({ship.tracking_number})" if ship else ", shipment=not_dispatched"
        lines.append(f"- {o.order_id}: status={o.status}, total=₹{float(o.total_amount):.2f}{ship_info}")
    return "\n".join(lines)
