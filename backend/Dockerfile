FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    EMBEDDING_CACHE_DIR=/home/appuser/.cache/fastembed
WORKDIR /app

COPY requirements.txt requirements-ml.txt ./
RUN pip install --no-cache-dir --default-timeout=120 --retries 10 \
    -r requirements.txt -r requirements-ml.txt

COPY . .
RUN useradd -m appuser \
    && mkdir -p /app/storage /home/appuser/.cache/fastembed \
    && chown -R appuser /app /home/appuser
USER appuser

EXPOSE 8000
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
