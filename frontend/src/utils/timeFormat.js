// Pure helpers for ISO-8601 instants (the `changedAt` strings the backend
// sends in `statusHistory`, e.g. "2026-11-20T09:15:00.000Z"). Not for bare
// `yyyy-MM-dd` dates; those live in `dateFormat.js`. Only built-in `Intl`
// is used, and every function takes `now` as an argument so callers and
// tests control the clock.

const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const relativeFormatter = new Intl.RelativeTimeFormat('en', { numeric: 'always' })

/** Epoch milliseconds for an ISO string, a Date, or a number; NaN if unparseable. */
function toMs(value) {
  if (typeof value === 'number') return value
  return new Date(value).getTime()
}

/**
 * Formats a span as its two largest units, dropping a zero second unit:
 * "2d 4h", "4h 12m", "35m", "<1m". Negative or non-finite input reads as "<1m"
 * (a clock skew should never show a negative duration).
 *
 * @param {number} ms
 * @returns {string}
 */
export function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < MINUTE) return '<1m'
  const days = Math.floor(ms / DAY)
  const hours = Math.floor((ms % DAY) / HOUR)
  const minutes = Math.floor((ms % HOUR) / MINUTE)

  const units = [
    [days, 'd'],
    [hours, 'h'],
    [minutes, 'm'],
  ]
  const first = units.findIndex(([value]) => value > 0)
  const [value, label] = units[first]
  const [nextValue, nextLabel] = units[first + 1] ?? [0, '']
  return nextValue > 0 ? `${value}${label} ${nextValue}${nextLabel}` : `${value}${label}`
}

/**
 * "3 days ago"-style text for how long before `now` an instant was. Under a
 * minute (including an instant slightly in the future from clock skew) reads
 * "just now". Units step up at 1h, 1d, 30d and 365d, rounding down.
 *
 * @param {string} iso ISO-8601 instant
 * @param {number|Date} now
 * @returns {string} "" when `iso` is not a valid date
 */
export function formatRelative(iso, now) {
  const diff = toMs(now) - toMs(iso)
  if (Number.isNaN(diff)) return ''
  if (diff < MINUTE) return 'just now'
  if (diff < HOUR) return relativeFormatter.format(-Math.floor(diff / MINUTE), 'minute')
  if (diff < DAY) return relativeFormatter.format(-Math.floor(diff / HOUR), 'hour')
  if (diff < 30 * DAY) return relativeFormatter.format(-Math.floor(diff / DAY), 'day')
  if (diff < 365 * DAY) return relativeFormatter.format(-Math.floor(diff / (30 * DAY)), 'month')
  return relativeFormatter.format(-Math.floor(diff / (365 * DAY)), 'year')
}

/**
 * Exact date and time in the viewer's own time zone, e.g. "Nov 20, 2026, 9:15 AM".
 *
 * @param {string} iso ISO-8601 instant
 * @returns {string} "" when `iso` is not a valid date
 */
export function formatExact(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

/** Milliseconds between two instants (ISO string, Date or number), never negative; NaN if either is invalid. */
export function elapsedMs(fromIso, to) {
  const diff = toMs(to) - toMs(fromIso)
  return Number.isNaN(diff) ? NaN : Math.max(0, diff)
}
