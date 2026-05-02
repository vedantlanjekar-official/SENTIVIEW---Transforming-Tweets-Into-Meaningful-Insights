from __future__ import annotations

from functools import lru_cache

from nltk.sentiment import SentimentIntensityAnalyzer


CUSTOM_LEXICON = {
    "cancel": -1.0,
    "liar": -1.0,
    "teamjames": 1.0,
}


@lru_cache(maxsize=1)
def get_analyzer() -> SentimentIntensityAnalyzer:
    analyzer = SentimentIntensityAnalyzer()
    analyzer.lexicon.update(CUSTOM_LEXICON)
    return analyzer


def get_sentiment(score: float) -> str:
    if score > 0:
        return "positive"
    if score < 0:
        return "negative"
    return "neutral"


def score_text(text: str) -> float:
    a = get_analyzer()
    return float(a.polarity_scores(text).get("compound", 0.0))

