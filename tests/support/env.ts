// Runs before any test file imports firebase.ts, so the app connects to the emulators.
process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS = 'true'
process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'demo-iems'
process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'demo-key'

// Tests that expect a permission error would otherwise print a Firestore warning each time.
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('firebase/app').setLogLevel('error')
