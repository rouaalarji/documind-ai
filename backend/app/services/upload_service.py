import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import get_settings

PDF_MAGIC = b"%PDF-"
READ_CHUNK = 1024 * 1024


class UploadError(Exception):
    def __init__(self, status_code: int, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def save_upload(file: UploadFile, user_id: uuid.UUID) -> tuple[Path, int]:
    """Valide (extension, signature %PDF, taille) et écrit le fichier sur disque."""
    s = get_settings()
    name = (file.filename or "").strip()
    if not name.lower().endswith(".pdf"):
        raise UploadError(415, "Only PDF files are accepted")

    head = file.file.read(len(PDF_MAGIC))
    if head != PDF_MAGIC:
        raise UploadError(415, "File is not a valid PDF")

    max_bytes = s.max_upload_mb * 1024 * 1024
    user_dir = Path(s.storage_dir) / str(user_id)
    user_dir.mkdir(parents=True, exist_ok=True)
    path = user_dir / f"{uuid.uuid4()}.pdf"  # nom aléatoire : jamais le nom envoyé par le client

    size = len(head)
    with path.open("wb") as out:
        out.write(head)
        while chunk := file.file.read(READ_CHUNK):
            size += len(chunk)
            if size > max_bytes:
                break
            out.write(chunk)

    if size > max_bytes:
        path.unlink(missing_ok=True)
        raise UploadError(413, f"File too large (max {s.max_upload_mb} MB)")
    return path, size
