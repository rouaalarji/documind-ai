import re
from dataclasses import dataclass
from pathlib import Path

import pymupdf


class PdfError(Exception):
    """Erreur affichable à l'utilisateur (message en français)."""


@dataclass(frozen=True)
class PageText:
    page: int  # numéro de page, à partir de 1
    text: str


_HYPHENATED = re.compile(r"(\w)-\n(\w)")
_SPACES = re.compile(r"[ \t\u00a0]+")
_AROUND_NEWLINE = re.compile(r" ?\n ?")
_BLANK_LINES = re.compile(r"\n{3,}")


def clean_text(raw: str) -> str:
    text = _HYPHENATED.sub(r"\1\2", raw)  # recolle les mots coupés en fin de ligne
    text = _SPACES.sub(" ", text)
    text = _AROUND_NEWLINE.sub("\n", text)
    text = _BLANK_LINES.sub("\n\n", text)
    return text.strip()


def extract_pages(path: str | Path) -> list[PageText]:
    try:
        doc = pymupdf.open(str(path))
    except Exception as exc:
        raise PdfError("PDF illisible ou corrompu.") from exc

    with doc:
        if doc.needs_pass:
            raise PdfError("Les PDF protégés par mot de passe ne sont pas pris en charge.")
        return [
            PageText(page=i + 1, text=clean_text(page.get_text("text")))
            for i, page in enumerate(doc)
        ]
