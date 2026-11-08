/**
 * A society head publishing an event and students viewing it, against the emulators.
 */
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore'
import { firestore } from '@/firebase'
import { createEvent } from '@/lib/events'
import { recordEventView } from '@/lib/events/engagement'
import { closeEmulators, createAccount, read, resetEmulators, seed, signInAs } from '../support/emulator'

const HEAD = 'head@khi.iba.edu.pk'
const STUDENT = 'student@khi.iba.edu.pk'
let headUid: string
let studentUid: string

function eventInput(overrides: Partial<Parameters<typeof createEvent>[0]> = {}) {
  return {
    title: 'Robo Wars',
    description: 'Build a robot and fight.',
    eventType: 'competition',
    startDate: new Date('2026-12-01T10:00:00Z'),
    endDate: new Date('2026-12-01T16:00:00Z'),
    startTime: '10:00',
    endTime: '16:00',
    venue: 'Main Campus',
    societyId: 'robotics',
    societyName: 'Robotics Society',
    createdBy: headUid,
    status: 'published',
    isPublished: true,
    tags: ['robots'],
    ...overrides,
  }
}

/** The query app/events/page.tsx runs to list events. */
async function publishedEventIds() {
  const snap = await getDocs(
    query(collection(firestore, 'events'), where('status', '==', 'published'), orderBy('startDate', 'asc')),
  )
  return snap.docs.map((d) => d.id)
}

beforeEach(async () => {
  await resetEmulators()
  headUid = await createAccount(HEAD, { privilege: 1, societyId: 'robotics', societyRole: 'CEO' })
  studentUid = await createAccount(STUDENT)
  await seed({
    'societies/robotics': { name: 'Robotics Society', heads: { CEO: headUid, CFO: null, COO: null }, maxHeads: 3, events: [] },
    'societies/debating': { name: 'Debating Society', heads: { CEO: null, CFO: null, COO: null }, maxHeads: 3, events: [] },
  })
})
afterAll(closeEmulators)

describe('creating events', () => {
  it('a published event shows on the events page and in its society', async () => {
    await signInAs(HEAD)
    const id = await createEvent(eventInput())

    expect(await publishedEventIds()).toEqual([id])
    expect((await read('societies/robotics'))?.events).toEqual([id])
    expect(await read(`events/${id}`)).toMatchObject({
      title: 'Robo Wars',
      societyId: 'robotics',
      metrics: { views: 0, likes: 0, wishlists: 0, shares: 0 },
    })
  })

  it('a draft stays off the events page', async () => {
    await signInAs(HEAD)
    const id = await createEvent(eventInput({ status: 'draft', isPublished: false }))

    expect(await publishedEventIds()).toEqual([])
    expect((await read('societies/robotics'))?.events).toEqual([id])
  })

  it('a head cannot create events for another society', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    await signInAs(HEAD)
    await expect(createEvent(eventInput({ societyId: 'debating' }))).rejects.toMatchObject({ code: 'permission-denied' })
    expect(await publishedEventIds()).toEqual([])
  })

  it('students cannot create events', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {})
    await signInAs(STUDENT)
    await expect(createEvent(eventInput())).rejects.toMatchObject({ code: 'permission-denied' })
  })
})

describe('counting views', () => {
  let eventId: string

  beforeEach(async () => {
    await signInAs(HEAD)
    eventId = await createEvent(eventInput())
    await signInAs(STUDENT)
  })

  it('adds one view per visit and keeps a record per student', async () => {
    await recordEventView(eventId, studentUid)
    await recordEventView(eventId, studentUid)

    expect((await read(`events/${eventId}`))?.metrics.views).toBe(2)
    expect(await read(`eventEngagement/${eventId}_${studentUid}`)).toMatchObject({
      eventId,
      userId: studentUid,
      hasViewed: true,
      viewCount: 2,
    })
  })

  it('counts views that arrive at the same time', async () => {
    await Promise.all([1, 2, 3].map(() => recordEventView(eventId, studentUid)))
    expect((await read(`events/${eventId}`))?.metrics.views).toBe(3)
  })

  it('cannot record a view for someone else', async () => {
    await expect(recordEventView(eventId, headUid)).rejects.toMatchObject({ code: 'permission-denied' })
    expect((await read(`events/${eventId}`))?.metrics.views).toBe(0)
  })
})
