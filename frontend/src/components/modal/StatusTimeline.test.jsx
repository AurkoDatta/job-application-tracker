import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ApplicationModal from './ApplicationModal'
import StatusTimeline from './StatusTimeline'

const MIN = 60 * 1000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const NOW = Date.parse('2026-11-27T12:00:00.000Z')
const ago = (ms) => new Date(NOW - ms).toISOString()

const entry = (columnName, msAgo, backfilled = false) => ({
  columnId: `col-${columnName ?? 'gone'}`,
  columnName,
  changedAt: ago(msAgo),
  backfilled,
})

const NORMAL = [
  entry('Wishlist', 9 * DAY + 2 * HOUR),
  entry('Applied', 6 * DAY + 5 * HOUR),
  entry('Phone Screen', 3 * DAY),
  entry('Interview', 4 * HOUR + 12 * MIN),
]

const items = () => within(screen.getByRole('list')).getAllByRole('listitem')
const tooltipOf = (li) => within(li).getByRole('tooltip', { hidden: true })
// jsdom loads no Tailwind CSS, so visibility is read from the class that
// StatusTimeline switches between ("hidden" / "block").
const isShown = (tooltip) => tooltip.className.split(' ').includes('block')

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('StatusTimeline rendering', () => {
  it.each([undefined, null, []])('renders nothing for history %j', (history) => {
    const { container } = render(<StatusTimeline history={history} now={NOW} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders a normal history oldest first as an ordered list with <time> elements', () => {
    render(<StatusTimeline history={NORMAL} now={NOW} />)

    expect(screen.getByRole('region', { name: 'History' })).toBeTruthy()
    expect(screen.getByRole('list').tagName).toBe('OL')
    expect(items()).toHaveLength(4)

    const rows = items()
    expect(rows.map((li) => within(li).getByText(/^(Wishlist|Applied|Phone Screen|Interview)$/).textContent)).toEqual([
      'Wishlist',
      'Applied',
      'Phone Screen',
      'Interview',
    ])
    expect(rows.map((li) => li.querySelector('time').getAttribute('datetime'))).toEqual(NORMAL.map((e) => e.changedAt))
    expect(rows[0].textContent).toContain('9 days ago')
    expect(rows[3].textContent).toContain('4 hours ago')
  })

  it('shows the time spent in each stage, with the latest counting up to now', () => {
    render(<StatusTimeline history={NORMAL} now={NOW} />)
    const rows = items()
    // 9d2h -> 6d5h = 2d21h; 6d5h -> 3d = 3d5h; 3d -> 4h12m = 2d19h48m; last: now - 4h12m
    expect(rows[0].textContent).toContain('2d 21h in stage')
    expect(rows[1].textContent).toContain('3d 5h in stage')
    expect(rows[2].textContent).toContain('2d 19h in stage')
    expect(rows[3].textContent).toContain('4h 12m so far')
    expect(screen.getAllByText(/so far/)).toHaveLength(1)
  })

  it('does not re-sort: it shows the server order as given', () => {
    const reversed = [...NORMAL].reverse()
    render(<StatusTimeline history={reversed} now={NOW} />)
    expect(items().map((li) => li.querySelector('time').getAttribute('datetime'))).toEqual(
      reversed.map((e) => e.changedAt),
    )
  })

  it('labels a backfilled entry as approximate and its duration "at least"', () => {
    render(<StatusTimeline history={[entry('Applied', 21 * DAY, true), entry('Interview', 2 * DAY)]} now={NOW} />)
    const [first, second] = items()
    expect(within(first).getByText('Approximate')).toBeTruthy()
    expect(first.textContent).toContain('at least 19d in stage')
    expect(within(second).queryByText('Approximate')).toBeNull()
    expect(second.textContent).not.toContain('at least')
  })

  it('renders a single (backfilled) entry as "at least ... so far"', () => {
    render(<StatusTimeline history={[entry('Applied', 21 * DAY, true)]} now={NOW} />)
    expect(items()).toHaveLength(1)
    expect(items()[0].textContent).toContain('Approximate')
    expect(items()[0].textContent).toContain('at least 21d so far')
  })

  it('renders a single normal entry counting up to now', () => {
    render(<StatusTimeline history={[entry('Wishlist', 35 * MIN)]} now={NOW} />)
    expect(items()).toHaveLength(1)
    expect(items()[0].textContent).toContain('Wishlist')
    expect(items()[0].textContent).toContain('35 minutes ago')
    expect(items()[0].textContent).toContain('35m so far')
    expect(screen.queryByText('Approximate')).toBeNull()
  })

  it('renders a long history of 30 entries with one "so far"', () => {
    const long = Array.from({ length: 30 }, (_, i) =>
      entry(['Applied', 'Phone Screen', 'Interview'][i % 3], (30 - i) * 2 * DAY, i === 0),
    )
    render(<StatusTimeline history={long} now={NOW} />)
    expect(items()).toHaveLength(30)
    expect(document.querySelectorAll('time')).toHaveLength(30)
    expect(screen.getAllByText(/so far/)).toHaveLength(1)
    expect(screen.getAllByText('Approximate')).toHaveLength(1)
  })

  it('shows "Deleted column" for a null column name', () => {
    render(<StatusTimeline history={[entry(null, 5 * DAY, true)]} now={NOW} />)
    expect(items()[0].textContent).toContain('Deleted column')
  })

  it('counts the latest stage up as time passes when no fixed now is given', () => {
    vi.useFakeTimers({ now: NOW })
    render(<StatusTimeline history={[entry('Interview', 4 * HOUR)]} />)
    expect(items()[0].textContent).toContain('4h so far')
    act(() => {
      vi.advanceTimersByTime(2 * HOUR)
    })
    expect(items()[0].textContent).toContain('6h so far')
  })
})

describe('StatusTimeline exact-time tooltip', () => {
  it('is hidden until its <time> is focused, then hides again on blur', () => {
    render(<StatusTimeline history={NORMAL} now={NOW} />)
    const li = items()[1]
    const time = li.querySelector('time')
    const tooltip = tooltipOf(li)

    expect(time.getAttribute('tabindex')).toBe('0')
    expect(time.getAttribute('aria-describedby')).toBe(tooltip.id)
    expect(isShown(tooltip)).toBe(false)

    act(() => time.focus())
    expect(isShown(tooltip)).toBe(true)
    expect(tooltip.textContent).toContain('2026') // the exact local date

    act(() => time.blur())
    expect(isShown(tooltip)).toBe(false)
  })

  it('shows on hover and hides when the pointer leaves', () => {
    render(<StatusTimeline history={NORMAL} now={NOW} />)
    const li = items()[0]
    const tooltip = tooltipOf(li)

    fireEvent.mouseEnter(li.querySelector('time').parentElement)
    expect(isShown(tooltip)).toBe(true)
    fireEvent.mouseLeave(li.querySelector('time').parentElement)
    expect(isShown(tooltip)).toBe(false)
  })
})

describe('Esc inside the modal', () => {
  const application = {
    id: 'a1',
    columnId: 'col-Interview',
    company: 'Acme',
    role: 'Frontend Engineer',
    priority: 'HIGH',
    statusHistory: NORMAL,
  }

  function renderModal(onClose) {
    const noop = async () => {}
    render(
      <ApplicationModal
        isOpen
        mode="edit"
        application={application}
        onClose={onClose}
        onCreate={noop}
        onUpdate={noop}
        onDelete={noop}
      />,
    )
  }

  it('hides only the tooltip on the first Esc and closes the modal on the second', () => {
    const onClose = vi.fn()
    renderModal(onClose)
    const li = items()[2]
    const time = li.querySelector('time')
    const tooltip = tooltipOf(li)

    act(() => time.focus())
    expect(isShown(tooltip)).toBe(true)

    fireEvent.keyDown(time, { key: 'Escape' })
    expect(isShown(tooltip)).toBe(false)
    expect(onClose).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(time) // focus stays put

    fireEvent.keyDown(time, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('also hides a hover-only tooltip first, with no focus involved', () => {
    const onClose = vi.fn()
    renderModal(onClose)
    const li = items()[0]
    const tooltip = tooltipOf(li)

    fireEvent.mouseEnter(li.querySelector('time').parentElement)
    expect(isShown(tooltip)).toBe(true)

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(isShown(tooltip)).toBe(false)
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('closes the modal on the first Esc when no tooltip is showing', () => {
    const onClose = vi.fn()
    renderModal(onClose)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shows the timeline in edit mode only, even if an application is passed in create mode', () => {
    const noop = async () => {}
    render(
      <ApplicationModal
        isOpen
        mode="create"
        application={application}
        columnId="col-1"
        onClose={noop}
        onCreate={noop}
        onUpdate={noop}
        onDelete={noop}
      />,
    )
    expect(screen.queryByRole('region', { name: 'History' })).toBeNull()
  })
})
