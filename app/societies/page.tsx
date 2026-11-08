"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { collection, getDocs } from "firebase/firestore"
import { Users, CalendarDays } from "lucide-react"
import Header from "@/components/header"
import Footer from "@/components/footer"
import LoadingScreen from "@/components/loading-screen"
import { firestore } from "@/firebase"
import { Society } from "@/lib/societies/types"

type SocietyCard = { id: string; name: string; description: string; eventCount: number; headCount: number }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`

/**
 * @page /societies
 *
 * Directory of all societies, sorted by name. Each card links to /societies/{id}.
 */
export default function SocietiesPage() {
  const [societies, setSocieties] = useState<SocietyCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const load = async () => {
      try {
        const snap = await getDocs(collection(firestore, "societies"))
        const cards = snap.docs.map((d) => {
          const s = d.data() as Partial<Society>
          return {
            id: d.id,
            name: s.name || "Unnamed society",
            description: s.description || "",
            eventCount: s.events?.length ?? 0,
            headCount: Object.values(s.heads ?? {}).filter(Boolean).length,
          }
        })
        setSocieties(cards.sort((a, b) => a.name.localeCompare(b.name)))
      } catch (err) {
        console.error("Error fetching societies:", err)
        setError("Societies could not be loaded. Check your connection and try again.")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  return (
    <main className="min-h-screen bg-gradient-premium">
      <Header />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-28 pb-16">
        <h1 className="text-3xl md:text-4xl font-bold text-white">Societies</h1>
        <p className="text-muted-foreground mt-2 mb-8">Find a society and see what it is running.</p>

        {loading ? (
          <LoadingScreen />
        ) : error ? (
          <p className="text-center text-muted-foreground py-16">{error}</p>
        ) : societies.length === 0 ? (
          <p className="text-center text-white py-16">No societies have been added yet.</p>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {societies.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/societies/${s.id}`}
                  className="group flex h-full gap-4 glass rounded-2xl p-5 border border-white/10 hover:border-white/25 transition"
                >
                  <div className="w-14 h-14 flex-shrink-0 rounded-xl bg-gradient-to-br from-electric-blue to-magenta flex items-center justify-center text-xl font-bold text-white">
                    {s.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-semibold text-white group-hover:underline truncate">{s.name}</h2>
                    {s.description && <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{s.description}</p>}
                    <p className="flex gap-4 text-xs text-muted-foreground mt-3">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="w-3.5 h-3.5" aria-hidden />
                        {plural(s.eventCount, "event")}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" aria-hidden />
                        {plural(s.headCount, "head")}
                      </span>
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Footer />
    </main>
  )
}
