from types import SimpleNamespace

from app.services import rag


def hit(i: int, page: int = 1):
    return SimpleNamespace(
        document_id=f"doc{i}", filename=f"f{i}.pdf", page=page, text=f"texte {i}", score=0.9
    )


class ChatLLM:
    def __init__(self, reply="", fail=False):
        self.reply, self.fail, self.messages = reply, fail, None

    def chat(self, messages, temperature=0.0):
        self.messages = messages
        if self.fail:
            raise RuntimeError("boom")
        return self.reply


def test_extract_sources_keeps_only_cited_extracts():
    sources = rag.extract_sources("Oui [2]. Aussi [3, 1].", [hit(1), hit(2), hit(3), hit(4)])
    assert [s["index"] for s in sources] == [1, 2, 3]
    assert sources[1]["filename"] == "f2.pdf"


def test_extract_sources_ignores_out_of_range_numbers():
    sources = rag.extract_sources("Voir [9].", [hit(1), hit(2)])
    assert [s["index"] for s in sources] == [1, 2]  # repli : meilleurs extraits


def test_extract_sources_empty_for_refusal():
    assert rag.extract_sources(rag.REFUSAL, [hit(1)]) == []


def test_build_messages_numbers_extracts_with_document_and_page():
    messages = rag.build_messages("Quelle durée ?", [hit(1, page=3), hit(2, page=7)])
    assert messages[0]["role"] == "system"
    assert "[1] f1.pdf, page 3" in messages[1]["content"]
    assert "[2] f2.pdf, page 7" in messages[1]["content"]
    assert messages[1]["content"].endswith("Question : Quelle durée ?")


def test_rewrite_skips_llm_without_history():
    llm = ChatLLM("ne doit pas être utilisé")
    assert rag.rewrite_question(llm, [], "Bonjour ?") == "Bonjour ?"
    assert llm.messages is None


def test_rewrite_uses_history_and_strips_citations():
    llm = ChatLLM('"Quel est le préavis de résiliation ?"')
    history = [
        {"role": "user", "content": "Parle-moi du contrat"},
        {"role": "assistant", "content": "Il dure 12 mois [1]."},
    ]
    assert rag.rewrite_question(llm, history, "Et la résiliation ?") == (
        "Quel est le préavis de résiliation ?"
    )
    assert "[1]" not in llm.messages[1]["content"]


def test_rewrite_falls_back_on_error_or_garbage():
    history = [{"role": "user", "content": "x"}]
    assert rag.rewrite_question(ChatLLM(fail=True), history, "Question ?") == "Question ?"
    assert rag.rewrite_question(ChatLLM("a" * 500), history, "Question ?") == "Question ?"


def test_make_title_truncates():
    assert rag.make_title("  Bonjour   le monde ") == "Bonjour le monde"
    assert len(rag.make_title("x" * 200)) == 60


def test_full_width_brackets_are_normalized_and_parsed():
    answer = "La SNC【1】 et la SCS【2】, puis la SARL【4】."
    assert rag.normalize_citations(answer) == "La SNC[1] et la SCS[2], puis la SARL[4]."
    sources = rag.extract_sources(answer, [hit(1), hit(2), hit(3), hit(4)])
    assert [s["index"] for s in sources] == [1, 2, 4]
