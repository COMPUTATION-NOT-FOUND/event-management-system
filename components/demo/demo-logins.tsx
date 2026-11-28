"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { getAuth, signInWithEmailAndPassword } from "firebase/auth"
import { doc, getDoc } from "firebase/firestore"
import { GraduationCap, ShieldCheck, Users, type LucideIcon } from "lucide-react"
import { app, firestore } from "@/firebase"
import { landingPathFor } from "@/lib/auth/account"
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/demo/fixtures"
import { demoMode } from "./demo-notice"

const icons: Record<string, LucideIcon> = {
  "demo-student": GraduationCap,
  "demo-head": Users,
  "demo-admin": ShieldCheck,
}

/** One-click sign-in as each seeded role. Renders nothing outside demo mode. */
export function DemoLogins({ onError }: { onError: (message: string) => void }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  if (!demoMode) return null

  const signIn = async (email: string, uid: string) => {
    setBusy(uid)
    try {
      const { user } = await signInWithEmailAndPassword(getAuth(app), email, DEMO_PASSWORD)
      const profile = await getDoc(doc(firestore, "users", user.uid))
      router.push(landingPathFor(profile.data()))
    } catch (err) {
      onError((err as Error).message || "Could not sign in")
      setBusy(null)
    }
  }

  return (
    <section aria-labelledby="demo-logins" className="space-y-3">
      <div>
        <h2 id="demo-logins" className="text-sm font-semibold text-white">Try a demo account</h2>
        <p className="text-xs text-muted-foreground">
          No sign-up needed. Changes are saved in this browser only.
        </p>
      </div>
      <div className="grid gap-2">
        {DEMO_ACCOUNTS.map((a) => {
          const Icon = icons[a.uid] ?? Users
          return (
            <button
              key={a.uid}
              type="button"
              onClick={() => signIn(a.email, a.uid)}
              disabled={busy !== null}
              className="flex items-center gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2.5 text-left transition-colors hover:border-brand-bright/60 hover:bg-secondary disabled:opacity-60"
            >
              <Icon size={18} aria-hidden className="shrink-0 text-brand-bright" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-white">{a.role}</span>
                <span className="block truncate text-xs text-muted-foreground">{a.summary}</span>
              </span>
              <span className="text-xs text-muted-foreground">{busy === a.uid ? "Signing in..." : "Sign in"}</span>
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or use email
        <span className="h-px flex-1 bg-border" />
      </div>
    </section>
  )
}
