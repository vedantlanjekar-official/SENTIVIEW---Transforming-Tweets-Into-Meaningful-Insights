from __future__ import annotations

import os
from pathlib import Path
from typing import Iterable

import nltk


def env(name: str, default: str | None = None) -> str | None:
    v = os.getenv(name)
    return v if v is not None and v != "" else default


def project_root() -> Path:
    return Path(__file__).resolve().parent


def data_dir() -> Path:
    return project_root() / "data"


def ensure_dirs(paths: Iterable[Path]) -> None:
    for p in paths:
        p.mkdir(parents=True, exist_ok=True)


def ensure_nltk() -> None:
    """
    Downloads required NLTK assets if missing.
    Kept small to remain "production-ish" for local runs.
    """
    for pkg in ("vader_lexicon", "words", "punkt"):
        # nltk.download is idempotent; we keep logic simple and robust across NLTK paths.
        nltk.download(pkg, quiet=True)

