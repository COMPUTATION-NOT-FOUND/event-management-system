/**
 * Demo-mode stand-in for "firebase/auth". Accounts live in localStorage next to the demo data;
 * the seeded logins are listed in demo/fixtures.ts. New sign-ups count as verified straight away.
 */
import { getSessionUid, getUsers, newId, saveUsers, setSessionUid, type DemoUser } from "../store"

export interface User {
  uid: string
  email: string | null
  displayName: string | null
  emailVerified: boolean
  reload(): Promise<void>
  getIdToken(forceRefresh?: boolean): Promise<string>
}

type Listener = (user: User | null) => void

class DemoAuth {
  currentUser: User | null = null
  listeners = new Set<Listener>()
  ready = false

  load() {
    if (this.ready || typeof window === "undefined") return
    this.ready = true
    const uid = getSessionUid()
    const account = uid ? getUsers().find((u) => u.uid === uid) : undefined
    this.currentUser = account ? toUser(account) : null
  }

  set(user: User | null) {
    this.currentUser = user
    setSessionUid(user?.uid ?? null)
    for (const fn of this.listeners) fn(user)
  }
}

const auth = new DemoAuth()

function toUser(account: DemoUser): User {
  return {
    uid: account.uid,
    email: account.email,
    get displayName() {
      return account.displayName
    },
    get emailVerified() {
      return account.emailVerified
    },
    async reload() {},
    async getIdToken() {
      return `demo-token-${account.uid}`
    },
  }
}

function authError(code: string, message: string) {
  return Object.assign(new Error(message), { code })
}

export function getAuth() {
  auth.load()
  return auth
}
export function connectAuthEmulator() {}

export function onAuthStateChanged(_auth: unknown, next: Listener) {
  auth.load()
  auth.listeners.add(next)
  // Firebase reports the current state asynchronously, once the session has been restored.
  const timer = setTimeout(() => next(auth.currentUser), 0)
  return () => {
    clearTimeout(timer)
    auth.listeners.delete(next)
  }
}

const findByEmail = (email: string) =>
  getUsers().find((u) => u.email.toLowerCase() === email.trim().toLowerCase())

export async function signInWithEmailAndPassword(_auth: unknown, email: string, password: string) {
  auth.load()
  const account = findByEmail(email)
  if (!account || account.password !== password) {
    throw authError("auth/invalid-credential", "Wrong email or password.")
  }
  const user = toUser(account)
  auth.set(user)
  return { user }
}

export async function createUserWithEmailAndPassword(_auth: unknown, email: string, password: string) {
  auth.load()
  if (findByEmail(email)) throw authError("auth/email-already-in-use", "An account with this email already exists.")
  if (password.length < 6) throw authError("auth/weak-password", "Password should be at least 6 characters.")
  const account: DemoUser = { uid: newId(28), email: email.trim(), password, displayName: null, emailVerified: true }
  getUsers().push(account)
  saveUsers()
  const user = toUser(account)
  auth.set(user)
  return { user }
}

export async function updateProfile(user: User, profile: { displayName?: string | null }) {
  const account = getUsers().find((u) => u.uid === user.uid)
  if (account && profile.displayName !== undefined) {
    account.displayName = profile.displayName
    saveUsers()
  }
}

/** No email in demo mode: the account is already verified. */
export async function sendEmailVerification() {}

export async function sendPasswordResetEmail(_auth: unknown, email: string) {
  if (!findByEmail(email)) throw authError("auth/user-not-found", "No account uses this email.")
}

export async function signOut() {
  auth.set(null)
}

