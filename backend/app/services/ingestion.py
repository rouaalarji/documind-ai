import logging
import uuid

from app.core import database
from app.core.config import get_settings
from app.models.document import Document
from app.repositories.document_repo import DocumentRepository
from app.services import embeddings, vector_store
from app.services.chunker import chunk_pages
from app.services.pdf_extractor import PdfError, extract_pages

logger = logging.getLogger(__name__)


def ingest_document(document_id: uuid.UUID) -> None:
    """Pipeline : extraction -> nettoyage -> chunking -> embeddings -> ChromaDB.

    Exécuté en tâche de fond avec sa propre session (celle de la requête est déjà fermée).
    """
    s = get_settings()
    with database.SessionLocal() as db:
        doc = db.get(Document, document_id)
        if doc is None:
            return
        repo = DocumentRepository(db)
        try:
            repo.update(doc, status="processing", error=None)

            pages = extract_pages(doc.stored_path)
            if sum(len(p.text) for p in pages) < s.min_extracted_chars:
                raise PdfError(
                    "Aucun texte extractible : le PDF est peut-être scanné "
                    "(l'OCR n'est pas encore pris en charge)."
                )

            chunks = chunk_pages(pages, s.chunk_words, s.chunk_overlap_words)
            vectors = embeddings.get_embedder().embed_passages([c.text for c in chunks])

            store = vector_store.get_vector_store()
            store.delete_document(doc.id)  # idempotent si on relance l'indexation
            store.add_chunks(
                user_id=doc.user_id,
                document_id=doc.id,
                filename=doc.filename,
                chunks=chunks,
                embeddings=vectors,
            )
            repo.update(doc, status="ready", page_count=len(pages), chunk_count=len(chunks))
            logger.info("Document %s indexed (%d chunks)", doc.id, len(chunks))
        except PdfError as exc:
            repo.update(doc, status="failed", error=str(exc))
        except Exception:
            logger.exception("Ingestion failed for document %s", document_id)
            repo.update(
                doc, status="failed", error="L'indexation a échoué. Réessayez plus tard."
            )
