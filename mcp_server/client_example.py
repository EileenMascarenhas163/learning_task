import os
from typing import List
from langchain_core.tools import BaseTool
from langchain_mcp_adapters.client import MultiServerMCPClient


async def load_retailco_mcp_tools(user_jwt: str) -> List[BaseTool]:
    """
    Connects to the standalone Shopico MCP server over Streamable HTTP
    and loads all tools with the caller's JWT forwarded in headers.
    """
    mcp_url = os.getenv("MCP_SERVER_URL", "http://127.0.0.1:8001/mcp")
    client = MultiServerMCPClient(
        {
            "retailco": {
                "url": mcp_url,
                "transport": "streamable_http",
                "headers": {"Authorization": f"Bearer {user_jwt}"},
            }
        }
    )
    return await client.get_tools()
