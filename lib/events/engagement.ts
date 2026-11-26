import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  query,
  runTransaction,
  Timestamp,
  where,
  type DocumentData,
} from "firebase/firestore"
import { firestore } from "@/firebase"

/** Document id of the engagement record for one user and one event. */
export const engagementId = (eventId: string, userId: string) => `${eventId}_${userId}`

/**
 * Records that `userId` opened `eventId`: bumps their engagement record and the event's
 * metrics.views by one. Uses increment() so views that arrive at the same time are all
 * counted (the old code read the count, added one and wrote it back).
 */
export async function recordEventView(eventId: string, userId: string): Promise<void> {
  const eventRef = doc(firestore, "events", eventId)
  const engagementRef = doc(firestore, "eventEngagement", engagementId(eventId, userId))
  const now = Timestamp.now()

  await runTransaction(firestore, async (tx) => {
    const existing = await tx.get(engagementRef)
    if (existing.exists()) {
      tx.update(engagementRef, {
        viewCount: increment(1),
        hasViewed: true,
        viewedAt: existing.data().viewedAt || now,
        updatedAt: now,
      })
    } else {
      tx.set(engagementRef, {
        eventId,
        userId,
        hasViewed: true,
        viewedAt: now,
        viewCount: 1,
        hasLiked: false,
        likedAt: null,
        hasWishlisted: false,
        wishlistedAt: null,
        hasShared: false,
        sharedAt: null,
        createdAt: now,
        updatedAt: now,
      })
    }
    tx.update(eventRef, { "metrics.views": increment(1), updatedAt: now })
  })
}

/** What one user has done with one event. Fields the record doesn't have yet read as false. */
export interface Engagement {
  eventId: string
  userId: string
  hasViewed: boolean
  hasWishlisted: boolean
  isRegistered: boolean
}

function toEngagement(eventId: string, userId: string, data: DocumentData | undefined): Engagement {
  return {
    eventId,
    userId,
    hasViewed: !!data?.hasViewed,
    hasWishlisted: !!data?.hasWishlisted,
    isRegistered: !!data?.isRegistered,
  }
}

/** The signed-in user's record for one event (all false if they have never opened it). */
export async function getEngagement(eventId: string, userId: string): Promise<Engagement> {
  const snap = await getDoc(doc(firestore, "eventEngagement", engagementId(eventId, userId)))
  return toEngagement(eventId, userId, snap.data())
}

/** Every event the user has interacted with. Rules only allow this query for your own uid. */
export async function listEngagements(userId: string): Promise<Engagement[]> {
  const snap = await getDocs(query(collection(firestore, "eventEngagement"), where("userId", "==", userId)))
  return snap.docs.map((d) => toEngagement(d.data().eventId, userId, d.data()))
}

type Flag = "hasWishlisted" | "isRegistered"
const COUNTER: Record<Flag, string> = { hasWishlisted: "wishlists", isRegistered: "registrations" }
const STAMP: Record<Flag, string> = { hasWishlisted: "wishlistedAt", isRegistered: "registeredAt" }

/**
 * Sets one flag on the user's record and moves the event's counter by one, in one transaction.
 * Does nothing if the flag already has that value, so double clicks don't double count.
 */
async function setFlag(eventId: string, userId: string, flag: Flag, on: boolean): Promise<void> {
  const eventRef = doc(firestore, "events", eventId)
  const engagementRef = doc(firestore, "eventEngagement", engagementId(eventId, userId))
  const now = Timestamp.now()

  await runTransaction(firestore, async (tx) => {
    const existing = await tx.get(engagementRef)
    if (!!existing.data()?.[flag] === on) return

    if (flag === "isRegistered" && on) {
      const event = await tx.get(eventRef)
      if (!event.exists()) throw new Error("Event not found")
      if (!canRegister(event.data(), now.toDate())) throw new Error("Registration for this event is closed")
    }

    const change = { [flag]: on, [STAMP[flag]]: on ? now : null, updatedAt: now }
    if (existing.exists()) {
      tx.update(engagementRef, change)
    } else {
      tx.set(engagementRef, {
        eventId,
        userId,
        hasViewed: false,
        viewedAt: null,
        viewCount: 0,
        hasLiked: false,
        likedAt: null,
        hasWishlisted: false,
        wishlistedAt: null,
        isRegistered: false,
        registeredAt: null,
        hasShared: false,
        sharedAt: null,
        createdAt: now,
        ...change,
      })
    }
    tx.update(eventRef, { [`metrics.${COUNTER[flag]}`]: increment(on ? 1 : -1), updatedAt: now })
  })
}

/** Adds the event to (or removes it from) the user's wishlist. */
export const setWishlisted = (eventId: string, userId: string, on: boolean) =>
  setFlag(eventId, userId, "hasWishlisted", on)

/** Registers the user for the event, or cancels their registration. */
export const setRegistered = (eventId: string, userId: string, on: boolean) =>
  setFlag(eventId, userId, "isRegistered", on)

const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Whether new registrations are open: the event is published, hasn't ended,
 * and its registration deadline (if any) hasn't passed.
 */
export function canRegister(event: DocumentData, now: Date = new Date()): boolean {
  if (event.status !== "published") return false
  const toDate = (v: unknown): Date | null =>
    v == null || v === "" ? null : typeof (v as { toDate?: unknown }).toDate === "function"
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string)
  // Dates are stored as the start of the day, so each one stays open until the day is over.
  const over = (d: Date | null) => !!d && !isNaN(d.getTime()) && now.getTime() >= d.getTime() + DAY_MS
  if (over(toDate(event.registrationDeadline))) return false
  if (over(toDate(event.endDate) ?? toDate(event.startDate))) return false
  return true
}
