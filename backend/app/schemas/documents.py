import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    filename: str
    status: str
    size_bytes: int
    page_count: int | None
    chunk_count: int | None
    error: str | None
    created_at: datetime


class SearchIn(BaseModel):
    query: str = Field(min_length=1, max_length=500)
    k: int = Field(default=6, ge=1, le=20)
    document_ids: list[uuid.UUID] | None = None


class SearchHitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    document_id: str
    filename: str
    page: int
    chunk_index: int
    text: str
    score: float
