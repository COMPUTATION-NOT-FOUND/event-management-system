/**
 * Admin dashboard page.
 *
 * These tests check what the page does: who may see it, and what happens on screen when the
 * admin creates a society, assigns a head or removes one. The rules behind those actions
 * (duplicate names, email domain, verified email, one society per head) live in
 * lib/admin/society-admin.ts and are tested against the Firestore emulator in
 * tests/integration/society-admin.test.ts, so here the lib is mocked.
 */

import { render, screen, fireEvent, act, within } from '@testing-library/react'
import { useRouter } from 'next/navigation'
import { onAuthStateChanged } from 'firebase/auth'
import { getDoc, getDocs } from 'firebase/firestore'
import { showToast } from '@/components/ui/toast'
import { AdminError, assignSocietyHead, createSociety, removeSocietyHead } from '@/lib/admin/society-admin'
import AdminDashboard from './page'

jest.mock('next/navigation', () => ({ useRouter: jest.fn() }))
jest.mock('firebase/auth', () => ({ getAuth: jest.fn(() => ({})), onAuthStateChanged: jest.fn() }))
jest.mock('firebase/firestore', () => ({
  doc: jest.fn((_db: unknown, col: string, id: string) => ({ col, id })),
  getDoc: jest.fn(),
  collection: jest.fn(),
  getDocs: jest.fn(),
}))
jest.mock('../../firebase', () => ({ app: {}, firestore: {} }))
jest.mock('@/components/ui/toast', () => ({
  ToastContainer: () => <div data-testid="toast-container" />,
  showToast: jest.fn(),
}))
jest.mock('@/components/profile-menu', () => ({ ProfileMenu: () => <div /> }))
// The real Select is a custom dropdown; a native <select> keeps the role choice easy to drive.
jest.mock('@/components/ui/select', () => ({
  Select: ({ value, onChange, options }: {
    value: string
    onChange: (value: string) => void
    options: Array<{ value: string; label: string; disabled?: boolean }>
  }) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Role">
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
      ))}
    </select>
  ),
}))
jest.mock('@/lib/admin/society-admin', () => ({
  ...jest.requireActual('@/lib/admin/society-admin'),
  createSociety: jest.fn(),
  assignSocietyHead: jest.fn(),
  removeSocietyHead: jest.fn(),
}))

const push = jest.fn()
const ADMIN = { uid: 'admin-1', email: 'admin@khi.iba.edu.pk' }
const EMPTY_HEADS = { CEO: null, CFO: null, COO: null }

type Profile = { privilege: number; societyId?: string; fullName?: string; email?: string }
type SeedSociety = { id: string; name: string; heads?: Record<string, string | null> }

/**
 * Renders the page signed in as `user` (null = signed out) whose profile is `profile`.
 * `societies` are what Firestore returns; `people` are other profiles, used for head names.
 */
async function renderAs(
  user: { uid: string; email: string } | null,
  profile: Profile,
  societies: SeedSociety[] = [],
  people: Record<string, Profile> = {},
) {
  ;(getDoc as jest.Mock).mockImplementation(async (ref: { id: string }) => {
    const data = ref.id === user?.uid ? profile : people[ref.id]
    return { exists: () => !!data, data: () => data }
  })
  ;(getDocs as jest.Mock).mockResolvedValue({
    size: societies.length,
    forEach: (cb: (d: unknown) => void) =>
      societies.forEach((s) =>
        cb({
          id: s.id,
          data: () => ({ name: s.name, dateCreated: '2025-01-01', heads: s.heads ?? EMPTY_HEADS, maxHeads: 3 }),
        }),
      ),
  })
  let onUser: (u: unknown) => Promise<void> = async () => {}
  ;(onAuthStateChanged as jest.Mock).mockImplementation((_auth: unknown, cb: typeof onUser) => {
    onUser = cb
    return jest.fn()
  })
  render(<AdminDashboard />)
  await act(async () => {
    await onUser(user)
  })
}

async function openManageHeads() {
  fireEvent.click(screen.getByText('Manage Heads'))
  await screen.findByPlaceholderText('student@khi.iba.edu.pk')
}

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element)
  })
}

beforeEach(() => {
  jest.clearAllMocks()
  ;(useRouter as jest.Mock).mockReturnValue({ push })
})

describe('who can open the dashboard', () => {
  it('sends signed-out visitors to sign in', async () => {
    await renderAs(null, { privilege: 0 })
    expect(push).toHaveBeenCalledWith('/signin')
  })

  it('sends students to the events page', async () => {
    await renderAs({ uid: 'u1', email: 's@khi.iba.edu.pk' }, { privilege: 0 })
    expect(push).toHaveBeenCalledWith('/events')
    expect(screen.queryByText('IEMS Admin Dashboard')).not.toBeInTheDocument()
  })

  it('sends society heads to their own society', async () => {
    await renderAs({ uid: 'u2', email: 'h@khi.iba.edu.pk' }, { privilege: 1, societyId: 'robotics' })
    expect(push).toHaveBeenCalledWith('/societies/robotics')
  })

  it('shows admins every society', async () => {
    await renderAs(ADMIN, { privilege: 2 }, [
      { id: 'robotics', name: 'Robotics Society' },
      { id: 'debating', name: 'Debating Society' },
    ])
    expect(screen.getByText('IEMS Admin Dashboard')).toBeInTheDocument()
    expect(screen.getByText('Robotics Society')).toBeInTheDocument()
    expect(screen.getByText('Debating Society')).toBeInTheDocument()
  })
})

describe('creating a society', () => {
  async function submit(name: string) {
    fireEvent.click(screen.getByText('Add New Society'))
    fireEvent.change(await screen.findByPlaceholderText('Society Name'), { target: { value: name } })
    await click(screen.getByText('Create'))
  }

  it('adds the new society to the list and records who created it', async () => {
    await renderAs(ADMIN, { privilege: 2 })
    ;(createSociety as jest.Mock).mockResolvedValue({
      id: 'robotics-society', name: 'Robotics Society', dateCreated: '2025-01-01', heads: EMPTY_HEADS, maxHeads: 3,
    })

    await submit('Robotics Society')

    expect(createSociety).toHaveBeenCalledWith('Robotics Society', ADMIN.email)
    expect(screen.getByText('Robotics Society')).toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Society Name')).not.toBeInTheDocument()
  })

  it('keeps the form open and shows why when the name is taken', async () => {
    await renderAs(ADMIN, { privilege: 2 })
    ;(createSociety as jest.Mock).mockRejectedValue(new AdminError('society-exists', 'Name already used.'))

    await submit('Robotics Society')

    expect(showToast).toHaveBeenCalledWith('Name already used.', 'error')
    expect(screen.getByPlaceholderText('Society Name')).toHaveValue('Robotics Society')
  })

  it('shows a generic message when something unexpected fails', async () => {
    await renderAs(ADMIN, { privilege: 2 })
    jest.spyOn(console, 'error').mockImplementation(() => {})
    ;(createSociety as jest.Mock).mockRejectedValue(new Error('network down'))

    await submit('Robotics Society')

    expect(showToast).toHaveBeenCalledWith('Failed to create society. Please try again.', 'error')
  })
})

describe('managing heads', () => {
  const society = { id: 'robotics', name: 'Robotics Society' }

  it('assigns a head and shows them under Current Heads', async () => {
    await renderAs(ADMIN, { privilege: 2 }, [society])
    await openManageHeads()
    ;(assignSocietyHead as jest.Mock).mockResolvedValue({
      heads: { CEO: 'u9', CFO: null, COO: null }, userId: 'u9', name: 'Sara Khan', email: 'sara@khi.iba.edu.pk',
    })

    fireEvent.change(screen.getByPlaceholderText('student@khi.iba.edu.pk'), {
      target: { value: 'sara@khi.iba.edu.pk' },
    })
    await click(screen.getByText('Invite'))

    expect(assignSocietyHead).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'robotics', heads: EMPTY_HEADS }),
      'sara@khi.iba.edu.pk',
      'CEO',
    )
    expect(screen.getByText('Sara Khan')).toBeInTheDocument()
    expect(screen.getByText('sara@khi.iba.edu.pk')).toBeInTheDocument()
    expect(screen.getByPlaceholderText('student@khi.iba.edu.pk')).toHaveValue('')
  })

  it('passes the chosen role and shows the reason when assignment is refused', async () => {
    await renderAs(ADMIN, { privilege: 2 }, [society])
    await openManageHeads()
    ;(assignSocietyHead as jest.Mock).mockRejectedValue(new AdminError('not-verified', 'Not verified yet.'))

    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'CFO' } })
    fireEvent.change(screen.getByPlaceholderText('student@khi.iba.edu.pk'), {
      target: { value: 'new@khi.iba.edu.pk' },
    })
    await click(screen.getByText('Invite'))

    expect(assignSocietyHead).toHaveBeenCalledWith(expect.anything(), 'new@khi.iba.edu.pk', 'CFO')
    expect(showToast).toHaveBeenCalledWith('Not verified yet.', 'error')
    // The email stays so the admin can fix it.
    expect(screen.getByPlaceholderText('student@khi.iba.edu.pk')).toHaveValue('new@khi.iba.edu.pk')
  })

  it('removes a head from the list', async () => {
    await renderAs(
      ADMIN,
      { privilege: 2 },
      [{ ...society, heads: { CEO: 'u9', CFO: null, COO: null } }],
      { u9: { privilege: 1, fullName: 'Sara Khan', email: 'sara@khi.iba.edu.pk' } },
    )
    await openManageHeads()
    const currentHeads = screen.getByText('Current Heads').parentElement!
    expect(await within(currentHeads).findByText('Sara Khan')).toBeInTheDocument()
    ;(removeSocietyHead as jest.Mock).mockResolvedValue(EMPTY_HEADS)

    await click(screen.getByLabelText('Remove CEO'))

    expect(removeSocietyHead).toHaveBeenCalledWith(expect.objectContaining({ id: 'robotics' }), 'CEO')
    expect(within(currentHeads).queryByText('Sara Khan')).not.toBeInTheDocument()
    expect(within(currentHeads).getByText('No heads assigned yet.')).toBeInTheDocument()
  })
})
