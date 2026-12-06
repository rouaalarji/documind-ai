import json
import uuid
from collections.abc import Iterable, Iterator

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.repositories.conversation_repo import ConversationRepository
from app.routers.deps import get_current_user
from app.schemas.conversations import (
    ConversationCreate,
    ConversationDetail,
    ConversationOut,
    ConversationUpdate,
    MessageIn,
)
from app.services import chat, rag

router = APIRouter(prefix="/conversations", tags=["conversations"])

NOT_FOUND = "Conversation not found"


def _get_or_404(repo: ConversationRepository, conversation_id: uuid.UUID, user: User):
    conv = repo.get_for_user(conversation_id, user.id)
    if conv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND)
    return conv


@router.post("", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    body: ConversationCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    repo = ConversationRepository(db)
    ids = list(set(body.document_ids or []))
    if ids and repo.owned_document_count(ids, user.id) != len(ids):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return repo.create(user_id=user.id, title=body.title or rag.DEFAULT_TITLE, document_ids=ids)


@router.get("", response_model=list[ConversationOut])
def list_conversations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return ConversationRepository(db).list_for_user(user.id)


@router.get("/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _get_or_404(ConversationRepository(db), conversation_id, user)


@router.patch("/{conversation_id}", response_model=ConversationOut)
def rename_conversation(
    conversation_id: uuid.UUID,
    body: ConversationUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    repo = ConversationRepository(db)
    return repo.rename(_get_or_404(repo, conversation_id, user), body.title)


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    repo = ConversationRepository(db)
    repo.delete(_get_or_404(repo, conversation_id, user))


def _sse(events: Iterable[chat.Event]) -> Iterator[str]:
    for kind, data in events:
        yield f"event: {kind}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.post("/{conversation_id}/messages")
def send_message(
    conversation_id: uuid.UUID,
    body: MessageIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Pose une question. `stream=true` (défaut) : flux SSE (`token`, `done`, `error`).
    `stream=false` : réponse JSON complète, pratique pour Swagger et les scripts."""
    conv = _get_or_404(ConversationRepository(db), conversation_id, user)
    events = chat.answer_events(conv.id, user.id, body.content)

    if body.stream:
        return StreamingResponse(
            _sse(events),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    final = None
    for kind, data in events:
        if kind == "error":
            raise HTTPException(status.HTTP_502_BAD_GATEWAY, data["message"])
        if kind == "done":
            final = data
    return final
