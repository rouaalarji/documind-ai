from app.core.config import get_settings
from tests.test_pdf_extractor import make_pdf

LONG = "Le present contrat de maintenance couvre les interventions sur site. " * 4


def auth(client, email="ada@example.com"):
    creds = {"email": email, "password": "s3cret-pass"}
    client.post("/auth/register", json=creds)
    token = client.post("/auth/login", json=creds).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def upload(client, headers, content: bytes, name="contrat.pdf"):
    return client.post(
        "/documents", headers=headers, files={"file": (name, content, "application/pdf")}
    )


def test_upload_is_indexed_with_page_metadata(client, backends):
    headers = auth(client)
    res = upload(client, headers, make_pdf([LONG, LONG]))
    assert res.status_code == 202

    docs = client.get("/documents", headers=headers).json()
    assert len(docs) == 1
    assert docs[0]["status"] == "ready"
    assert docs[0]["page_count"] == 2
    assert docs[0]["chunk_count"] == 2
    assert {r["page"] for r in backends.rows} == {1, 2}


def test_rejects_non_pdf_extension_and_fake_pdf(client):
    headers = auth(client)
    assert upload(client, headers, b"hello", name="notes.txt").status_code == 415
    assert upload(client, headers, b"just text", name="fake.pdf").status_code == 415


def test_rejects_oversized_file(client, monkeypatch):
    headers = auth(client)
    monkeypatch.setattr(get_settings(), "max_upload_mb", 0)
    assert upload(client, headers, make_pdf([LONG])).status_code == 413


def test_scanned_pdf_is_marked_failed(client):
    headers = auth(client)
    upload(client, headers, make_pdf(["", ""]))
    doc = client.get("/documents", headers=headers).json()[0]
    assert doc["status"] == "failed"
    assert "texte" in doc["error"]


def test_documents_are_isolated_between_users(client):
    alice = auth(client, "alice@example.com")
    bob = auth(client, "bob@example.com")
    doc_id = upload(client, alice, make_pdf([LONG])).json()["id"]

    assert client.get("/documents", headers=bob).json() == []
    assert client.get(f"/documents/{doc_id}", headers=bob).status_code == 404
    assert client.delete(f"/documents/{doc_id}", headers=bob).status_code == 404
    hits = client.post("/search", headers=bob, json={"query": "contrat"}).json()
    assert hits == []


def test_delete_removes_vectors_and_file(client, backends):
    headers = auth(client)
    doc_id = upload(client, headers, make_pdf([LONG])).json()["id"]
    assert backends.rows

    assert client.delete(f"/documents/{doc_id}", headers=headers).status_code == 204
    assert backends.rows == []
    assert client.get("/documents", headers=headers).json() == []


def test_search_returns_sources_with_page(client):
    headers = auth(client)
    upload(client, headers, make_pdf([LONG, LONG]))
    hits = client.post("/search", headers=headers, json={"query": "maintenance", "k": 2}).json()
    assert len(hits) == 2
    assert {"filename", "page", "text", "score"} <= set(hits[0])


def test_requires_authentication(client):
    assert client.get("/documents").status_code == 401
    assert client.post("/search", json={"query": "x"}).status_code == 401
