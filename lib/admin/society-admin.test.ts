import { societyIdFromName } from './society-admin'

jest.mock('@/firebase', () => ({ firestore: {} }))

// The Firestore workflows in this file are tested against the emulator in
// tests/integration/society-admin.test.ts.
describe('societyIdFromName', () => {
  it.each([
    ['Debating Society', 'debating-society'],
    ['  Debating   Society  ', 'debating-society'],
    ['IBA Robotics & AI Club!', 'iba-robotics-ai-club'],
    ['Music-Society', 'music-society'],
    ['Club 2025', 'club-2025'],
    ['!!!', ''],
  ])('turns "%s" into "%s"', (name, id) => {
    expect(societyIdFromName(name)).toBe(id)
  })

  it('gives names that differ only in case or spacing the same id', () => {
    expect(societyIdFromName('robotics society')).toBe(societyIdFromName('Robotics  Society'))
  })
})
