/**
 * Sign-up and email verification against the Auth + Firestore emulators.
 */
import { auth } from '@/firebase'
import { signUp, syncEmailVerified } from '@/lib/auth/account'
import { clickVerificationLink, closeEmulators, read, resetEmulators, sentEmails } from '../support/emulator'

const form = {
  fullName: '  Sara Khan ',
  email: 'Sara.Khan@khi.iba.edu.pk',
  mobileNumber: ' 0300 1234567 ',
  password: 'secret-pass-123',
  confirmPassword: 'secret-pass-123',
}

beforeEach(resetEmulators)
afterAll(closeEmulators)

describe('signing up', () => {
  it('creates a student profile and sends a verification email', async () => {
    const user = await signUp(form)

    expect(user.displayName).toBe('Sara Khan')
    expect(await read(`users/${user.uid}`)).toMatchObject({
      fullName: 'Sara Khan',
      email: 'sara.khan@khi.iba.edu.pk',
      mobileNumber: '0300 1234567',
      privilege: 0,
      emailVerified: false,
    })
    expect(await sentEmails()).toContainEqual(
      expect.objectContaining({ email: 'sara.khan@khi.iba.edu.pk', requestType: 'VERIFY_EMAIL' }),
    )
  })

  it('refuses an email that already has an account', async () => {
    await signUp(form)
    await expect(signUp(form)).rejects.toMatchObject({ code: 'auth/email-already-in-use' })
  })

  it('creates nothing when the form is invalid', async () => {
    const email = 'typo@khi.iba.edu.pk'
    await expect(signUp({ ...form, email, confirmPassword: 'different' })).rejects.toThrow('Passwords do not match')
    expect(auth.currentUser).toBeNull()
    // The emulator keeps old emails across resets, so look only for this address.
    expect((await sentEmails()).filter((m) => m.email === email)).toEqual([])
  })
})

describe('verifying the email', () => {
  it('reports not verified until the link is clicked', async () => {
    const user = await signUp(form)
    expect(await syncEmailVerified(user)).toBeNull()
    expect((await read(`users/${user.uid}`))?.emailVerified).toBe(false)
  })

  it('marks the profile verified after the link is clicked', async () => {
    const user = await signUp(form)
    await clickVerificationLink('sara.khan@khi.iba.edu.pk')

    const profile = await syncEmailVerified(user)

    expect(profile).toMatchObject({ privilege: 0, emailVerified: true })
    expect((await read(`users/${user.uid}`))?.emailVerified).toBe(true)
  })
})
