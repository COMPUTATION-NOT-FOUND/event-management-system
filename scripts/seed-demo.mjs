#!/usr/bin/env node
/**
 * Fills a Firebase project (or the local emulators) with demo data so visitors can try the app:
 * three societies, a mix of past and upcoming events, and three logins (admin, society head, student).
 *
 *   Emulators:  npm run emulators          (in one terminal)
 *               npm run seed:demo -- --emulator
 *   Real project:
 *               set GOOGLE_APPLICATION_CREDENTIALS to a service-account key file, then
 *               npm run seed:demo -- --project <your-project-id>
 *
 * The demo password comes from DEMO_PASSWORD (default "demo1234"). Running it again updates the
 * same documents instead of adding duplicates.
 */
import { initializeApp, applicationDefault } from "firebase-admin/app"
import { getAuth } from "firebase-admin/auth"
import { getFirestore, Timestamp } from "firebase-admin/firestore"

const args = process.argv.slice(2)
const flag = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const useEmulator = args.includes("--emulator")
const projectId = flag("--project") ?? (useEmulator ? "demo-iems" : undefined)
if (!projectId) {
  console.error("Pass --emulator, or --project <id> with GOOGLE_APPLICATION_CREDENTIALS set.")
  process.exit(1)
}
if (useEmulator) {
  process.env.FIRESTORE_EMULATOR_HOST ??= "127.0.0.1:8080"
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= "127.0.0.1:9099"
}

initializeApp(useEmulator ? { projectId } : { projectId, credential: applicationDefault() })
const auth = getAuth()
const db = getFirestore()
const PASSWORD = process.env.DEMO_PASSWORD || "demo1234"

/** Creates the Auth account, or resets its password if it already exists. Returns the uid. */
async function account(email, fullName) {
  try {
    const user = await auth.getUserByEmail(email)
    await auth.updateUser(user.uid, { password: PASSWORD, emailVerified: true })
    return user.uid
  } catch (err) {
    if (err.code !== "auth/user-not-found") throw err
    const user = await auth.createUser({ email, password: PASSWORD, displayName: fullName, emailVerified: true })
    return user.uid
  }
}

// Event days are stored as midnight UTC; times are Pakistan local time.
const today = new Date()
const day = (offset) =>
  Timestamp.fromDate(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + offset)))

const societies = [
  {
    id: "demo-acm",
    name: "ACM Student Chapter",
    description: "Programming contests, tech talks and hackathons.",
    contactEmail: "acm@demo.test",
  },
  {
    id: "demo-dramatics",
    name: "Dramatics Society",
    description: "Plays, improv nights and the annual theatre festival.",
    contactEmail: "drama@demo.test",
  },
  {
    id: "demo-debating",
    name: "Debating Society",
    description: "Parliamentary debating, MUNs and public-speaking workshops.",
    contactEmail: "debate@demo.test",
  },
]

const events = [
  ["demo-hackathon", "demo-acm", "24-Hour Hackathon", "competition", 12, 13, "09:00", "09:00",
    "Teams of up to four build anything in 24 hours. Food, mentors and prizes provided.",
    { building: "Aman Tower", room: "Lab 3", address: "Main Campus" }, ["coding", "prizes"]],
  ["demo-git-workshop", "demo-acm", "Git in an Afternoon", "workshop", 4, 4, "14:00", "17:00",
    "Branches, merges and rescuing a broken repository. Bring a laptop.",
    { building: "Tabba", room: "MCS-2", address: "Main Campus" }, ["workshop", "beginner"]],
  ["demo-speed-programming", "demo-acm", "Speed Programming", "competition", -20, -20, "10:00", "13:00",
    "Three hours, ten problems, one scoreboard.",
    { building: "Aman Tower", room: "Lab 1", address: "Main Campus" }, ["coding"]],
  ["demo-theatre-fest", "demo-dramatics", "Theatre Festival", "performance", 25, 27, "18:00", "21:00",
    "Three nights of student plays, from comedy to tragedy.",
    { building: "Auditorium", room: "", address: "City Campus" }, ["theatre", "festival"]],
  ["demo-improv", "demo-dramatics", "Improv Night", "social", -7, -7, "19:00", "21:00",
    "Audience prompts, no scripts.",
    { building: "Student Centre", room: "Hall B", address: "Main Campus" }, ["comedy"]],
  ["demo-mun", "demo-debating", "Model United Nations", "conference", 18, 19, "09:30", "17:00",
    "Two days of committee sessions. Delegations of two.",
    { building: "Adamjee", room: "Seminar Hall", address: "Main Campus" }, ["mun", "public speaking"]],
  ["demo-speaking-101", "demo-debating", "Public Speaking 101", "workshop", 2, 2, "16:00", "18:00",
    "Structure, pace and handling nerves, with practice rounds.",
    { building: "Tabba", room: "MCS-4", address: "Main Campus" }, ["workshop", "public speaking"]],
]

async function main() {
  const adminUid = await account("admin@demo.test", "Demo Admin")
  const headUid = await account("head@demo.test", "Demo Society Head")
  const studentUid = await account("student@demo.test", "Demo Student")
  const now = new Date()

  const batch = db.batch()
  const profile = (fullName, email, extra) => ({
    fullName, email, mobileNumber: "", emailVerified: true, createdAt: now.toISOString(), ...extra,
  })
  batch.set(db.doc(`users/${adminUid}`), profile("Demo Admin", "admin@demo.test", { privilege: 2 }))
  batch.set(db.doc(`users/${headUid}`),
    profile("Demo Society Head", "head@demo.test", { privilege: 1, societyId: "demo-acm", societyRole: "CEO" }))
  batch.set(db.doc(`users/${studentUid}`), profile("Demo Student", "student@demo.test", { privilege: 0 }))

  for (const s of societies) {
    batch.set(db.doc(`societies/${s.id}`), {
      name: s.name,
      description: s.description,
      contactEmail: s.contactEmail,
      dateCreated: now.toISOString(),
      heads: { CEO: s.id === "demo-acm" ? headUid : null, CFO: null, COO: null },
      maxHeads: 3,
      socialLinks: { facebook: "", instagram: "", linkedin: "" },
      events: events.filter((e) => e[1] === s.id).map((e) => e[0]),
      createdBy: adminUid,
    })
  }

  for (const [id, societyId, title, eventType, start, end, startTime, endTime, description, venue, tags] of events) {
    const society = societies.find((s) => s.id === societyId)
    batch.set(db.doc(`events/${id}`), {
      id, societyId, societyName: society.name, title, description, eventType,
      coverImage: "", galleryImages: [],
      startDate: day(start), startTime, endDate: day(end), endTime,
      venue: venue.building,
      venueDetails: { ...venue, mapLink: "" },
      registrationLink: "",
      hasSubEvents: false, subEventIds: [],
      status: "published",
      isPublished: true,
      publishedAt: now,
      metrics: { views: 0, likes: 0, wishlists: 0, registrations: 0, shares: 0 },
      tags,
      searchKeywords: [...new Set(`${title} ${description} ${tags.join(" ")}`.toLowerCase().match(/[a-z0-9]+/g))],
      createdAt: now, updatedAt: now, createdBy: headUid,
    })
  }

  // The student has one past event attended, one upcoming registration and one wishlisted event.
  const engagement = (eventId, { registered = false, wishlisted = false }) => ({
    eventId, userId: studentUid,
    hasViewed: true, viewedAt: now, viewCount: 1,
    hasLiked: false, likedAt: null,
    hasWishlisted: wishlisted, wishlistedAt: wishlisted ? now : null,
    isRegistered: registered, registeredAt: registered ? now : null,
    hasShared: false, sharedAt: null,
    createdAt: now, updatedAt: now,
  })
  const studentEngagements = [
    ["demo-speed-programming", { registered: true }],
    ["demo-hackathon", { registered: true, wishlisted: true }],
    ["demo-theatre-fest", { wishlisted: true }],
  ]
  for (const [eventId, flags] of studentEngagements) {
    batch.set(db.doc(`eventEngagement/${eventId}_${studentUid}`), engagement(eventId, flags))
  }
  await batch.commit()

  // Counters match the engagement records, as the security rules expect.
  for (const [id] of events) {
    const rows = studentEngagements.filter(([e]) => e === id).map(([, f]) => f)
    await db.doc(`events/${id}`).update({
      "metrics.views": rows.length,
      "metrics.registrations": rows.filter((f) => f.registered).length,
      "metrics.wishlists": rows.filter((f) => f.wishlisted).length,
    })
  }

  console.log(`Seeded ${societies.length} societies and ${events.length} events in ${projectId}.`)
  console.log(`Logins (password "${PASSWORD}"): admin@demo.test, head@demo.test, student@demo.test`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
