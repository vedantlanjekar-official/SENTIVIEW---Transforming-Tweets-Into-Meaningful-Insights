import axios from 'axios'

/** In dev, default to same-origin so Vite `server.proxy` can forward to FastAPI. */
const baseURL =
  import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? '' : 'http://localhost:8000')

export const api = axios.create({
  baseURL,
  timeout: 30_000,
})

export async function uploadDatasetCsv(file) {
  const body = new FormData()
  body.append('file', file)
  const { data } = await api.post('/dataset/upload', body, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120_000,
    maxContentLength: 100 * 1024 * 1024,
    maxBodyLength: 100 * 1024 * 1024,
  })
  return data
}

export async function getHealth() {
  const { data } = await api.get('/health')
  return data
}

export async function getSentimentSummary() {
  const { data } = await api.get('/sentiment-summary')
  return data
}

export async function getSentimentTrend(params = {}) {
  const { data } = await api.get('/sentiment-trend', { params })
  return data
}

export async function getSentimentDistribution() {
  const { data } = await api.get('/sentiment-summary')
  return data
}

export async function getTopPositive(params = {}) {
  const { data } = await api.get('/top-positive', { params })
  return data
}

export async function getTopNegative(params = {}) {
  const { data } = await api.get('/top-negative', { params })
  return data
}

export async function getWordFrequency(params = {}) {
  const { data } = await api.get('/word-frequency', { params })
  return data
}

export async function getHashtags(params = {}) {
  const { data } = await api.get('/hashtags', { params })
  return data
}

export async function getEngagement() {
  const { data } = await api.get('/engagement')
  return data
}

export async function getDatasetMeta() {
  const { data } = await api.get('/dataset-meta')
  return data
}

export async function getScoreHistogram(params = {}) {
  const { data } = await api.get('/score-histogram', { params })
  return data
}

export async function getTopEngaged(params = {}) {
  const { data } = await api.get('/top-engaged', { params })
  return data
}

export async function getTweets(params = {}) {
  const { data } = await api.get('/tweets', { params })
  return data
}

export function buildDownloadUrl(params = {}) {
  const resolvedBase =
    baseURL ||
    (typeof window !== 'undefined'
      ? window.location.origin
      : 'http://localhost:8000')
  const url = new URL('/download.csv', resolvedBase)
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '') return
    url.searchParams.set(k, String(v))
  })
  return url.toString()
}

