import { landingPathFor, validateSignUp, type SignUpInput } from './account'

jest.mock('@/firebase', () => ({ auth: {}, firestore: {} }))
jest.mock('firebase/auth', () => ({}))

const valid: SignUpInput = {
  fullName: 'Sara Khan',
  email: 'sara@khi.iba.edu.pk',
  mobileNumber: '03001234567',
  password: 'secret1',
  confirmPassword: 'secret1',
}

describe('validateSignUp', () => {
  it('accepts a complete form', () => {
    expect(validateSignUp(valid)).toBeNull()
    expect(validateSignUp({ ...valid, email: '  sara@khi.iba.edu.pk  ' })).toBeNull()
  })

  it.each([
    ['a blank name', { fullName: '   ' }, 'Enter your full name.'],
    ['an email without @', { email: 'sara.khi.iba.edu.pk' }, 'Enter a valid email address.'],
    ['an email without a domain dot', { email: 'sara@localhost' }, 'Enter a valid email address.'],
    ['an email with a space', { email: 'sa ra@khi.iba.edu.pk' }, 'Enter a valid email address.'],
    ['a 5-character password', { password: '12345', confirmPassword: '12345' }, 'Password must be at least 6 characters.'],
    ['mismatched passwords', { confirmPassword: 'secret2' }, 'Passwords do not match'],
  ])('rejects %s', (_case, change, message) => {
    expect(validateSignUp({ ...valid, ...change })).toBe(message)
  })

  it('reports the first problem only', () => {
    expect(validateSignUp({ ...valid, fullName: '', email: 'bad', password: '1' })).toBe('Enter your full name.')
  })
})

describe('landingPathFor', () => {
  it.each([
    ['admins', { privilege: 2 }, '/admin'],
    ['heads', { privilege: 1, societyId: 'robotics' }, '/societies/robotics'],
    ['heads with no society yet', { privilege: 1, societyId: null }, '/events'],
    ['students', { privilege: 0 }, '/events'],
    ['users with no profile', undefined, '/events'],
  ])('sends %s to the right page', (_who, profile, path) => {
    expect(landingPathFor(profile)).toBe(path)
  })
})
