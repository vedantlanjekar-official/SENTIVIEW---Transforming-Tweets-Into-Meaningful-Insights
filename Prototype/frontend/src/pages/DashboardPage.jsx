import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { CsvUploadButton } from '../components/CsvUploadButton.jsx'
import {
  getDatasetMeta,
  getEngagement,
  getHashtags,
  getScoreHistogram,
  getSentimentSummary,
  getSentimentTrend,
  getTopEngaged,
  getTopNegative,
  getTopPositive,
  getWordFrequency,
} from '../services/api.js'
import { formatApiError } from '../utils/apiError.js'
import { sentimentColor } from '../utils/sentiment.js'

function Card({ title, children }) {
  return (
    <section className="rounded-2xl border border-border bg-surface-2 p-4">
      <div className="mb-3 text-sm font-semibold text-fg-1">{title}</div>
      {children}
    </section>
  )
}

function StatCard({ label, value, colorVar }) {
  return (
    <div className="rounded-2xl border border-border bg-surface-2 p-4">
      <div className="text-xs text-fg-3">{label}</div>
      <div className="mt-2 flex items-baseline gap-3">
        <div className="text-3xl font-semibold text-fg-1 tabular-nums">
          {value?.toLocaleString?.() ?? '—'}
        </div>
        <div className="h-2.5 w-2.5 rounded-full" style={{ background: colorVar }} />
      </div>
    </div>
  )
}

function MiniStat({ label, value }) {
  return (
    <div className="rounded-xl border border-border bg-surface-1 p-3">
      <div className="text-xs text-fg-3">{label}</div>
      <div className="mt-1 text-sm font-semibold text-fg-1">{value ?? '—'}</div>
    </div>
  )
}

function TweetSnippet({ item }) {
  if (!item) return null
  return (
    <div className="rounded-xl border border-border bg-surface-1 p-3">
      <div className="text-xs text-fg-3">
        {item.date ? new Date(item.date).toLocaleDateString() : '—'} • score{' '}
        <span className="font-mono">{item.sentiment_score?.toFixed?.(3)}</span>
      </div>
      <div className="mt-2 max-h-20 overflow-hidden text-sm text-fg-1">
        {item.raw_tweet ?? item.tweet ?? ''}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const [refreshKey, setRefreshKey] = useState(0)
  const [summary, setSummary] = useState(null)
  const [trend, setTrend] = useState([])
  const [topPos, setTopPos] = useState([])
  const [topNeg, setTopNeg] = useState([])
  const [words, setWords] = useState([])
  const [hashtags, setHashtags] = useState([])
  const [engagement, setEngagement] = useState(null)
  const [meta, setMeta] = useState(null)
  const [histogram, setHistogram] = useState([])
  const [topEngaged, setTopEngaged] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const bump = useCallback(() => setRefreshKey((k) => k + 1), [])

  useEffect(() => {
    const onUp = () => bump()
    window.addEventListener('tsa:dataset-updated', onUp)
    return () => window.removeEventListener('tsa:dataset-updated', onUp)
  }, [bump])

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      setError('')
      try {
        const [s, t, p, n, w, h, e, m, hist, eng] = await Promise.all([
          getSentimentSummary(),
          getSentimentTrend(),
          getTopPositive({ limit: 5 }),
          getTopNegative({ limit: 5 }),
          getWordFrequency({ limit: 12 }),
          getHashtags({ limit: 12 }),
          getEngagement(),
          getDatasetMeta(),
          getScoreHistogram({ bins: 22 }),
          getTopEngaged({ limit: 8 }),
        ])
        if (cancelled) return
        setSummary(s)
        setTrend(t.items || t || [])
        setTopPos(p.items || p || [])
        setTopNeg(n.items || n || [])
        setWords(w.items || w || [])
        setHashtags(h.items || h || [])
        setEngagement(e)
        setMeta(m)
        setHistogram(hist.items || hist || [])
        setTopEngaged(eng.items || eng || [])
      } catch (err) {
        if (cancelled) return
        setError(formatApiError(err) || 'Failed to load dashboard data')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const pieData = useMemo(() => {
    if (!summary) return []
    return [
      { name: 'Positive', value: summary.positive ?? 0, key: 'positive' },
      { name: 'Neutral', value: summary.neutral ?? 0, key: 'neutral' },
      { name: 'Negative', value: summary.negative ?? 0, key: 'negative' },
    ]
  }, [summary])

  const lineData = useMemo(() => {
    return (trend || []).map((d) => ({
      date: d.date,
      positive: d.positive ?? 0,
      neutral: d.neutral ?? 0,
      negative: d.negative ?? 0,
      total: (d.positive ?? 0) + (d.neutral ?? 0) + (d.negative ?? 0),
    }))
  }, [trend])

  const stackedPct = useMemo(() => {
    return lineData.map((d) => {
      const t = d.total || 0
      if (t === 0) {
        return { ...d, positive_pct: 0, neutral_pct: 0, negative_pct: 0 }
      }
      return {
        ...d,
        positive_pct: ((d.positive ?? 0) / t) * 100,
        neutral_pct: ((d.neutral ?? 0) / t) * 100,
        negative_pct: ((d.negative ?? 0) / t) * 100,
      }
    })
  }, [lineData])

  const engagementBySentiment = useMemo(() => {
    const rows = engagement?.by_sentiment
    if (!Array.isArray(rows)) return []
    return rows.map((r) => ({
      sentiment: String(r.sentiment),
      likes: Number(r.likes) || 0,
      retweets: Number(r.retweets) || 0,
    }))
  }, [engagement])

  const histoChart = useMemo(
    () =>
      (histogram || []).map((b) => ({
        label: `${b.bin_lo}–${b.bin_hi}`,
        mid: b.mid,
        count: b.count,
      })),
    [histogram],
  )

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-surface-2 p-6 sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 max-w-3xl">
            <p className="text-xs font-medium uppercase tracking-wide text-accent">Welcome</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-fg-1 sm:text-4xl">Sentiview</h1>
            <p className="mt-3 text-lg font-medium text-fg-2 sm:text-xl">
              Transforming Tweets into Meaningful Insights.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-fg-3 sm:text-base">
              <strong className="font-semibold text-fg-2">Sentiview</strong> is an advanced sentiment analysis platform
              designed to process and interpret social media data, particularly tweets, using natural language processing
              techniques. It classifies content into positive, negative, and neutral sentiments, enabling users to
              understand public opinion in a structured manner. Through interactive visualizations and an intuitive
              dashboard, Sentiview helps users explore trends, patterns, and insights, making it a powerful tool for
              data-driven analysis and decision-making.
            </p>
          </div>
          <div className="flex shrink-0 flex-col gap-3 lg:items-end">
            <CsvUploadButton />
            <div className="rounded-xl border border-border bg-surface-1 px-4 py-3 text-sm text-fg-2">
              {loading ? 'Loading analytics…' : 'Live from your local API'}
            </div>
          </div>
        </div>
      </section>

      <div>
        <h2 className="text-xl font-semibold text-fg-1">Analytics dashboard</h2>
        <p className="mt-1 text-sm text-fg-3">
          VADER-powered metrics and charts. Upload a CSV above to replace the in-memory dataset and refresh everything
          in real time.
        </p>
      </div>

      {error ? (
        <div className="rounded-2xl border border-negative/30 bg-negative/10 p-4 text-sm text-negative">{error}</div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard label="Positive" value={summary?.positive} colorVar={sentimentColor('positive')} />
        <StatCard label="Neutral" value={summary?.neutral} colorVar={sentimentColor('neutral')} />
        <StatCard label="Negative" value={summary?.negative} colorVar={sentimentColor('negative')} />
      </div>

      {meta ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MiniStat label="Total tweets" value={meta.total_rows?.toLocaleString?.()} />
          <MiniStat
            label="Date range"
            value={
              meta.date_start && meta.date_end ? `${meta.date_start} → ${meta.date_end}` : '—'
            }
          />
          <MiniStat
            label="Mean compound"
            value={typeof meta.mean_compound === 'number' ? meta.mean_compound.toFixed(3) : '—'}
          />
          <MiniStat
            label="Median compound"
            value={typeof meta.median_compound === 'number' ? meta.median_compound.toFixed(3) : '—'}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Daily tweet volume">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={256}>
              <LineChart data={lineData}>
                <CartesianGrid stroke="rgba(148,163,184,.25)" strokeDasharray="5 5" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="total" name="Tweets / day" stroke="rgb(var(--accent))" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Sentiment mix (% of daily volume)">
          <div className="h-64 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={256}>
              <AreaChart data={stackedPct}>
                <CartesianGrid stroke="rgba(148,163,184,.25)" strokeDasharray="5 5" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="positive_pct"
                  name="Positive %"
                  stackId="1"
                  stroke={sentimentColor('positive')}
                  fill={sentimentColor('positive')}
                  fillOpacity={0.35}
                />
                <Area
                  type="monotone"
                  dataKey="neutral_pct"
                  name="Neutral %"
                  stackId="1"
                  stroke={sentimentColor('neutral')}
                  fill={sentimentColor('neutral')}
                  fillOpacity={0.35}
                />
                <Area
                  type="monotone"
                  dataKey="negative_pct"
                  name="Negative %"
                  stackId="1"
                  stroke={sentimentColor('negative')}
                  fill={sentimentColor('negative')}
                  fillOpacity={0.35}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {engagement?.available ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Card title="Engagement overview">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-border bg-surface-1 p-3">
                <div className="text-xs text-fg-3">Total likes</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-fg-1">
                  {engagement.likes_total?.toLocaleString?.() ?? '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface-1 p-3">
                <div className="text-xs text-fg-3">Total retweets</div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-fg-1">
                  {engagement.retweets_total?.toLocaleString?.() ?? '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface-1 p-3">
                <div className="text-xs text-fg-3">Avg likes / tweet</div>
                <div className="mt-1 font-mono text-sm text-fg-1">
                  {typeof engagement.likes_avg === 'number' ? engagement.likes_avg.toFixed(2) : '—'}
                </div>
              </div>
              <div className="rounded-xl border border-border bg-surface-1 p-3">
                <div className="text-xs text-fg-3">Avg retweets / tweet</div>
                <div className="mt-1 font-mono text-sm text-fg-1">
                  {typeof engagement.retweets_avg === 'number' ? engagement.retweets_avg.toFixed(2) : '—'}
                </div>
              </div>
            </div>
          </Card>
          <Card title="Engagement by sentiment">
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={256}>
                <BarChart data={engagementBySentiment}>
                  <CartesianGrid stroke="rgba(148,163,184,.25)" strokeDasharray="5 5" />
                  <XAxis dataKey="sentiment" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="likes" name="Likes" fill="rgb(var(--accent))" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="retweets" name="Retweets" fill="rgb(var(--fg-3))" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs text-fg-3">
              Uses numeric likes/retweets columns when present in the CSV; otherwise values are zero.
            </p>
          </Card>
          <Card title="Dataset signal">
            <ul className="space-y-2 text-sm text-fg-2">
              <li className="rounded-xl border border-border bg-surface-1 px-3 py-2">
                Engagement is aggregated from the same processed table used for sentiment scoring.
              </li>
              <li className="rounded-xl border border-border bg-surface-1 px-3 py-2">
                Upload CSV replaces in-memory data only; use disk cache + <code className="font-mono text-xs">FORCE_REBUILD=true</code> for
                persistent builds.
              </li>
            </ul>
          </Card>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Sentiment trend over time">
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
              <LineChart data={lineData}>
                <CartesianGrid stroke="rgba(148,163,184,.25)" strokeDasharray="5 5" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="positive"
                  stroke={sentimentColor('positive')}
                  strokeWidth={2}
                  dot={false}
                />
                <Line type="monotone" dataKey="neutral" stroke={sentimentColor('neutral')} strokeWidth={2} dot={false} />
                <Line
                  type="monotone"
                  dataKey="negative"
                  stroke={sentimentColor('negative')}
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Sentiment distribution">
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
              <PieChart>
                <Tooltip />
                <Legend />
                <Pie data={pieData} dataKey="value" nameKey="name" outerRadius={90} innerRadius={55}>
                  {pieData.map((entry) => (
                    <Cell key={entry.key} fill={sentimentColor(entry.key)} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 text-xs text-fg-3">Uses VADER compound score &gt; 0 / = 0 / &lt; 0 labeling.</div>
        </Card>

        <Card title="Most frequent words">
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
              <BarChart data={words}>
                <CartesianGrid stroke="rgba(148,163,184,.25)" strokeDasharray="5 5" />
                <XAxis dataKey="term" tick={{ fontSize: 12 }} interval={0} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="rgb(var(--accent))" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Compound score distribution">
          <p className="mb-2 text-xs text-fg-3">Histogram of VADER compound scores from −1 to +1.</p>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
              <BarChart data={histoChart}>
                <CartesianGrid stroke="rgba(148,163,184,.25)" strokeDasharray="5 5" />
                <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={2} angle={-35} textAnchor="end" height={56} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="count" fill="rgb(var(--accent))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card title="Top hashtags (frequency)">
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={288}>
              <BarChart data={hashtags} layout="vertical" margin={{ left: 8, right: 12 }}>
                <CartesianGrid stroke="rgba(148,163,184,.25)" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="hashtag" width={100} tick={{ fontSize: 11 }} tickFormatter={(v) => `#${v}`} />
                <Tooltip />
                <Bar dataKey="count" fill="rgb(var(--accent))" radius={[0, 8, 8, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Most engaged tweets (likes + retweets)">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-fg-3">
                <th className="py-2 pr-4">Date</th>
                <th className="py-2 pr-4">Sentiment</th>
                <th className="py-2 pr-4">Score</th>
                <th className="py-2 pr-4">Engagement</th>
                <th className="py-2">Tweet</th>
              </tr>
            </thead>
            <tbody>
              {topEngaged.map((t) => (
                <tr key={t.id} className="border-b border-border/60 align-top">
                  <td className="max-w-[7rem] py-2 pr-4 text-xs text-fg-3">
                    {t.date ? new Date(t.date).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-2 pr-4 text-xs">{t.sentiment_label}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{t.sentiment_score?.toFixed?.(3)}</td>
                  <td className="py-2 pr-4 tabular-nums text-xs">{t.engagement_score}</td>
                  <td className="max-w-md py-2 text-fg-1">{t.raw_tweet}</td>
                </tr>
              ))}
              {!topEngaged.length ? (
                <tr>
                  <td colSpan={5} className="py-4 text-sm text-fg-3">
                    No engagement data.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Top positive tweets">
          <div className="space-y-3">
            {topPos.map((t) => (
              <TweetSnippet key={t.id} item={t} />
            ))}
            {!topPos.length ? <div className="text-sm text-fg-3">No data yet.</div> : null}
          </div>
        </Card>
        <Card title="Top negative tweets">
          <div className="space-y-3">
            {topNeg.map((t) => (
              <TweetSnippet key={t.id} item={t} />
            ))}
            {!topNeg.length ? <div className="text-sm text-fg-3">No data yet.</div> : null}
          </div>
        </Card>
        <Card title="Hashtag list">
          <div className="space-y-2">
            {hashtags.map((h) => (
              <div
                key={h.hashtag}
                className="flex items-center justify-between rounded-xl border border-border bg-surface-1 px-3 py-2 text-sm"
              >
                <span className="font-mono text-fg-1">#{h.hashtag}</span>
                <span className="tabular-nums text-fg-3">{h.count}</span>
              </div>
            ))}
            {!hashtags.length ? <div className="text-sm text-fg-3">No hashtags found.</div> : null}
          </div>
        </Card>
      </div>
    </div>
  )
}
