import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
  type User,
} from "firebase/auth"
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore"
import { auth, firestore } from "@/firebase"

export interface SignUpInput {
  fullName: string
  email: string
  mobileNumber: string
  password: string
  confirmPassword: string
}

/** Returns a message for the first problem in the form, or null when it can be submitted. */
export function validateSignUp(input: SignUpInput): string | null {
  if (!input.fullName.trim()) return "Enter your full name."
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) return "Enter a valid email address."
  if (input.password.length < 6) return "Password must be at least 6 characters."
  if (input.password !== input.confirmPassword) return "Passwords do not match"
  return null
}

/**
 * Creates the Auth account and the matching users/{uid} profile as a normal student
 * (privilege 0), then sends the verification email.
 */
export async function signUp(input: SignUpInput): Promise<User> {
  const problem = validateSignUp(input)
  if (problem) throw new Error(problem)

  const email = input.email.trim().toLowerCase()
  const fullName = input.fullName.trim()
  const { user } = await createUserWithEmailAndPassword(auth, email, input.password)
  await updateProfile(user, { displayName: fullName })
  await setDoc(doc(firestore, "users", user.uid), {
    fullName,
    email,
    mobileNumber: input.mobileNumber.trim(),
    privilege: 0, // 0: student, 1: society head, 2: admin
    createdAt: new Date().toISOString(),
    emailVerified: false,
  })
  await sendEmailVerification(user)
  return user
}

export interface Profile {
  privilege?: number
  societyId?: string | null
}

/** Where a user lands after signing in: admins on /admin, heads on their society, everyone else on /events. */
export function landingPathFor(profile: Profile | undefined): string {
  const privilege = profile?.privilege ?? 0
  if (privilege >= 2) return "/admin"
  if (privilege === 1 && profile?.societyId) return `/societies/${profile.societyId}`
  return "/events"
}

/**
 * Re-reads the signed-in user from Firebase Auth. When the email is now verified, copies that
 * onto the profile and returns the profile; otherwise returns null.
 */
export async function syncEmailVerified(user: User): Promise<Profile | null> {
  await user.reload()
  if (!user.emailVerified) return null
  // Refresh the ID token so Firestore rules see email_verified = true.
  await user.getIdToken(true)
  const ref = doc(firestore, "users", user.uid)
  await updateDoc(ref, { emailVerified: true })
  const profile = await getDoc(ref)
  return (profile.data() as Profile | undefined) ?? {}
}
