"use client"

import { useState } from "react"
import { Database, RotateCcw } from "lucide-react"
import { resetDemo } from "@/demo/store"

export const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "1"

/** Small fixed notice that the app runs on demo data, with a button to restore the seed data. */
export function DemoNotice() {
  const [resetting, setResetting] = useState(false)
  if (!demoMode) return null

  const reset = () => {
    if (!window.confirm("Restore the demo data? Your changes in this browser will be lost and you will be signed out.")) return
    setResetting(true)
    resetDemo()
    window.location.assign("/")
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-3 rounded-lg border border-border bg-card/95 px-3 py-2 text-xs text-muted-foreground shadow-lg backdrop-blur"
    >
      <Database size={14} aria-hidden className="shrink-0 text-brand-bright" />
      <span>Demo mode: data is stored in this browser only.</span>
      <button
        type="button"
        onClick={reset}
        disabled={resetting}
        className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 font-medium text-foreground transition-colors hover:border-brand-bright/60 disabled:opacity-50"
      >
        <RotateCcw size={12} aria-hidden />
        Reset
      </button>
    </div>
  )
}
