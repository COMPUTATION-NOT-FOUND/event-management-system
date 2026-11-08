import { readFileSync } from 'fs'
import { join } from 'path'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { doc, getDoc, setDoc, terminate, type DocumentData } from 'firebase/firestore'
import { auth, firestore } from '@/firebase'

export const PROJECT_ID = 'demo-iems'
export const PASSWORD = 'secret-pass-123'
const HOST = '127.0.0.1'
const AUTH_URL = `http://${HOST}:9099/emulator/v1/projects/${PROJECT_ID}`

let env: RulesTestEnvironment | undefined

/** A second connection to the Firestore emulator that can bypass the rules, for seeding and checking. */
export async function testEnv(): Promise<RulesTestEnvironment> {
  env ??= await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: { host: HOST, port: 8080, rules: readFileSync(join(process.cwd(), 'firestore.rules'), 'utf8') },
  })
  return env
}

/** Empties Firestore and deletes every Auth account, and signs the app out. */
export async function resetEmulators() {
  await signOut(auth)
  await (await testEnv()).clearFirestore()
  await fetch(`${AUTH_URL}/accounts`, { method: 'DELETE' })
}

/** Closes connections so Jest can exit. Call in afterAll. */
export async function closeEmulators() {
  await env?.cleanup()
  env = undefined
  await terminate(firestore)
}

/** Writes documents directly, ignoring the security rules. */
export async function seed(docs: Record<string, DocumentData>) {
  await (await testEnv()).withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(db, path), data)
  })
}

/** Reads a document directly, ignoring the security rules. */
export async function read(path: string): Promise<DocumentData | undefined> {
  let data: DocumentData | undefined
  await (await testEnv()).withSecurityRulesDisabled(async (ctx) => {
    const snap = await getDoc(doc(ctx.firestore(), path))
    data = snap.data()
  })
  return data
}

/**
 * Creates an Auth account with a users/{uid} profile. Goes through the emulator's REST API,
 * so whoever is signed in to the app stays signed in. Profile fields default to a verified student.
 */
export async function createAccount(email: string, profile: DocumentData = {}): Promise<string> {
  const res = await fetch(`http://${HOST}:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  if (!res.ok) throw new Error(`Could not create ${email}: ${await res.text()}`)
  const { localId: uid } = await res.json()
  await seed({
    [`users/${uid}`]: {
      fullName: email.split('@')[0],
      email,
      mobileNumber: '',
      privilege: 0,
      emailVerified: true,
      createdAt: new Date().toISOString(),
      ...profile,
    },
  })
  return uid
}

export async function signInAs(email: string) {
  await signInWithEmailAndPassword(auth, email, PASSWORD)
}

/** Out-of-band codes (verification emails, password resets) the Auth emulator would have sent. */
export async function sentEmails(): Promise<Array<{ email: string; requestType: string; oobLink: string }>> {
  const res = await fetch(`${AUTH_URL}/oobCodes`)
  return (await res.json()).oobCodes ?? []
}

/** Clicks the link in the verification email sent to `email`. */
export async function clickVerificationLink(email: string) {
  // Newest first: the emulator also keeps emails sent to accounts from earlier tests.
  const mail = (await sentEmails()).reverse().find((m) => m.email === email && m.requestType === 'VERIFY_EMAIL')
  if (!mail) throw new Error(`No verification email was sent to ${email}`)
  const res = await fetch(mail.oobLink)
  if (!res.ok) throw new Error(`Verification link failed: ${res.status}`)
}
