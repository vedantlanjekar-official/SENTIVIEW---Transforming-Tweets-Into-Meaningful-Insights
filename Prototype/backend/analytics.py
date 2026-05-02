from __future__ import annotations

import re
from collections import Counter
from dataclasses import dataclass
from typing import Any

import pandas as pd


@dataclass(frozen=True)
class AnalyticsResult:
    sentiment_summary: dict[str, int]
    sentiment_trend: list[dict[str, Any]]
    top_positive: list[dict[str, Any]]
    top_negative: list[dict[str, Any]]
    word_frequency: list[dict[str, Any]]
    hashtags: list[dict[str, Any]]
    engagement: dict[str, Any]


_TOKEN_RE = re.compile(r"[a-zA-Z]{2,}")
_STOPWORDS = {
    "the",
    "and",
    "for",
    "with",
    "that",
    "this",
    "you",
    "your",
    "are",
    "was",
    "were",
    "have",
    "has",
    "had",
    "will",
    "just",
    "from",
    "they",
    "them",
    "their",
    "our",
    "out",
    "about",
    "into",
    "what",
    "when",
    "where",
    "why",
    "how",
    "who",
    "rt",
}


def sentiment_distribution(df: pd.DataFrame) -> dict[str, int]:
    counts = df["sentiment_label"].value_counts(dropna=False).to_dict()
    return {
        "positive": int(counts.get("positive", 0)),
        "neutral": int(counts.get("neutral", 0)),
        "negative": int(counts.get("negative", 0)),
    }


def sentiment_over_time(df: pd.DataFrame) -> list[dict[str, Any]]:
    g = (
        df.groupby(["date", "sentiment_label"], as_index=False)
        .size()
        .rename(columns={"size": "count"})
    )
    pivot = g.pivot(index="date", columns="sentiment_label", values="count").fillna(0).reset_index()
    for col in ("positive", "neutral", "negative"):
        if col not in pivot.columns:
            pivot[col] = 0
    pivot = pivot.sort_values("date")
    items: list[dict[str, Any]] = []
    for _, row in pivot.iterrows():
        items.append(
            {
                "date": str(row["date"]),
                "positive": int(row.get("positive", 0)),
                "neutral": int(row.get("neutral", 0)),
                "negative": int(row.get("negative", 0)),
            }
        )
    return items


def _top_by_score(df: pd.DataFrame, label: str, limit: int) -> list[dict[str, Any]]:
    subset = df[df["sentiment_label"] == label].copy()
    subset = subset.sort_values("sentiment_score", ascending=(label != "positive")).head(limit)
    cols = ["id", "date", "raw_tweet", "cleaned_tweet", "sentiment_score", "sentiment_label", "likes", "retweets"]
    items = []
    for _, r in subset[cols].iterrows():
        items.append(
            {
                "id": int(r["id"]),
                "date": str(r["date"]),
                "tweet": str(r["raw_tweet"]),
                "cleaned_tweet": str(r["cleaned_tweet"]),
                "sentiment_score": float(r["sentiment_score"]),
                "sentiment_label": str(r["sentiment_label"]),
                "likes": int(r["likes"]),
                "retweets": int(r["retweets"]),
            }
        )
    return items


def top_positive_tweets(df: pd.DataFrame, limit: int = 10) -> list[dict[str, Any]]:
    return _top_by_score(df, "positive", limit)


def top_negative_tweets(df: pd.DataFrame, limit: int = 10) -> list[dict[str, Any]]:
    return _top_by_score(df, "negative", limit)


def most_frequent_words(df: pd.DataFrame, limit: int = 25) -> list[dict[str, Any]]:
    counter: Counter[str] = Counter()
    for text in df["cleaned_tweet"].astype("string").fillna(""):
        for m in _TOKEN_RE.finditer(str(text).lower()):
            tok = m.group(0)
            if tok in _STOPWORDS:
                continue
            counter[tok] += 1
    return [{"term": term, "count": int(cnt)} for term, cnt in counter.most_common(limit)]


def hashtag_analysis(df: pd.DataFrame, limit: int = 25) -> list[dict[str, Any]]:
    counter: Counter[str] = Counter()
    if "hashtags" not in df.columns:
        return []
    for hs in df["hashtags"].fillna("").astype("string"):
        for h in str(hs).split(","):
            h = h.strip().lower()
            if not h:
                continue
            counter[h] += 1
    return [{"hashtag": h, "count": int(c)} for h, c in counter.most_common(limit)]


def engagement_analysis(df: pd.DataFrame) -> dict[str, Any]:
    likes = df.get("likes")
    retweets = df.get("retweets")
    if likes is None or retweets is None:
        return {"available": False}
    by = (
        df.groupby("sentiment_label", as_index=False)[["likes", "retweets"]]
        .sum()
        .rename(columns={"likes": "likes_sum", "retweets": "retweets_sum"})
    )
    by_sentiment: list[dict[str, Any]] = []
    for label in ("positive", "neutral", "negative"):
        row = by[by["sentiment_label"] == label]
        if row.empty:
            by_sentiment.append({"sentiment": label, "likes": 0, "retweets": 0})
        else:
            r = row.iloc[0]
            by_sentiment.append(
                {
                    "sentiment": str(r["sentiment_label"]),
                    "likes": int(r["likes_sum"]),
                    "retweets": int(r["retweets_sum"]),
                }
            )
    return {
        "available": True,
        "likes_total": int(df["likes"].sum()),
        "retweets_total": int(df["retweets"].sum()),
        "likes_avg": float(df["likes"].mean()) if len(df) else 0.0,
        "retweets_avg": float(df["retweets"].mean()) if len(df) else 0.0,
        "by_sentiment": by_sentiment,
    }


def compute_all(df: pd.DataFrame) -> AnalyticsResult:
    return AnalyticsResult(
        sentiment_summary=sentiment_distribution(df),
        sentiment_trend=sentiment_over_time(df),
        top_positive=top_positive_tweets(df, limit=10),
        top_negative=top_negative_tweets(df, limit=10),
        word_frequency=most_frequent_words(df, limit=50),
        hashtags=hashtag_analysis(df, limit=50),
        engagement=engagement_analysis(df),
    )

