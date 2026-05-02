import { useCallback, useEffect, useMemo, useState } from 'react'
import { CsvUploadButton } from '../components/CsvUploadButton.jsx'
import { buildDownloadUrl, getTweets } from '../services/api.js'
import { formatApiError } from '../utils/apiError.js'
import { sentimentBadgeClasses } from '../utils/sentiment.js'

function Input({ label, children }) {
  return (
    <label className="block">
      <div className="mb-1 text-xs font-medium text-fg-3">{label}</div>
      {children}
    </label>
  )
}

function Select({ value, onChange, options }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg-1 outline-none focus:ring-2 focus:ring-accent/40"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

function TextInput({ value, onChange, placeholder }) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg-1 outline-none focus:ring-2 focus:ring-accent/40"
    />
  )
}

function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg-2 hover:bg-surface-3"
      onClick={() => onChange(!checked)}
    >
      <span
        className={`h-5 w-9 rounded-full border border-border p-0.5 transition-colors ${
          checked ? 'bg-accent/30' : 'bg-surface-1'
        }`}
      >
        <span
          className={`block h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
      <span className="text-fg-2">{label}</span>
    </button>
  )
}

export function TweetsPage() {
  const [refreshKey, setRefreshKey] = useState(0)
  const [q, setQ] = useState('')
  const [sentiment, setSentiment] = useState('all')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [showCleaned, setShowCleaned] = useState(true)

  const [data, setData] = useState({ items: [], page: 1, page_size: 25, total: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const bump = useCallback(() => {
    setPage(1)
    setRefreshKey((k) => k + 1)
  }, [])

  useEffect(() => {
    const onUp = () => bump()
    window.addEventListener('tsa:dataset-updated', onUp)
    return () => window.removeEventListener('tsa:dataset-updated', onUp)
  }, [bump])

  const params = useMemo(
    () => ({
      q: q || undefined,
      sentiment: sentiment === 'all' ? undefined : sentiment,
      start_date: startDate || undefined,
      end_date: endDate || undefined,
      page,
      page_size: pageSize,
      show_cleaned: showCleaned ? 'true' : 'false',
    }),
    [q, sentiment, startDate, endDate, page, pageSize, showCleaned],
  )

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      setError('')
      try {
        const res = await getTweets(params)
        if (cancelled) return
        setData(res)
      } catch (e) {
        if (cancelled) return
        setError(formatApiError(e) || 'Failed to load tweets')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [params, refreshKey])

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / (data.page_size || 25)))
  const canPrev = page > 1
  const canNext = page < totalPages

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-fg-1">Tweets</h1>
          <p className="mt-1 text-sm text-fg-3">
            Sentiview — search and filter your corpus. Upload a CSV to refresh the in-memory dataset, or download
            results as CSV.
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <CsvUploadButton />
          <a
            href={buildDownloadUrl(params)}
            className="inline-flex items-center justify-center rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg-2 hover:bg-surface-3"
          >
            Download CSV
          </a>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-3 rounded-2xl border border-border bg-surface-2 p-4 md:grid-cols-12">
        <div className="md:col-span-4">
          <Input label="Search">
            <TextInput
              value={q}
              onChange={(v) => {
                setPage(1)
                setQ(v)
              }}
              placeholder="e.g., kaggle, python, model…"
            />
          </Input>
        </div>
        <div className="md:col-span-2">
          <Input label="Sentiment">
            <Select
              value={sentiment}
              onChange={(v) => {
                setPage(1)
                setSentiment(v)
              }}
              options={[
                { value: 'all', label: 'All' },
                { value: 'positive', label: 'Positive' },
                { value: 'neutral', label: 'Neutral' },
                { value: 'negative', label: 'Negative' },
              ]}
            />
          </Input>
        </div>
        <div className="md:col-span-2">
          <Input label="Start date">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPage(1)
                setStartDate(e.target.value)
              }}
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg-1 outline-none focus:ring-2 focus:ring-accent/40"
            />
          </Input>
        </div>
        <div className="md:col-span-2">
          <Input label="End date">
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPage(1)
                setEndDate(e.target.value)
              }}
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-sm text-fg-1 outline-none focus:ring-2 focus:ring-accent/40"
            />
          </Input>
        </div>
        <div className="flex items-end justify-between gap-3 md:col-span-2">
          <Input label="Page size">
            <Select
              value={String(pageSize)}
              onChange={(v) => {
                setPage(1)
                setPageSize(Number(v))
              }}
              options={[
                { value: '10', label: '10' },
                { value: '25', label: '25' },
                { value: '50', label: '50' },
                { value: '100', label: '100' },
              ]}
            />
          </Input>
        </div>

        <div className="md:col-span-12">
          <Toggle
            checked={showCleaned}
            onChange={(v) => setShowCleaned(v)}
            label={showCleaned ? 'Showing cleaned text' : 'Showing raw text'}
          />
        </div>
      </section>

      {error ? (
        <div className="rounded-2xl border border-negative/30 bg-negative/10 p-4 text-sm text-negative">
          {error}
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-border bg-surface-2">
        <div className="flex items-center justify-between border-b border-border px-4 py-3 text-sm">
          <div className="text-fg-3">
            {loading
              ? 'Loading…'
              : `${data.total?.toLocaleString?.() ?? 0} tweets • page ${data.page} of ${totalPages}`}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl border border-border bg-surface-1 px-3 py-2 text-xs text-fg-2 disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-xl border border-border bg-surface-1 px-3 py-2 text-xs text-fg-2 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>

        <div className="overflow-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-surface-1">
              <tr className="text-xs text-fg-3">
                <th className="whitespace-nowrap px-4 py-3">Date</th>
                <th className="whitespace-nowrap px-4 py-3">Sentiment</th>
                <th className="whitespace-nowrap px-4 py-3">Score</th>
                <th className="px-4 py-3">Tweet</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((t) => (
                <tr key={t.id} className="border-t border-border">
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-fg-3">
                    {t.date ? new Date(t.date).toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${sentimentBadgeClasses(
                        t.sentiment_label,
                      )}`}
                    >
                      {t.sentiment_label}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-fg-2">
                    {typeof t.sentiment_score === 'number' ? t.sentiment_score.toFixed(3) : '—'}
                  </td>
                  <td className="max-w-3xl px-4 py-3 text-fg-1">
                    {showCleaned ? t.cleaned_tweet : t.raw_tweet}
                  </td>
                </tr>
              ))}
              {!loading && data.items.length === 0 ? (
                <tr>
                  <td className="px-4 py-6 text-sm text-fg-3" colSpan={4}>
                    No tweets match your filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
