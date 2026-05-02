from __future__ import annotations

import re
from functools import lru_cache

from nltk.corpus import words


_MENTION_RE = re.compile(r"@\w+")
_URL_RE = re.compile(r"https?://\S+|www\.\S+")
_HASHTAG_RE = re.compile(r"#(\w+)")
_NON_WORD_RE = re.compile(r"[^a-zA-Z0-9\s]")
_MULTISPACE_RE = re.compile(r"\s+")


@lru_cache(maxsize=1)
def english_words_set() -> set[str]:
    # Note: NLTK 'words' corpus can be large; caching keeps it reasonable for API use.
    return set(w.lower() for w in words.words())


def filter_english_tokens(text: str) -> str:
    ws = english_words_set()
    tokens = []
    for t in text.split():
        tl = t.lower()
        if tl.isalpha() and (tl in ws):
            tokens.append(tl)
        elif tl.isdigit():
            tokens.append(tl)
    return " ".join(tokens)


def clean_tweet(text: str) -> str:
    """
    Cleaning requirements:
    - Remove mentions (@user)
    - Remove URLs
    - Remove special characters
    - Normalize whitespace
    - Remove hashtag symbols but keep words
    - Filter English words using nltk corpus
    """
    if not isinstance(text, str):
        text = "" if text is None else str(text)

    t = text
    t = _URL_RE.sub(" ", t)
    t = _MENTION_RE.sub(" ", t)
    t = _HASHTAG_RE.sub(r"\1", t)  # keep hashtag word
    t = _NON_WORD_RE.sub(" ", t)
    t = _MULTISPACE_RE.sub(" ", t).strip()
    t = filter_english_tokens(t)
    t = _MULTISPACE_RE.sub(" ", t).strip()
    return t


def extract_hashtags(text: str) -> list[str]:
    if not isinstance(text, str):
        return []
    return [m.group(1).lower() for m in _HASHTAG_RE.finditer(text)]

