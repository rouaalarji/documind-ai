import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core import database
from app.core.config import get_settings
from app.core.database import Base, get_db
from app.llm import client as llm_client
from app.main import app
from app.services import embeddings, vector_store
from app.services.vector_store import SearchHit


class FakeEmbedder:
    def embed_passages(self, texts):
        return [[float(len(t)), 1.0] for t in texts]

    def embed_query(self, text):
        return [float(len(text)), 1.0]


class FakeStore:
    """Remplace ChromaDB : stocke les chunks en mémoire avec la même isolation par utilisateur."""

    def __init__(self):
        self.rows: list[dict] = []

    def add_chunks(self, *, user_id, document_id, filename, chunks, embeddings):
        for chunk, vector in zip(chunks, embeddings, strict=True):
            self.rows.append(
                {
                    "user_id": str(user_id),
                    "document_id": str(document_id),
                    "filename": filename,
                    "page": chunk.page,
                    "chunk_index": chunk.chunk_index,
                    "text": chunk.text,
                    "vector": vector,
                }
            )

    def delete_document(self, document_id):
        self.rows = [r for r in self.rows if r["document_id"] != str(document_id)]

    def search(self, *, user_id, query_embedding, k=6, document_ids=None):
        wanted = {str(d) for d in document_ids or []}
        rows = [
            r
            for r in self.rows
            if r["user_id"] == str(user_id) and (not wanted or r["document_id"] in wanted)
        ]

        def similarity(row):
            return sum(a * b for a, b in zip(row["vector"], query_embedding, strict=True))

        rows.sort(key=similarity, reverse=True)
        return [
            SearchHit(r["document_id"], r["filename"], r["page"], r["chunk_index"], r["text"], 1.0)
            for r in rows[:k]
        ]


class FakeLLM:
    """Remplace Groq : réponse fixe en plusieurs morceaux, et trace de tous les appels."""

    def __init__(self):
        self.calls: list[tuple[str, list[dict]]] = []
        self.answer = "Le contrat dure 12 mois [1]."
        self.error: Exception | None = None

    def stream(self, messages, temperature=0.1):
        self.calls.append(("stream", messages))
        if self.error:
            raise self.error
        for word in self.answer.split(" "):
            yield word + " "

    def chat(self, messages, temperature=0.1):
        self.calls.append(("chat", messages))
        return "Quelle est la durée du contrat de maintenance ?"


@pytest.fixture
def llm(monkeypatch):
    fake = FakeLLM()
    monkeypatch.setattr(llm_client, "get_llm", lambda: fake)
    return fake


@pytest.fixture
def backends(monkeypatch, tmp_path):
    store = FakeStore()
    monkeypatch.setattr(embeddings, "get_embedder", lambda: FakeEmbedder())
    monkeypatch.setattr(vector_store, "get_vector_store", lambda: store)
    monkeypatch.setattr(get_settings(), "storage_dir", str(tmp_path / "storage"))
    return store


@pytest.fixture
def client(monkeypatch, backends):
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def override_db():
        with Session() as session:
            yield session

    app.dependency_overrides[get_db] = override_db
    monkeypatch.setattr(database, "SessionLocal", Session)  # utilisé par l'ingestion
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()
