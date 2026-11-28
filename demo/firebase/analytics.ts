/** Demo-mode stand-in for "firebase/analytics": analytics is off. */
export async function isSupported() {
  return false
}
export function getAnalytics() {
  return null
}
