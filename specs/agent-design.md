# Agent Design Architecture & Process Flow

## 1. Agent Design Architecture

* **Framework**: LangChain (`ChatGoogleGenerativeAI`, `StructuredTool`) + LangGraph (`StateGraph`, `ToolNode`).
* **Config ([agent/config.py](../agent/config.py))**: Loaded from `.env` (`GEMINI_API_KEY` as `SecretStr`, `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS`, `GEMINI_TEMPERATURE`, `GEMINI_THINKING_BUDGET=0`, `MAX_AUTO_REFUND_LIMIT`, `MAX_AGENT_ITERATIONS`).
* **Modular Tools ([agent/tools/](../agent/tools/__init__.py))**:
  * `order_tools.py`: `get_order_details`, `get_shipment_status`, `cancel_order`, `process_refund`
  * `support_tools.py`: `policy_lookup` (ChromaDB RAG), `create_ticket`
* **Guardrails ([agent/guardrails.py](../agent/guardrails.py))**:
  * `validate_refund_threshold(amount)`: blocks autonomous refunds `> ₹100.00`.
  * `validate_cancellation_invariant(shipment_status, order_status)`: blocks cancelling `shipped`, `in-transit`, or `delivered` orders.
* **Security / Identity Isolation**:
  * `customer_id` is resolved strictly from the verified JWT in `_resolve_customer_id`.
  * `_get_customer_context()` pre-loads only `WHERE Order.customer_id == self.customer_id`.
  * `ToolkitContext.is_authorized_order(order)` enforces row-level ownership on every tool call.
* **Clarification-First Ticket Policy**:
  * `create_ticket` is blocked when `has_prior_turns == False`. The agent must ask for more information first and only create a ticket if the issue remains unresolved in a follow-up turn.

## 2. Support Agent Process Flow

```mermaid
flowchart TD
    U["Customer sends message\nPOST /api/v1/support/chat/stream"] --> JWT["Verify JWT & resolve customer_id\n(_resolve_customer_id)"]
    JWT --> CTX["Pre-load recent orders for customer_id\n(_get_customer_context)"]
    CTX --> AGENT["LangGraph: agent node\n(ChatGoogleGenerativeAI + SYSTEM_INSTRUCTION)"]
    AGENT --> DECIDE{"Tool calls requested\nand iterations < max?"}

    DECIDE -- "Yes" --> TOOLS["LangGraph: ToolNode\n(order_tools / support_tools)"]
    TOOLS --> CHECK{"Tool == create_ticket?"}
    CHECK -- "has_prior_turns == False" --> BLOCK["Return error: Ask for more info first"]
    CHECK -- "has_prior_turns == True" --> EXEC["Execute tool & record audit trail"]
    BLOCK --> AGENT
    EXEC --> AGENT

    DECIDE -- "No (Final Text)" --> SSE["Stream text chunks via SSE\ndata: {type: 'chunk', content}"]
    SSE --> DONE["Emit final event\ndata: {type: 'done', ticket_id, escalated}"]
```
