from typing import List, Optional
from langchain_core.tools import StructuredTool

from agent.tools.base import ToolkitContext
from app.schemas.ticket import TicketCreate, TicketUpdateStatus
from app.services.ticket_service import TicketService
from knowledge.retriever import lookup_policy


def build_support_tools(ctx: ToolkitContext) -> List[StructuredTool]:
    """Builds LangChain tools for policy RAG lookup and support ticket creation."""

    def policy_lookup(query: str) -> str:
        """Searches corporate policy documents (Returns, Refund limits, Shipping SLAs, Warranties) for grounded guidelines."""
        matches = lookup_policy(query, top_k=2)
        res = [{"section": m["section"], "source": m["source"], "text": m["text"]} for m in matches]
        return ctx.record("policy_lookup", {"query": query}, res)

    def create_ticket(
        customer_id: str,
        subject: str,
        description: str,
        category: str = "GENERAL",
        priority: str = "MEDIUM",
        order_id: Optional[str] = None,
        status: str = "OPEN",
    ) -> str:
        """Creates a support ticket ONLY after clarification and explicit customer confirmation."""
        if not ctx.has_prior_turns or not ctx.user_confirmed:
            res = {
                "success": False,
                "confirmation_required": True,
                "error": "Do not create the ticket yet. Ask the customer if they want you to raise a support ticket (a support agent will reply back within 24 hours).",
            }
            return ctx.record("create_ticket", {"blocked": True}, res)

        try:
            effective_customer_id = (
                ctx.customer_id if (ctx.customer_id and ctx.customer_id != "ADMIN") else customer_id
            )
            payload = TicketCreate(
                customer_id=effective_customer_id,
                order_id=order_id,
                category=category,
                priority=priority,
                subject=subject,
                description=description,
            )
            ticket = TicketService.create_ticket(ctx.db, payload)
            if status != "OPEN":
                ticket = TicketService.update_status(
                    ctx.db,
                    ticket.ticket_id,
                    TicketUpdateStatus(status=status, resolution_notes=description),
                )

            ctx.created_ticket_id = ticket.ticket_id
            if status == "ESCALATED" or priority in ["HIGH", "URGENT"]:
                ctx.escalated = True

            res = {
                "success": True,
                "ticket_id": ticket.ticket_id,
                "status": ticket.status,
                "priority": ticket.priority,
            }
        except Exception as exc:
            res = {"success": False, "error": str(exc)}

        return ctx.record(
            "create_ticket",
            {"category": category, "priority": priority, "status": status},
            res,
        )

    return [
        StructuredTool.from_function(policy_lookup),
        StructuredTool.from_function(create_ticket),
    ]
