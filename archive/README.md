# archive

Code that is no longer used, kept for reference. Nothing here is built or tested.

- `app/coming-soon`: placeholder that unfinished buttons used to redirect to. Every link to it now goes to a real page.
- `components/ui/event-form.tsx`: an early event form that no page imports. `create-event` has its own form.
- `tests/`: tests that checked nothing about the app's behaviour, such as building an object literal and
  reading its fields back, or `expect(true).toBe(true)`. Behaviour is now covered by the lib tests and
  by the emulator suites in `tests/` at the repo root.
