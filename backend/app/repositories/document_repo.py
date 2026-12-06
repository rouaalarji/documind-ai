import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import Document


class DocumentRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(
        self, *, user_id: uuid.UUID, filename: str, stored_path: str, size_bytes: int
    ) -> Document:
        doc = Document(
            user_id=user_id, filename=filename, stored_path=stored_path, size_bytes=size_bytes
        )
        self.db.add(doc)
        self.db.commit()
        self.db.refresh(doc)
        return doc

    def get_for_user(self, document_id: uuid.UUID, user_id: uuid.UUID) -> Document | None:
        return self.db.scalar(
            select(Document).where(Document.id == document_id, Document.user_id == user_id)
        )

    def list_for_user(self, user_id: uuid.UUID) -> list[Document]:
        stmt = select(Document).where(Document.user_id == user_id)
        return list(self.db.scalars(stmt.order_by(Document.created_at.desc())))

    def update(self, doc: Document, **fields) -> Document:
        for key, value in fields.items():
            setattr(doc, key, value)
        self.db.commit()
        self.db.refresh(doc)
        return doc

    def delete(self, doc: Document) -> None:
        self.db.delete(doc)
        self.db.commit()
