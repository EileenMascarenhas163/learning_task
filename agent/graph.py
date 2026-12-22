from typing import Annotated, Any, Dict, List, TypedDict

from langchain_core.messages import AnyMessage, SystemMessage
from langchain_core.tools import StructuredTool
from langchain_google_genai import ChatGoogleGenerativeAI
from langgraph.graph import END, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode

from agent.config import agent_settings


class AgentState(TypedDict):
    messages: Annotated[List[AnyMessage], add_messages]
    iterations: int


def build_support_graph(
    model_name: str,
    tools: List[StructuredTool],
    system_text: str,
):
    """Compile the LangGraph ReAct tool-calling workflow for a given Gemini model."""
    llm_kwargs: Dict[str, Any] = {
        "model": model_name,
        "google_api_key": agent_settings.gemini_api_key.get_secret_value() or None,
        "temperature": agent_settings.gemini_temperature,
    }
    if agent_settings.gemini_thinking_budget > 0:
        llm_kwargs["thinking_budget"] = agent_settings.gemini_thinking_budget

    llm_with_tools = ChatGoogleGenerativeAI(**llm_kwargs).bind_tools(tools)

    def agent_node(state: AgentState) -> Dict[str, Any]:
        messages = [SystemMessage(content=system_text), *state["messages"]]
        response = llm_with_tools.invoke(messages)
        return {
            "messages": [response],
            "iterations": state.get("iterations", 0) + 1,
        }

    def should_continue(state: AgentState) -> str:
        last_msg = state["messages"][-1]
        has_tool_calls = bool(getattr(last_msg, "tool_calls", None))
        if has_tool_calls and state.get("iterations", 0) < agent_settings.max_agent_iterations:
            return "tools"
        return END

    workflow = StateGraph(AgentState)
    workflow.add_node("agent", agent_node)
    workflow.add_node("tools", ToolNode(tools))
    workflow.set_entry_point("agent")
    workflow.add_conditional_edges("agent", should_continue, {"tools": "tools", END: END})
    workflow.add_edge("tools", "agent")
    return workflow.compile()
