import logging
from typing import Any, Dict, Iterator, List, Optional

from langchain_core.messages import AIMessage, AIMessageChunk
from sqlalchemy.orm import Session

from agent.config import agent_settings
from agent.context import (
    extract_text,
    get_customer_context,
    is_explicit_confirmation as _is_explicit_confirmation,
    to_langchain_messages,
)
from agent.graph import build_support_graph
from agent.prompts import SYSTEM_INSTRUCTION
from agent.tools import AgentToolkit

logger = logging.getLogger("retailco.agent")


class SupportAgent:
    """Autonomous Customer Support Agent built with LangChain & LangGraph."""

    def __init__(self, db: Session, customer_id: Optional[str] = None):
        self.db = db
        self.customer_id = customer_id
        self.toolkit = AgentToolkit(db, customer_id=customer_id)    
        self.tools = self.toolkit.get_langchain_tools()
        #tools = await load_retailco_mcp_tools(self.user_jwt)

    def _build_graph(self, model_name: str):
        customer_context = get_customer_context(self.db, self.customer_id)
        system_text = f"{SYSTEM_INSTRUCTION}\n\n{customer_context}" if customer_context else SYSTEM_INSTRUCTION
        return build_support_graph(model_name=model_name, tools=self.tools, system_text=system_text)

    def _prepare_turn(
        self,
        user_message: str,
        session_history: Optional[List[Dict[str, str]]],
    ):
        self.toolkit.has_prior_turns = bool(session_history)
        self.toolkit.user_confirmed = bool(session_history) and _is_explicit_confirmation(user_message)
        return to_langchain_messages(user_message, session_history)

    def run(
        self,
        user_message: str,
        session_history: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        """Executes the LangGraph ReAct tool-calling loop and returns the response + audit trail."""
        lc_messages = self._prepare_turn(user_message, session_history)
        reply: Optional[str] = None
        last_error: Optional[str] = None

        for model in agent_settings.fallback_model_list:
            try:
                graph = self._build_graph(model)
                final_state = graph.invoke({"messages": lc_messages, "iterations": 0})
                reply = extract_text(final_state["messages"][-1].content).strip() or "Your request has been processed."
                break
            except Exception as exc:
                last_error = str(exc)
                logger.warning("SupportAgent run failed on model %s: %s", model, exc)

        if reply is None:
            logger.error("All models failed for SupportAgent: %s", last_error)
            reply = "I'm currently unable to reach the AI service. Please verify GEMINI_API_KEY is configured or try again shortly."

        return {
            "reply": reply,
            "actions_taken": self.toolkit.action_audit_trail,
            "guardrail_checks": self.toolkit.guardrail_checks,
            "escalated": self.toolkit.escalated,
            "ticket_id": self.toolkit.created_ticket_id,
        }

    def stream(
        self,
        user_message: str,
        session_history: Optional[List[Dict[str, str]]] = None,
    ) -> Iterator[Dict[str, Any]]:
        """Streams assistant text chunks from LangGraph without exposing tool names."""
        lc_messages = self._prepare_turn(user_message, session_history)
        streamed_any = False
        last_error: Optional[str] = None

        for model in agent_settings.fallback_model_list:
            try:
                graph = self._build_graph(model)
                for msg_chunk, metadata in graph.stream(
                    {"messages": lc_messages, "iterations": 0},
                    stream_mode="messages",
                ):
                    if metadata.get("langgraph_node") != "agent":
                        continue
                    if not isinstance(msg_chunk, (AIMessageChunk, AIMessage)):
                        continue
                    if getattr(msg_chunk, "tool_call_chunks", None) or getattr(msg_chunk, "tool_calls", None):
                        continue
                    text = extract_text(msg_chunk.content)
                    if text:
                        streamed_any = True
                        yield {"type": "chunk", "content": text}

                if streamed_any:
                    break
            except Exception as exc:
                last_error = str(exc)
                logger.warning("SupportAgent stream failed on model %s: %s", model, exc)
                if streamed_any:
                    break

        if not streamed_any:
            logger.error("All models failed during SupportAgent stream: %s", last_error)
            yield {
                "type": "chunk",
                "content": "I'm currently unable to reach the AI service. Please verify GEMINI_API_KEY is configured or try again shortly.",
            }

        yield {
            "type": "done",
            "escalated": self.toolkit.escalated,
            "ticket_id": self.toolkit.created_ticket_id,
        }
