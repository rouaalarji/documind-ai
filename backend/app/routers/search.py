from fastapi import APIRouter, Depends

from app.models.user import User
from app.routers.deps import get_current_user
from app.schemas.documents import SearchHitOut, SearchIn
from app.services import embeddings, vector_store

router = APIRouter(tags=["search"])


@router.post("/search", response_model=list[SearchHitOut])
def semantic_search(body: SearchIn, user: User = Depends(get_current_user)):
    """Recherche sémantique dans les documents de l'utilisateur (base du RAG du Jour 3)."""
    query_vector = embeddings.get_embedder().embed_query(body.query)
    return vector_store.get_vector_store().search(
        user_id=user.id,
        query_embedding=query_vector,
        k=body.k,
        document_ids=body.document_ids,
    )
