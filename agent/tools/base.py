import json
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session


class ToolkitContext:
    """Shared DB session, customer scope, and audit/guardrail state for agent tools."""

    def __init__(self, db: Session, customer_id: Optional[str] = None):
        self.db = db
        self.customer_id = customer_id
        self.action_audit_trail: List[Dict[str, Any]] = []
        self.guardrail_checks: List[Dict[str, Any]] = []
        self.escalated: bool = False
        self.created_ticket_id: Optional[str] = None
        self.has_prior_turns: bool = False
        self.user_confirmed: bool = False

    def is_authorized_order(self, order: Any) -> bool:
        if not self.customer_id or self.customer_id == "ADMIN":
            return True
        return order.customer_id == self.customer_id

    def record(self, tool: str, tool_input: Dict[str, Any], output: Any) -> str:
        self.action_audit_trail.append({"tool": tool, "input": tool_input, "output": output})
        return json.dumps(output)
