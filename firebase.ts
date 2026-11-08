// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getAuth } from "firebase/auth";

// True when real project keys are set. Without them the app still builds and renders,
// but Firebase calls fail at runtime.
export const firebaseConfigured = Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);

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

let analytics: ReturnType<typeof getAnalytics> | null = null;

// Only initialize analytics in the browser
if (typeof window !== "undefined" && firebaseConfigured) {
    isSupported().then((supported) => {
        if (supported) analytics = getAnalytics(app);
    });
}

export { app, firestore, storage, analytics, auth };
