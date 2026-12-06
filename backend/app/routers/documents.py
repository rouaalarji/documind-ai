import logging
import uuid
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models.user import User
from app.repositories.document_repo import DocumentRepository
from app.routers.deps import get_current_user
from app.schemas.documents import DocumentOut
from app.services import vector_store
from app.services.ingestion import ingest_document
from app.services.upload_service import UploadError, save_upload

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/documents", tags=["documents"])


@router.post("", response_model=DocumentOut, status_code=status.HTTP_202_ACCEPTED)
def upload_document(
    background: BackgroundTasks,
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        path, size = save_upload(file, user.id)
    except UploadError as exc:
        raise HTTPException(exc.status_code, exc.message) from None

    filename = Path(file.filename or "document.pdf").name[:255]
    doc = DocumentRepository(db).create(
        user_id=user.id, filename=filename, stored_path=str(path), size_bytes=size
    )
    background.add_task(ingest_document, doc.id)  # indexation asynchrone
    return doc


@router.get("", response_model=list[DocumentOut])
def list_documents(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return DocumentRepository(db).list_for_user(user.id)


@router.get("/{document_id}", response_model=DocumentOut)
def get_document(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = DocumentRepository(db).get_for_user(document_id, user.id)
    if doc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")
    return doc


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: uuid.UUID,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    repo = DocumentRepository(db)
    doc = repo.get_for_user(document_id, user.id)
    if doc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Document not found")

    try:
        vector_store.get_vector_store().delete_document(doc.id)
    except Exception:
        logger.exception("Vector deletion failed for %s", doc.id)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Vector store unavailable") from None

    Path(doc.stored_path).unlink(missing_ok=True)
    repo.delete(doc)
