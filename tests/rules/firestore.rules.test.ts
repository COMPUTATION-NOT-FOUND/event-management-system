/**
 * firestore.rules, checked rule by rule. Each test acts as a specific visitor
 * (signed out, student, head, admin) and asserts whether Firestore allows the request.
 */
import { assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  collection, deleteDoc, doc, getDoc, getDocs, increment, query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore'
import { closeEmulators, seed, testEnv } from '../support/emulator'

let env: RulesTestEnvironment

const student = { fullName: 'Sam', email: 'sam@khi.iba.edu.pk', privilege: 0, emailVerified: true }
const head = { fullName: 'Hina', email: 'hina@khi.iba.edu.pk', privilege: 1, societyId: 'robotics', societyRole: 'CEO' }
const admin = { fullName: 'Ayesha', email: 'admin@khi.iba.edu.pk', privilege: 2 }
const event = { title: 'Robo Wars', societyId: 'robotics', status: 'published', metrics: { views: 4, likes: 0 } }

/** Firestore as seen by a signed-in user (`uid`), or a signed-out visitor (null). */
function db(uid: string | null, token: Record<string, unknown> = {}) {
  return uid ? env.authenticatedContext(uid, token).firestore() : env.unauthenticatedContext().firestore()
}

beforeAll(async () => {
  env = await testEnv()
})
beforeEach(async () => {
  await env.clearFirestore()
  await seed({
    'users/student': student,
    'users/head': head,
    'users/admin': admin,
    'societies/robotics': { name: 'Robotics', heads: { CEO: 'head', CFO: null, COO: null }, maxHeads: 3, events: [] },
    'societies/debating': { name: 'Debating', heads: { CEO: null, CFO: null, COO: null }, maxHeads: 3, events: [] },
    'events/robo-wars': event,
  })
})
afterAll(closeEmulators)

describe('profiles (users/{uid})', () => {
  it('are hidden from signed-out visitors', async () => {
    await assertFails(getDoc(doc(db(null), 'users/student')))
    await assertSucceeds(getDoc(doc(db('head'), 'users/student')))
  })

  it('can be created only as an unverified student', async () => {
    const fresh = { fullName: 'New', email: 'new@khi.iba.edu.pk', privilege: 0, emailVerified: false }
    await assertSucceeds(setDoc(doc(db('new'), 'users/new'), fresh))
    await assertFails(setDoc(doc(db('new2'), 'users/new2'), { ...fresh, privilege: 2 }))
    await assertFails(setDoc(doc(db('new3'), 'users/new3'), { ...fresh, emailVerified: true }))
    await assertFails(setDoc(doc(db('new4'), 'users/new4'), { ...fresh, societyId: 'robotics' }))
    await assertFails(setDoc(doc(db('someone'), 'users/other'), fresh))
  })

  it('let owners edit their details but not their role', async () => {
    const mine = doc(db('student'), 'users/student')
    await assertSucceeds(updateDoc(mine, { fullName: 'Samuel', mobileNumber: '0300' }))
    await assertFails(updateDoc(mine, { privilege: 2 }))
    await assertFails(updateDoc(mine, { societyId: 'robotics' }))
    await assertFails(updateDoc(mine, { email: 'other@khi.iba.edu.pk' }))
    await assertFails(updateDoc(doc(db('head'), 'users/student'), { fullName: 'Hacked' }))
  })

  it('only mark the email verified when Auth says it is', async () => {
    await seed({ 'users/new': { ...student, emailVerified: false } })
    await assertFails(updateDoc(doc(db('new', { email_verified: false }), 'users/new'), { emailVerified: true }))
    await assertSucceeds(updateDoc(doc(db('new', { email_verified: true }), 'users/new'), { emailVerified: true }))
  })

  it('can be changed or deleted by admins', async () => {
    await assertSucceeds(updateDoc(doc(db('admin'), 'users/student'), { privilege: 1, societyId: 'robotics' }))
    await assertSucceeds(deleteDoc(doc(db('admin'), 'users/student')))
    await assertFails(deleteDoc(doc(db('head'), 'users/admin')))
  })
})

describe('societies', () => {
  it('are public', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'societies/robotics')))
  })

  it('are created and deleted only by admins', async () => {
    const society = { name: 'Chess', heads: { CEO: null, CFO: null, COO: null }, maxHeads: 3 }
    await assertSucceeds(setDoc(doc(db('admin'), 'societies/chess'), society))
    await assertFails(setDoc(doc(db('head'), 'societies/art'), society))
    await assertFails(deleteDoc(doc(db('head'), 'societies/robotics')))
  })

  it('let a head edit their own society but not who leads it', async () => {
    await assertSucceeds(updateDoc(doc(db('head'), 'societies/robotics'), { description: 'We build robots.' }))
    await assertFails(updateDoc(doc(db('head'), 'societies/robotics'), { 'heads.CFO': 'head' }))
    await assertFails(updateDoc(doc(db('head'), 'societies/robotics'), { maxHeads: 10 }))
    await assertFails(updateDoc(doc(db('head'), 'societies/debating'), { description: 'Taken over.' }))
    await assertFails(updateDoc(doc(db('student'), 'societies/robotics'), { description: 'Hi' }))
  })
})

describe('events', () => {
  it('are public', async () => {
    await assertSucceeds(getDoc(doc(db(null), 'events/robo-wars')))
  })

  it('are created only by the society’s heads or admins', async () => {
    const draft = { title: 'Meetup', societyId: 'robotics', status: 'draft', metrics: { views: 0 } }
    await assertSucceeds(setDoc(doc(db('head'), 'events/meetup'), draft))
    await assertSucceeds(setDoc(doc(db('admin'), 'events/expo'), { ...draft, societyId: 'debating' }))
    await assertFails(setDoc(doc(db('head'), 'events/debate'), { ...draft, societyId: 'debating' }))
    await assertFails(setDoc(doc(db('student'), 'events/party'), draft))
  })

  it('cannot be moved to another society by a head', async () => {
    await assertSucceeds(updateDoc(doc(db('head'), 'events/robo-wars'), { title: 'Robo Wars 2' }))
    await assertFails(updateDoc(doc(db('head'), 'events/robo-wars'), { societyId: 'debating' }))
  })

  it('accept exactly one extra view from any signed-in visitor', async () => {
    const asStudent = doc(db('student'), 'events/robo-wars')
    await assertSucceeds(updateDoc(asStudent, { 'metrics.views': increment(1), updatedAt: new Date() }))
    await assertFails(updateDoc(asStudent, { 'metrics.views': increment(2) }))
    await assertFails(updateDoc(asStudent, { 'metrics.likes': increment(1) }))
    await assertFails(updateDoc(asStudent, { 'metrics.views': increment(1), title: 'Hacked' }))
    await assertFails(updateDoc(doc(db(null), 'events/robo-wars'), { 'metrics.views': increment(1) }))
  })

  it('are deleted only by the society’s heads or admins', async () => {
    await assertFails(deleteDoc(doc(db('student'), 'events/robo-wars')))
    await assertSucceeds(deleteDoc(doc(db('head'), 'events/robo-wars')))
  })
})

describe('engagement records', () => {
  const record = { eventId: 'robo-wars', userId: 'student', hasViewed: true, viewCount: 1 }

  it('belong to one user', async () => {
    await assertSucceeds(setDoc(doc(db('student'), 'eventEngagement/robo-wars_student'), record))
    await assertSucceeds(getDoc(doc(db('student'), 'eventEngagement/robo-wars_student')))
    await assertFails(getDoc(doc(db('head'), 'eventEngagement/robo-wars_student')))
    await assertFails(setDoc(doc(db('head'), 'eventEngagement/robo-wars_student'), record))
  })

  it('must use the id {eventId}_{uid}', async () => {
    await assertFails(setDoc(doc(db('student'), 'eventEngagement/other_student'), record))
  })
})

describe('wishlist and registration counters', () => {
  const engagement = { eventId: 'robo-wars', userId: 'student', hasViewed: true, hasWishlisted: false, isRegistered: false }

  /** One batch: set the student's flag and move the event's counter, as engagement.ts does. */
  function toggle(uid: string, flag: string, on: boolean, counter: string, by: number, eventId = 'robo-wars') {
    const store = db(uid)
    const batch = writeBatch(store)
    batch.set(doc(store, `eventEngagement/${eventId}_${uid}`), { ...engagement, eventId, userId: uid, [flag]: on })
    batch.update(doc(store, `events/${eventId}`), { [`metrics.${counter}`]: increment(by), updatedAt: new Date() })
    return batch.commit()
  }

  it('move by one when the user flips their own flag', async () => {
    await assertSucceeds(toggle('student', 'hasWishlisted', true, 'wishlists', 1))
    await assertSucceeds(toggle('student', 'hasWishlisted', false, 'wishlists', -1))
    await assertSucceeds(toggle('student', 'isRegistered', true, 'registrations', 1))
  })

  it('cannot be bumped without flipping the flag, or by more than one', async () => {
    await assertFails(updateDoc(doc(db('student'), 'events/robo-wars'), { 'metrics.wishlists': increment(1) }))
    await assertFails(toggle('student', 'hasWishlisted', true, 'wishlists', 2))
    await assertFails(toggle('student', 'hasWishlisted', true, 'wishlists', -1))
    await seed({ 'eventEngagement/robo-wars_student': { ...engagement, hasWishlisted: true } })
    await assertFails(toggle('student', 'hasWishlisted', true, 'wishlists', 1))
  })

  it('must match the counter to the flag', async () => {
    await assertFails(toggle('student', 'hasWishlisted', true, 'registrations', 1))
  })

  it('only accept registrations for published events', async () => {
    await seed({ 'events/draft': { ...event, status: 'draft' } })
    await assertFails(toggle('student', 'isRegistered', true, 'registrations', 1, 'draft'))
    await seed({ 'eventEngagement/draft_student': { ...engagement, eventId: 'draft', isRegistered: true } })
    await assertSucceeds(toggle('student', 'isRegistered', false, 'registrations', -1, 'draft'))
  })

  it('let users list only their own records', async () => {
    await seed({
      'eventEngagement/robo-wars_student': engagement,
      'eventEngagement/robo-wars_head': { ...engagement, userId: 'head' },
    })
    const store = db('student')
    const mine = await getDocs(query(collection(store, 'eventEngagement'), where('userId', '==', 'student')))
    expect(mine.size).toBe(1)
    await assertFails(getDocs(query(collection(store, 'eventEngagement'), where('userId', '==', 'head'))))
  })
})
