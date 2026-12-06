import uuid

from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.models.conversation import Conversation, ConversationDocument, Message, utcnow
from app.models.document import Document


class ConversationRepository:
    def __init__(self, db: Session):
        self.db = db

    def owned_document_count(self, document_ids: list[uuid.UUID], user_id: uuid.UUID) -> int:
        stmt = select(func.count(Document.id)).where(
            Document.id.in_(document_ids), Document.user_id == user_id
        )
        return self.db.scalar(stmt) or 0

    def create(
        self, *, user_id: uuid.UUID, title: str, document_ids: list[uuid.UUID]
    ) -> Conversation:
        conv = Conversation(user_id=user_id, title=title)
        conv.document_links = [ConversationDocument(document_id=d) for d in set(document_ids)]
        self.db.add(conv)
        self.db.commit()
        self.db.refresh(conv)
        return conv

    def get_for_user(self, conversation_id: uuid.UUID, user_id: uuid.UUID) -> Conversation | None:
        return self.db.scalar(
            select(Conversation).where(
                Conversation.id == conversation_id, Conversation.user_id == user_id
            )
        )

    def list_for_user(self, user_id: uuid.UUID) -> list[Conversation]:
        stmt = select(Conversation).where(Conversation.user_id == user_id)
        return list(self.db.scalars(stmt.order_by(Conversation.updated_at.desc())))

    def rename(self, conv: Conversation, title: str) -> Conversation:
        conv.title = title
        self.db.commit()
        self.db.refresh(conv)
        return conv

    def delete(self, conv: Conversation) -> None:
        self.db.delete(conv)
        self.db.commit()

    def recent_messages(self, conversation_id: uuid.UUID, limit: int) -> list[dict]:
        stmt = (
            select(Message)
            .where(Message.conversation_id == conversation_id)
            .order_by(Message.created_at.desc())
            .limit(limit)
        )
        rows = list(self.db.scalars(stmt))
        return [{"role": m.role, "content": m.content} for m in reversed(rows)]

    def add_message(
        self, conversation_id: uuid.UUID, role: str, content: str, sources: list | None = None
    ) -> Message:
        msg = Message(conversation_id=conversation_id, role=role, content=content, sources=sources)
        self.db.add(msg)
        touch = update(Conversation).where(Conversation.id == conversation_id)
        self.db.execute(touch.values(updated_at=utcnow()))
        self.db.commit()
        self.db.refresh(msg)
        return msg
