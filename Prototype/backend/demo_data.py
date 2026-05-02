from __future__ import annotations

import numpy as np
import pandas as pd


def build_synthetic_raw_df(n: int = 400) -> pd.DataFrame:
    """
    Deterministic synthetic tweets for local demo when the Kaggle CSV is absent.
    Mix of positive / negative / neutral phrasing so VADER produces varied scores.
    """
    rng = np.random.default_rng(42)
    n = max(50, min(int(n), 50_000))

    pos = [
        "Loving this #datascience tutorial — great explanations and clean #python code.",
        "Fantastic Kaggle kernel today; really clear feature engineering walkthrough.",
        "teamjames nailed that ML project presentation. Inspiring work.",
        "Solid progress on the NLP pipeline; metrics look strong this week.",
        "Excellent workshop on experiment tracking and reproducible research.",
    ]
    neg = [
        "This dataset documentation is a mess — cancel my subscription to bad examples.",
        "That benchmark comparison feels misleading; what a liar in the marketing copy.",
        "Frustrated: the preprocessing step silently drops half the rows. Terrible UX.",
        "Disappointed with the hype around that model — results do not match claims.",
        "Poor error handling in the notebook; wasted hours debugging.",
    ]
    neu = [
        "Reading about pandas merge strategies again for the data science course.",
        "Notes from today's lecture on evaluation metrics and baseline models.",
        "Comparing two CSV loaders for a small ETL task this afternoon.",
        "Sketching a dashboard layout for tweet analytics next sprint.",
        "Reviewing date parsing quirks across time zones in the dataset.",
    ]

    tweets: list[str] = []
    for _ in range(n):
        g = rng.choice(["p", "n", "u"], p=[0.35, 0.25, 0.4])
        if g == "p":
            tweets.append(str(rng.choice(pos)))
        elif g == "n":
            tweets.append(str(rng.choice(neg)))
        else:
            tweets.append(str(rng.choice(neu)))

    day_offsets = rng.integers(0, 120, size=n)
    dates: list[str] = []
    for off in day_offsets:
        ts = pd.Timestamp("2024-01-01", tz="UTC") + pd.Timedelta(days=int(off))
        dates.append(ts.date().isoformat())

    likes = rng.integers(0, 800, size=n, dtype=np.int64)
    retweets = rng.integers(0, 300, size=n, dtype=np.int64)

    return pd.DataFrame(
        {
            "tweet": pd.Series(tweets, dtype="string"),
            "date": pd.Series(dates, dtype="string"),
            "likes": likes,
            "retweets": retweets,
        }
    )
