from __future__ import annotations

from io import StringIO
from typing import Literal

import numpy as np
import pandas as pd
from fastapi import APIRouter, File, HTTPException, Query, Request, Response, UploadFile

from data_loader import load_raw_from_bytes
from models.schemas import PaginatedTweets, SentimentSummary, TweetOut
from pipeline import process_raw_dataframe
from utils import env


router = APIRouter()


def get_df(request: Request) -> pd.DataFrame:
    df = getattr(request.app.state, "df", None)
    if df is None:
        err = getattr(request.app.state, "startup_error", None)
        raise HTTPException(status_code=503, detail=err or "Dataset not ready yet")
    return df


@router.get("/health")
def health(request: Request):
    err = getattr(request.app.state, "startup_error", None)
    df = getattr(request.app.state, "df", None)
    upload_mode = bool(getattr(request.app.state, "upload_mode", False))
    demo_mode = bool(getattr(request.app.state, "demo_mode", False))
    if upload_mode:
        source = "upload"
    elif demo_mode:
        source = "demo"
    else:
        source = "library"
    return {
        "ok": err is None and df is not None,
        "error": err,
        "demo_mode": demo_mode,
        "upload_mode": upload_mode,
        "source": source,
    }


@router.post("/dataset/upload")
async def dataset_upload(request: Request, file: UploadFile = File(...)):
    """
    Upload a CSV with tweet + date columns (same rules as disk loader).
    Replaces in-memory dataset and analytics immediately (does not persist to disk).
    """
    max_bytes = int(env("UPLOAD_MAX_BYTES") or str(25 * 1024 * 1024))
    max_rows = int(env("UPLOAD_MAX_ROWS") or "100000")

    name = (file.filename or "").lower()
    if not name.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file.")

    content = await file.read()
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Empty file.")
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum size ({max_bytes // (1024 * 1024)} MB).",
        )

    try:
        df_raw, _ = load_raw_from_bytes(content, nrows=max_rows)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not parse CSV: {e}")

    if len(df_raw) == 0:
        raise HTTPException(
            status_code=400,
            detail="No valid rows after parsing. Check tweet/text and date columns.",
        )

    df, analytics = process_raw_dataframe(df_raw, demo_mode=False, persist=False)
    request.app.state.df = df
    request.app.state.analytics = analytics
    request.app.state.demo_mode = False
    request.app.state.upload_mode = True
    request.app.state.startup_error = None

    return {
        "ok": True,
        "filename": file.filename,
        "rows": int(len(df)),
        "sentiment_summary": analytics["sentiment_summary"],
        "demo_mode": False,
        "source": "upload",
    }


@router.get("/sentiment-summary", response_model=SentimentSummary)
def sentiment_summary(request: Request):
    analytics = getattr(request.app.state, "analytics", None)
    if analytics is None:
        raise HTTPException(status_code=503, detail="Analytics not ready yet")
    return analytics["sentiment_summary"]


@router.get("/sentiment-trend")
def sentiment_trend(request: Request):
    analytics = getattr(request.app.state, "analytics", None)
    if analytics is None:
        raise HTTPException(status_code=503, detail="Analytics not ready yet")
    return {"items": analytics["sentiment_trend"]}


@router.get("/top-positive")
def top_positive(
    request: Request,
    limit: int = Query(10, ge=1, le=100),
):
    df = get_df(request)
    subset = df[df["sentiment_label"] == "positive"].sort_values("sentiment_score", ascending=False).head(limit)
    items = subset[
        ["id", "date", "raw_tweet", "cleaned_tweet", "sentiment_score", "sentiment_label", "likes", "retweets"]
    ].to_dict(orient="records")
    return {"items": items}


@router.get("/top-negative")
def top_negative(
    request: Request,
    limit: int = Query(10, ge=1, le=100),
):
    df = get_df(request)
    subset = df[df["sentiment_label"] == "negative"].sort_values("sentiment_score", ascending=True).head(limit)
    items = subset[
        ["id", "date", "raw_tweet", "cleaned_tweet", "sentiment_score", "sentiment_label", "likes", "retweets"]
    ].to_dict(orient="records")
    return {"items": items}


@router.get("/word-frequency")
def word_frequency(
    request: Request,
    limit: int = Query(25, ge=1, le=200),
):
    analytics = getattr(request.app.state, "analytics", None)
    if analytics is None:
        raise HTTPException(status_code=503, detail="Analytics not ready yet")
    return {"items": analytics["word_frequency"][:limit]}


@router.get("/hashtags")
def hashtags(
    request: Request,
    limit: int = Query(25, ge=1, le=200),
):
    analytics = getattr(request.app.state, "analytics", None)
    if analytics is None:
        raise HTTPException(status_code=503, detail="Analytics not ready yet")
    return {"items": analytics["hashtags"][:limit]}


@router.get("/engagement")
def engagement(request: Request):
    """Aggregate likes/retweets and breakdown by sentiment (from dataset columns)."""
    analytics = getattr(request.app.state, "analytics", None)
    if analytics is None:
        raise HTTPException(status_code=503, detail="Analytics not ready yet")
    return analytics.get("engagement", {"available": False})


@router.get("/dataset-meta")
def dataset_meta(request: Request):
    """Row count, date span, and compound-score summary statistics."""
    df = get_df(request)
    if len(df) == 0:
        return {
            "total_rows": 0,
            "date_start": None,
            "date_end": None,
            "mean_compound": None,
            "median_compound": None,
            "std_compound": None,
        }
    s = df["sentiment_score"].astype(float)
    return {
        "total_rows": int(len(df)),
        "date_start": str(df["date"].min()),
        "date_end": str(df["date"].max()),
        "mean_compound": float(s.mean()),
        "median_compound": float(s.median()),
        "std_compound": float(s.std(ddof=0)) if len(df) > 1 else 0.0,
    }


@router.get("/score-histogram")
def score_histogram(request: Request, bins: int = Query(20, ge=5, le=60)):
    """Histogram of VADER compound scores in [-1, 1]."""
    df = get_df(request)
    bins = int(bins)
    scores = df["sentiment_score"].astype(np.float64).replace([np.inf, -np.inf], np.nan).dropna()
    if len(scores) == 0:
        return {"items": []}
    counts, edges = np.histogram(scores.to_numpy(), bins=bins, range=(-1.0, 1.0))
    items: list[dict] = []
    for i in range(len(counts)):
        items.append(
            {
                "bin_lo": round(float(edges[i]), 3),
                "bin_hi": round(float(edges[i + 1]), 3),
                "mid": round(float((edges[i] + edges[i + 1]) / 2), 3),
                "count": int(counts[i]),
            }
        )
    return {"items": items}


@router.get("/top-engaged")
def top_engaged(request: Request, limit: int = Query(8, ge=1, le=50)):
    """Tweets with highest likes + retweets (engagement proxy)."""
    df = get_df(request)
    work = df.copy()
    work["_eng"] = work["likes"].astype(np.int64) + work["retweets"].astype(np.int64)
    sub = work.sort_values("_eng", ascending=False).head(limit)
    items: list[dict] = []
    for _, r in sub.iterrows():
        items.append(
            {
                "id": int(r["id"]),
                "date": str(r["date"]),
                "raw_tweet": str(r["raw_tweet"]),
                "sentiment_label": str(r["sentiment_label"]),
                "sentiment_score": float(r["sentiment_score"]),
                "likes": int(r["likes"]),
                "retweets": int(r["retweets"]),
                "engagement_score": int(r["likes"]) + int(r["retweets"]),
            }
        )
    return {"items": items}


@router.get("/tweets", response_model=PaginatedTweets)
def tweets(
    request: Request,
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    sentiment: Literal["positive", "neutral", "negative"] | None = None,
    q: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    show_cleaned: bool = True,
):
    df = get_df(request)
    view = df

    if sentiment:
        view = view[view["sentiment_label"] == sentiment]
    if start_date:
        view = view[view["date"] >= start_date]
    if end_date:
        view = view[view["date"] <= end_date]
    if q:
        qn = q.strip().lower()
        if qn:
            col = "cleaned_tweet" if show_cleaned else "raw_tweet"
            view = view[view[col].astype("string").str.lower().str.contains(qn, na=False)]

    total = int(len(view))
    start = (page - 1) * page_size
    end = start + page_size
    items_df = view.iloc[start:end].copy()

    if show_cleaned:
        items_df = items_df.rename(columns={"raw_tweet": "raw_tweet", "cleaned_tweet": "cleaned_tweet"})

    items = [TweetOut(**row) for row in items_df.to_dict(orient="records")]
    return PaginatedTweets(page=page, page_size=page_size, total=total, items=items)


@router.get("/download.csv")
def download_csv(
    request: Request,
    sentiment: Literal["positive", "neutral", "negative"] | None = None,
    q: str | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    show_cleaned: bool = True,
):
    df = get_df(request)
    view = df
    if sentiment:
        view = view[view["sentiment_label"] == sentiment]
    if start_date:
        view = view[view["date"] >= start_date]
    if end_date:
        view = view[view["date"] <= end_date]
    if q:
        qn = q.strip().lower()
        if qn:
            col = "cleaned_tweet" if show_cleaned else "raw_tweet"
            view = view[view[col].astype("string").str.lower().str.contains(qn, na=False)]

    buf = StringIO()
    view.to_csv(buf, index=False)
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="tweets_sentiment.csv"'},
    )

