import path from "node:path";
import type { NextConfig } from "next";

// Demo mode is the default: the app runs entirely in the browser on seed data from demo/,
// with one-click logins and no Firebase project. Set NEXT_PUBLIC_DEMO_MODE=0 to use real
// Firebase (or the emulators) through the keys in .env.local.
const demoMode = process.env.NEXT_PUBLIC_DEMO_MODE !== "0";

const demoModules = ["app", "auth", "firestore", "storage", "analytics"];
const relativeAliases = Object.fromEntries(
  demoModules.map((m) => [`firebase/${m}`, `./demo/firebase/${m}.ts`]),
);
const absoluteAliases = Object.fromEntries(
  demoModules.map((m) => [`firebase/${m}$`, path.join(__dirname, "demo", "firebase", `${m}.ts`)]),
);

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_DEMO_MODE: demoMode ? "1" : "0" },
  turbopack: demoMode ? { resolveAlias: relativeAliases } : {},
  webpack: (config) => {
    if (demoMode) {
      config.resolve.alias = { ...config.resolve.alias, ...absoluteAliases };
    }
    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'firebasestorage.googleapis.com',
        port: '',
        pathname: '/v0/b/**',
      },
    ],
  },
};

export default nextConfig;
