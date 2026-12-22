import re
from pathlib import Path
from typing import Any, Dict, List
import chromadb

CHROMA_DIR = Path(__file__).parent / "chroma_db"
DOCS_DIR = Path(__file__).parent / "docs"
COLLECTION_NAME = "retailco_policies"


def chunk_markdown(doc_text: str, filename: str) -> List[Dict[str, Any]]:
    """
    Splits markdown into logical policy sections by H1 / H2 headers.
    Preserves exact clause text and attaches structured source metadata.
    """
    chunks = []
    # Split by markdown headers while retaining header content
    sections = re.split(r'\n(?=##?\s+)', doc_text.strip())

    for idx, sec in enumerate(sections):
        sec = sec.strip()
        if not sec:
            continue
        first_line = sec.split('\n')[0].replace('#', '').strip()
        chunks.append({
            "chunk_id": f"{filename}_{idx}",
            "text": sec,
            "metadata": {
                "source": filename,
                "section": first_line,
                "title": first_line,
            },
        })
    return chunks


def ingest_knowledge_base() -> int:
    """
    Reads markdown policy docs from repo/knowledge/docs/, splits them into
    chunks, and stores/upserts them into local ChromaDB.
    """
    CHROMA_DIR.mkdir(parents=True, exist_ok=True)
    DOCS_DIR.mkdir(parents=True, exist_ok=True)

    client = chromadb.PersistentClient(path=str(CHROMA_DIR))
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME,
        metadata={"description": "RetailCo corporate policy and SLA documents"},
    )

    all_chunks = []
    for filepath in sorted(DOCS_DIR.glob("*.md")):
        with open(filepath, "r", encoding="utf-8") as f:
            content = f.read()
        chunks = chunk_markdown(content, filepath.name)
        all_chunks.extend(chunks)

    if not all_chunks:
        print(f"No markdown documents found in {DOCS_DIR} to ingest.")
        return 0

    ids = [c["chunk_id"] for c in all_chunks]
    documents = [c["text"] for c in all_chunks]
    metadatas = [c["metadata"] for c in all_chunks]

    collection.upsert(
        ids=ids,
        documents=documents,
        metadatas=metadatas,
    )

    print(f"Successfully ingested {len(all_chunks)} policy chunks into ChromaDB at {CHROMA_DIR}")
    return len(all_chunks)


if __name__ == "__main__":
    ingest_knowledge_base()