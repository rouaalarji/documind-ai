from dataclasses import dataclass

from app.services.pdf_extractor import PageText


@dataclass(frozen=True)
class Chunk:
    page: int
    chunk_index: int
    text: str


def chunk_pages(pages: list[PageText], size: int = 220, overlap: int = 40) -> list[Chunk]:
    """Découpe chaque page en fenêtres glissantes de `size` mots avec `overlap` mots communs.

    Un chunk ne chevauche jamais deux pages : la citation de page reste exacte.
    """
    if overlap >= size:
        raise ValueError("overlap must be smaller than size")
    step = size - overlap
    chunks: list[Chunk] = []

    for page in pages:
        words = page.text.split()
        if not words:
            continue
        start = 0
        while True:
            piece = words[start : start + size]
            chunks.append(Chunk(page=page.page, chunk_index=len(chunks), text=" ".join(piece)))
            if start + size >= len(words):
                break
            start += step
    return chunks
