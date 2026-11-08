/**
 * The admin workflows in lib/admin/society-admin.ts, run against the emulators with the
 * real security rules, signed in as an admin.
 */
import {
  AdminError,
  assignSocietyHead,
  createSociety,
  removeSocietyHead,
  type AdminSociety,
} from '@/lib/admin/society-admin'
import { closeEmulators, createAccount, read, resetEmulators, seed, signInAs } from '../support/emulator'

const ADMIN = 'admin@khi.iba.edu.pk'
const VACANT = { CEO: null, CFO: null, COO: null }

async function expectAdminError(promise: Promise<unknown>, code: AdminError['code']) {
  await expect(promise).rejects.toMatchObject({ name: 'AdminError', code })
}

beforeEach(async () => {
  await resetEmulators()
  await createAccount(ADMIN, { privilege: 2 })
})
afterAll(closeEmulators)

describe('creating a society', () => {
  beforeEach(() => signInAs(ADMIN))

  it('stores it with three vacant head roles', async () => {
    const society = await createSociety('  Robotics Society ', ADMIN)

    expect(society).toMatchObject({ id: 'robotics-society', name: 'Robotics Society', heads: VACANT })
    expect(await read('societies/robotics-society')).toMatchObject({
      name: 'Robotics Society',
      heads: VACANT,
      maxHeads: 3,
      events: [],
      createdBy: ADMIN,
    })
  })

  it('refuses a name that maps to an existing society', async () => {
    await createSociety('Robotics Society', ADMIN)
    await expectAdminError(createSociety('robotics   society!', ADMIN), 'society-exists')
  })

  it('refuses a blank name', async () => {
    await expectAdminError(createSociety('  !! ', ADMIN), 'empty-name')
  })

  it('is blocked by the rules for non-admins', async () => {
    await createAccount('student@khi.iba.edu.pk')
    await signInAs('student@khi.iba.edu.pk')
    await expect(createSociety('Chess Club', 'student@khi.iba.edu.pk')).rejects.toMatchObject({
      code: 'permission-denied',
    })
  })
})

describe('assigning and removing heads', () => {
  let society: AdminSociety

  beforeEach(async () => {
    await signInAs(ADMIN)
    society = await createSociety('Robotics Society', ADMIN)
  })

  it('makes a verified IBA student the head and updates both documents', async () => {
    const uid = await createAccount('sara@khi.iba.edu.pk', { fullName: 'Sara Khan' })

    const result = await assignSocietyHead(society, ' SARA@khi.iba.edu.pk ', 'CFO')

    expect(result).toEqual({
      heads: { CEO: null, CFO: uid, COO: null },
      userId: uid,
      name: 'Sara Khan',
      email: 'sara@khi.iba.edu.pk',
    })
    expect(await read(`users/${uid}`)).toMatchObject({ privilege: 1, societyRole: 'CFO', societyId: 'robotics-society' })
    expect((await read('societies/robotics-society'))?.heads).toEqual({ CEO: null, CFO: uid, COO: null })
  })

  it('turns a removed head back into a student', async () => {
    const uid = await createAccount('sara@khi.iba.edu.pk')
    const { heads } = await assignSocietyHead(society, 'sara@khi.iba.edu.pk', 'CEO')

    expect(await removeSocietyHead({ ...society, heads }, 'CEO')).toEqual(VACANT)
    expect(await read(`users/${uid}`)).toMatchObject({ privilege: 0, societyRole: null, societyId: null })
    expect((await read('societies/robotics-society'))?.heads).toEqual(VACANT)
  })

  it('refuses emails outside IBA Karachi', async () => {
    await createAccount('sara@gmail.com')
    await expectAdminError(assignSocietyHead(society, 'sara@gmail.com', 'CEO'), 'bad-domain')
  })

  it('refuses emails with no account', async () => {
    await expectAdminError(assignSocietyHead(society, 'nobody@khi.iba.edu.pk', 'CEO'), 'user-not-found')
  })

  it('refuses users who have not verified their email', async () => {
    const uid = await createAccount('new@khi.iba.edu.pk', { emailVerified: false })
    await expectAdminError(assignSocietyHead(society, 'new@khi.iba.edu.pk', 'CEO'), 'not-verified')
    expect((await read(`users/${uid}`))?.privilege).toBe(0)
  })

  it('refuses a role that is already filled', async () => {
    await createAccount('sara@khi.iba.edu.pk')
    await createAccount('ali@khi.iba.edu.pk')
    const { heads } = await assignSocietyHead(society, 'sara@khi.iba.edu.pk', 'CEO')
    await expectAdminError(assignSocietyHead({ ...society, heads }, 'ali@khi.iba.edu.pk', 'CEO'), 'role-taken')
  })

  it('refuses giving the same person a second role in the society', async () => {
    await createAccount('sara@khi.iba.edu.pk')
    const { heads } = await assignSocietyHead(society, 'sara@khi.iba.edu.pk', 'CEO')
    await expectAdminError(assignSocietyHead({ ...society, heads }, 'sara@khi.iba.edu.pk', 'COO'), 'already-head')
  })

  it('refuses someone who already heads another society', async () => {
    const uid = await createAccount('sara@khi.iba.edu.pk', { privilege: 1, societyId: 'debating', societyRole: 'COO' })
    await seed({ 'societies/debating': { name: 'Debating', heads: { CEO: null, CFO: null, COO: uid }, maxHeads: 3 } })

    await expectAdminError(assignSocietyHead(society, 'sara@khi.iba.edu.pk', 'CEO'), 'head-elsewhere')
    expect((await read(`users/${uid}`))?.societyId).toBe('debating')
  })

  it('refuses removing a vacant role', async () => {
    await expectAdminError(removeSocietyHead(society, 'CEO'), 'no-head')
  })
})
