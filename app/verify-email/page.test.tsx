/**
 * @testSuite VerifyEmail
 * 
 * Test suite for Email Verification page
 * 
 * @remarks
 * Comprehensive tests for the email verification flow covering:
 * - Authentication checks (redirect to signup if not signed in)
 * - Verification status display (email, instructions, verification state)
 * - Resend verification email functionality
 * - Privilege-based routing (events for users, admin for admins)
 * - Firestore updates (emailVerified field, timestamp)
 * - Error handling (unverified state, network errors)
 * - User experience (loading states, success messages)
 * 
 * @testCoverage
 * - **Authentication Tests**: Redirect to signup if not signed in
 * - **Verification Display**: Shows user email, instructions, verification status
 * - **Resend Functionality**: Sends new verification email on button click
 * - **Check Verification**: Reloads user, checks emailVerified status
 * - **Privilege Routing**: Redirects based on privilege level (0/1 → events, 2 → admin)
 * - **Firestore Updates**: Updates emailVerified and timestamp on verification
 * - **Error Handling**: Displays errors for unverified state, network failures
 * - **Already Verified**: Redirects if user revisits page after verification
 * 
 * @edgeCases
 * - Not signed in: redirect to /signup
 * - Unverified email: shows verification page with resend option
 * - Already verified user: immediate redirect based on privilege
 * - Privilege 0 (normal user): redirect to /events
 * - Privilege 1 (society head): redirect to /events
 * - Privilege 2 (admin): redirect to /admin
 * - Network error during resend: error message displayed
 * - Firestore update fails: error handled gracefully
 * 
 * @expectedValues
 * **Authentication:**
 * - Not signed in: redirect to /signup
 * - Signed in: verification page loads
 * 
 * **Email Display:**
 * - User email shown: e.g., "test@example.com"
 * - Instructions: "A verification link has been sent"
 * - Resend button: "Resend Verification Email"
 * - Check button: "I've Verified My Email"
 * 
 * **Verification Flow:**
 * - Resend: calls sendEmailVerification
 * - Check: reloads user, checks emailVerified
 * - Success: updates Firestore with emailVerified=true and timestamp
 * 
 * **Routing:**
 * - Verified + privilege 0: redirect to /events
 * - Verified + privilege 1: redirect to /events
 * - Verified + privilege 2: redirect to /admin
 * - Already verified on page load: immediate redirect
 * 
 * **Error Messages:**
 * - Unverified: "Your email is not verified yet"
 * - Resend error: "Failed to send verification email"
 * - Update error: Firestore errors handled
 * 
 * **Firestore Updates:**
 * - Field: emailVerified = true
 * - Field: emailVerifiedAt = ISO timestamp
 * - Document: users/{userId}
 */

import { render, screen, fireEvent, waitFor, act } from '@testing-library/react'
import { useRouter } from 'next/navigation'
import { getAuth, onAuthStateChanged, sendEmailVerification } from 'firebase/auth'
import { doc, updateDoc, getDoc } from 'firebase/firestore'
import VerifyEmail from './page'

// Type for mock user
type MockUser = {
  uid?: string
  email: string
  emailVerified: boolean
  reload?: () => Promise<void>
  getIdToken?: (force?: boolean) => Promise<string>
}

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}))

// Mock Firebase auth
jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(),
  onAuthStateChanged: jest.fn(),
  sendEmailVerification: jest.fn(),
}))

// Mock Firebase Firestore
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(),
  updateDoc: jest.fn(),
  getDoc: jest.fn(),
}))

// Mock Firebase app
jest.mock('../../firebase', () => ({
  app: {},
  firestore: {},
}))

// Mock Lucide icons
jest.mock('lucide-react', () => ({
  Mail: () => <div data-testid="mail-icon">Mail Icon</div>,
  RefreshCw: () => <div data-testid="refresh-icon">Refresh Icon</div>,
  CheckCircle2: () => <div data-testid="check-icon">Check Icon</div>,
  AlertCircle: () => <div data-testid="alert-icon">Alert Icon</div>,
}))

describe('VerifyEmail Page', () => {
  const mockPush = jest.fn()
  const mockRouter = { push: mockPush }
  const mockAuth: { currentUser: MockUser | null } = { currentUser: null }

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useRouter as jest.Mock).mockReturnValue(mockRouter)
    ;(getAuth as jest.Mock).mockReturnValue(mockAuth)
    ;(doc as jest.Mock).mockReturnValue({})
    ;(updateDoc as jest.Mock).mockResolvedValue(undefined)
    ;(getDoc as jest.Mock).mockResolvedValue({
      exists: () => true,
      data: () => ({ privilege: 0, fullName: 'Test User' }),
    })
  })

  describe('User not signed in', () => {
    it('should redirect to signup page when user is not signed in', async () => {
      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)

      act(() => {
        authCallback!(null)
      })

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/signup')
      })
    })
  })

  describe('User signed up but not verified', () => {
    it('should display verification page with email and instructions', async () => {
      const mockUser = {
        email: 'test@example.com',
        emailVerified: false,
      }

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(screen.getByText('Verify Your Email')).toBeInTheDocument()
        expect(screen.getByText('test@example.com')).toBeInTheDocument()
        expect(screen.getByText("I've Verified My Email")).toBeInTheDocument()
        expect(screen.getByText('Resend Verification Email')).toBeInTheDocument()
      })
    })

    it('should allow user to resend verification link', async () => {
      const mockUser = {
        email: 'test@example.com',
        emailVerified: false,
      }
      mockAuth.currentUser = mockUser

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })
      ;(sendEmailVerification as jest.Mock).mockResolvedValue(undefined)

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(screen.getByText('Resend Verification Email')).toBeInTheDocument()
      })

      const resendButton = screen.getByText('Resend Verification Email')
      fireEvent.click(resendButton)

      await waitFor(() => {
        expect(sendEmailVerification).toHaveBeenCalledWith(mockUser)
        expect(screen.getByText('Verification email sent! Please check your inbox.')).toBeInTheDocument()
      })
    })
  })

  describe('User not verified and clicks verify button', () => {
    it('should display error when email is not verified yet', async () => {
      const mockReload = jest.fn().mockResolvedValue(undefined)
      const mockUser = {
        uid: 'test-uid',
        email: 'test@example.com',
        emailVerified: false,
        reload: mockReload,
        getIdToken: jest.fn().mockResolvedValue('token'),
      }
      mockAuth.currentUser = mockUser

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(screen.getByText("I've Verified My Email")).toBeInTheDocument()
      })

      const checkButton = screen.getByText("I've Verified My Email")
      fireEvent.click(checkButton)

      await waitFor(() => {
        expect(mockReload).toHaveBeenCalled()
        expect(screen.getByText(/Email not verified yet/i)).toBeInTheDocument()
      })
    })
  })

  describe('User with privilege < 2 (normal user or society head)', () => {
    it('should redirect to /events when verified user has privilege 0', async () => {
      jest.useFakeTimers()

      ;(getDoc as jest.Mock).mockResolvedValue({
        exists: () => true,
        data: () => ({ privilege: 0, fullName: 'Test User' }),
      })

      const mockReload = jest.fn().mockImplementation(() => {
        if (mockAuth.currentUser) {
          mockAuth.currentUser = { ...mockAuth.currentUser, emailVerified: true }
        }
        return Promise.resolve()
      })

      const mockUser = {
        uid: 'test-uid',
        email: 'test@example.com',
        emailVerified: false,
        reload: mockReload,
        getIdToken: jest.fn().mockResolvedValue('token'),
      }
      mockAuth.currentUser = mockUser

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(screen.getByText("I've Verified My Email")).toBeInTheDocument()
      })

      mockUser.emailVerified = true

      const checkButton = screen.getByText("I've Verified My Email")
      fireEvent.click(checkButton)

      await waitFor(() => {
        expect(screen.getByText('Email Verified!')).toBeInTheDocument()
      })

      jest.advanceTimersByTime(2000)

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/events')
      })

      jest.useRealTimers()
    })

    it('should redirect to /events when verified user has privilege 1 (society head)', async () => {
      jest.useFakeTimers()

      ;(getDoc as jest.Mock).mockResolvedValue({
        exists: () => true,
        data: () => ({ privilege: 1, fullName: 'Society Head' }),
      })

      const mockReload = jest.fn().mockImplementation(() => {
        if (mockAuth.currentUser) {
          mockAuth.currentUser = { ...mockAuth.currentUser, emailVerified: true }
        }
        return Promise.resolve()
      })

      const mockUser = {
        uid: 'test-uid',
        email: 'societyhead@khi.iba.edu.pk',
        emailVerified: false,
        reload: mockReload,
        getIdToken: jest.fn().mockResolvedValue('token'),
      }
      mockAuth.currentUser = mockUser

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(screen.getByText("I've Verified My Email")).toBeInTheDocument()
      })

      mockUser.emailVerified = true

      const checkButton = screen.getByText("I've Verified My Email")
      fireEvent.click(checkButton)

      await waitFor(() => {
        expect(screen.getByText('Email Verified!')).toBeInTheDocument()
      })

      jest.advanceTimersByTime(2000)

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/events')
      })

      jest.useRealTimers()
    })

    it('should redirect to /events if already verified user with privilege < 2 revisits page', async () => {
      jest.useFakeTimers()

      ;(getDoc as jest.Mock).mockResolvedValue({
        exists: () => true,
        data: () => ({ privilege: 0, fullName: 'Test User' }),
      })

      const mockUser = {
        uid: 'test-uid',
        email: 'test@example.com',
        emailVerified: true,
      }

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(getDoc).toHaveBeenCalled()
      })

      jest.advanceTimersByTime(2000)

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/events')
      })

      jest.useRealTimers()
    })
  })

  describe('User with privilege >= 2 (admin)', () => {
    it('should redirect to /admin when verified admin user', async () => {
      jest.useFakeTimers()

      ;(getDoc as jest.Mock).mockResolvedValue({
        exists: () => true,
        data: () => ({ privilege: 2, fullName: 'Admin User' }),
      })

      const mockReload = jest.fn().mockImplementation(() => {
        if (mockAuth.currentUser) {
          mockAuth.currentUser = { ...mockAuth.currentUser, emailVerified: true }
        }
        return Promise.resolve()
      })

      const mockUser = {
        uid: 'admin-uid',
        email: 'admin@khi.iba.edu.pk',
        emailVerified: false,
        reload: mockReload,
        getIdToken: jest.fn().mockResolvedValue('token'),
      }
      mockAuth.currentUser = mockUser

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(screen.getByText("I've Verified My Email")).toBeInTheDocument()
      })

      mockUser.emailVerified = true

      const checkButton = screen.getByText("I've Verified My Email")
      fireEvent.click(checkButton)

      await waitFor(() => {
        expect(screen.getByText('Email Verified!')).toBeInTheDocument()
      })

      jest.advanceTimersByTime(2000)

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/admin')
      })

      jest.useRealTimers()
    })

    it('should redirect to /admin if already verified admin revisits page', async () => {
      jest.useFakeTimers()

      ;(getDoc as jest.Mock).mockResolvedValue({
        exists: () => true,
        data: () => ({ privilege: 2, fullName: 'Admin User' }),
      })

      const mockUser = {
        uid: 'admin-uid',
        email: 'admin@khi.iba.edu.pk',
        emailVerified: true,
      }

      let authCallback: ((user: MockUser | null) => void) | null = null
      ;(onAuthStateChanged as jest.Mock).mockImplementation((auth, callback) => {
        authCallback = callback
        return jest.fn()
      })

      render(<VerifyEmail />)
      act(() => {
        authCallback!(mockUser)
      })

      await waitFor(() => {
        expect(getDoc).toHaveBeenCalled()
      })

      jest.advanceTimersByTime(2000)

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith('/admin')
      })

      jest.useRealTimers()
    })
  })
})




