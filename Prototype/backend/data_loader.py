from __future__ import annotations

import io
from dataclasses import dataclass
from pathlib import Path

import pandas as pd


@dataclass(frozen=True)
class DatasetColumns:
    tweet: str
    date: str
    likes: str | None = None
    retweets: str | None = None


def _pick_first(existing: set[str], candidates: list[str]) -> str | None:
    for c in candidates:
        if c in existing:
            return c
    return None


def infer_columns(df: pd.DataFrame) -> DatasetColumns:
    cols = set(df.columns)
    tweet = _pick_first(cols, ["tweet", "text", "content", "Tweet", "Text"])
    date = _pick_first(cols, ["date", "created_at", "timestamp", "Date"])
    if not tweet or not date:
        raise ValueError(
            "Dataset must include tweet/text and date columns. "
            f"Found columns: {sorted(df.columns)}"
        )

    likes = _pick_first(cols, ["likes", "like_count", "favorite_count", "favourites"])
    retweets = _pick_first(cols, ["retweets", "retweet_count", "retweet"])
    return DatasetColumns(tweet=tweet, date=date, likes=likes, retweets=retweets)


def normalize_raw_csv_dataframe(df: pd.DataFrame, nrows: int | None = None) -> tuple[pd.DataFrame, DatasetColumns]:
    """Normalize any loaded CSV (path or bytes) into tweet/date/likes/retweets pipeline input."""
    df = df.copy()
    df.columns = [str(c).strip() for c in df.columns]
    if nrows is not None:
        df = df.head(int(nrows))
    cols = infer_columns(df)

    df = df[[c for c in [cols.tweet, cols.date, cols.likes, cols.retweets] if c is not None]].copy()
    df.rename(columns={cols.tweet: "tweet", cols.date: "date"}, inplace=True)

    df["tweet"] = df["tweet"].astype("string").fillna("")
    df["date"] = pd.to_datetime(df["date"], errors="coerce", utc=True)
    df = df.dropna(subset=["date"])
    df["date"] = df["date"].dt.date.astype("string")

    if cols.likes and cols.likes in df.columns:
        df.rename(columns={cols.likes: "likes"}, inplace=True)
        df["likes"] = pd.to_numeric(df["likes"], errors="coerce").fillna(0).astype("int64")
    else:
        df["likes"] = 0

    if cols.retweets and cols.retweets in df.columns:
        df.rename(columns={cols.retweets: "retweets"}, inplace=True)
        df["retweets"] = pd.to_numeric(df["retweets"], errors="coerce").fillna(0).astype("int64")
    else:
        df["retweets"] = 0

    df = df.reset_index(drop=True)
    return df, cols


def load_raw_from_bytes(data: bytes, nrows: int | None = None) -> tuple[pd.DataFrame, DatasetColumns]:
    """Load CSV from uploaded bytes (UTF-8 with replacement for bad encodings)."""
    df = pd.read_csv(
        io.BytesIO(data),
        nrows=nrows,
        low_memory=False,
        encoding_errors="ignore",
    )
    return normalize_raw_csv_dataframe(df, nrows=None)


def load_raw_dataset(csv_path: Path, nrows: int | None = None) -> tuple[pd.DataFrame, DatasetColumns]:
    if not csv_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {csv_path}. "
            "Set DATA_PATH env var to your Kaggle CSV location."
        )

    df = pd.read_csv(
        csv_path,
        nrows=nrows,
        low_memory=False,
        encoding_errors="ignore",
    )
    return normalize_raw_csv_dataframe(df, nrows=None)

