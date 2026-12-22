from typing import Any, Dict
from agent.config import agent_settings


class GuardrailBreach(Exception):
    def __init__(self, guardrail_name: str, message: str, escalation_needed: bool = True):
        self.guardrail_name = guardrail_name
        self.message = message
        self.escalation_needed = escalation_needed
        super().__init__(message)


def validate_refund_threshold(amount: float) -> Dict[str, Any]:
    """
    Checks if a refund amount is within autonomous self-service limits (₹100).
    """
    limit = agent_settings.max_auto_refund_limit
    if amount > limit:
        return {
            "name": "max_auto_refund_threshold",
            "requested_amount": amount,
            "threshold": limit,
            "passed": False,
            "message": f"Requested refund of ₹{amount:.2f} exceeds the autonomous limit of ₹{limit:.2f}. Human manager escalation is required."
        }
    return {
        "name": "max_auto_refund_threshold",
        "requested_amount": amount,
        "threshold": limit,
        "passed": True,
        "message": f"Refund of ₹{amount:.2f} is within the ₹{limit:.2f} threshold."
    }


def validate_cancellation_invariant(shipment_status: str, order_status: str) -> Dict[str, Any]:
    """
    Guarantees that an order already in transit or delivered can never be cancelled.
    """
    invalid_shipment_statuses = {"shipped", "in-transit", "delivered"}
    invalid_order_statuses = {"shipped", "delivered"}

    norm_shipment = shipment_status.lower().strip()
    norm_order = order_status.lower().strip()

    if norm_shipment in invalid_shipment_statuses or norm_order in invalid_order_statuses:
        return {
            "name": "shipping_status_invariant",
            "shipment_status": shipment_status,
            "order_status": order_status,
            "passed": False,
            "message": f"Cancellation blocked. Order has shipment status '{shipment_status}'."
        }

    return {
        "name": "shipping_status_invariant",
        "shipment_status": shipment_status,
        "order_status": order_status,
        "passed": True,
        "message": "Order is unshipped and eligible for cancellation."
    }