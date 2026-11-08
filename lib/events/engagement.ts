import { doc, increment, runTransaction, Timestamp } from "firebase/firestore"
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
