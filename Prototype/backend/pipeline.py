from __future__ import annotations

import json
from pathlib import Path

import pandas as pd

from analytics import compute_all
from data_loader import load_raw_dataset
from demo_data import build_synthetic_raw_df
from preprocessing import clean_tweet, extract_hashtags
from sentiment import get_sentiment, score_text
from utils import data_dir, ensure_dirs, ensure_nltk, env

SCHEMA_VERSION = 2


def processed_csv_path() -> Path:
    return data_dir() / "processed" / "tweets_processed.csv"


def analytics_json_path() -> Path:
    return data_dir() / "processed" / "analytics.json"


def raw_csv_path() -> Path:
    default = data_dir() / "raw" / "data_science_tweets.csv"
    return Path(env("DATA_PATH", str(default)))


def process_raw_dataframe(
    df_raw: pd.DataFrame,
    *,
    demo_mode: bool = False,
    persist: bool = True,
) -> tuple[pd.DataFrame, dict]:
    """
    Run cleaning, VADER scoring, and analytics on normalized raw rows
    (columns: tweet, date, likes, retweets).
    """
    ensure_nltk()

    df = pd.DataFrame(
        {
            "id": range(1, len(df_raw) + 1),
            "date": df_raw["date"].astype("string"),
            "raw_tweet": df_raw["tweet"].astype("string"),
            "likes": df_raw.get("likes", 0),
            "retweets": df_raw.get("retweets", 0),
        }
    )

    df["cleaned_tweet"] = df["raw_tweet"].map(clean_tweet).astype("string")
    df["hashtags"] = df["raw_tweet"].map(lambda t: ",".join(extract_hashtags(t))).astype("string")

    df["sentiment_score"] = df["cleaned_tweet"].map(score_text).astype("float64")
    df["sentiment_label"] = df["sentiment_score"].map(get_sentiment).astype("string")

    analytics_obj = compute_all(df)
    analytics = {
        "schema_version": SCHEMA_VERSION,
        "demo_mode": demo_mode,
        "sentiment_summary": analytics_obj.sentiment_summary,
        "sentiment_trend": analytics_obj.sentiment_trend,
        "top_positive": analytics_obj.top_positive,
        "top_negative": analytics_obj.top_negative,
        "word_frequency": analytics_obj.word_frequency,
        "hashtags": analytics_obj.hashtags,
        "engagement": analytics_obj.engagement,
    }

    if persist:
        ensure_dirs([data_dir() / "raw", data_dir() / "processed"])
        out_csv = processed_csv_path()
        out_analytics = analytics_json_path()
        df.to_csv(out_csv, index=False)
        with out_analytics.open("w", encoding="utf-8") as f:
            json.dump(analytics, f, ensure_ascii=False)

    return df, analytics


def build_or_load(force_rebuild: bool = False) -> tuple[pd.DataFrame, dict]:
    ensure_dirs([data_dir() / "raw", data_dir() / "processed"])
    ensure_nltk()

    out_csv = processed_csv_path()
    out_analytics = analytics_json_path()

    if out_csv.exists() and out_analytics.exists() and not force_rebuild:
        df = pd.read_csv(out_csv, low_memory=False)
        with out_analytics.open("r", encoding="utf-8") as f:
            analytics = json.load(f)
        if analytics.get("schema_version") != SCHEMA_VERSION:
            analytics_obj = compute_all(df)
            analytics = {
                "schema_version": SCHEMA_VERSION,
                "demo_mode": bool(analytics.get("demo_mode", False)),
                "sentiment_summary": analytics_obj.sentiment_summary,
                "sentiment_trend": analytics_obj.sentiment_trend,
                "top_positive": analytics_obj.top_positive,
                "top_negative": analytics_obj.top_negative,
                "word_frequency": analytics_obj.word_frequency,
                "hashtags": analytics_obj.hashtags,
                "engagement": analytics_obj.engagement,
            }
            with out_analytics.open("w", encoding="utf-8") as f:
                json.dump(analytics, f, ensure_ascii=False)
        return df, analytics

    max_rows = env("MAX_ROWS")
    nrows = int(max_rows) if max_rows else None
    demo_mode = False
    try:
        df_raw, _ = load_raw_dataset(raw_csv_path(), nrows=nrows)
    except FileNotFoundError:
        demo_flag = (env("DEMO_ON_MISSING", "true") or "true").strip().lower()
        if demo_flag not in ("1", "true", "yes"):
            raise
        df_raw = build_synthetic_raw_df(nrows or 400)
        demo_mode = True

    return process_raw_dataframe(df_raw, demo_mode=demo_mode, persist=True)

