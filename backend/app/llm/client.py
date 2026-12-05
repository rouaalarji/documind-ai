import json
import logging
import time
from collections.abc import Iterator

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

GROQ_BASE_URL = "https://api.groq.com/openai/v1"


class LLMError(Exception):
    pass


class LLMClient:
    """Client unique pour tout fournisseur compatible OpenAI (Groq, Ollama...)."""

    def __init__(self, base_url: str, api_key: str, model: str, max_retries: int = 3):
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.max_retries = max_retries

    def stream(self, messages: list[dict], temperature: float = 0.1) -> Iterator[str]:
        payload = {
            "model": self.model,
            "messages": messages,
            "temperature": temperature,
            "stream": True,
        }
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        url = f"{self.base_url}/chat/completions"

        for attempt in range(self.max_retries + 1):
            with httpx.Client(timeout=60) as client, client.stream(
                "POST", url, json=payload, headers=headers
            ) as resp:
                if resp.status_code == 429 and attempt < self.max_retries:
                    wait = float(resp.headers.get("retry-after", 2 ** (attempt + 1)))
                    logger.warning("LLM rate limited, retry in %.1fs", wait)
                    time.sleep(min(wait, 30))
                    continue
                if resp.status_code >= 400:
                    resp.read()
                    raise LLMError(f"LLM error {resp.status_code}: {resp.text[:200]}")
                for line in resp.iter_lines():
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        return
                    delta = json.loads(data)["choices"][0]["delta"].get("content")
                    if delta:
                        yield delta
                return

    def chat(self, messages: list[dict], temperature: float = 0.1) -> str:
        return "".join(self.stream(messages, temperature))


def get_llm(settings: Settings | None = None) -> LLMClient:
    s = settings or get_settings()
    if s.llm_provider == "groq":
        if not s.groq_api_key:
            raise LLMError("GROQ_API_KEY is not set")
        return LLMClient(GROQ_BASE_URL, s.groq_api_key, s.llm_model)
    if s.llm_provider == "ollama":
        return LLMClient(s.ollama_base_url, "", s.llm_model)
    raise LLMError(f"Unknown LLM provider: {s.llm_provider}")
