from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


SentimentLabel = Literal["positive", "neutral", "negative"]


class TweetOut(BaseModel):
    id: int
    date: str
    raw_tweet: str
    cleaned_tweet: str
    sentiment_score: float
    sentiment_label: SentimentLabel
    likes: int = 0
    retweets: int = 0


class PaginatedTweets(BaseModel):
    page: int
    page_size: int
    total: int
    items: list[TweetOut]


class SentimentSummary(BaseModel):
    positive: int = 0
    neutral: int = 0
    negative: int = 0


class SentimentTrendItem(BaseModel):
    date: str
    positive: int = 0
    neutral: int = 0
    negative: int = 0


class ItemsResponse(BaseModel):
    items: list[dict[str, Any]] = Field(default_factory=list)

