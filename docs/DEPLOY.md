# Deploying your own copy

The app is a Next.js site on **Vercel** that talks to a **Firebase** project (sign-in, database
and file uploads). Both have free tiers that are enough for this. It takes about 20 minutes.

You only need this guide for a real deployment. By default the app builds in **demo mode**: it runs
on sample data in the visitor's browser and needs no Firebase project (see the README). Importing
the repository into Vercel with no environment variables gives you that demo.

## 1. Create the Firebase project

1. Go to <https://console.firebase.google.com> and click **Create a project**. Any name works.
   Google Analytics is optional.
2. **Authentication**: open *Build > Authentication > Get started*. Under *Sign-in method*,
   turn on **Email/Password**.
3. **Firestore**: open *Build > Firestore Database > Create database*. Pick a location close to
   your users (for Pakistan, `asia-south1` (Mumbai)) and start in **production mode**. The rules
   come from this repo in step 3.
4. **Storage** (event cover images): open *Build > Storage > Get started*. Since late 2024 this
   needs the pay-as-you-go **Blaze** plan, which has a free allowance. Without Storage the app
   still works; image uploads just fail.
5. **Web app config**: open *Project settings* (the gear icon) *> Your apps*, click the web
   icon `</>` and register an app. Firebase shows a `firebaseConfig` block; keep that tab open
   for step 4.

## 2. Allow your Vercel domain to sign in

Open *Authentication > Settings > Authorized domains*, click **Add domain**, and add your Vercel
domain (for example `your-app.vercel.app`). Without it, sign-in fails on the live site.
`localhost` is already on the list.

## 3. Deploy the security rules

The database is locked down by `firestore.rules` and `storage.rules`. Deploy them from your
computer:

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules,storage --project <your-project-id>
```

Leave out `,storage` if you skipped Storage.

## 4. Deploy the site on Vercel

1. Go to <https://vercel.com/new> and import this GitHub repository.
2. Under **Environment Variables**, add these values from the `firebaseConfig` block in step 1.5:

   | Variable | `firebaseConfig` field |
   | --- | --- |
   | `NEXT_PUBLIC_DEMO_MODE` | set to `0` (turns off the in-browser demo) |
   | `NEXT_PUBLIC_FIREBASE_API_KEY` | `apiKey` |
   | `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | `authDomain` |
   | `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | `projectId` |
   | `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | `storageBucket` |
   | `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
   | `NEXT_PUBLIC_FIREBASE_APP_ID` | `appId` |
   | `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | `measurementId` (only if you enabled Analytics) |

   These keys are meant to be public. The security rules, not the keys, protect the data.
3. Click **Deploy**.
4. Optional: to deploy only from the `release` branch, open *Settings > Git* in Vercel and set
   **Production Branch** to `release`.

## 5. Add demo data and the first admin

A new project is empty and has no admin. The seed script creates three demo societies, events
and three logins: `admin@demo.test`, `head@demo.test` and `student@demo.test`.

1. In Firebase, open *Project settings > Service accounts* and click **Generate new private
   key**. This downloads a JSON key file. **Never commit it**: it gives full access to the project.
2. Run:

   ```bash
   # macOS / Linux
   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json
   # Windows PowerShell
   $env:GOOGLE_APPLICATION_CREDENTIALS = "C:\path\to\key.json"

   DEMO_PASSWORD=choose-a-password npm run seed:demo -- --project <your-project-id>
   ```

   On PowerShell, set `$env:DEMO_PASSWORD = "..."` first instead of the prefix.

The demo admin can make other users society heads from the **Admin** page. To make your own
account an admin instead, sign up on the site, then in *Firestore > users > (your uid)* set
`privilege` to `2`.

> If you share the demo logins publicly, anyone can use them, and the admin login can delete
> data. For a public demo, share only `student@demo.test` and `head@demo.test`, and run the seed
> script again to restore the data.

## Running locally without a Firebase project

`npm run dev` alone starts the in-browser demo. To exercise the real Firebase code, the emulators run the whole backend on your machine:

```bash
npm run emulators                       # terminal 1: Auth, Firestore, Storage, UI at :4000
npm run seed:demo -- --emulator         # terminal 2: demo data
# .env.local:  NEXT_PUBLIC_DEMO_MODE=0
#              NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true
#              NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-iems
npm run dev                             # http://localhost:3000
```

Emulator data is wiped when the emulators stop. Run the seed script again after restarting them.
