import { useCallback, useRef, useState } from 'react'
import { uploadDatasetCsv } from '../services/api.js'
import { formatApiError } from '../utils/apiError.js'

export function CsvUploadButton({ className = '' }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState('')

  const onPick = useCallback(async (file) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setHint('Choose a .csv file')
      return
    }
    setBusy(true)
    setHint('')
    try {
      const res = await uploadDatasetCsv(file)
      setHint(`${res.rows?.toLocaleString?.() ?? res.rows} rows processed`)
      window.dispatchEvent(new CustomEvent('tsa:dataset-updated', { detail: res }))
    } catch (e) {
      setHint(formatApiError(e))
    } finally {
      setBusy(false)
    }
  }, [])

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          void onPick(f)
          e.target.value = ''
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        className="rounded-xl border border-border bg-surface-2 px-4 py-2 text-sm font-medium text-fg-1 transition hover:bg-surface-3 disabled:opacity-50"
      >
        {busy ? 'Uploading…' : 'Upload CSV'}
      </button>
      {hint ? <span className="text-xs text-fg-3">{hint}</span> : null}
    </div>
  )
}
