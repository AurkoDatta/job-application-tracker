import { useEffect, useId, useState } from 'react'
import { elapsedMs, formatDuration, formatExact, formatRelative } from '../../utils/timeFormat'

const REFRESH_MS = 60 * 1000

/**
 * Relative time whose exact local date and time shows to the right of it on
 * hover or keyboard focus. The tooltip sits on the same line as the time,
 * never over a stage name, and Escape hides just the tooltip (WCAG 1.4.13):
 * a capture-phase listener, registered only while the tooltip is showing,
 * swallows that one Escape so the modal's own Escape handler doesn't also
 * close the modal. A second Escape closes the modal as before.
 */
function TimeWithTooltip({ iso, now, tooltipId }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const visible = (hovered || focused) && !dismissed

  useEffect(() => {
    if (!visible) return undefined
    function handleKeyDown(e) {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setDismissed(true)
    }
    document.addEventListener('keydown', handleKeyDown, true)
    return () => document.removeEventListener('keydown', handleKeyDown, true)
  }, [visible])

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => {
        setHovered(true)
        setDismissed(false)
      }}
      onMouseLeave={() => setHovered(false)}
    >
      <time
        dateTime={iso}
        tabIndex={0}
        aria-describedby={tooltipId}
        onFocus={() => {
          setFocused(true)
          setDismissed(false)
        }}
        onBlur={() => setFocused(false)}
        className="cursor-help rounded underline decoration-dotted underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-stamp"
      >
        {formatRelative(iso, now)}
      </time>
      {/* Left padding (not margin) keeps the pointer inside the hover area while it moves from the time onto the tooltip. */}
      <span
        id={tooltipId}
        role="tooltip"
        className={`${visible ? 'block' : 'hidden'} absolute left-full top-1/2 z-10 -translate-y-1/2 pl-2`}
      >
        <span className="block whitespace-nowrap rounded bg-ink px-2 py-1 font-sans text-xs text-paper">
          {formatExact(iso)}
        </span>
      </span>
    </span>
  )
}

/**
 * Read-only timeline of the columns an application has been in, oldest
 * first (the server's order is used as is). Renders nothing for a missing or
 * empty history (create mode, or a backend that predates the field).
 *
 * Each entry shows the column name as it was at the time, a relative time
 * ("3 days ago") that reveals the exact local date and time on hover or
 * keyboard focus, and how long the card stayed in that stage. The latest
 * stage counts up to now.
 *
 * @param {object} props
 * @param {Array<{columnId: string, columnName: string|null, changedAt: string, backfilled: boolean}>} [props.history]
 * @param {number|Date} [props.now] fixed clock for tests; when omitted the
 *   component keeps its own clock and refreshes it every minute while mounted
 */
function StatusTimeline({ history, now: nowProp }) {
  const baseId = useId()
  const [tick, setTick] = useState(() => Date.now())

  useEffect(() => {
    if (nowProp != null) return undefined
    const timer = setInterval(() => setTick(Date.now()), REFRESH_MS)
    return () => clearInterval(timer)
  }, [nowProp])

  if (!Array.isArray(history) || history.length === 0) return null

  const now = nowProp ?? tick
  const headingId = `${baseId}-heading`

  return (
    <section aria-labelledby={headingId} className="border-t border-slate/30 pt-4">
      <h3 id={headingId} className="mb-3 font-mono text-xs uppercase tracking-wide text-ink/70">
        History
      </h3>
      <ol className="space-y-4">
        {history.map((entry, index) => {
          const next = history[index + 1]
          const isLatest = next === undefined
          const duration = formatDuration(elapsedMs(entry.changedAt, isLatest ? now : next.changedAt))
          const tooltipId = `${baseId}-time-${index}`
          const stageText = `${entry.backfilled ? 'at least ' : ''}${duration} ${isLatest ? 'so far' : 'in stage'}`

          return (
            <li key={`${entry.changedAt}-${index}`} className="relative flex gap-3">
              <span
                aria-hidden="true"
                className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 border-stamp ${
                  isLatest ? 'bg-stamp' : 'bg-card'
                }`}
              />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm text-ink">
                  <span className="font-semibold">{entry.columnName ?? 'Deleted column'}</span>
                  {entry.backfilled && (
                    <span className="rounded border border-amber/60 bg-amber/10 px-1.5 font-mono text-xs uppercase tracking-wide text-ink">
                      Approximate
                    </span>
                  )}
                </p>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-ink/70">
                  <TimeWithTooltip
                    iso={entry.changedAt}
                    now={now}
                    tooltipId={tooltipId}
                  />
                  <span aria-hidden="true">·</span>
                  <span>{stageText}</span>
                </p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

export default StatusTimeline
