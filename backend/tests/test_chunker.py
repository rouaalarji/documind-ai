import pytest

from app.services.chunker import chunk_pages
from app.services.pdf_extractor import PageText


def words(n: int, start: int = 0) -> str:
    return " ".join(f"w{i}" for i in range(start, start + n))


def test_short_page_gives_single_chunk():
    chunks = chunk_pages([PageText(1, words(50))], size=220, overlap=40)
    assert len(chunks) == 1
    assert chunks[0].page == 1


def test_long_page_is_split_with_overlap():
    chunks = chunk_pages([PageText(1, words(500))], size=220, overlap=40)
    assert len(chunks) == 3
    assert chunks[0].text.split()[0] == "w0"
    assert chunks[1].text.split()[0] == "w180"  # 220 - 40 mots d'avance
    assert chunks[2].text.split()[-1] == "w499"  # rien n'est perdu à la fin


def test_chunks_never_cross_pages_and_indexes_are_global():
    chunks = chunk_pages([PageText(1, words(30)), PageText(2, ""), PageText(3, words(30))])
    assert [(c.page, c.chunk_index) for c in chunks] == [(1, 0), (3, 1)]


def test_invalid_overlap_rejected():
    with pytest.raises(ValueError):
        chunk_pages([PageText(1, "a b c")], size=10, overlap=10)
