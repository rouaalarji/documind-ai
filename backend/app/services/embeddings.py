import threading
from functools import lru_cache

from app.core.config import get_settings


class Embedder:
    """Embeddings locaux via fastembed (ONNX Runtime, sans PyTorch), chargés à la demande."""

    def __init__(self, model_name: str, batch_size: int = 32, cache_dir: str | None = None):
        self.model_name = model_name
        self.batch_size = batch_size
        self.cache_dir = cache_dir
        # Les modèles E5 exigent un préfixe différent pour les documents et les questions.
        self.use_e5_prefixes = "e5" in model_name.lower()
        self._model = None
        self._lock = threading.Lock()

    def _get_model(self):
        with self._lock:
            if self._model is None:
                from fastembed import TextEmbedding

                self._model = TextEmbedding(model_name=self.model_name, cache_dir=self.cache_dir)
            return self._model

    def _encode(self, texts: list[str]) -> list[list[float]]:
        import numpy as np

        vectors = np.array(list(self._get_model().embed(texts, batch_size=self.batch_size)))
        norms = np.linalg.norm(vectors, axis=1, keepdims=True)
        return (vectors / np.clip(norms, 1e-12, None)).tolist()

    def embed_passages(self, texts: list[str]) -> list[list[float]]:
        prefix = "passage: " if self.use_e5_prefixes else ""
        return self._encode([prefix + t for t in texts])

    def embed_query(self, text: str) -> list[float]:
        prefix = "query: " if self.use_e5_prefixes else ""
        return self._encode([prefix + text])[0]


@lru_cache
def get_embedder() -> Embedder:
    s = get_settings()
    return Embedder(s.embedding_model, s.embedding_batch_size, s.embedding_cache_dir)
