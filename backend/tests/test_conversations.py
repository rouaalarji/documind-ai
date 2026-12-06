import json

from app.llm.client import LLMError
from tests.test_documents import LONG, auth, upload
from tests.test_pdf_extractor import make_pdf


def new_conversation(client, headers, **body):
    res = client.post("/conversations", headers=headers, json=body)
    assert res.status_code == 201
    return res.json()["id"]


def ask(client, headers, conv_id, question="Quelle est la durée du contrat ?", stream=False):
    return client.post(
        f"/conversations/{conv_id}/messages",
        headers=headers,
        json={"content": question, "stream": stream},
    )


def parse_sse(text: str) -> list[tuple[str, dict]]:
    events = []
    for block in filter(None, text.split("\n\n")):
        kind, data = block.split("\n", 1)
        events.append((kind.removeprefix("event: "), json.loads(data.removeprefix("data: "))))
    return events


def test_conversation_crud_and_isolation(client):
    alice, bob = auth(client, "alice@example.com"), auth(client, "bob@example.com")
    conv_id = new_conversation(client, alice)

    res = client.patch(f"/conversations/{conv_id}", headers=alice, json={"title": "Contrat X"})
    assert res.json()["title"] == "Contrat X"
    assert len(client.get("/conversations", headers=alice).json()) == 1

    assert client.get("/conversations", headers=bob).json() == []
    assert client.get(f"/conversations/{conv_id}", headers=bob).status_code == 404
    assert ask(client, bob, conv_id).status_code == 404
    assert client.delete(f"/conversations/{conv_id}", headers=bob).status_code == 404

    assert client.delete(f"/conversations/{conv_id}", headers=alice).status_code == 204
    assert client.get("/conversations", headers=alice).json() == []


def test_cannot_select_someone_elses_document(client):
    alice, bob = auth(client, "alice@example.com"), auth(client, "bob@example.com")
    doc_id = upload(client, alice, make_pdf([LONG])).json()["id"]
    res = client.post("/conversations", headers=bob, json={"document_ids": [doc_id]})
    assert res.status_code == 404


def test_answer_has_citations_and_is_persisted(client, llm):
    headers = auth(client)
    upload(client, headers, make_pdf([LONG, LONG]))
    conv_id = new_conversation(client, headers)

    res = ask(client, headers, conv_id)
    assert res.status_code == 200
    body = res.json()
    assert body["content"] == "Le contrat dure 12 mois [1]."
    assert body["sources"][0]["index"] == 1
    assert body["sources"][0]["filename"] == "contrat.pdf"
    assert body["sources"][0]["page"] in (1, 2)

    detail = client.get(f"/conversations/{conv_id}", headers=headers).json()
    assert [m["role"] for m in detail["messages"]] == ["user", "assistant"]
    assert detail["title"] == "Quelle est la durée du contrat ?"  # titre auto
    assert detail["messages"][1]["sources"]


def test_streaming_sends_tokens_then_done_with_sources(client, llm):
    headers = auth(client)
    upload(client, headers, make_pdf([LONG]))
    conv_id = new_conversation(client, headers)

    res = ask(client, headers, conv_id, stream=True)
    assert res.headers["content-type"].startswith("text/event-stream")
    events = parse_sse(res.text)

    kinds = [k for k, _ in events]
    assert kinds[-1] == "done" and set(kinds[:-1]) == {"token"}
    assert "".join(d["text"] for k, d in events if k == "token").strip() == llm.answer
    assert events[-1][1]["sources"][0]["page"] == 1


def test_no_relevant_documents_refuses_without_calling_llm(client, llm):
    headers = auth(client)  # aucun document importé
    conv_id = new_conversation(client, headers)
    body = ask(client, headers, conv_id).json()
    assert "Je ne trouve pas" in body["content"]
    assert body["sources"] == []
    assert llm.calls == []


def test_follow_up_question_is_rewritten_with_history(client, llm):
    headers = auth(client)
    upload(client, headers, make_pdf([LONG]))
    conv_id = new_conversation(client, headers)

    ask(client, headers, conv_id)
    assert [kind for kind, _ in llm.calls] == ["stream"]  # 1re question : pas de réécriture

    llm.calls.clear()
    ask(client, headers, conv_id, question="Et pour la résiliation ?")
    assert [kind for kind, _ in llm.calls] == ["chat", "stream"]
    final_prompt = llm.calls[1][1][1]["content"]
    assert "Quelle est la durée du contrat de maintenance ?" in final_prompt


def test_conversation_is_limited_to_selected_documents(client, llm):
    headers = auth(client)
    doc_a = upload(client, headers, make_pdf([LONG]), name="a.pdf").json()["id"]
    upload(client, headers, make_pdf([LONG]), name="b.pdf")
    conv_id = new_conversation(client, headers, document_ids=[doc_a])

    body = ask(client, headers, conv_id).json()
    assert {s["document_id"] for s in body["sources"]} == {doc_a}


def test_llm_failure_returns_clean_error(client, llm):
    headers = auth(client)
    upload(client, headers, make_pdf([LONG]))
    conv_id = new_conversation(client, headers)
    llm.error = LLMError("LLM error 429: rate limit")

    res = ask(client, headers, conv_id)
    assert res.status_code == 502
    assert "Limite" in res.json()["detail"]

    events = parse_sse(ask(client, headers, conv_id, stream=True).text)
    assert events[-1][0] == "error"


def test_full_width_citations_are_normalized_in_final_message(client, llm):
    headers = auth(client)
    upload(client, headers, make_pdf([LONG]))
    conv_id = new_conversation(client, headers)
    llm.answer = "Douze mois【1】."

    body = ask(client, headers, conv_id).json()
    assert body["content"] == "Douze mois[1]."
    assert [s["index"] for s in body["sources"]] == [1]
