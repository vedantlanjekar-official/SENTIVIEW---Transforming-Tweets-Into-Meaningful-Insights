/**
 * Normalize FastAPI / Axios errors for UI display.
 * @param {unknown} err
 * @returns {string}
 */
export function formatApiError(err) {
  const detail = err?.response?.data?.detail
  if (detail == null) {
    return typeof err?.message === 'string' ? err.message : 'Request failed'
  }
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((d) => {
        if (typeof d === 'string') return d
        if (d && typeof d.msg === 'string') return d.msg
        try {
          return JSON.stringify(d)
        } catch {
          return String(d)
        }
      })
      .join('; ')
  }
  if (typeof detail === 'object' && detail !== null && 'msg' in detail) {
    return String(detail.msg)
  }
  try {
    return JSON.stringify(detail)
  } catch {
    return String(detail)
  }
}
