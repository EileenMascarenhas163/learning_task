# Overall System Architecture

## High-Level Component Overview

```mermaid
flowchart LR
    subgraph Client["React + Vite Frontend (Port 5173)"]
        C["/customer/* Portal\nCatalog, Cart, Orders, Track, Support AI"]
        A["/admin/* Portal\nDashboard, Orders, Inventory, Products, Shipments, Centres"]
        S["/support/ticket Portal\nTicket Queue & Resolution"]
    end

    subgraph API["FastAPI Backend (Port 8000)"]
        AUTH["Auth & Cookies\nJWT Access (Memory) + HttpOnly Refresh Cookie"]
        REST["REST Routers\n/v1/* & /api/v1/tickets"]
        SUP["Support AI Router\n/api/v1/support/chat & /stream (SSE)"]
        SVC["Service & Repository Layer"]
    end

    subgraph Agent["LangChain + LangGraph Agent"]
        LG["SupportAgent\n(core.py + graph.py + context.py)"]
        TK["AgentToolkit\norder_tools + support_tools"]
        GR["Guardrails\nRefund Limit (₹10,000) + Cancellation Invariant"]
    end

    subgraph Data["Data & Knowledge"]
        DB[("SQLite\nretailco.db")]
        CHROMA[("ChromaDB\nPolicy Vector Store")]
        LLM["Google Gemini\nChatGoogleGenerativeAI"]
    end

    C -->|"/api, /v1 proxy"| API
    A -->|"/api, /v1 proxy"| API
    S -->|"/api, /v1 proxy"| API

    AUTH --> DB
    REST --> SVC --> DB
    SUP --> LG
    LG --> LLM
    LG --> TK
    TK --> GR
    TK --> SVC
    TK --> CHROMA
```

## Security & Session Design
* **Short-lived Access Token**: Stored **in memory only** (`state.token` in React) and sent via `Authorization: Bearer <token>`.
* **HttpOnly Refresh Cookie**: Set on `POST /api/v1/login` (`httponly=True`, `samesite="lax"`, `path="/"`), used by `POST /api/v1/auth/refresh` to silently restore sessions on page reload and `401` expiry.
* **Role-Based Portals**:
  * `admin` → `/admin/*` (`/admin/login`)
  * `customer` → `/customer/*` (`/customer/login`)
  * `support` → `/support/ticket` (`/support/login`)
* **Row-Level Ownership**: Non-admin/non-support endpoints and `AgentToolkit` enforce `customer_id == current_user["customer_id"]`.
