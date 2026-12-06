from pathlib import Path

from app.core.config import get_settings
from tests.test_documents import LONG, auth, upload
from tests.test_pdf_extractor import make_pdf


def test_owner_gets_the_pdf_inline(client):
    headers = auth(client)
    doc_id = upload(client, headers, make_pdf([LONG])).json()["id"]

    res = client.get(f"/documents/{doc_id}/file", headers=headers)
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    assert res.headers["content-disposition"].startswith("inline")
    assert res.content.startswith(b"%PDF-")


def test_other_user_cannot_read_the_pdf(client):
    alice, bob = auth(client, "alice@example.com"), auth(client, "bob@example.com")
    doc_id = upload(client, alice, make_pdf([LONG])).json()["id"]
    assert client.get(f"/documents/{doc_id}/file", headers=bob).status_code == 404


def test_pdf_requires_authentication(client):
    headers = auth(client)
    doc_id = upload(client, headers, make_pdf([LONG])).json()["id"]
    assert client.get(f"/documents/{doc_id}/file").status_code == 401


def test_missing_file_on_disk_returns_404(client):
    headers = auth(client)
    doc_id = upload(client, headers, make_pdf([LONG])).json()["id"]
    for f in Path(get_settings().storage_dir).rglob("*.pdf"):
        f.unlink()
    assert client.get(f"/documents/{doc_id}/file", headers=headers).status_code == 404
