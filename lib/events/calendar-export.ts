/**
 * "Add to calendar" for an event: an .ics file (Apple, Outlook, any calendar app) and a
 * Google Calendar link. Runs in the browser, needs no API key.
 *
 * Events store the day (midnight UTC of that date) and the local start/end time as "HH:MM".
 * Times are Pakistan time (UTC+5, no daylight saving), so they convert to UTC exactly.
 */

export interface CalendarEvent {
  id: string
  title: string
  description?: string
  venue?: string
  /** The event's day; only the UTC year, month and day are used. */
  startDate: Date
  endDate?: Date
  /** "HH:MM" local time. Missing or unreadable means an all-day event. */
  startTime?: string
  endTime?: string
  url?: string
}

const PKT_OFFSET_HOURS = 5

function parseTime(t?: string): [number, number] | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? "")
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? [h, min] : null
}

const pad = (n: number) => String(n).padStart(2, "0")
const ymd = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
const utcStamp = (d: Date) => `${ymd(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`

/** Pakistan local time on the given day, as a UTC instant. */
function atLocalTime(day: Date, [h, min]: [number, number]): Date {
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h - PKT_OFFSET_HOURS, min))
}

const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 24 * 60 * 60 * 1000)

/**
 * Start and end in calendar format. Timed events give UTC stamps ("20261201T050000Z");
 * all-day events give dates with an exclusive end ("20261201" to "20261202").
 */
export function eventSpan(e: CalendarEvent): { allDay: boolean; start: string; end: string } {
  const endDay = e.endDate ?? e.startDate
  const startT = parseTime(e.startTime)
  if (!startT) return { allDay: true, start: ymd(e.startDate), end: ymd(addDays(endDay, 1)) }

  const start = atLocalTime(e.startDate, startT)
  const endT = parseTime(e.endTime)
  let end = endT ? atLocalTime(endDay, endT) : new Date(start.getTime() + 60 * 60 * 1000)
  if (end <= start) end = new Date(start.getTime() + 60 * 60 * 1000)
  return { allDay: false, start: utcStamp(start), end: utcStamp(end) }
}

/** Escapes text for an iCalendar TEXT value (RFC 5545 §3.3.11). */
export function icsEscape(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n")
}

/** Splits lines longer than 75 characters, continuing with a leading space (RFC 5545 §3.1). */
function fold(line: string): string {
  const parts: string[] = []
  for (let i = 0; i < line.length; i += i === 0 ? 75 : 74) parts.push(line.slice(i, i + (i === 0 ? 75 : 74)))
  return parts.join("\r\n ")
}

/** A one-event .ics calendar file. */
export function buildIcs(e: CalendarEvent, now: Date = new Date()): string {
  const { allDay, start, end } = eventSpan(e)
  const description = [e.description, e.url].filter(Boolean).join("\n\n")
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//IBA Event Management System//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@iems`,
    `DTSTAMP:${utcStamp(now)}`,
    allDay ? `DTSTART;VALUE=DATE:${start}` : `DTSTART:${start}`,
    allDay ? `DTEND;VALUE=DATE:${end}` : `DTEND:${end}`,
    `SUMMARY:${icsEscape(e.title)}`,
    ...(description ? [`DESCRIPTION:${icsEscape(description)}`] : []),
    ...(e.venue ? [`LOCATION:${icsEscape(e.venue)}`] : []),
    ...(e.url ? [`URL:${e.url}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ]
  return lines.map(fold).join("\r\n") + "\r\n"
}

/** A link that opens Google Calendar with the event filled in. */
export function googleCalendarUrl(e: CalendarEvent): string {
  const { start, end } = eventSpan(e)
  const params = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${start}/${end}` })
  const details = [e.description, e.url].filter(Boolean).join("\n\n")
  if (details) params.set("details", details)
  if (e.venue) params.set("location", e.venue)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/** Saves the .ics file in the browser. */
export function downloadIcs(e: CalendarEvent): void {
  const blob = new Blob([buildIcs(e)], { type: "text/calendar;charset=utf-8" })
  const href = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = href
  a.download = `${e.title.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "event"}.ics`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(href)
}
