from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_env: str = "dev"
    database_url: str = "sqlite:///./dev.db"
    cors_origins: str = "http://localhost:3000"
    cookie_secure: bool = False

    jwt_secret: str = "change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 15
    refresh_token_days: int = 7

    llm_provider: str = "groq"
    llm_model: str = "llama-3.3-70b-versatile"
    groq_api_key: str = ""
    ollama_base_url: str = "http://localhost:11434/v1"

    # Embeddings locaux
    embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    embedding_cache_dir: str | None = None
    embedding_batch_size: int = 32
    preload_embeddings: bool = False

    # ChromaDB
    chroma_host: str = "chroma"
    chroma_port: int = 8000
    chroma_collection: str = "documind_chunks"

    # Ingestion
    storage_dir: str = "storage"
    max_upload_mb: int = 20
    chunk_words: int = 80
    chunk_overlap_words: int = 15
    min_extracted_chars: int = 50

    # RAG
    rag_top_k: int = 8
    rag_history_messages: int = 6
    min_relevance_score: float = 0.2

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
