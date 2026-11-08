import { filterEvents, readDate, toBrowseEvent, toDateKey, BrowseEvent } from './browse'

const ev = (over: Partial<BrowseEvent>): BrowseEvent => ({
  id: 'x', title: 'Event', description: '', societyName: 'Soc', societyId: 's', eventType: 'other',
  venue: 'Hall', startTime: '10:00 AM', tags: [], date: '2026-01-10', ...over,
})

describe('toDateKey', () => {
  it('pads month and day', () => {
    expect(toDateKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('readDate', () => {
  it('reads Firestore timestamps, dates and strings', () => {
    const d = new Date(2026, 2, 1)
    expect(readDate({ toDate: () => d })).toBe(d)
    expect(readDate(d)).toBe(d)
    expect(readDate('2026-03-01T00:00:00')?.getMonth()).toBe(2)
  })
  it('returns null for missing or invalid values', () => {
    expect(readDate(undefined)).toBeNull()
    expect(readDate('not a date')).toBeNull()
  })
})

describe('toBrowseEvent', () => {
  it('maps fields with fallbacks', () => {
    const e = toBrowseEvent('e1', { startDate: { toDate: () => new Date(2026, 4, 2) }, tags: ['ai', 3] })
    expect(e).toEqual(expect.objectContaining({
      id: 'e1', title: 'Untitled Event', societyName: 'Unknown Society', venue: 'TBD', date: '2026-05-02', tags: ['ai'],
    }))
    expect(e?.coverImage).toBeUndefined()
  })
  it('skips events without a start date', () => {
    expect(toBrowseEvent('e2', { title: 'No date' })).toBeNull()
  })
})

describe('filterEvents', () => {
  const now = new Date(2026, 0, 10, 15)
  const list = [
    ev({ id: 'a', title: 'Hackathon', date: '2026-01-20', tags: ['coding'] }),
    ev({ id: 'b', title: 'Debate Finals', date: '2026-01-10', societyName: 'Debating Society' }),
    ev({ id: 'c', title: 'Old Meetup', date: '2025-12-01' }),
    ev({ id: 'd', title: 'Older Meetup', date: '2025-11-01' }),
  ]

  it('keeps today and later for upcoming, soonest first', () => {
    expect(filterEvents(list, '', 'upcoming', now).map((e) => e.id)).toEqual(['b', 'a'])
  })
  it('keeps earlier days for past, most recent first', () => {
    expect(filterEvents(list, '', 'past', now).map((e) => e.id)).toEqual(['c', 'd'])
  })
  it('matches every word across fields, ignoring case', () => {
    expect(filterEvents(list, 'debating finals', 'all', now).map((e) => e.id)).toEqual(['b'])
    expect(filterEvents(list, 'CODING', 'all', now).map((e) => e.id)).toEqual(['a'])
    expect(filterEvents(list, 'debate coding', 'all', now)).toEqual([])
  })
  it('does not modify the input', () => {
    const copy = [...list]
    filterEvents(list, '', 'past', now)
    expect(list).toEqual(copy)
  })
})
