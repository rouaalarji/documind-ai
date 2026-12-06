import hashlib
import uuid
from dataclasses import dataclass
from functools import lru_cache

import chromadb

from app.core.config import get_settings
from app.services.chunker import Chunk

BATCH = 500


@dataclass
class SearchHit:
    document_id: str
    filename: str
    page: int
    chunk_index: int
    text: str
    score: float


class VectorStore:
    def __init__(self, collection):
        self.collection = collection

    def add_chunks(
        self,
        *,
        user_id: uuid.UUID,
        document_id: uuid.UUID,
        filename: str,
        chunks: list[Chunk],
        embeddings: list[list[float]],
    ) -> None:
        for i in range(0, len(chunks), BATCH):
            part = chunks[i : i + BATCH]
            self.collection.add(
                ids=[f"{document_id}:{c.chunk_index}" for c in part],
                embeddings=embeddings[i : i + BATCH],
                documents=[c.text for c in part],
                metadatas=[
                    {
                        "user_id": str(user_id),
                        "document_id": str(document_id),
                        "filename": filename,
                        "page": c.page,
                        "chunk_index": c.chunk_index,
                    }
                    for c in part
                ],
            )

    def delete_document(self, document_id: uuid.UUID) -> None:
        self.collection.delete(where={"document_id": str(document_id)})

    def search(
        self,
        *,
        user_id: uuid.UUID,
        query_embedding: list[float],
        k: int = 6,
        document_ids: list[uuid.UUID] | None = None,
    ) -> list[SearchHit]:
        # Isolation multi-utilisateur : le filtre user_id est TOUJOURS appliqué.
        conditions: list[dict] = [{"user_id": str(user_id)}]
        if document_ids:
            conditions.append({"document_id": {"$in": [str(d) for d in document_ids]}})
        where = conditions[0] if len(conditions) == 1 else {"$and": conditions}

        res = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=k,
            where=where,
            include=["documents", "metadatas", "distances"],
        )
        return [
            SearchHit(
                document_id=meta["document_id"],
                filename=meta["filename"],
                page=meta["page"],
                chunk_index=meta["chunk_index"],
                text=text,
                score=round(1 - dist, 4),  # distance cosinus -> similarité
            )
            for text, meta, dist in zip(
                res["documents"][0], res["metadatas"][0], res["distances"][0], strict=True
            )
        ]


@lru_cache
def get_vector_store() -> VectorStore:
    s = get_settings()
    client = chromadb.HttpClient(host=s.chroma_host, port=s.chroma_port)
    suffix = hashlib.sha1(s.embedding_model.encode()).hexdigest()[:8]
    collection = client.get_or_create_collection(
        f"{s.chroma_collection}_{suffix}", metadata={"hnsw:space": "cosine"}
    )
    return VectorStore(collection)
