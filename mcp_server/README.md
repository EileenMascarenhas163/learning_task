# RetailCo Standalone MCP Server (`mcp_server/`)

> Named `mcp_server/` (instead of `mcp/`) so it does not shadow the `mcp` Python package on `import mcp`.

## 1. Install Dependencies
```powershell
.\venv\Scripts\python.exe -m pip install mcp langchain-mcp-adapters
```

## 2. Run the MCP Server
```powershell
.\venv\Scripts\python.exe -m mcp_server.server
# Listens on http://127.0.0.1:8001/mcp (Streamable HTTP)
```

## 3. Changes Needed to Switch From `AgentToolkit` to MCP
Existing files were **not** modified. When you are ready to switch:

1. **`.env` & `agent/config.py`**:
   * Add `MCP_SERVER_URL=http://127.0.0.1:8001/mcp` to `.env` and `mcp_server_url: str = "http://127.0.0.1:8001/mcp"` to `AgentSettings`.
2. **`app/api/v1/endpoints/support.py`**:
   * Extract the raw `Authorization` Bearer token (via `oauth2_scheme` or `Request.headers.get("authorization")`) and pass `user_jwt` into `SupportAgent(..., user_jwt=token)`.
   * Convert `/chat` and `/chat/stream` to `async def` so they can `await agent.arun(...)` / `async for event in agent.astream(...)`.
3. **`agent/core.py`**:
   * Replace `self.toolkit = AgentToolkit(db, customer_id=customer_id)` with `tools = await load_retailco_mcp_tools(self.user_jwt)` (from `mcp_server/client_example.py`).
   * Use `await graph.ainvoke(...)` and `async for ... in graph.astream(...)` instead of synchronous `invoke`/`stream`.
   * Keep your confirmation gate (`has_prior_turns` & `user_confirmed`) by wrapping the loaded MCP write tools (`cancel_order`, `process_refund`, `create_ticket`) or using LangGraph `interrupt()`.
