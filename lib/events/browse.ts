/**
 * Helpers for the public events list (/events) and its search box.
 *
 * @module lib/events/browse
 */

/** An event as shown on a list card. */
export interface BrowseEvent {
  id: string
  title: string
  description: string
  societyName: string
  societyId: string
  eventType: string
  venue: string
  startTime: string
  coverImage?: string
  tags: string[]
  /** Start date as YYYY-MM-DD (local time). */
  date: string
}

/** "upcoming" = today or later, "past" = before today. */
export type BrowseWhen = "upcoming" | "past" | "all"

type FirestoreDate = { toDate: () => Date } | Date | string | null | undefined

/** Formats a date as YYYY-MM-DD in local time. */
export function toDateKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Reads a Firestore Timestamp, Date or date string. Returns null if it is missing or invalid. */
export function readDate(value: FirestoreDate): Date | null {
  if (!value) return null
  const d = typeof value === "string" ? new Date(value) : value instanceof Date ? value : value.toDate()
  return Number.isNaN(d.getTime()) ? null : d
}

/** Maps an `events/{id}` document to a list card. Returns null when it has no valid start date. */
export function toBrowseEvent(id: string, data: Record<string, unknown>): BrowseEvent | null {
  const start = readDate(data.startDate as FirestoreDate)
  if (!start) return null
  const str = (v: unknown, fallback = "") => (typeof v === "string" && v.trim() ? v : fallback)
  return {
    id,
    title: str(data.title, "Untitled Event"),
    description: str(data.description),
    societyName: str(data.societyName, "Unknown Society"),
    societyId: str(data.societyId),
    eventType: str(data.eventType, "other"),
    venue: str(data.venue, "TBD"),
    startTime: str(data.startTime, "TBD"),
    coverImage: str(data.coverImage) || undefined,
    tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === "string") : [],
    date: toDateKey(start),
  }
}

/**
 * Filters events by a search query and by date, then sorts them.
 * Every word in the query must appear in the title, society, venue, type, tags or description.
 * Upcoming events are sorted soonest first; past events most recent first.
 */
export function filterEvents(events: BrowseEvent[], q: string, when: BrowseWhen, now: Date = new Date()): BrowseEvent[] {
  const today = toDateKey(now)
  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  const out = events.filter((e) => {
    if (when === "upcoming" && e.date < today) return false
    if (when === "past" && e.date >= today) return false
    if (!words.length) return true
    const text = [e.title, e.societyName, e.venue, e.eventType, e.description, ...e.tags].join(" ").toLowerCase()
    return words.every((w) => text.includes(w))
  })
  const dir = when === "past" ? -1 : 1
  return out.sort((a, b) => (a.date < b.date ? -dir : a.date > b.date ? dir : a.title.localeCompare(b.title)))
}
