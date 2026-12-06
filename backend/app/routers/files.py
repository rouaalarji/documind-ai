import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.repositories.document_repo import DocumentRepository
from app.routers.deps import get_current_user

router = APIRouter(prefix="/documents", tags=["documents"])


@router.get("/{document_id}/file")
def get_document_file(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Sert le PDF original au propriétaire uniquement (affiché en ligne dans le viewer)."""
    doc = DocumentRepository(db).get_for_user(document_id, user.id)
    if doc is None or not Path(doc.stored_path).is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return FileResponse(
        doc.stored_path,
        media_type="application/pdf",
        filename=doc.filename,
        content_disposition_type="inline",
    )
