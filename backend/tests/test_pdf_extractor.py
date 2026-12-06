import pymupdf
import pytest

from app.services.pdf_extractor import PdfError, clean_text, extract_pages


def make_pdf(pages: list[str]) -> bytes:
    doc = pymupdf.open()
    for text in pages:
        page = doc.new_page()
        if text:
            page.insert_textbox(pymupdf.Rect(50, 50, 550, 780), text, fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


def test_clean_text_rejoins_hyphenated_words_and_collapses_spaces():
    assert clean_text("inter-\nnational   contract\n\n\n\nend") == "international contract\n\nend"


def test_extract_pages_keeps_page_numbers(tmp_path):
    path = tmp_path / "a.pdf"
    path.write_bytes(make_pdf(["Premiere page du contrat", "Deuxieme page des conditions"]))
    pages = extract_pages(path)
    assert [p.page for p in pages] == [1, 2]
    assert "Premiere" in pages[0].text
    assert "Deuxieme" in pages[1].text


def test_corrupted_pdf_raises(tmp_path):
    path = tmp_path / "bad.pdf"
    path.write_bytes(b"%PDF-1.4 this is not really a pdf")
    with pytest.raises(PdfError):
        extract_pages(path)
