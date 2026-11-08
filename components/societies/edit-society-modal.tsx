"use client"

import { useEffect, useState } from "react"
import { Button } from "../ui/button"
import { Society } from "@/lib/societies/types"

/**
 * The society fields a head or admin can change from the society page.
 */
export type SocietyProfileUpdate = Pick<Society, "description" | "contactEmail" | "socialLinks">

interface EditSocietyModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (update: SocietyProfileUpdate) => void | Promise<void>
  society: Society
  theme: string
}

/**
 * @component EditSocietyModal
 *
 * Modal for editing a society's public profile: description, contact email and social links.
 * The name and heads are managed by admins from the admin dashboard.
 *
 * @category Components
 */
export default function EditSocietyModal({ isOpen, onClose, onSubmit, society, theme }: EditSocietyModalProps) {
  const toForm = (s: Society): SocietyProfileUpdate => ({
    description: s.description || "",
    contactEmail: s.contactEmail || "",
    socialLinks: {
      facebook: s.socialLinks?.facebook || "",
      instagram: s.socialLinks?.instagram || "",
      linkedin: s.socialLinks?.linkedin || "",
    },
  })
  const [form, setForm] = useState<SocietyProfileUpdate>(toForm(society))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (isOpen) setForm(toForm(society))
  }, [isOpen, society])

  if (!isOpen) return null

  const setLink = (key: keyof Society["socialLinks"], value: string) =>
    setForm((f) => ({ ...f, socialLinks: { ...f.socialLinks, [key]: value } }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSubmit(form)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="edit-society-title">
      <div className="glass rounded-2xl p-8 w-full max-w-lg border border-border max-h-[90vh] overflow-y-auto">
        <h2 id="edit-society-title" className="text-2xl font-bold mb-6" style={{ color: `var(--text-primary-${theme})` }}>
          Edit {society.name}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="society-description" className="block text-sm font-medium mb-1 text-muted-foreground">Description</label>
            <textarea id="society-description" rows={4} value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="w-full input-style" />
          </div>
          <div>
            <label htmlFor="society-email" className="block text-sm font-medium mb-1 text-muted-foreground">Contact email</label>
            <input id="society-email" type="email" value={form.contactEmail}
              onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
              className="w-full input-style" />
          </div>
          {(["instagram", "facebook", "linkedin"] as const).map((key) => (
            <div key={key}>
              <label htmlFor={`society-${key}`} className="block text-sm font-medium mb-1 text-muted-foreground capitalize">{key}</label>
              <input id={`society-${key}`} type="url" placeholder="https://" value={form.socialLinks[key]}
                onChange={(e) => setLink(key, e.target.value)}
                className="w-full input-style" />
            </div>
          ))}
          <div className="flex justify-end gap-4 pt-4">
            <Button type="button" variant="ghost" onClick={onClose} className="text-muted-foreground hover:text-white">Cancel</Button>
            <Button type="submit" disabled={saving} className="glow-button text-white font-semibold">
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
