/**
 * Seed data for demo mode: three societies, a mix of past and upcoming events, and one account
 * per role. scripts/seed-demo.mjs writes the same data into a real Firebase project.
 */
import type { Data, DemoUser } from "./store"

export const DEMO_PASSWORD = "demo1234"

export interface DemoAccount {
  uid: string
  email: string
  fullName: string
  role: string
  summary: string
}

/** The one-click logins offered on the sign-in page. */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    uid: "demo-student",
    email: "student@demo.test",
    fullName: "Demo Student",
    role: "Student",
    summary: "Browse events, register, keep a wishlist",
  },
  {
    uid: "demo-head",
    email: "head@demo.test",
    fullName: "Demo Society Head",
    role: "Society head",
    summary: "Runs ACM: create and edit its events",
  },
  {
    uid: "demo-admin",
    email: "admin@demo.test",
    fullName: "Demo Admin",
    role: "Admin",
    summary: "Manage societies, heads and users",
  },
]

export function seedUsers(): DemoUser[] {
  return DEMO_ACCOUNTS.map((a) => ({
    uid: a.uid,
    email: a.email,
    password: DEMO_PASSWORD,
    displayName: a.fullName,
    emailVerified: true,
  }))
}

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

type EventRow = [
  id: string,
  societyId: string,
  title: string,
  eventType: string,
  startOffset: number,
  endOffset: number,
  startTime: string,
  endTime: string,
  description: string,
  venue: { building: string; room: string; address: string },
  tags: string[],
]

const events: EventRow[] = [
  ["demo-hackathon", "demo-acm", "24-Hour Hackathon", "competition", 12, 13, "09:00", "09:00",
    "Teams of up to four build anything in 24 hours. Food, mentors and prizes provided.",
    { building: "Aman Tower", room: "Lab 3", address: "Main Campus" }, ["coding", "prizes"]],
  ["demo-git-workshop", "demo-acm", "Git in an Afternoon", "workshop", 4, 4, "14:00", "17:00",
    "Branches, merges and rescuing a broken repository. Bring a laptop.",
    { building: "Tabba", room: "MCS-2", address: "Main Campus" }, ["workshop", "beginner"]],
  ["demo-speed-programming", "demo-acm", "Speed Programming", "competition", -20, -20, "10:00", "13:00",
    "Three hours, ten problems, one scoreboard.",
    { building: "Aman Tower", room: "Lab 1", address: "Main Campus" }, ["coding"]],
  ["demo-ml-talk", "demo-acm", "Machine Learning in Practice", "seminar", 8, 8, "15:00", "16:30",
    "An alumnus on shipping models: data cleaning, evaluation and what breaks in production.",
    { building: "Adamjee", room: "Lecture Hall 2", address: "Main Campus" }, ["talk", "ai"]],
  ["demo-theatre-fest", "demo-dramatics", "Theatre Festival", "performance", 25, 27, "18:00", "21:00",
    "Three nights of student plays, from comedy to tragedy.",
    { building: "Auditorium", room: "", address: "City Campus" }, ["theatre", "festival"]],
  ["demo-improv", "demo-dramatics", "Improv Night", "social", -7, -7, "19:00", "21:00",
    "Audience prompts, no scripts.",
    { building: "Student Centre", room: "Hall B", address: "Main Campus" }, ["comedy"]],
  ["demo-auditions", "demo-dramatics", "Spring Play Auditions", "workshop", 1, 1, "16:00", "19:00",
    "Prepare a one-minute monologue. No experience needed.",
    { building: "Auditorium", room: "Green Room", address: "City Campus" }, ["theatre", "auditions"]],
  ["demo-mun", "demo-debating", "Model United Nations", "conference", 18, 19, "09:30", "17:00",
    "Two days of committee sessions. Delegations of two.",
    { building: "Adamjee", room: "Seminar Hall", address: "Main Campus" }, ["mun", "public speaking"]],
  ["demo-speaking-101", "demo-debating", "Public Speaking 101", "workshop", 2, 2, "16:00", "18:00",
    "Structure, pace and handling nerves, with practice rounds.",
    { building: "Tabba", room: "MCS-4", address: "Main Campus" }, ["workshop", "public speaking"]],
  ["demo-parliamentary", "demo-debating", "Inter-Varsity Parliamentary", "competition", -35, -34, "09:00", "18:00",
    "British Parliamentary format, twelve teams from across the city.",
    { building: "Adamjee", room: "Seminar Hall", address: "Main Campus" }, ["debate", "competition"]],
]

// The student has one past event attended, one upcoming registration and one wishlisted event.
const studentEngagements: [string, { registered?: boolean; wishlisted?: boolean }][] = [
  ["demo-speed-programming", { registered: true }],
  ["demo-hackathon", { registered: true, wishlisted: true }],
  ["demo-theatre-fest", { wishlisted: true }],
]

// Event days are stored as midnight UTC, as the real app stores them.
function day(offset: number): Date {
  const t = new Date()
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate() + offset))
}

/** Fresh seed documents, with event dates relative to today. Dates become Timestamps on load. */
export function seedDocuments(): Data {
  const now = new Date()
  const created = now.toISOString()
  const data: Data = { users: {}, societies: {}, events: {}, eventEngagement: {}, subEvents: {}, speakers: {} }

  const profile = (a: DemoAccount, extra: Record<string, unknown>) => ({
    fullName: a.fullName, email: a.email, mobileNumber: "", emailVerified: true, createdAt: created, ...extra,
  })
  const [student, head, admin] = DEMO_ACCOUNTS
  data.users[admin.uid] = profile(admin, { privilege: 2 })
  data.users[head.uid] = profile(head, { privilege: 1, societyId: "demo-acm", societyRole: "CEO" })
  data.users[student.uid] = profile(student, { privilege: 0 })

  for (const s of societies) {
    data.societies[s.id] = {
      name: s.name,
      description: s.description,
      contactEmail: s.contactEmail,
      dateCreated: created,
      heads: { CEO: s.id === "demo-acm" ? head.uid : null, CFO: null, COO: null },
      maxHeads: 3,
      socialLinks: { facebook: "", instagram: "", linkedin: "" },
      events: events.filter((e) => e[1] === s.id).map((e) => e[0]),
      createdBy: admin.uid,
    }
  }

  for (const [id, societyId, title, eventType, start, end, startTime, endTime, description, venue, tags] of events) {
    const society = societies.find((s) => s.id === societyId)!
    const rows = studentEngagements.filter(([e]) => e === id).map(([, f]) => f)
    data.events[id] = {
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
      metrics: {
        views: rows.length,
        likes: 0,
        wishlists: rows.filter((f) => f.wishlisted).length,
        registrations: rows.filter((f) => f.registered).length,
        shares: 0,
      },
      tags,
      searchKeywords: [...new Set(`${title} ${description} ${tags.join(" ")}`.toLowerCase().match(/[a-z0-9]+/g))],
      createdAt: now, updatedAt: now, createdBy: head.uid,
    }
  }

  for (const [eventId, { registered = false, wishlisted = false }] of studentEngagements) {
    data.eventEngagement[`${eventId}_${student.uid}`] = {
      eventId, userId: student.uid,
      hasViewed: true, viewedAt: now, viewCount: 1,
      hasLiked: false, likedAt: null,
      hasWishlisted: wishlisted, wishlistedAt: wishlisted ? now : null,
      isRegistered: registered, registeredAt: registered ? now : null,
      hasShared: false, sharedAt: null,
      createdAt: now, updatedAt: now,
    }
  }
  return data
}
