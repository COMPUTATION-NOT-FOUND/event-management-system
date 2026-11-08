import { collection, doc, getDoc, getDocs, limit, query, setDoc, where, writeBatch } from "firebase/firestore"
import { firestore } from "@/firebase"

/**
 * Admin workflows for societies: create a society, assign a head, remove a head.
 * The admin page calls these; tests/integration runs them against the Firestore emulator.
 */

export type HeadRole = "CEO" | "CFO" | "COO"
export const HEAD_ROLES: HeadRole[] = ["CEO", "CFO", "COO"]
export type Heads = Record<HeadRole, string | null>

export const ALLOWED_EMAIL_DOMAIN = "@khi.iba.edu.pk"

export interface AdminSociety {
  id: string
  name: string
  dateCreated: string
  heads: Heads
  maxHeads: number
}

/** "Debating Society " -> "debating-society". Used as the society's document id. */
export function societyIdFromName(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9\s-]/g, "").replace(/\s+/g, "-")
}

export class AdminError extends Error {
  constructor(
    public code:
      | "empty-name"
      | "society-exists"
      | "bad-domain"
      | "role-taken"
      | "user-not-found"
      | "not-verified"
      | "head-elsewhere"
      | "already-head"
      | "no-head",
    message: string,
  ) {
    super(message)
    this.name = "AdminError"
  }
}

/** Creates an empty society with three vacant head roles. Fails if the id is taken. */
export async function createSociety(name: string, createdBy: string): Promise<AdminSociety> {
  const clean = name.trim()
  const id = societyIdFromName(clean)
  if (!id) throw new AdminError("empty-name", "Enter a society name.")

  const ref = doc(firestore, "societies", id)
  if ((await getDoc(ref)).exists()) {
    throw new AdminError("society-exists", `A society called "${clean}" already exists. Choose a different name.`)
  }

  const society: AdminSociety = {
    id,
    name: clean,
    dateCreated: new Date().toISOString(),
    heads: { CEO: null, CFO: null, COO: null },
    maxHeads: 3,
  }
  await setDoc(ref, {
    name: society.name,
    dateCreated: society.dateCreated,
    heads: society.heads,
    maxHeads: society.maxHeads,
    description: "",
    contactEmail: "",
    socialLinks: { facebook: "", instagram: "", linkedin: "" },
    events: [],
    createdBy,
  })
  return society
}

export interface AssignedHead {
  heads: Heads
  userId: string
  name: string
  email: string
}

/**
 * Makes a registered, verified IBA user the head of `society` in `role`.
 * The user doc and the society doc change together in one batch, so they never disagree.
 */
export async function assignSocietyHead(
  society: Pick<AdminSociety, "id" | "name" | "heads">,
  rawEmail: string,
  role: HeadRole,
): Promise<AssignedHead> {
  const email = rawEmail.trim().toLowerCase()
  if (!email.endsWith(ALLOWED_EMAIL_DOMAIN)) {
    throw new AdminError("bad-domain", `Only IBA Karachi addresses (${ALLOWED_EMAIL_DOMAIN}) can be society heads.`)
  }
  if (society.heads[role]) {
    throw new AdminError("role-taken", `${role} is already assigned. Remove them first or pick another role.`)
  }

  const found = await getDocs(query(collection(firestore, "users"), where("email", "==", email), limit(1)))
  const userDoc = found.docs[0]
  if (!userDoc) {
    throw new AdminError("user-not-found", `No account uses ${email}. They need to sign up first.`)
  }
  const user = userDoc.data()

  if (Object.values(society.heads).includes(userDoc.id)) {
    throw new AdminError("already-head", "This user is already a head of this society.")
  }
  if (!user.emailVerified) {
    throw new AdminError("not-verified", "This user hasn't verified their email yet.")
  }
  if (user.privilege === 1 && user.societyId) {
    throw new AdminError(
      "head-elsewhere",
      `This user is already ${user.societyRole || "a head"} of another society. A user can head one society at a time.`,
    )
  }

  const heads: Heads = { ...society.heads, [role]: userDoc.id }
  const batch = writeBatch(firestore)
  batch.update(doc(firestore, "users", userDoc.id), { privilege: 1, societyRole: role, societyId: society.id })
  batch.update(doc(firestore, "societies", society.id), { heads })
  await batch.commit()

  return { heads, userId: userDoc.id, name: user.fullName || email.split("@")[0], email }
}

/** Clears `role` on the society and turns that user back into a normal student. */
export async function removeSocietyHead(society: Pick<AdminSociety, "id" | "heads">, role: HeadRole): Promise<Heads> {
  const userId = society.heads[role]
  if (!userId) throw new AdminError("no-head", `${role} is already vacant.`)

  const heads: Heads = { ...society.heads, [role]: null }
  const batch = writeBatch(firestore)
  batch.update(doc(firestore, "societies", society.id), { heads })
  batch.update(doc(firestore, "users", userId), { privilege: 0, societyRole: null, societyId: null })
  await batch.commit()
  return heads
}
