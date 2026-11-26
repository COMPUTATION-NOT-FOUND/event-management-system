# Event Management System (EMS)

A web platform where university societies publish events and students find, save and register
for them. Built for IBA Karachi societies.

**Live demo:** _coming soon_ · Try it with `student@demo.test` (see [Deploying](docs/DEPLOY.md#5-add-demo-data-and-the-first-admin))

## What it does

**Students**
- Browse events on a calendar, filtered by society and type, or search by keyword.
- **Register** for an event in one click. Registration closes after the deadline or when the event ends.
- Save events to a **wishlist** with the heart button.
- **Add to calendar**: download an `.ics` file (Apple, Outlook, any calendar app) or open it in Google Calendar.
- A **profile** with three lists: *Registered* (upcoming), *Wishlist* and *Attended* (past events they registered for).

**Society heads**
- Create and edit their society's events, including sub-events, galleries and venue details.
- Draft events stay hidden until published.
- See views, registrations and wishlist counts per event.

**Admins**
- Create societies and assign heads (CEO, CFO, COO) from verified accounts.
- Dashboard totals for users, events, societies and event views.

Not built yet: notifications, interest-based recommendations, feedback and Q&A.

## Tech stack

- **Next.js 16** (App Router), React 19, TypeScript, Tailwind CSS, Lucide icons
- **Firebase**: Authentication (email/password with verification), Firestore, Storage
- **Security rules** enforce roles (student, society head, admin). Students can only change their
  own records, and counters can only move by one in step with a real wishlist or registration change.
- **Tests**: Jest unit tests, plus integration and security-rule tests against the Firebase emulators
- Hosted on **Vercel**

## Run it locally

You need Node.js 20 or newer and Java 11+ (for the Firebase emulators).

```bash
npm install
npm install -g firebase-tools

npm run emulators                    # terminal 1: local Auth + Firestore + Storage
npm run seed:demo -- --emulator      # terminal 2: demo societies, events and logins
```

Create `.env.local`:

```
NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-iems
```

Then run `npm run dev` and open <http://localhost:3000>. Sign in as `admin@demo.test`,
`head@demo.test` or `student@demo.test` with password `demo1234`.

To use a real Firebase project instead, see **[docs/DEPLOY.md](docs/DEPLOY.md)**.

## Tests

```bash
npm test                # unit tests
npm run test:emulator   # integration + security-rule tests (starts the emulators itself)
```

Both run on every pull request (`.github/workflows/pr-tests.yml`).

## Deploying

[docs/DEPLOY.md](docs/DEPLOY.md) walks through creating the Firebase project, deploying the
security rules, setting the Vercel environment variables, and adding demo data.

## Documentation

API docs are generated from JSDoc comments:

```bash
npm run docs        # writes markdown into docs/
npm run docs:dev    # serves the docs site locally
```

The data model is described in [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md). Writing guidelines are in
[docs/guide/documentation-standards.md](docs/guide/documentation-standards.md).

## Credits

Originally built by **Hamna Sajid**, **Syed Taha** and **Adeena Arif**
([Hamna-Sajid/event-management-system](https://github.com/Hamna-Sajid/event-management-system)).
This fork finished registration, wishlists, participation history, calendar export and admin
stats, added the emulator test suite, and made it deployable.

Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
