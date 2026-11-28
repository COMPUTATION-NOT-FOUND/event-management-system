"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"
import { ArrowRight, CalendarDays } from "lucide-react"

/**
 * @component CallToAction
 * 
 * Call-to-action section encouraging users to join the waitlist
 * 
 * @remarks
 * This component displays a prominent CTA section with:
 * - Eye-catching gradient icon (Sparkles)
 * - Compelling headline and description
 * - Primary action button linking to signup
 * - Trust indicators (free, no credit card, early access)
 * - Glass morphism styling with hover effects
 * 
 * Design features:
 * - Centered layout with max-width constraint
 * - Responsive padding (mobile to desktop)
 * - Gradient background on icon
 * - Brand colors (#d02243 primary red)
 * 
 * @example
 * ```tsx
 * import CallToAction from '@/components/call-to-action'
 * 
 * export default function LandingPage() {
 *   return (
 *     <>
 *       <Hero />
 *       <CallToAction />
 *       <Footer />
 *     </>
 *   )
 * }
 * ```
 * 
 * @category Components
 */
export default function CallToAction() {
  return (
    <section className="relative py-24 px-6 bg-slate-950">
      <div className="max-w-4xl mx-auto">
        <div className="glass rounded-2xl p-12 md:p-16 text-center glass-hover">
          {/* Icon */}
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-gradient-to-br from-brand-bright to-brand mb-6">
            <CalendarDays size={30} className="text-white" />
          </div>

          {/* Headline */}
          <h2 className="text-4xl md:text-5xl font-bold text-foreground mb-4">Never miss a society event</h2>

          {/* Description */}
          <p className="text-lg text-muted-foreground mb-8 max-w-2xl mx-auto">
            Make an account to register for events, keep a wishlist and see everything on one calendar.
          </p>

          {/* CTA Button */}
          <div className="flex justify-center">
            <Link href="/signup">
              <Button 
                size="lg" 
                className="glow-button py-6 text-base"
              >
                Create an account
                <ArrowRight size={20} className="ml-2" />
              </Button>
            </Link>
          </div>

          <p className="text-sm text-muted-foreground/80 mt-8">
            Free for IBA students. Demo accounts are on the sign-in page.
          </p>
        </div>
      </div>
    </section>
  )
}
