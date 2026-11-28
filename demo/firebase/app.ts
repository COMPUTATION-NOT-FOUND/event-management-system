/** Demo-mode stand-in for "firebase/app": there is no project to connect to. */
export function initializeApp(options: Record<string, unknown> = {}) {
  return { name: "[DEFAULT]", options }
}
export function getApp() {
  return initializeApp()
}
