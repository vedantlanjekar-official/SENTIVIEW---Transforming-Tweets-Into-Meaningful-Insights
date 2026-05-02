# Tweet Sentiment Analysis Web App (VADER)

Full-stack, production-quality sentiment analytics dashboard using the Kaggle dataset **“Data Science Tweets”**.

- **Backend**: FastAPI + pandas + NLTK VADER (no heavy ML)
- **Frontend**: React (Vite) + Tailwind CSS + Recharts
- **Features**: sentiment trend, distribution, word frequency, hashtag analysis, engagement (likes/retweets) by sentiment, tweet search/filter, CSV export, raw vs cleaned toggle, dark/light theme

---

## Architecture

```mermaid
flowchart LR
  A[Kaggle CSV: Data Science Tweets] --> B[Backend: Data loader + preprocessing]
  B --> C[VADER sentiment + custom lexicon]
  C --> D[(Cache: processed CSV + analytics JSON)]
  D --> E[FastAPI REST endpoints]
  E --> F[Frontend dashboard (React)]
```

---

## Project structure

```
backend/
  main.py
  pipeline.py
  data_loader.py
  preprocessing.py
  sentiment.py
  analytics.py
  api/routes.py
  models/schemas.py
  utils.py
  requirements.txt
frontend/
  src/
    components/
    pages/
    services/api.js
    utils/
  package.json
```

---

## Dataset setup (Kaggle)

1. Download Kaggle dataset: **Data Science Tweets**
2. Put the CSV at:
   - `backend/data/raw/data_science_tweets.csv`
   - or set `DATA_PATH` to your CSV path.

The loader expects at least:
- `tweet` (or similar text column)
- `date` (or similar timestamp column)

If `likes` / `retweets` exist, they will be used for engagement analytics; otherwise they default to 0.

### Demo mode (no CSV yet)

If the CSV is missing, the backend will **auto-generate synthetic tweets** (enabled by default via `DEMO_ON_MISSING=true`) so the dashboard and APIs work immediately. Replace with your Kaggle file and restart with `FORCE_REBUILD=true` to switch to real data.

---

## Backend setup

From `backend/`:

```bash
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
```

Set env vars (optional). Example:

```bash
copy .env.example .env
```

Run:

```bash
uvicorn main:app --reload
```

API base URL: `http://localhost:8000`

---

## Frontend setup

From `frontend/`:

```bash
npm install
npm run dev
```

Frontend URL: `http://localhost:5173`

**Dev proxy:** `vite.config.js` forwards API routes to `http://localhost:8000`, and the frontend defaults to same-origin API calls in development (no CORS friction). Override with `VITE_API_BASE_URL` if needed.

If your backend runs elsewhere, set:

```bash
copy .env.example .env
```

---

## API endpoints

- `GET /health` — `{ ok, error, demo_mode, upload_mode, source }` (`source`: `library` | `demo` | `upload`)
- `POST /dataset/upload` — `multipart/form-data` field **`file`** (`.csv`). Parses, scores with VADER, recomputes analytics **in memory** (does not overwrite disk cache). Limits: `UPLOAD_MAX_BYTES` (default 25MB), `UPLOAD_MAX_ROWS` (default 100k).
- `GET /tweets` (paginated)
  - Query params: `page`, `page_size`, `sentiment`, `q`, `start_date`, `end_date`, `show_cleaned`
- `GET /sentiment-summary`
- `GET /sentiment-trend`
- `GET /top-positive`
- `GET /top-negative`
- `GET /word-frequency`
- `GET /hashtags`
- `GET /engagement` (totals, averages, `by_sentiment` breakdown when likes/retweets exist)
- `GET /dataset-meta` — row count, min/max date, mean/median/std of compound scores
- `GET /score-histogram?bins=` — compound score histogram (−1…1)
- `GET /top-engaged?limit=` — highest likes+retweets tweets
- `GET /download.csv` (same filters as `/tweets`)

---

## Screenshots

Add screenshots here after running locally:

- `docs/screenshots/dashboard.png`
- `docs/screenshots/tweets.png`

