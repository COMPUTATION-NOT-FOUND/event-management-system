import { buildIcs, eventSpan, googleCalendarUrl, icsEscape, type CalendarEvent } from "./calendar-export"

const roboWars: CalendarEvent = {
  id: "robo-wars",
  title: "Robo Wars",
  description: "Build a robot, then fight.",
  venue: "Main Campus, Aman Tower",
  startDate: new Date("2026-12-01T00:00:00Z"),
  endDate: new Date("2026-12-01T00:00:00Z"),
  startTime: "10:00",
  endTime: "16:30",
}

describe("eventSpan", () => {
  it("turns Pakistan time into UTC", () => {
    expect(eventSpan(roboWars)).toEqual({ allDay: false, start: "20261201T050000Z", end: "20261201T113000Z" })
  })

  it("handles events that start just after midnight local time", () => {
    const early = { ...roboWars, startTime: "02:00", endTime: "03:00" }
    expect(eventSpan(early)).toMatchObject({ start: "20261130T210000Z", end: "20261130T220000Z" })
  })

  it("spans several days", () => {
    const fest = { ...roboWars, endDate: new Date("2026-12-03T00:00:00Z"), endTime: "18:00" }
    expect(eventSpan(fest).end).toBe("20261203T130000Z")
  })

  it("falls back to one hour when the end time is missing or before the start", () => {
    expect(eventSpan({ ...roboWars, endTime: "" }).end).toBe("20261201T060000Z")
    expect(eventSpan({ ...roboWars, endTime: "09:00" }).end).toBe("20261201T060000Z")
  })

  it("makes an all-day event when there is no start time", () => {
    expect(eventSpan({ ...roboWars, startTime: "TBD" })).toEqual({ allDay: true, start: "20261201", end: "20261202" })
  })
})

describe("buildIcs", () => {
  const ics = buildIcs(roboWars, new Date("2026-11-20T08:00:00Z"))

  it("is a valid one-event calendar with CRLF line endings", () => {
    const lines = ics.split("\r\n")
    expect(lines[0]).toBe("BEGIN:VCALENDAR")
    expect(lines).toContain("UID:robo-wars@iems")
    expect(lines).toContain("DTSTAMP:20261120T080000Z")
    expect(lines).toContain("DTSTART:20261201T050000Z")
    expect(lines).toContain("DTEND:20261201T113000Z")
    expect(lines).toContain("LOCATION:Main Campus\\, Aman Tower")
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true)
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/\n/)
  })

  it("folds long lines at 75 characters", () => {
    const long = buildIcs({ ...roboWars, description: "x".repeat(200) })
    for (const line of long.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75)
    expect(long).toContain("\r\n x")
  })

  it("writes all-day events as dates", () => {
    const allDay = buildIcs({ ...roboWars, startTime: undefined })
    expect(allDay).toContain("DTSTART;VALUE=DATE:20261201")
    expect(allDay).toContain("DTEND;VALUE=DATE:20261202")
  })
})

describe("icsEscape", () => {
  it("escapes backslashes, commas, semicolons and newlines", () => {
    expect(icsEscape("a\\b,c;d\ne")).toBe("a\\\\b\\,c\\;d\\ne")
  })
})

describe("googleCalendarUrl", () => {
  it("fills in the title, times and place", () => {
    const url = new URL(googleCalendarUrl(roboWars))
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render")
    expect(url.searchParams.get("action")).toBe("TEMPLATE")
    expect(url.searchParams.get("text")).toBe("Robo Wars")
    expect(url.searchParams.get("dates")).toBe("20261201T050000Z/20261201T113000Z")
    expect(url.searchParams.get("location")).toBe("Main Campus, Aman Tower")
  })
})
