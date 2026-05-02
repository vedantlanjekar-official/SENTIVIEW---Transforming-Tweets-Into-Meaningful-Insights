from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import router as api_router
from pipeline import build_or_load
from utils import env


@asynccontextmanager
async def lifespan(app: FastAPI):
    force = (env("FORCE_REBUILD", "false") or "false").lower() in ("1", "true", "yes")
    try:
        df, analytics = build_or_load(force_rebuild=force)
        app.state.df = df
        app.state.analytics = analytics
        app.state.demo_mode = bool(analytics.get("demo_mode", False))
        app.state.upload_mode = False
        app.state.startup_error = None
    except Exception as e:  # keep API up to show actionable error
        app.state.df = None
        app.state.analytics = None
        app.state.demo_mode = False
        app.state.upload_mode = False
        app.state.startup_error = str(e)
    yield


app = FastAPI(
    title="Tweet Sentiment Analysis API",
    version="1.0.0",
    lifespan=lifespan,
)

origins = (
    env("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173") or ""
).split(",")
origins = [o.strip() for o in origins if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)

