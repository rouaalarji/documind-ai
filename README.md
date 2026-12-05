# DocuMind AI

Assistant intelligent pour documents d'entreprise : importez des PDF, posez des questions, obtenez des réponses sourcées (document + page).

**Stack** : Next.js · TypeScript · Tailwind · FastAPI · PostgreSQL · ChromaDB · Groq (LLM gratuit) · embeddings locaux · Docker

## Démarrage rapide

```bash
cp .env.example .env          # puis renseigner JWT_SECRET et GROQ_API_KEY
docker compose up --build
```

- Frontend : http://localhost:3000
- API + Swagger : http://localhost:8000/docs
- Santé : http://localhost:8000/health

## Développement backend sans Docker

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
pytest -q && ruff check .
```

## API (Jour 1)

| Méthode | Route | Description |
|---|---|---|
| POST | `/auth/register` | Création de compte |
| POST | `/auth/login` | Retourne l'access token, pose le refresh token en cookie httpOnly |
| POST | `/auth/refresh` | Nouvel access token depuis le cookie |
| POST | `/auth/logout` | Supprime le cookie |
| GET | `/me` | Utilisateur courant (Bearer) |
| GET | `/health` | Healthcheck (vérifie la base) |

## Architecture backend

`routers` (HTTP) → `services` (logique métier) → `repositories` (accès données) → `models` (SQLAlchemy). `llm/` contient un client unique compatible OpenAI : Groq ou Ollama par simple configuration.

## Feuille de route

- [x] Jour 1 : fondations, auth, Docker, CI
- [ ] Jour 2 : upload PDF, ingestion, embeddings, ChromaDB
- [ ] Jour 3 : RAG, chat, citations, streaming SSE
- [ ] Jour 4 : UI chat, viewer PDF, historique
- [ ] Jour 5 : évaluation RAG, sécurité, déploiement
