"use client"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { doc, getDoc, type DocumentData } from "firebase/firestore"
import { firestore, auth } from "@/firebase"
import { onAuthStateChanged } from "firebase/auth"
import { ArrowLeft, Calendar, CheckCircle2, Heart, History, MapPin } from "lucide-react"
import Link from "next/link"
import { ProfileMenu } from "@/components/profile-menu"
import { listEngagements } from "@/lib/events/engagement"
import { formatVenue } from "@/lib/events/formatters"

type Tab = "registered" | "wishlist" | "attended"

interface ProfileEvent {
  id: string
  title: string
  start: Date | null
  end: Date | null
  venue: string
  registered: boolean
  wishlisted: boolean
}

const DAY = 24 * 60 * 60 * 1000

function toDate(v: unknown): Date | null {
  if (!v) return null
  const d =
    typeof (v as { toDate?: unknown }).toDate === "function"
      ? (v as { toDate: () => Date }).toDate()
      : new Date(v as string)
  return isNaN(d.getTime()) ? null : d
}

/** An event is over once its last day has passed. */
function isPast(e: ProfileEvent, now: Date): boolean {
  const last = e.end ?? e.start
  return !!last && now.getTime() >= last.getTime() + DAY
}

const TABS: { key: Tab; label: string; icon: typeof Heart; empty: string }[] = [
  { key: "registered", label: "Registered", icon: CheckCircle2, empty: "You haven't registered for any upcoming events." },
  { key: "wishlist", label: "Wishlist", icon: Heart, empty: "Save events with the heart button to see them here." },
  { key: "attended", label: "Attended", icon: History, empty: "Events you registered for appear here once they're over." },
]

export default function UserProfilePage() {
  const params = useParams()
  const router = useRouter()
  const userId = params.id as string
  const [userData, setUserData] = useState<DocumentData | null>(null)
  const [events, setEvents] = useState<ProfileEvent[]>([])
  const [tab, setTab] = useState<Tab>("registered")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        router.push("/signin")
        return
      }

      // Participation records are private, so users only see their own profile.
      if (user.uid !== userId) {
        setError("You can only view your own profile")
        setLoading(false)
        return
      }

      try {
        const [userDoc, engagements] = await Promise.all([
          getDoc(doc(firestore, "users", userId)),
          listEngagements(userId),
        ])
        if (!userDoc.exists()) {
          setError("User not found")
          return
        }
        setUserData(userDoc.data())

        const relevant = engagements.filter((e) => e.isRegistered || e.hasWishlisted)
        const loaded = await Promise.all(
          relevant.map(async (e): Promise<ProfileEvent | null> => {
            const snap = await getDoc(doc(firestore, "events", e.eventId))
            if (!snap.exists()) return null
            const data = snap.data()
            return {
              id: snap.id,
              title: data.title || "Untitled event",
              start: toDate(data.startDate),
              end: toDate(data.endDate),
              venue: formatVenue(data.venueDetails, data.venue) || "",
              registered: e.isRegistered,
              wishlisted: e.hasWishlisted,
            }
          })
        )
        const list = loaded.filter((e): e is ProfileEvent => e !== null)
        list.sort((a, b) => (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0))
        setEvents(list)
      } catch (err) {
        console.error("Error fetching profile:", err)
        setError("Failed to load your profile")
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [userId, router])

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground text-xl">Loading profile...</div>
      </div>
    )
  }

  if (error || !userData) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-foreground text-2xl mb-4">{error || "User not found"}</h1>
          <Link href="/" className="text-brand-bright hover:text-white">
            Return to Home
          </Link>
        </div>
      </div>
    )
  }

  const now = new Date()
  const byTab: Record<Tab, ProfileEvent[]> = {
    registered: events.filter((e) => e.registered && !isPast(e, now)),
    wishlist: events.filter((e) => e.wishlisted),
    attended: events.filter((e) => e.registered && isPast(e, now)).reverse(),
  }
  const current = TABS.find((t) => t.key === tab)!
  const shown = byTab[tab]

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 backdrop-blur-md bg-background/95 border-b border-border">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-muted-foreground hover:text-white transition-colors"
          >
            <ArrowLeft size={20} />
            <span>Back</span>
          </Link>
          <h1 className="text-white text-xl font-semibold">My Profile</h1>
          <ProfileMenu />
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-6 py-12 space-y-8">
        <div className="glass rounded-2xl p-8">
          <h2 className="text-3xl font-bold text-white">{(userData.fullName as string) || "Your profile"}</h2>
          {userData.email && <p className="text-muted-foreground mt-1">{userData.email as string}</p>}
          <div className="grid grid-cols-3 gap-4 mt-6">
            {TABS.map((t) => (
              <div key={t.key} className="rounded-lg bg-card border border-border p-4">
                <div className="text-2xl font-bold text-white tabular-nums">{byTab[t.key].length}</div>
                <div className="text-sm text-muted-foreground">{t.label}</div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div role="tablist" className="flex gap-2 border-b border-border mb-6 overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon
              const active = t.key === tab
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-2 px-4 py-3 -mb-px border-b-2 font-semibold transition-colors cursor-pointer ${
                    active ? "border-primary text-white" : "border-transparent text-muted-foreground hover:text-white"
                  }`}
                >
                  <Icon size={18} /> {t.label}
                </button>
              )
            })}
          </div>

          {shown.length === 0 ? (
            <div className="glass rounded-xl p-10 text-center text-muted-foreground">
              <p>{current.empty}</p>
              <Link href="/calendar" className="inline-block mt-4 text-brand-bright hover:text-white font-semibold">
                Browse events
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {shown.map((e) => (
                <li key={e.id}>
                  <Link
                    href={`/events/${e.id}`}
                    className="glass rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6 hover:border-primary transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-semibold truncate">{e.title}</p>
                      {e.venue && (
                        <p className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                          <MapPin size={14} className="shrink-0" /> <span className="truncate">{e.venue}</span>
                        </p>
                      )}
                    </div>
                    <p className="flex items-center gap-1.5 text-sm text-muted-foreground shrink-0">
                      <Calendar size={14} />
                      {e.start
                        ? e.start.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
                        : "Date to be announced"}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
