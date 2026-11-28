/**
 * Demo-mode stand-in for "firebase/storage". Uploaded images are shrunk and kept as data URLs
 * in localStorage, so they survive a reload without any server.
 */
import { getFile, putFile } from "../store"

export interface StorageReference {
  fullPath: string
  name: string
}

export function getStorage() {
  return { type: "storage" }
}
export function connectStorageEmulator() {}

export function ref(_storage: unknown, path = ""): StorageReference {
  return { fullPath: path, name: path.split("/").pop() ?? path }
}

const MAX_SIDE = 1280

/** Scales an image down to MAX_SIDE and re-encodes it as JPEG; other files are stored as they are. */
async function toDataUrl(file: Blob): Promise<string> {
  const original = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
  if (!file.type.startsWith("image/") || file.type === "image/gif" || file.type === "image/svg+xml") return original
  try {
    const img = new Image()
    img.src = original
    await img.decode()
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL("image/jpeg", 0.82)
  } catch {
    return original
  }
}

export async function uploadBytes(target: StorageReference, file: Blob) {
  putFile(target.fullPath, await toDataUrl(file))
  return { ref: target, metadata: { fullPath: target.fullPath, size: file.size, contentType: file.type } }
}

export async function getDownloadURL(target: StorageReference) {
  const url = getFile(target.fullPath)
  if (!url) throw Object.assign(new Error(`No file at ${target.fullPath}`), { code: "storage/object-not-found" })
  return url
}
