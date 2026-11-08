// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { connectFirestoreEmulator, getFirestore } from "firebase/firestore";
import { connectStorageEmulator, getStorage } from "firebase/storage";
import { connectAuthEmulator, getAuth } from "firebase/auth";

// True when real project keys are set. Without them the app still builds and renders,
// but Firebase calls fail at runtime.
export const firebaseConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);

// Local development and the emulator test suites set this to talk to `firebase emulators:start`
// instead of a real project. Ports match firebase.json.
export const usingEmulators = process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true";

const firebaseConfig = {
    // Placeholder values let `next build` prerender pages without credentials.
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "missing-api-key",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-project",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "demo-app",
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

const app = initializeApp(firebaseConfig);
const firestore = getFirestore(app);
const storage = getStorage(app);
const auth = getAuth(app);

if (usingEmulators) {
    const host = process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST || "127.0.0.1";
    connectFirestoreEmulator(firestore, host, 8080);
    connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
    connectStorageEmulator(storage, host, 9199);
}

let analytics: ReturnType<typeof getAnalytics> | null = null;

// Only initialize analytics in the browser
if (typeof window !== "undefined" && firebaseConfigured && !usingEmulators) {
    isSupported().then((supported) => {
        if (supported) analytics = getAnalytics(app);
    });
}

export { app, firestore, storage, analytics, auth };
