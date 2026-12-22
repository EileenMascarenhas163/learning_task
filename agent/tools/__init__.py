from typing import List, Optional
from langchain_core.tools import StructuredTool
from sqlalchemy.orm import Session

from agent.tools.base import ToolkitContext
from agent.tools.order_tools import build_order_tools
from agent.tools.support_tools import build_support_tools


class AgentToolkit(ToolkitContext):
    """Modular LangChain toolkit combining order and support tools."""

    def __init__(self, db: Session, customer_id: Optional[str] = None):
        super().__init__(db=db, customer_id=customer_id)

    def get_langchain_tools(self) -> List[StructuredTool]:
        return [
            *build_order_tools(self),
            *build_support_tools(self),
        ]


__all__ = ["AgentToolkit", "ToolkitContext", "build_order_tools", "build_support_tools"]
