import type { Config } from 'jest'
import nextJest from 'next/jest.js'

/**
 * Tests that run against the Firebase emulators (Auth + Firestore), not mocks.
 * Run with `npm run test:emulator`, which starts the emulators, runs these and stops them.
 */
const createJestConfig = nextJest({ dir: './' })

const config: Config = {
  displayName: 'emulator',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/integration', '<rootDir>/tests/rules'],
  setupFiles: ['<rootDir>/tests/support/env.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/$1' },
  // The emulators hold one shared database, so files must not run at the same time.
  maxWorkers: 1,
  testTimeout: 20000,
}

export default createJestConfig(config)
