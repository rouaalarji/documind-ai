import logging
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.routers import auth, conversations, documents, files, health, search, users
from app.services import embeddings

logging.basicConfig(
    level=logging.INFO,
    format='{"time":"%(asctime)s","level":"%(levelname)s","logger":"%(name)s","msg":"%(message)s"}',
)
logger = logging.getLogger(__name__)
settings = get_settings()


def _warm_up_embeddings() -> None:
    try:
        embeddings.get_embedder().embed_query("warm-up")
        logger.info("Embedding model ready")
    except Exception:
        logger.exception("Embedding warm-up failed")


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Charge le modèle en arrière-plan pour que le premier upload ne soit pas lent.
    if settings.preload_embeddings:
        threading.Thread(target=_warm_up_embeddings, daemon=True).start()
    yield


app = FastAPI(title="DocuMind AI", version="0.4.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(documents.router)
app.include_router(files.router)
app.include_router(search.router)
app.include_router(conversations.router)
