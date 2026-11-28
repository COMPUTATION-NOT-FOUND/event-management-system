/**
 * In-browser data store for demo mode. The app's Firebase imports are pointed at the modules in
 * demo/firebase/ (see next.config.ts), and those read and write this store instead of a server.
 *
 * Everything lives in localStorage, so each visitor gets their own copy of the seed data and can
 * change it freely. resetDemo() puts the seed data back.
 */
import { DEMO_PASSWORD, seedDocuments, seedUsers } from "./fixtures"

const DATA_KEY = "iems-demo:data:v1"
const USERS_KEY = "iems-demo:users:v1"
const SESSION_KEY = "iems-demo:session:v1"
const FILE_PREFIX = "iems-demo:file:"

/** Stand-in for firebase/firestore Timestamp. Kept here so every demo module shares one class. */
export class Timestamp {
  constructor(public readonly seconds: number, public readonly nanoseconds: number) {}
  static now() {
    return Timestamp.fromMillis(Date.now())
  }
  static fromDate(date: Date) {
    return Timestamp.fromMillis(date.getTime())
  }
  static fromMillis(ms: number) {
    return new Timestamp(Math.floor(ms / 1000), Math.round((ms % 1000) * 1e6))
  }
  toMillis() {
    return this.seconds * 1000 + Math.floor(this.nanoseconds / 1e6)
  }
  toDate() {
    return new Date(this.toMillis())
  }
  isEqual(other: Timestamp) {
    return other instanceof Timestamp && other.toMillis() === this.toMillis()
  }
  valueOf() {
    return String(this.toMillis()).padStart(20, "0")
  }
  toJSON() {
    return { seconds: this.seconds, nanoseconds: this.nanoseconds }
  }
}

export type Doc = Record<string, unknown>
/** collection name -> document id -> fields */
export type Data = Record<string, Record<string, Doc>>

export interface DemoUser {
  uid: string
  email: string
  password: string
  displayName: string | null
  emailVerified: boolean
}

const hasStorage = () => typeof window !== "undefined" && typeof window.localStorage !== "undefined"

function readJson<T>(key: string): T | null {
  if (!hasStorage()) return null
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw, revive) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  if (!hasStorage()) return
  try {
    window.localStorage.setItem(key, JSON.stringify(value, replace))
  } catch {
    // Storage full or blocked: the change still applies for this page load.
  }
}

// JSON can't hold Timestamps or Dates, so they are stored as {"__ts": millis}.
function replace(this: Record<string, unknown>, key: string, value: unknown) {
  const original = this[key]
  if (original instanceof Timestamp) return { __ts: original.toMillis() }
  if (original instanceof Date) return { __ts: original.getTime() }
  return value
}

function revive(_key: string, value: unknown) {
  if (value && typeof value === "object" && "__ts" in value && Object.keys(value).length === 1) {
    return Timestamp.fromMillis((value as { __ts: number }).__ts)
  }
  return value
}

/** Deep copy that keeps Timestamps as Timestamps and turns Dates into Timestamps, as Firestore does. */
export function clone<T>(value: T): T {
  if (value instanceof Timestamp) return value
  if (value instanceof Date) return Timestamp.fromDate(value) as unknown as T
  if (Array.isArray(value)) return value.map(clone) as unknown as T
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = clone(v)
    return out as T
  }
  return value
}

let data: Data | null = null
let users: DemoUser[] | null = null

export function getData(): Data {
  if (!data) {
    data = readJson<Data>(DATA_KEY) ?? clone(seedDocuments())
  }
  return data
}

export function saveData() {
  writeJson(DATA_KEY, getData())
}

export function getUsers(): DemoUser[] {
  if (!users) users = readJson<DemoUser[]>(USERS_KEY) ?? seedUsers()
  return users
}

export function saveUsers() {
  writeJson(USERS_KEY, getUsers())
}

export function getSessionUid(): string | null {
  return readJson<string>(SESSION_KEY)
}

export function setSessionUid(uid: string | null) {
  if (!hasStorage()) return
  if (uid) writeJson(SESSION_KEY, uid)
  else window.localStorage.removeItem(SESSION_KEY)
}

export function getFile(path: string): string | null {
  return memoryFiles.get(path) ?? (hasStorage() ? window.localStorage.getItem(FILE_PREFIX + path) : null)
}

const memoryFiles = new Map<string, string>()
export function putFile(path: string, url: string) {
  memoryFiles.set(path, url)
  if (!hasStorage()) return
  try {
    window.localStorage.setItem(FILE_PREFIX + path, url)
  } catch {
    // Too big for localStorage: keep it for this page load only.
  }
}

/** Throws away every change and signs out. The next read gets fresh seed data. */
export function resetDemo() {
  if (hasStorage()) {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith("iems-demo:")) window.localStorage.removeItem(key)
    }
  }
  data = null
  users = null
  memoryFiles.clear()
}

export function newId(length = 20) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"
  let id = ""
  for (let i = 0; i < length; i++) id += chars[Math.floor(Math.random() * chars.length)]
  return id
}

export { DEMO_PASSWORD }
