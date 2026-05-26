import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AppShell from '../layout/AppShell'

const renderWithRouter = (initialEntry: string) => {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppShell />
    </MemoryRouter>
  )
}

describe('Router', () => {
  it('renders AppShell with sidebar navigation', () => {
    const { container } = renderWithRouter('/data')
    expect(container.querySelector('.app-shell')).toBeTruthy()
    expect(container.querySelector('.app-sidebar')).toBeTruthy()
  })

  it('renders sidebar nav links', () => {
    const { container } = renderWithRouter('/data')
    const navLinks = container.querySelectorAll('.sidebar-link')
    expect(navLinks.length).toBeGreaterThan(0)
  })

  it('marks data link as active on /data route', () => {
    const { container } = renderWithRouter('/data')
    const activeLink = container.querySelector('.sidebar-link.active')
    expect(activeLink).toBeTruthy()
  })

  it('renders header with breadcrumb', () => {
    const { container } = renderWithRouter('/data')
    expect(container.querySelector('.app-header')).toBeTruthy()
    expect(container.querySelector('.header-breadcrumb')).toBeTruthy()
  })

  it('renders main content area with Outlet', () => {
    const { container } = renderWithRouter('/data')
    expect(container.querySelector('.app-main')).toBeTruthy()
  })

  it('renders avatar in header', () => {
    const { container } = renderWithRouter('/data')
    expect(container.querySelector('.header-avatar')).toBeTruthy()
  })
})