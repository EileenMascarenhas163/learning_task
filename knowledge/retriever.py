from pathlib import Path
from typing import Any, Dict, List
import chromadb

import warnings
# Suppress preview.rag deprecation warnings from Google SDK
warnings.filterwarnings("ignore", category=UserWarning, module="vertexai.preview.rag")

CHROMA_DIR = Path(__file__).parent / "chroma_db"
COLLECTION_NAME = "retailco_policies"
RESOURCE_FILE = Path(__file__).resolve().parent.parent.parent / "deployed_agent_resource.txt"
PROJECT_ID = "probable-sunup-510808-k9"
LOCATION = "asia-south1"


class PolicyRetriever:
    _instance = None

    def __init__(self):
        # Initialize local ChromaDB client as base
        self.chroma_client = chromadb.PersistentClient(path=str(CHROMA_DIR))
        self.chroma_collection = self.chroma_client.get_or_create_collection(name=COLLECTION_NAME)

    @classmethod
    def get_instance(cls) -> "PolicyRetriever":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

    def _get_active_cloud_rag_corpus(self) -> str | None:
        """Checks if a Vertex AI Cloud RAG Corpus is active in deployed_agent_resource.txt."""
        if RESOURCE_FILE.exists():
            try:
                with open(RESOURCE_FILE, "r", encoding="utf-8") as f:
                    lines = [line.strip() for line in f.readlines() if line.strip()]
                    # Line 0 is ReasoningEngine, Line 1 is RagCorpus (starts with 'projects/')
                    if len(lines) > 1 and "ragCorpora" in lines[1]:
                        return lines[1]
            except Exception:
                pass
        return None

    def query_policy(self, query: str, top_k: int = 2) -> List[Dict[str, Any]]:
        """
        Dynamically routes retrieval:
        1. Queries Vertex AI Cloud RAG Corpus if active.
        2. Falls back to Local ChromaDB if cloud is offline or not deployed.
        """
        cloud_corpus = self._get_active_cloud_rag_corpus()

        # --- ROUTE 1: Vertex AI Cloud Vector RAG ---
        if cloud_corpus:
            try:
                import vertexai
                from vertexai.preview import rag

                vertexai.init(project=PROJECT_ID, location=LOCATION)
                response = rag.retrieval_query(
                    rag_resources=[rag.RagResource(rag_corpus=cloud_corpus)],
                    text=query,
                    similarity_top_k=top_k,
                )

                matches = []
                if response and hasattr(response, "contexts") and response.contexts:
                    for ctx in response.contexts.contexts:
                        matches.append({
                            "text": ctx.text,
                            "source": ctx.source_uri or "Vertex AI Cloud RAG",
                            "section": "Cloud Policy",
                            "score": round(float(ctx.distance), 4) if hasattr(ctx, "distance") and ctx.distance is not None else 0.0,
                            "engine": "GCP Vertex AI Cloud RAG (asia-south1)",
                        })
                    if matches:
                        return matches
            except Exception:
                # If cloud call fails, smoothly fallback to local ChromaDB
                pass

        # --- ROUTE 2: Local ChromaDB Vector Store ---
        if self.chroma_collection.count() == 0:
            return []

        results = self.chroma_collection.query(
            query_texts=[query],
            n_results=min(top_k, self.chroma_collection.count()),
        )

        matches = []
        if results and "documents" in results and results["documents"]:
            docs = results["documents"][0]
            metas = results["metadatas"][0] if "metadatas" in results else [{}] * len(docs)
            distances = results.get("distances", [[0] * len(docs)])[0]

            for doc, meta, dist in zip(docs, metas, distances):
                matches.append({
                    "text": doc,
                    "source": meta.get("source", "unknown"),
                    "section": meta.get("section", "General"),
                    "score": round(float(dist), 4) if dist is not None else 0.0,
                    "engine": "Local ChromaDB",
                })

        return matches

    def format_for_prompt(self, query: str, top_k: int = 2) -> str:
        """Returns a formatted citation string suitable for LLM prompt context."""
        results = self.query_policy(query, top_k=top_k)
        if not results:
            return "No matching corporate policy found."

        formatted = []
        for i, r in enumerate(results, start=1):
            source_engine = r.get("engine", "Vector DB")
            formatted.append(f"[{i}] [{source_engine}] Source: {r['source']} ({r['section']})\n{r['text']}")
        return "\n\n".join(formatted)


def lookup_policy(query: str, top_k: int = 2) -> List[Dict[str, Any]]:
    """Convenience helper callable as a native tool by the agent."""
    return PolicyRetriever.get_instance().query_policy(query, top_k=top_k)