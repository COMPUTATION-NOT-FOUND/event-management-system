"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { collection, getDocs, orderBy, query, where } from "firebase/firestore"
import { CalendarDays, MapPin, Clock, Search } from "lucide-react"
import Header from "@/components/header"
import Footer from "@/components/footer"
import LoadingScreen from "@/components/loading-screen"
import { firestore } from "@/firebase"
import { BrowseEvent, BrowseWhen, filterEvents, toBrowseEvent } from "@/lib/events/browse"
import { formatDate } from "@/lib/events/formatters"

const TABS: { key: BrowseWhen; label: string }[] = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "all", label: "All" },
]

/**
 * @page /events
 *
 * Lists every published event, with search (`?q=`) and an upcoming / past switch (`?when=`).
 * The header search box submits here.
 */
function EventsList() {
  const router = useRouter()
  const params = useSearchParams()
  const q = params.get("q") ?? ""
  const when: BrowseWhen = TABS.find((t) => t.key === params.get("when"))?.key ?? "upcoming"

  const [events, setEvents] = useState<BrowseEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState(q)

  useEffect(() => setDraft(q), [q])

  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDocs(
          query(collection(firestore, "events"), where("status", "==", "published"), orderBy("startDate", "asc"))
        )
        setEvents(snap.docs.map((d) => toBrowseEvent(d.id, d.data())).filter((e): e is BrowseEvent => e !== null))
      } catch (err) {
        console.error("Error fetching events:", err)
        setError("Events could not be loaded. Check your connection and try again.")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const shown = useMemo(() => filterEvents(events, q, when), [events, q, when])

  const go = (next: { q?: string; when?: BrowseWhen }) => {
    const sp = new URLSearchParams()
    const nq = (next.q ?? q).trim()
    const nw = next.when ?? when
    if (nq) sp.set("q", nq)
    if (nw !== "upcoming") sp.set("when", nw)
    const qs = sp.toString()
    router.replace(qs ? `/events?${qs}` : "/events")
  }

  const emptyText = q
    ? `No events match "${q}".`
    : when === "past"
      ? "No past events yet."
      : when === "upcoming"
        ? "No upcoming events yet."
        : "No events have been published yet."

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-16">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-white">Events</h1>
          <p className="text-muted-foreground mt-2">Everything happening across IBA societies.</p>
        </div>
        <Link href="/calendar" className="text-sm text-brand-bright hover:underline">
          Open calendar view
        </Link>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <form
          role="search"
          className="flex-1 flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 focus-within:border-white/30"
          onSubmit={(e) => {
            e.preventDefault()
            go({ q: draft })
          }}
        >
          <Search className="w-4 h-4 text-white/50" aria-hidden />
          <input
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="Search events"
            placeholder="Search by title, society, venue or tag"
            className="flex-1 bg-transparent text-white text-sm placeholder-white/40 focus:outline-none"
          />
        </form>
        <div className="flex rounded-full bg-white/5 border border-white/10 p-1" role="tablist" aria-label="When">
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={when === t.key}
              onClick={() => go({ when: t.key })}
              className={`flex-1 px-4 py-1.5 rounded-full text-sm transition ${
                when === t.key ? "bg-white/15 text-white" : "text-muted-foreground hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingScreen />
      ) : error ? (
        <p className="text-center text-muted-foreground py-16">{error}</p>
      ) : shown.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-white font-medium">{emptyText}</p>
          {(q || when !== "all") && events.length > 0 && (
            <button className="mt-3 text-sm text-brand-bright hover:underline" onClick={() => go({ q: "", when: "all" })}>
              Show all events
            </button>
          )}
        </div>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((e) => (
            <li key={e.id}>
              <Link
                href={`/events/${e.id}`}
                className="group block h-full glass rounded-2xl overflow-hidden border border-white/10 hover:border-white/25 transition"
              >
                <div className="aspect-[16/9] bg-gradient-to-br from-brand to-brand-dark">
                  {e.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={e.coverImage} alt="" className="w-full h-full object-cover" loading="lazy" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white" aria-hidden>
                      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-white/70">
                        {new Date(`${e.date}T00:00`).toLocaleDateString("en-GB", { month: "short" })}
                      </span>
                      <span className="text-5xl font-bold leading-none tabular-nums">{Number(e.date.slice(8, 10))}</span>
                    </div>
                  )}
                </div>
                <div className="p-5 space-y-2">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground truncate">
                    {e.societyName} · {e.eventType}
                  </p>
                  <h2 className="text-lg font-semibold text-white group-hover:underline line-clamp-2">{e.title}</h2>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p className="flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 flex-shrink-0" aria-hidden />
                      {formatDate(e.date)}
                    </p>
                    <p className="flex items-center gap-2">
                      <Clock className="w-4 h-4 flex-shrink-0" aria-hidden />
                      {e.startTime}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 flex-shrink-0" aria-hidden />
                      <span className="truncate">{e.venue}</span>
                    </p>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function EventsPage() {
  return (
    <main className="min-h-screen bg-gradient-premium">
      <Header />
      <Suspense fallback={<LoadingScreen />}>
        <EventsList />
      </Suspense>
      <Footer />
    </main>
  )
}
