# RetailCo Operations & AI Support — Specifications

This folder contains the architecture, database, class, API, and AI agent design specifications for the RetailCo platform.

## Documents
1. [Overall System Architecture](architecture.md) — Frontend portals, FastAPI backend, authentication, SQLite persistence, and RAG/Agent layers.
2. [ER Diagram](er-diagram.md) — SQLite relational schema across all 9 tables (`customers`, `fulfilment_centres`, `products`, `inventory`, `orders`, `order_items`, `payments`, `shipments`, `support_tickets`).
3. [Class Diagram](class-diagram.md) — Domain ORM models, service/repository layers, and LangChain/LangGraph agent classes.
4. [Agent Design & Process Flow](agent-design.md) — LangGraph `StateGraph`, tool modules, guardrails, clarification-first ticket policy, and SSE streaming flow.
5. [API Specification](api-spec.md) — Endpoints, authentication, request/response contracts, and role permissions.
