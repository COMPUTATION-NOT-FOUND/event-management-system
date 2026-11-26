jest.mock("@/firebase", () => ({ firestore: {} }))

import { canRegister } from "./engagement"

const day = (s: string) => new Date(`${s}T00:00:00Z`)
const published = { status: "published", startDate: day("2026-12-01"), endDate: day("2026-12-02") }

describe("canRegister", () => {
  const now = new Date("2026-11-26T12:00:00Z")

  it("is open for an upcoming published event", () => {
    expect(canRegister(published, now)).toBe(true)
  })

  it("is closed for drafts and completed events", () => {
    expect(canRegister({ ...published, status: "draft" }, now)).toBe(false)
    expect(canRegister({ ...published, status: "completed" }, now)).toBe(false)
  })

  it("stays open through the whole deadline day, then closes", () => {
    const e = { ...published, registrationDeadline: day("2026-11-26") }
    expect(canRegister(e, now)).toBe(true)
    expect(canRegister(e, new Date("2026-11-27T00:00:00Z"))).toBe(false)
  })

  it("closes once the last day of the event is over", () => {
    expect(canRegister(published, new Date("2026-12-02T23:00:00Z"))).toBe(true)
    expect(canRegister(published, new Date("2026-12-03T00:00:00Z"))).toBe(false)
  })

  it("reads Firestore timestamps and ISO strings", () => {
    const ts = { toDate: () => day("2026-11-20") }
    expect(canRegister({ ...published, registrationDeadline: ts }, now)).toBe(false)
    expect(canRegister({ ...published, registrationDeadline: "2026-11-30" }, now)).toBe(true)
  })

  it("ignores an empty deadline", () => {
    expect(canRegister({ ...published, registrationDeadline: "" }, now)).toBe(true)
  })
})
