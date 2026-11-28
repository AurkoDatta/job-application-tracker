import { describe, expect, it } from 'vitest'
import { elapsedMs, formatDuration, formatExact, formatRelative } from './timeFormat'

const MIN = 60 * 1000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const NOW = Date.parse('2026-11-27T12:00:00.000Z')
const ago = (ms) => new Date(NOW - ms).toISOString()

describe('formatDuration', () => {
  it.each([
    [0, '<1m'],
    [59_999, '<1m'],
    [MIN, '1m'],
    [35 * MIN, '35m'],
    [HOUR - 1, '59m'],
    [HOUR, '1h'],
    [4 * HOUR + 12 * MIN, '4h 12m'],
    [DAY - 1, '23h 59m'],
    [DAY, '1d'],
    [2 * DAY + 4 * HOUR, '2d 4h'],
    [2 * DAY + 4 * HOUR + 59 * MIN, '2d 4h'],
    [45 * DAY + 3 * HOUR, '45d 3h'],
  ])('formats %i ms as %s', (ms, expected) => {
    expect(formatDuration(ms)).toBe(expected)
  })

  it('never shows a negative or invalid duration', () => {
    expect(formatDuration(-5 * MIN)).toBe('<1m')
    expect(formatDuration(NaN)).toBe('<1m')
  })
})

describe('formatRelative', () => {
  it.each([
    [0, 'just now'],
    [59_999, 'just now'],
    [-30_000, 'just now'], // slightly in the future (clock skew)
    [MIN, '1 minute ago'],
    [2 * MIN, '2 minutes ago'],
    [HOUR - 1, '59 minutes ago'],
    [HOUR, '1 hour ago'],
    [23 * HOUR, '23 hours ago'],
    [DAY, '1 day ago'],
    [3 * DAY, '3 days ago'],
    [30 * DAY - 1, '29 days ago'],
    [30 * DAY, '1 month ago'],
    [364 * DAY, '12 months ago'],
    [365 * DAY, '1 year ago'],
    [800 * DAY, '2 years ago'],
  ])('reads %i ms before now as "%s"', (msAgo, expected) => {
    expect(formatRelative(ago(msAgo), NOW)).toBe(expected)
  })

  it('accepts a Date for now', () => {
    expect(formatRelative(ago(3 * DAY), new Date(NOW))).toBe('3 days ago')
  })

  it('returns an empty string for an invalid date', () => {
    expect(formatRelative('not a date', NOW)).toBe('')
  })
})

describe('formatExact', () => {
  it('formats a valid instant with its year and time (locale text is not pinned)', () => {
    const text = formatExact('2026-11-20T09:15:00.000Z')
    expect(text).toContain('2026')
    expect(text).toMatch(/9:15/)
  })

  it('returns an empty string for an invalid date', () => {
    expect(formatExact('nope')).toBe('')
  })
})

describe('elapsedMs', () => {
  it('measures between two instants and accepts ISO strings, Dates or numbers', () => {
    expect(elapsedMs(ago(2 * HOUR), NOW)).toBe(2 * HOUR)
    expect(elapsedMs(ago(2 * HOUR), ago(HOUR))).toBe(HOUR)
    expect(elapsedMs(ago(2 * HOUR), new Date(NOW))).toBe(2 * HOUR)
  })

  it('clamps a negative span to zero and flags invalid input as NaN', () => {
    expect(elapsedMs(ago(0), NOW - HOUR)).toBe(0)
    expect(elapsedMs('bad', NOW)).toBeNaN()
  })
})
