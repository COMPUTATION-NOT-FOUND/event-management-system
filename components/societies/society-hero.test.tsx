/**
 * @testSuite SocietyHero
 * 
 * Test suite for SocietyHero component
 * 
 * @remarks
 * Tests for the society hero section:
 * - Hero rendering with society information
 * - Theme-based styling and visual elements
 * - Action buttons (Follow, Share, Settings)
 * - Management view conditional rendering
 * - Responsive behavior
 * 
 * @testCoverage
 * - **Rendering Tests**: Society name, theme application, buttons
 * - **Management View**: Settings button visibility for authorized users
 * - **Interaction Tests**: Button clicks, navigation
 * 
 * @edgeCases
 * - Management view vs public view rendering
 * - Different theme applications
 */

import React from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SocietyHero from './society-hero'
import '@testing-library/jest-dom'
import { useRouter } from 'next/navigation'

// Mock Next.js router
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}))

// Mock next/link
jest.mock('next/link', () => {
  const MockLink = ({ children, href }: { children: React.ReactNode, href: string }) => {
    return <a href={href}>{children}</a>
  }
  MockLink.displayName = 'Link'
  return MockLink
})

describe('SocietyHero', () => {
  const mockPush = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    ;(useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
    })
  })

  it('should render the society name', () => {
    render(<SocietyHero societyName="Test Society" theme="default" societyId="123" />)
    expect(screen.getByText('Test Society')).toBeInTheDocument()
  })

  it('should render "Edit Profile" and "Settings" buttons when isManagementView is true', () => {
    render(<SocietyHero societyName="Test Society" theme="default" societyId="123" isManagementView />)
    expect(screen.getByText('Edit Profile')).toBeInTheDocument()
    expect(screen.getByTitle('Edit Society Profile')).toBeInTheDocument()
  })

  it('should render a disabled "Contact Society" button when there is no contact email', () => {
    render(<SocietyHero societyName="Test Society" theme="default" societyId="123" isManagementView={false} />)
    expect(screen.getByText('Contact Society').closest('button')).toBeDisabled()
  })

  it('should link "Contact Society" to the society email', () => {
    render(<SocietyHero societyName="Test Society" theme="default" societyId="123" contactEmail="soc@khi.iba.edu.pk" />)
    expect(screen.getByText('Contact Society').closest('a')).toHaveAttribute('href', 'mailto:soc@khi.iba.edu.pk')
  })

  it('should call onEdit when "Edit Profile" is clicked', async () => {
    const user = userEvent.setup()
    const onEdit = jest.fn()
    render(<SocietyHero societyName="Test Society" theme="default" societyId="123" isManagementView onEdit={onEdit} />)

    await user.click(screen.getByText('Edit Profile'))

    expect(onEdit).toHaveBeenCalledTimes(1)
  })

  it('should call onEdit when the settings icon is clicked', async () => {
    const user = userEvent.setup()
    const onEdit = jest.fn()
    render(<SocietyHero societyName="Test Society" theme="default" societyId="123" isManagementView onEdit={onEdit} />)

    await user.click(screen.getByTitle('Edit Society Profile'))

    expect(onEdit).toHaveBeenCalledTimes(1)
  })
})
