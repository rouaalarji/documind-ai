import logging
import uuid
from collections.abc import Iterator

from app.core import database
from app.core.config import get_settings
from app.llm import client as llm_client
from app.llm.client import LLMError
from app.models.conversation import Message
from app.repositories.conversation_repo import ConversationRepository
from app.services import embeddings, rag, vector_store

logger = logging.getLogger(__name__)

Event = tuple[str, dict]  # ("token" | "done" | "error", données)


def friendly_llm_error(exc: Exception) -> str:
    text = str(exc)
    if "GROQ_API_KEY" in text:
        return "Le modèle n'est pas configuré : ajoutez GROQ_API_KEY dans le fichier .env."
    if "429" in text:
        return "Limite d'utilisation du modèle atteinte. Réessayez dans quelques instants."
    return "Le service de génération est indisponible. Réessayez dans un instant."


def message_payload(msg: Message) -> dict:
    return {
        "id": str(msg.id),
        "role": msg.role,
        "content": msg.content,
        "sources": msg.sources or [],
        "created_at": msg.created_at.isoformat(),
    }


def _retrieve(user_id: uuid.UUID, query: str, document_ids: list[uuid.UUID] | None) -> list:
    s = get_settings()
    vector = embeddings.get_embedder().embed_query(query)
    hits = vector_store.get_vector_store().search(
        user_id=user_id, query_embedding=vector, k=s.rag_top_k, document_ids=document_ids
    )
    return [h for h in hits if h.score >= s.min_relevance_score]


def answer_events(conversation_id: uuid.UUID, user_id: uuid.UUID, question: str) -> Iterator[Event]:
    """Générateur unique, utilisé par le mode streaming (SSE) et le mode JSON classique.

    Il ouvre sa propre session : la session de la requête HTTP peut être fermée avant
    la fin du flux.
    """
    s = get_settings()
    with database.SessionLocal() as db:
        repo = ConversationRepository(db)
        conv = repo.get_for_user(conversation_id, user_id)
        if conv is None:
            yield "error", {"message": "Conversation not found"}
            return

        history = repo.recent_messages(conv.id, s.rag_history_messages)
        repo.add_message(conv.id, "user", question)
        if conv.title == rag.DEFAULT_TITLE:
            repo.rename(conv, rag.make_title(question))

        try:
            llm = llm_client.get_llm()
            standalone = rag.rewrite_question(llm, history, question)
            hits = _retrieve(user_id, standalone, conv.document_ids or None)

            if not hits:
                # Rien de pertinent : inutile (et coûteux en quota) d'appeler le LLM.
                answer = rag.REFUSAL
                yield "token", {"text": answer}
            else:
                parts: list[str] = []
                for piece in llm.stream(rag.build_messages(standalone, hits), temperature=0.1):
                    parts.append(piece)
                    yield "token", {"text": piece}
                answer = rag.normalize_citations("".join(parts).strip())
        except LLMError as exc:
            logger.warning("LLM error: %s", exc)
            yield "error", {"message": friendly_llm_error(exc)}
            return
        except Exception:
            logger.exception("Chat pipeline failed")
            yield "error", {"message": "Une erreur est survenue. Réessayez."}
            return

        sources = rag.extract_sources(answer, hits)
        assistant = repo.add_message(conv.id, "assistant", answer, sources)
        yield "done", message_payload(assistant)
