# RetailCo Engineering & Architecture Learning Guide

This guide explains **what was implemented**, **how it works in this codebase**, **what architectural decisions were made**, and **how unimplemented production patterns can be added**.

---

## 1. Object-Oriented Programming (OOP)

### How We Implemented It
* **Inheritance & Shared Context**:
  * [`ToolkitContext`](agent/tools/base.py) holds shared state (`db`, `customer_id`, `action_audit_trail`, `guardrail_checks`, `has_prior_turns`, `user_confirmed`) and shared methods (`is_authorized_order()`, `record()`).
  * [`AgentToolkit`](agent/tools/__init__.py) inherits from `ToolkitContext` and exposes `get_langchain_tools()`.
* **Encapsulation**:
  * [`SupportAgent`](agent/core.py) hides LangGraph compilation (`_build_graph`), turn preparation (`_prepare_turn`), and error handling behind two clean public methods: `run()` and `stream()`.
  * Service classes ([`OrderService`](app/services/order_service.py), [`ShipmentService`](app/services/shipment_service.py), [`TicketService`](app/services/ticket_service.py), [`AnalyticsService`](app/services/analytics_service.py)) encapsulate business rules away from FastAPI route handlers.
* **Domain Modeling**:
  * SQLAlchemy ORM classes in [app/models/orm.py](app/models/orm.py) (`Customer`, `Product`, `Inventory`, `Order`, `OrderItem`, `Payment`, `Shipment`, `SupportTicket`, `FulfilmentCentre`) inherit from `Base`.
  * Pydantic settings classes ([`Settings`](db/config.py), [`AgentSettings`](agent/config.py)) inherit from `BaseSettings` with `@property` helpers (`is_prod`, `cors_origin_list`, `fallback_model_list`).

### Decisions Taken
* **Stateless `@staticmethod` services vs. stateful classes**: `OrderService` and `TicketService` use `@staticmethod` because they only need a per-request `db: Session`, whereas `SupportAgent` and `ToolkitContext` are instantiated per chat request because they track per-turn audit trails and confirmation flags.
* **Composition for tools**: `build_order_tools(ctx)` and `build_support_tools(ctx)` take `ToolkitContext` via composition so tool files stay small and modular.

#### Backend Code Example (Inheritance + Encapsulation)
```python
# agent/tools/base.py
class ToolkitContext:
    def __init__(self, db: Session, customer_id: Optional[str] = None):
        self.db = db
        self.customer_id = customer_id
        self.action_audit_trail: List[Dict[str, Any]] = []

    def is_authorized_order(self, order: Any) -> bool:
        if not self.customer_id or self.customer_id == "ADMIN":
            return True
        return order.customer_id == self.customer_id

# agent/tools/__init__.py
class AgentToolkit(ToolkitContext):
    def get_langchain_tools(self) -> List[StructuredTool]:
        return [*build_order_tools(self), *build_support_tools(self)]
```

#### Backend Service Encapsulation Example (Thin Route → Service Class)
```python
# app/api/v1/endpoints/shipment.py (thin route handler)
@router.put("/{shipment_id}/status", response_model=ShipmentSchema, status_code=status.HTTP_200_OK)
def update_shipment_status(shipment_id: str, status: str, db: Session = Depends(get_db)):
    shipment = ShipmentService.update_shipment_status(db, shipment_id, status)
    if not shipment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found")
    return shipment

# app/services/shipment_service.py (business rules encapsulated in service)
class ShipmentService:
    @staticmethod
    def update_shipment_status(db: Session, shipment_id: str, status: str):
        shipment = ShipmentRepository.get_by_id(db, shipment_id)
        if not shipment:
            raise HTTPException(status_code=404, detail="Shipment not found")

        updated_shipment = ShipmentRepository.update_status(db, shipment, status)
        if status == 'delivered':
            OrderService.update_order_status(db, shipment.order_id, 'delivered')
        elif status == 'in-transit':
            OrderService.update_order_status(db, shipment.order_id, 'shipped')
        elif status == 'cancelled':
            OrderService.update_order_status(db, shipment.order_id, 'cancelled')
        db.commit()
        db.refresh(updated_shipment)
        return updated_shipment

# app/api/v1/endpoints/analytics.py (stateful service example)
@router.get("/dashboard-kpis", response_model=DashboardAnalyticsResponse)
def get_dashboard_kpis(region: Optional[str] = None, category: Optional[str] = None, date_range: str = "all", db: Session = Depends(get_db)):
    return AnalyticsService(db).get_dashboard_kpis(region=region, category=category, date_range=date_range)
```

---

## 2. REST API

### Protocol Lifecycle (Request → Response)
1. **Client**: React calls `fetch('/v1/orders/...')` with `credentials: 'include'` and `Authorization: Bearer <token>`.
2. **Dev Proxy / Ingress**: Vite `server.proxy` ([frontend/vite.config.js](frontend/vite.config.js)) forwards `/api`, `/v1`, `/health` to FastAPI (`127.0.0.1:8000`); in production [nginx.conf](frontend/nginx.conf) does the same.
3. **Middleware**: `CORSMiddleware` ([main.py](main.py)) validates `Origin` and `Access-Control-Allow-Credentials`.
4. **Routing & Dependencies**: FastAPI matches the `APIRouter` and runs `Depends(get_current_user)` (JWT verification) + `Depends(get_db)` (SQLAlchemy session).
5. **Validation & Business Logic**: Pydantic validates the request body/query/path params; the service layer executes DB operations.
6. **Serialization & Error Handling**: Pydantic `response_model` serializes ORM objects to JSON (or `StreamingResponse` for SSE), and `unhandled_exception_handler` catches unexpected `500` errors while logging the traceback.

### Path Parameters & Query Parameters
* **Path Parameters** identify a specific resource:
  * `GET /v1/orders/{order_id}`, `PATCH /v1/customers/{customer_id}`, `PUT /v1/shipments/{shipment_id}/status`, `PUT /api/v1/tickets/{ticket_id}/status`.
* **Query Parameters** filter, search, or paginate collections:
  * `GET /v1/orders/?skip=0&limit=10&status=confirmed&search=ORD1001`
  * `GET /v1/products/?skip=0&limit=10&category=Electronics&search=...`
  * `GET /v1/analytics/dashboard-kpis?region=Mumbai&category=Electronics&date_range=7d`

#### Backend API Example (Path + Query + Auth Dependency)
```python
# app/api/v1/endpoints/order.py
@router.get("/", response_model=List[OrderSchema], status_code=http_status.HTTP_200_OK)
def list_orders(
    customer_id: Optional[str] = None,
    status: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(10, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = select(OrderModel).order_by(desc(OrderModel.created_at), desc(OrderModel.order_id))
    if current_user.get("role") != "admin":
        stmt = stmt.where(OrderModel.customer_id == current_user.get("customer_id"))
    ...
    return [serialize_order(order) for order in db.scalars(stmt.offset(skip).limit(limit)).all()]

@router.put("/{order_id}/status", response_model=OrderSchema)
def update_status(order_id: str, status: str, current_user: dict = Depends(get_current_user), db: Session = Depends(get_db)):
    ...
```

### Payload Validation & Serialization (Pydantic)
* **Input Validation**:
  * [`SignupRequest`](app/api/v1/endpoints/customer.py) validates email (`EmailStr`), 10-digit phone (`pattern=r'^\d{10}$'`), and trimmed lengths via `@field_validator`.
  * [`SupportChatRequest`](app/schemas/support.py) enforces `min_length=1` on `message` and `max_length` bounds.
  * [`AgentSettings`](agent/config.py) wraps `gemini_api_key` in `SecretStr` so keys are never accidentally printed in logs.
* **Serialization**:
  * Response schemas (`Order`, `ProductSchema`, `TicketResponse`, `DashboardAnalyticsResponse`) use `ConfigDict(from_attributes=True)` to convert SQLAlchemy ORM objects directly to JSON.
* **Decision**: Relaxed the `Order` output schema in [app/schemas/order.py](app/schemas/order.py) to accept `_-` in IDs (`^[a-zA-Z0-9_-]+$`) and nullable `created_at` so legacy/seeded rows don't cause `ResponseValidationError` (`500`).

#### Backend Pydantic Example (`SignupRequest`, `Order`, `SecretStr`)
```python
# app/api/v1/endpoints/customer.py
class SignupRequest(BaseModel):
    name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    phone_number: str = Field(pattern=r'^\d{10}$')
    address: str = Field(min_length=5, max_length=500)
    city: str = Field(min_length=2, max_length=100)
    password: str = Field(min_length=8, max_length=128)

# agent/config.py
class AgentSettings(BaseSettings):
    gemini_api_key: SecretStr = SecretStr("")
    gemini_model: str = "gemini-3.5-flash-lite"
```

### Query Filtering, Limit/Offset vs. Cursor-Based Pagination
* **Implemented (Limit / Offset)**:
  * Endpoints accept `skip: int = Query(0, ge=0)` and `limit: int = Query(10, ge=1, le=100)` alongside `ilike` search and exact-match filters (`status`, `category`), applied via `stmt.offset(skip).limit(limit)`.
  * Frontend [`TableControls.jsx`](frontend/src/components/TableControls.jsx) drives `Page N` with `← Previous` / `Next →`.
* **Not Implemented — Cursor-Based Pagination (How to Implement)**:
  * With large tables, `OFFSET 100000` slows down because the DB scans and discards 100,000 rows.
  * To implement cursor pagination:
    1. Accept `cursor_created_at: Optional[datetime]` and `cursor_id: Optional[str]` instead of `skip`.
    2. Filter with keyset comparison:
       ```python
       stmt = stmt.where(
           tuple_(OrderModel.created_at, OrderModel.order_id) < (cursor_created_at, cursor_id)
       ).order_by(desc(OrderModel.created_at), desc(OrderModel.order_id)).limit(limit)
       ```
    3. Return `next_cursor` from the last item so the frontend passes it on the next page request.
* **Decision**: Chose `skip`/`limit` because the demo dataset is small and `TableControls` supports arbitrary page stepping simply.

### JWT Access Token & Refresh Cookie (Easy Flow + Diagram)
* **How it works**:
  1. User submits username/password to `POST /api/v1/login`.
  2. Backend verifies credentials (`authenticate_user` in [app/api/v1/auth.py](app/api/v1/auth.py)) and issues:
     * Short-lived **JWT `access_token`** (`type: "access"`, `exp: +30m`) in the JSON response → stored **in memory only** (`state.token`).
     * Long-lived **JWT `refresh_token`** (`type: "refresh"`, `exp: +7d`) in an **`HttpOnly` cookie** (`SameSite=Lax`, `Path=/`).
  3. Every API call sends `Authorization: Bearer <access_token>`.
  4. On page reload or `401 Unauthorized`, the frontend calls `POST /api/v1/auth/refresh` with `credentials: 'include'`—the browser automatically attaches the `HttpOnly` cookie and receives a fresh `access_token`.

```mermaid
sequenceDiagram
    participant U as React App (Memory: state.token)
    participant B as Browser Cookie Jar (HttpOnly)
    participant API as FastAPI (/api/v1)

    U->>API: POST /api/v1/login (username, password)
    API-->>B: Set-Cookie: refresh_token=JWT (HttpOnly, SameSite=Lax)
    API-->>U: 200 OK { access_token: JWT }

    U->>API: GET /v1/orders/ (Authorization: Bearer access_token)
    API-->>U: 200 OK (orders JSON)

    Note over U,B: User refreshes tab (state.token in memory is cleared)
    U->>API: POST /api/v1/auth/refresh (credentials: 'include')
    B-->>API: Sends refresh_token cookie automatically
    API-->>B: Rotates refresh_token cookie
    API-->>U: 200 OK { access_token: new_JWT }
```

---

## 3. Database

### Schema Design
* **Implemented**: 9 normalized relational tables in [app/models/orm.py](app/models/orm.py):
  * `customers` (1) → (N) `orders`, `support_tickets`
  * `fulfilment_centres` (1) → (N) `inventory`
  * `products` (1) → (N) `inventory`, (M:N) `orders` via `order_items`
  * `orders` (1) → (N) `order_items`, `payments`, `shipments`, `support_tickets`
* **Decision**: Migrated from MySQL to **SQLite** (`sqlite:///./retailco.db`) with `PRAGMA foreign_keys=ON` ([db/session.py](db/session.py)) so the entire demo runs zero-config locally without external DB servers.

### Joins & ORM Fundamentals
* **ORM Fundamentals**: Uses SQLAlchemy 2.0 typed `Mapped[...]` + `mapped_column(...)`, `relationship(back_populates=...)`, and `SessionLocal` (`autoflush=False, expire_on_commit=False`) injected per request via `get_db()`.
* **Joins**:
  * Many-to-many join: `Product.orders` uses `secondary="order_items"`.
  * Relationship traversal: `serialize_order` reads `order.order_items` and `order.payments`; `OrderService` reads `inv.centre.city` to prioritize local-city warehouses.

#### Backend ORM & Session Example
```python
# app/models/orm.py
class Order(Base):
    __tablename__ = "orders"
    order_id: Mapped[str] = mapped_column(String(50), primary_key=True)
    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.customer_id"))
    status: Mapped[str] = mapped_column(String(20))
    order_items: Mapped[list["OrderItem"]] = relationship(back_populates="order")
    payments: Mapped[list["Payment"]] = relationship(back_populates="order")

# db/session.py
connect_args = {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
engine = create_engine(settings.database_url, connect_args=connect_args)

def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
```

### Schema Migration
* **Existing files**: Alembic migration scaffolding exists in [db/schema/migrations/](db/schema/migrations/env.py).
* **Decision for Demo**: Used `Base.metadata.create_all(bind=engine)` in [db/seed.py](db/seed.py) to create all SQLite tables cleanly in one command (`python -m db.seed`).
* **How to Use Migrations in Production**:
  1. Point `sqlalchemy.url` in `alembic.ini` / `env.py` to `settings.database_url`.
  2. Run `alembic revision --autogenerate -m "describe change"`.
  3. Apply safely with `alembic upgrade head` (preserves existing rows and supports rollbacks via `alembic downgrade -1`).

### Optimization & Query Performance Tuning
* **Implemented**:
  * Index definitions & rationale in [db/indexes/01_indexes.sql](db/indexes/01_indexes.sql) and [db/indexes/rationale.md](db/indexes/rationale.md).
  * `limit`/`offset` pagination (`PAGE_SIZE = 10`) on admin tables.
  * Removed `caching/` (Redis timeout caused multi-second startup delays) and removed the unused analytics DB connection pool in [db/session.py](db/session.py).
  * Pre-loaded the customer's latest 5 orders in `get_customer_context()` ([agent/context.py](agent/context.py)) so status questions resolve in 1 LLM call.
* **Not Implemented / How to Tune Further**:
  * **Eager loading (`selectinload` / `joinedload`)**: `serialize_order()` accesses `order.order_items` and `order.payments` per order (N+1 queries). Adding `.options(selectinload(Order.order_items), selectinload(Order.payments))` in `list_orders` reduces N+1 queries to 3 total queries.
  * **Composite index**: Adding an index on `(customer_id, created_at)` speeds up customer order history and `get_customer_context()`.

---

## 4. React

### `async` / `await`
* Used throughout for non-blocking HTTP and stream operations:
  * [`apiRequest`](frontend/src/state.js) awaits `fetch(...)`, handles `401` refresh (`await refreshAccessToken()`), and parses JSON.
  * [`loadViewDataForRole`](frontend/src/services/viewLoader.js) uses `await Promise.all([...])` to fetch dashboard tables in parallel.
  * [`SupportChatWidget.jsx`](frontend/src/components/SupportChatWidget.jsx) uses an `await reader.read()` loop with `TextDecoder` to render SSE text chunks in real time.

### Architecture & Component-Based UI
* **Entry & Routing**: [main.jsx](frontend/src/main.jsx) wraps [`App.jsx`](frontend/src/App.jsx) in `<BrowserRouter>`.
* **Role-Guarded Portals**: `<RequireRole allowedRole="admin" | "customer" | "support" />` separates `/admin/*`, `/customer/*`, and `/support/ticket` (with dedicated `/admin/login`, `/customer/login`, `/support/login`).
* **Reusable Components**: `Sidebar`, `TopBar`, `Modal`, `ToastContainer`, `TableControls`, `SupportChatWidget`, plus role-specific views under `src/views/`.

### Client-Side State Management
* **How Implemented**:
  * [state.js](frontend/src/state.js) holds shared `state` (`user`, `token`, `cart`, `adminData`, `supportTickets`, `adminPagination`) with a lightweight pub/sub (`subscribeState`).
  * [`AppContext.jsx`](frontend/src/context/AppContext.jsx) subscribes to `state.js` and provides `appState`, `setView`, `showModal`, `showToast`, `supportChatOpen`, and table handlers to any component via `useApp()`.
  * Per-user shopping cart is persisted in `localStorage` under `retailco_cart_<userId>`.

### Input Validation
* **Profile Form**: [`profileValidation.js`](frontend/src/views/customer/profileValidation.js) + [`CustomerProfileView.jsx`](frontend/src/views/customer/CustomerProfileView.jsx) validate name (`>= 2`), phone (`10` digits), address (`>= 5`), and city live on input, disabling Save until valid.
* **Auth & Admin Modals**: [`LoginScreen.jsx`](frontend/src/components/LoginScreen.jsx) validates signup fields in [`auth.js`](frontend/src/auth.js); [`AddInventoryModal.jsx`](frontend/src/views/admin/AddInventoryModal.jsx) and [`AdjustStockModal.jsx`](frontend/src/views/admin/AdjustStockModal.jsx) prevent exceeding warehouse capacity (`current_load <= capacity`).

### `useEffect`
* **Session Restore on Boot** (`AppContext.jsx`): Runs once on mount (`[]`)—if `state.user` exists without `state.token`, calls `refreshAccessToken()`.
* **Route-Driven Data Loading** (`AppContext.jsx`): Watches `[location.pathname, appState.token, appState.user]` to fetch data whenever the URL changes (including browser Back/Forward).
* **Chart.js Lifecycle** (`DashboardCharts.jsx`): Creates `Chart` instances when `activeOrders` / `prodMap` change and destroys them in the `useEffect` cleanup function to prevent canvas memory leaks.
* **Auto-Scroll** (`SupportChatWidget.jsx`): Scrolls to `listEndRef` whenever `messages` or `supportChatOpen` updates.

### Handling Auth Headers, Loading & Errors
* **Auth Headers**: `apiRequest` and `fetchSupportStream` attach `Authorization: Bearer ${state.token}` and `credentials: 'include'`. On `401`, they deduplicate concurrent refreshes via a shared `refreshPromise` and retry once.
* **Loading States**: `authChecking` (`Restoring session...`), `checkoutLoading` (disables button + spinner in `CustomerCartView`), `sending` (`Thinking...` in `SupportChatWidget`), `editSaving` (`AdminProductsView`).
* **Errors**: API errors throw `Error(data.detail)` and surface via `showModal({ type: 'error' })`, `showToast(..., 'danger')`, or inline banners (`adminDataError`, `catalogError`, `errorMsg`).

### Token Storage (`localStorage` vs. `HttpOnly` Cookie)
* **Decision**:
  * **Access token (`state.token`)**: Stored **in memory only** (removed `retailco_token` from `localStorage`) so XSS scripts cannot steal it from storage.
  * **Refresh token (`refresh_token`)**: Stored **only** in an **`HttpOnly`, `SameSite=Lax` cookie** (`secure=settings.is_prod`), unreadable by JavaScript.
  * **Non-sensitive UI metadata**: `retailco_user` (name/role/id), `retailco_active_view`, and `retailco_cart_<id>` stay in `localStorage` for UX persistence.

### CORS Handling
* **Backend ([main.py](main.py))**: `CORSMiddleware` uses explicit `allow_origins=settings.cors_origin_list` (never `"*"`, because browsers reject `allow_credentials=True` with wildcard origins) and `allow_credentials=True`.
* **Dev Proxy ([frontend/vite.config.js](frontend/vite.config.js))**: Proxies `/api`, `/v1`, and `/health` to `http://127.0.0.1:8000` with `API_ROOT = ''`.
* **Decision**: Making dev requests **same-origin** (`localhost:5173`) avoids `localhost` vs. `127.0.0.1` cross-site cookie issues and ensures `refresh_token` is visible directly under `http://localhost:5173` in DevTools.

#### Backend Auth Cookie + CORS + Frontend `apiRequest` Example
```python
# main.py
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/api/v1/login")
async def login(response: Response, form_data: Annotated[OAuth2PasswordRequestForm, Depends()]):
    user = authenticate_user(form_data.username, form_data.password)
    ...
    response.set_cookie(
        key="refresh_token",
        value=refresh_token,
        httponly=True,
        secure=settings.is_prod,
        samesite="lax",
        path="/",
    )
    return {"access_token": access_token, "token_type": "bearer"}
```

```js
// frontend/src/state.js
const response = await fetch(`${API_ROOT}${path}`, {
  credentials: 'include',
  ...options,
  headers: {
    'Content-Type': 'application/json',
    ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
  },
});
if (response.status === 401 && !_retried) {
  const newToken = await refreshAccessToken(); // POST /api/v1/auth/refresh
  if (newToken) return apiRequest(path, options, true);
}
```

---

## 5. LLM Integration & AI Engineering

### API Fundamentals (Chat Completion, Prompts, Temperature & Limits)
* **How We Implemented It**:
  * **Chat Completion**: [`build_support_graph`](agent/graph.py) uses `ChatGoogleGenerativeAI` (`langchain-google-genai`) inside a LangGraph `StateGraph` (`agent` node ↔ `ToolNode`).
  * **System vs. User Prompts**:
    * `SystemMessage` ([`agent/prompts.py`](agent/prompts.py)) defines **Mira's** persona, tone, business rules, and scoped customer order summary (`get_customer_context`).
    * `HumanMessage` / `AIMessage` ([`to_langchain_messages`](agent/context.py)) carry the conversation turns so the model separates trusted system instructions from untrusted user input.
  * **Temperature & Token/Iteration Limits**:
    * `GEMINI_TEMPERATURE=0.2` keeps support answers consistent and factual rather than creative.
    * `GEMINI_THINKING_BUDGET=0` disables hidden reasoning pauses on fast models; `MAX_AGENT_ITERATIONS=6` prevents infinite tool-calling loops.
* **Not Implemented — `max_output_tokens`**:
  * We did not set a hard `max_tokens` cap on `ChatGoogleGenerativeAI`. To cap response length/cost, pass `max_output_tokens=512` (loaded from `.env`) into `llm_kwargs` in [agent/graph.py](agent/graph.py).

### Structured Output & JSON-Mode Validation
* **How We Implemented It**:
  * **Tool Arguments & Results**: Every tool in [`agent/tools/`](agent/tools/__init__.py) is wrapped with `StructuredTool.from_function(...)`, which auto-generates a strict Pydantic JSON schema from Python type hints (`order_id: str`, `amount: float`) so Gemini emits valid structured tool calls, and returns `json.dumps(...)` payloads.
  * **HTTP API Contract**: [`SupportChatResponse`](app/schemas/support.py) validates the final REST payload.
* **Not Implemented — JSON Mode for Final Chat Replies**:
  * Because the chat widget streams natural conversational text, we did not force JSON output on the final reply.
  * **How to Implement**: If a UI needs structured cards/buttons from the LLM, define a Pydantic model (e.g. `class ReplyCard(BaseModel): answer: str; suggested_actions: list[str]`) and call `llm.with_structured_output(ReplyCard)` (or `response_mime_type="application/json"`).

### Prompt Engineering & Context Window Management
* **How We Implemented It**:
  * **Prompt Engineering** ([agent/prompts.py](agent/prompts.py)): Uses clear numbered rules, negative constraints (*"NEVER narrate internal steps"*, *"NEVER suggest cancelling unless asked"*), and explicit confirmation templates.
  * **Context Window Management** ([agent/context.py](agent/context.py)): `get_customer_context()` injects **only the latest 5 orders** (`LIMIT 5`) instead of dumping the entire order table, keeping input tokens small and latency low.
* **Not Implemented — Long-History Trimming / Summarization**:
  * `to_langchain_messages` currently sends the full `session_history` from the browser.
  * **How to Implement**: For long sessions, use LangChain's `trim_messages(..., max_tokens=4000, strategy="last", start_on="human")` or summarize older turns once `len(session_history) > 10`.

### Tool Calling (Connecting LLMs to Backend APIs & Databases)
* **How We Implemented It**:
  * Modular LangChain `StructuredTool`s in [agent/tools/order_tools.py](agent/tools/order_tools.py) and [agent/tools/support_tools.py](agent/tools/support_tools.py) connect the LLM to `OrderService`, `PaymentService`, `TicketService`, and `OrderRepository`/`ShipmentRepository`.
  * **Security Decision**: The LLM has **no raw SQL tool**; every tool enforces `ToolkitContext.is_authorized_order(order)` using the `customer_id` from the verified JWT.
  * **Production Evolution**: In production, these tools can be moved behind an **MCP (Model Context Protocol)** server (`FastMCP` + `langchain-mcp-adapters`) so the agent never imports DB code directly.

#### JWT Verification + `db: Session` Flow into `SupportAgent` & `AgentToolkit`
```mermaid
sequenceDiagram
    participant C as React SupportChatWidget
    participant F as FastAPI (/api/v1/support/chat/stream)
    participant A as Auth (get_current_user)
    participant DB as SQLite Session (get_db)
    participant AG as SupportAgent + AgentToolkit
    participant LLM as Gemini (LangGraph)

    C->>F: POST /support/chat/stream (Authorization: Bearer JWT)
    F->>A: Verify JWT & lookup user in DB
    A-->>F: current_user { role, customer_id }
    F->>F: _resolve_customer_id() -> 403 if mismatched
    F->>DB: Open request Session (Depends(get_db))
    F->>AG: SupportAgent(db, customer_id) -> ToolkitContext(db, customer_id)
    AG->>DB: get_customer_context(db, customer_id) (latest 5 orders)
    AG->>LLM: Stream LangGraph with SystemMessage + Tools
    LLM-->>AG: Tool call (e.g. get_order_details)
    AG->>DB: is_authorized_order() + query via ctx.db
    DB-->>AG: Order data
    AG-->>C: SSE text chunks (no tool names exposed)
    F->>DB: Close Session (finally: db.close())
```

### RAG (Text Chunking, Embeddings & Vector Store)
* **How We Implemented It**:
  * **Text Chunking** ([knowledge/ingest.py](knowledge/ingest.py)): `chunk_markdown()` splits policy `.md` files (`returns_and_refunds.md`, `shipping_and_delivery_sla.md`, `warranty_policy.md`) by H1/H2 headers (`re.split(r'\n(?=##?\s+)', ...)`) and attaches `source`, `section`, and `title` metadata.
  * **Embeddings & Vector Store**: `chromadb.PersistentClient(path="knowledge/chroma_db")` embeds chunks (using Chroma's default `all-MiniLM-L6-v2` ONNX model) into the `retailco_policies` collection.
  * **Retrieval** ([knowledge/retriever.py](knowledge/retriever.py)): `PolicyRetriever.get_instance()` is pre-warmed at FastAPI startup ([main.py](main.py)) and queried with `top_k=2` via the `policy_lookup` tool.
* **How to Build a Production RAG Pipeline**:
  1. **Load & Clean**: Parse PDFs/HTML/Markdown and strip boilerplate.
  2. **Chunk with Overlap**: Use `RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=80)` (or header-aware splitting) so clauses don't get cut mid-sentence.
  3. **Embed & Index**: Generate dense vectors (e.g., `text-embedding-004` / `all-MiniLM-L6-v2`) and store in a vector DB (`Chroma`, `pgvector`, `Pinecone`, or `Vertex AI Vector Search`) with metadata filters (`doc_type`, `version`).
  4. **Retrieve & Rerank**: Combine vector similarity + keyword search (BM25 hybrid search), optionally rerank top 10 → top 3, and pass grounded chunks into the LLM prompt with source citations.

### Streaming (Server-Sent Events from FastAPI to React)
* **How We Implemented It**:
  * **Backend**: [`SupportAgent.stream()`](agent/core.py) calls `graph.stream(..., stream_mode="messages")`, filters out `ToolMessage` and `tool_call_chunks` (so tool names never leak), and yields `{"type": "chunk", "content": text}` followed by `{"type": "done", ...}`.
  * **FastAPI**: `POST /api/v1/support/chat/stream` ([support.py](app/api/v1/endpoints/support.py)) wraps the generator in `StreamingResponse(..., media_type="text/event-stream")` using SSE `data: <json>\n\n` framing.
  * **Frontend**: [`SupportChatWidget.jsx`](frontend/src/components/SupportChatWidget.jsx) reads the `ReadableStream` via `response.body.getReader()` + `TextDecoder`, appending each chunk into the active assistant message bubble in real time.

### LLM Guardrails
* **How We Implemented It** (Deterministic Code > Prompt-Only Rules):
  * **Financial Guardrail** ([agent/guardrails.py](agent/guardrails.py)): `validate_refund_threshold(amount)` blocks any autonomous refund `> ₹10,000.00`.
  * **State Invariant**: `validate_cancellation_invariant(shipment_status, order_status)` blocks cancelling orders already `shipped`, `in-transit`, or `delivered`.
  * **Confirmation Gate**: `cancel_order`, `process_refund`, and `create_ticket` require `ctx.has_prior_turns and ctx.user_confirmed` (`is_explicit_confirmation` in [agent/context.py](agent/context.py)), ensuring the agent never mutates state on its own.

### Rate Limiting, Cost/Token Tracking & Fallback Handling
* **Implemented — Fallback Handling**:
  * [`AgentSettings.fallback_model_list`](agent/config.py) reads `GEMINI_MODEL` and `GEMINI_FALLBACK_MODELS` from `.env`.
  * [`SupportAgent.run()` and `.stream()`](agent/core.py) catch model errors, log warnings server-side, try the next fallback model, and return a clean user-friendly message if all models fail (never exposing raw API errors).
* **Not Implemented — Rate Limiting (How to Implement)**:
  * Add `slowapi` (or a Redis sliding-window counter) keyed by `current_user["customer_id"]` on `/api/v1/support/chat/stream` (e.g., `@limiter.limit("20/minute")`) to prevent abuse and runaway API bills.
* **Not Implemented — Cost & Token Tracking (How to Implement)**:
  * In `agent_node` ([agent/graph.py](agent/graph.py)), read `response.usage_metadata` (`input_tokens`, `output_tokens`, `total_tokens`), compute cost from model pricing, and persist/log `(customer_id, session_id, model, input_tokens, output_tokens, cost_inr)` to a `llm_usage_logs` table or observability tool (LangSmith / OpenTelemetry).






## 3. Domain model / class diagram
The domain model follows a centered **Order** aggregate.

```text
+------------------+          1:N          +------------------+
|     Customer     | <-------------------- |      Order       |
+------------------+                       +------------------+
| - customer_id    |                       | - order_id       |
| - name           |                       | - status         |
| - email          |                       | - total_amount   |
+------------------+                       +--------+---------+
                                                    |
                                          +---------+---------+
                                          |         |         |
                                         1:1       1:1       1:N
                                          |         |         |
                  +------------------+----+         |         +----+------------------+
                  |     Payment      |              |              |     Product      |
                  +------------------+     +--------+---------+    +------------------+
                  | - payment_id     |     |    Shipment      |    | - product_id     |
                  | - amount         |     +------------------+    | - name           |
                  | - status         |     | - shipment_id    |    | - price          |
                  +------------------+     | - tracking_no    |    +--------+---------+
                                           | - carrier        |             |
                                           +--------+---------+            1:N
                                                    |                       |
                                                   N:1                     1:N
                                                    |             +---------+----------+
                                           +--------+---------+   |     Inventory      |
                                           | Fulfilment Centre| < |--------------------|
                                           +------------------+   | - quantity_avail   |
                                           | - centre_id      |   | - quantity_resrv   |
                                           | - location       |   +--------------------+
                                           +------------------+
```
- **Order** has a 1:1 relationship with **Payment** and **Shipment**.
- **Order** is placed by a **Customer** (N:1).
- **Inventory** acts as a junction between **Product** and **Fulfilment Centre**, tracking stock levels for specific items at specific locations.
- **Shipment** links an **Order** to the **Fulfilment Centre** from which it originated.
