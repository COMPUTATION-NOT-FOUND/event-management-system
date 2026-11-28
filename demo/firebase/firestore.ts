/**
 * Demo-mode stand-in for "firebase/firestore": the subset of the API this app uses, backed by
 * the localStorage store in demo/store.ts. Collections are flat (no subcollections).
 */
import { Timestamp, clone, getData, newId, saveData, type Doc } from "../store"

export { Timestamp }
export type DocumentData = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export interface Firestore {
  type: "firestore"
}
const db: Firestore = { type: "firestore" }

export function getFirestore(): Firestore {
  return db
}
export function connectFirestoreEmulator() {}

// ---- references ----

export class CollectionReference {
  readonly type = "collection"
  constructor(public readonly id: string) {}
  get path() {
    return this.id
  }
}

export class DocumentReference {
  readonly type = "document"
  constructor(public readonly collection: string, public readonly id: string) {}
  get path() {
    return `${this.collection}/${this.id}`
  }
  get parent() {
    return new CollectionReference(this.collection)
  }
}

function splitPath(segments: string[]): string[] {
  return segments.flatMap((s) => String(s).split("/")).filter(Boolean)
}

export function collection(_db: unknown, ...segments: string[]): CollectionReference {
  const parts = splitPath(segments)
  if (parts.length !== 1) throw new Error(`Demo store has no subcollections: ${parts.join("/")}`)
  return new CollectionReference(parts[0])
}

export function doc(parent: unknown, ...segments: string[]): DocumentReference {
  if (parent instanceof CollectionReference) {
    return new DocumentReference(parent.id, segments[0] ?? newId())
  }
  const parts = splitPath(segments)
  if (parts.length !== 2) throw new Error(`Demo store expects collection/id, got ${parts.join("/")}`)
  return new DocumentReference(parts[0], parts[1])
}

// ---- snapshots ----

export class DocumentSnapshot {
  constructor(public readonly ref: DocumentReference, private readonly fields: Doc | undefined) {}
  get id() {
    return this.ref.id
  }
  exists(): boolean {
    return this.fields !== undefined
  }
  data(): DocumentData | undefined {
    return this.fields === undefined ? undefined : clone(this.fields)
  }
  get(field: string) {
    return this.fields === undefined ? undefined : clone(getField(this.fields, field))
  }
}

export class QueryDocumentSnapshot extends DocumentSnapshot {
  data(): DocumentData {
    return super.data() ?? {}
  }
}

export class QuerySnapshot {
  constructor(public readonly docs: QueryDocumentSnapshot[]) {}
  get size() {
    return this.docs.length
  }
  get empty() {
    return this.docs.length === 0
  }
  forEach(fn: (d: QueryDocumentSnapshot) => void) {
    this.docs.forEach(fn)
  }
}

// ---- field values ----

class FieldValue {
  constructor(public readonly kind: "serverTimestamp" | "delete" | "union" | "remove" | "increment",
              public readonly arg?: unknown) {}
}
export const serverTimestamp = () => new FieldValue("serverTimestamp")
export const deleteField = () => new FieldValue("delete")
export const arrayUnion = (...items: unknown[]) => new FieldValue("union", items)
export const arrayRemove = (...items: unknown[]) => new FieldValue("remove", items)
export const increment = (n: number) => new FieldValue("increment", n)

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b))
}

function applyValue(current: unknown, value: unknown): unknown {
  if (!(value instanceof FieldValue)) return materialize(value)
  switch (value.kind) {
    case "serverTimestamp":
      return Timestamp.now()
    case "increment":
      return (typeof current === "number" ? current : 0) + (value.arg as number)
    case "union": {
      const list = Array.isArray(current) ? [...current] : []
      for (const item of value.arg as unknown[]) if (!list.some((x) => same(x, item))) list.push(clone(item))
      return list
    }
    case "remove": {
      const list = Array.isArray(current) ? current : []
      return list.filter((x) => !(value.arg as unknown[]).some((item) => same(x, item)))
    }
    default:
      return undefined
  }
}

/** Resolves field values nested inside a plain object (setDoc with serverTimestamp() inside). */
function materialize(value: unknown): unknown {
  if (value instanceof FieldValue) return applyValue(undefined, value)
  if (value instanceof Timestamp || value instanceof Date) return clone(value)
  if (Array.isArray(value)) return value.map(materialize)
  if (value && typeof value === "object") {
    const out: Doc = {}
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined || (v instanceof FieldValue && v.kind === "delete")) continue
      out[k] = materialize(v)
    }
    return out
  }
  return value
}

function getField(fields: Doc, path: string): unknown {
  let cur: unknown = fields
  for (const key of path.split(".")) {
    if (!cur || typeof cur !== "object") return undefined
    cur = (cur as Doc)[key]
  }
  return cur
}

function setField(fields: Doc, path: string, value: unknown) {
  const keys = path.split(".")
  let cur = fields
  for (const key of keys.slice(0, -1)) {
    if (!cur[key] || typeof cur[key] !== "object") cur[key] = {}
    cur = cur[key] as Doc
  }
  const last = keys[keys.length - 1]
  if (value instanceof FieldValue && value.kind === "delete") delete cur[last]
  else cur[last] = applyValue(cur[last], value)
}

// ---- raw store operations (shared by docs, batches and transactions) ----

function table(name: string): Record<string, Doc> {
  const data = getData()
  return (data[name] ??= {})
}

function read(ref: DocumentReference): Doc | undefined {
  return table(ref.collection)[ref.id]
}

function notFound(ref: DocumentReference): Error {
  return Object.assign(new Error(`No document to update: ${ref.path}`), { code: "not-found" })
}

function writeSet(ref: DocumentReference, fields: DocumentData, options?: { merge?: boolean }) {
  const rows = table(ref.collection)
  if (options?.merge && rows[ref.id]) {
    const merged = clone(rows[ref.id])
    for (const [k, v] of Object.entries(fields)) {
      if (v && typeof v === "object" && !(v instanceof FieldValue) && !(v instanceof Timestamp) &&
          !(v instanceof Date) && !Array.isArray(v) && merged[k] && typeof merged[k] === "object") {
        merged[k] = { ...(merged[k] as Doc), ...(materialize(v) as Doc) }
      } else {
        setField(merged, k, v)
      }
    }
    rows[ref.id] = merged
  } else {
    rows[ref.id] = materialize(fields) as Doc
  }
}

function writeUpdate(ref: DocumentReference, fields: DocumentData) {
  const current = read(ref)
  if (!current) throw notFound(ref)
  const next = clone(current)
  for (const [path, value] of Object.entries(fields)) setField(next, path, value)
  table(ref.collection)[ref.id] = next
}

function writeDelete(ref: DocumentReference) {
  delete table(ref.collection)[ref.id]
}

// A short pause so loading states render the way they do against a real backend.
const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

export async function getDoc(ref: DocumentReference) {
  await tick()
  return new DocumentSnapshot(ref, read(ref))
}

export async function setDoc(ref: DocumentReference, fields: DocumentData, options?: { merge?: boolean }) {
  await tick()
  writeSet(ref, fields, options)
  saveData()
}

export async function updateDoc(ref: DocumentReference, fields: DocumentData) {
  await tick()
  writeUpdate(ref, fields)
  saveData()
}

export async function deleteDoc(ref: DocumentReference) {
  await tick()
  writeDelete(ref)
  saveData()
}

export async function addDoc(col: CollectionReference, fields: DocumentData) {
  const ref = doc(col)
  await setDoc(ref, fields)
  return ref
}

// ---- queries ----

type Op = "==" | "!=" | "<" | "<=" | ">" | ">=" | "in" | "not-in" | "array-contains" | "array-contains-any"
type Constraint =
  | { kind: "where"; field: string; op: Op; value: unknown }
  | { kind: "orderBy"; field: string; dir: "asc" | "desc" }
  | { kind: "limit"; n: number }

export class Query {
  readonly type = "query"
  constructor(public readonly collectionId: string, public readonly constraints: Constraint[]) {}
}

export const where = (field: string, op: Op, value: unknown): Constraint => ({ kind: "where", field, op, value })
export const orderBy = (field: string, dir: "asc" | "desc" = "asc"): Constraint => ({ kind: "orderBy", field, dir })
export const limit = (n: number): Constraint => ({ kind: "limit", n })

export function query(base: CollectionReference | Query, ...constraints: Constraint[]): Query {
  if (base instanceof Query) return new Query(base.collectionId, [...base.constraints, ...constraints])
  return new Query(base.id, constraints)
}

function normalize(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toMillis()
  if (v instanceof Date) return v.getTime()
  if (v instanceof DocumentReference) return v.path
  return v
}

function compare(a: unknown, b: unknown): number {
  const x = normalize(a)
  const y = normalize(b)
  if (x === y) return 0
  if (x === undefined || x === null) return -1
  if (y === undefined || y === null) return 1
  return (x as number) < (y as number) ? -1 : 1
}

function matches(fields: Doc, id: string, c: Extract<Constraint, { kind: "where" }>): boolean {
  const v = c.field === "__name__" ? id : getField(fields, c.field)
  const list = Array.isArray(c.value) ? c.value : []
  switch (c.op) {
    case "==": return same(v, c.value)
    case "!=": return v !== undefined && !same(v, c.value)
    case "<": return v !== undefined && compare(v, c.value) < 0
    case "<=": return v !== undefined && compare(v, c.value) <= 0
    case ">": return v !== undefined && compare(v, c.value) > 0
    case ">=": return v !== undefined && compare(v, c.value) >= 0
    case "in": return list.some((x) => same(v, x))
    case "not-in": return v !== undefined && !list.some((x) => same(v, x))
    case "array-contains": return Array.isArray(v) && v.some((x) => same(x, c.value))
    case "array-contains-any": return Array.isArray(v) && v.some((x) => list.some((y) => same(x, y)))
  }
}

function run(q: CollectionReference | Query): QueryDocumentSnapshot[] {
  const target = q instanceof Query ? q : new Query(q.id, [])
  let rows = Object.entries(table(target.collectionId))
  let max = Infinity
  const orders: Extract<Constraint, { kind: "orderBy" }>[] = []
  for (const c of target.constraints) {
    if (c.kind === "where") rows = rows.filter(([id, f]) => matches(f, id, c))
    else if (c.kind === "orderBy") orders.push(c)
    else max = Math.min(max, c.n)
  }
  for (const o of orders) rows = rows.filter(([, f]) => getField(f, o.field) !== undefined)
  rows.sort(([, a], [, b]) => {
    for (const o of orders) {
      const r = compare(getField(a, o.field), getField(b, o.field))
      if (r) return o.dir === "desc" ? -r : r
    }
    return 0
  })
  return rows
    .slice(0, max)
    .map(([id, f]) => new QueryDocumentSnapshot(new DocumentReference(target.collectionId, id), f))
}

export async function getDocs(q: CollectionReference | Query) {
  await tick()
  return new QuerySnapshot(run(q))
}

export async function getCountFromServer(q: CollectionReference | Query) {
  await tick()
  const count = run(q).length
  return { data: () => ({ count }) }
}

// ---- batches and transactions ----

export function writeBatch() {
  const ops: (() => void)[] = []
  const batch = {
    set(ref: DocumentReference, fields: DocumentData, options?: { merge?: boolean }) {
      ops.push(() => writeSet(ref, fields, options))
      return batch
    },
    update(ref: DocumentReference, fields: DocumentData) {
      ops.push(() => writeUpdate(ref, fields))
      return batch
    },
    delete(ref: DocumentReference) {
      ops.push(() => writeDelete(ref))
      return batch
    },
    async commit() {
      await tick()
      // All or nothing: if one write fails, put every table back.
      const data = getData()
      const backup = clone(data)
      try {
        ops.forEach((op) => op())
      } catch (err) {
        for (const key of Object.keys(data)) delete data[key]
        Object.assign(data, backup)
        throw err
      }
      saveData()
    },
  }
  return batch
}

export async function runTransaction<T>(_db: unknown, fn: (tx: ReturnType<typeof transaction>) => Promise<T>) {
  const tx = transaction()
  const result = await fn(tx)
  await tx.batch.commit()
  return result
}

function transaction() {
  const batch = writeBatch()
  const tx = {
    batch,
    async get(ref: DocumentReference) {
      return new DocumentSnapshot(ref, read(ref))
    },
    set(ref: DocumentReference, fields: DocumentData, options?: { merge?: boolean }) {
      batch.set(ref, fields, options)
      return tx
    },
    update(ref: DocumentReference, fields: DocumentData) {
      batch.update(ref, fields)
      return tx
    },
    delete(ref: DocumentReference) {
      batch.delete(ref)
      return tx
    },
  }
  return tx
}
