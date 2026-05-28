import { NavLink, Outlet } from 'react-router-dom'
import ImpersonationBanner from '../components/ImpersonationBanner'
import './AppShell.css'

export default function AppShell() {
  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">CS</div>
          <div className="sidebar-brand-text">CarbonSight</div>
        </div>
        <nav className="sidebar-nav">
          <NavLink to="/accounts" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l4-4 3 3 5-5" /><path d="M13 3h2v2" /><path d="M3 9v6h4v-4h4v4h4V9" />
            </svg>
            Landing &amp; Accounts
          </NavLink>
          <NavLink to="/home" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="3" width="6" height="6" rx="1" /><rect x="10" y="3" width="6" height="6" rx="1" /><rect x="2" y="11" width="6" height="4" rx="1" /><rect x="10" y="11" width="6" height="4" rx="1" />
            </svg>
            Company Home
          </NavLink>
          <NavLink to="/company-tree" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="1" width="7" height="6" rx="1"/><rect x="10" y="1" width="7" height="6" rx="1"/><rect x="1" y="10" width="7" height="7" rx="1"/><rect x="10" y="10" width="7" height="7" rx="1"/>
            </svg>
            Company Tree
          </NavLink>
          <NavLink to="/company-detail/current" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <rect x="1" y="3" width="16" height="12" rx="2"/><line x1="1" y1="8" x2="17" y2="8"/>
            </svg>
            Company Detail
          </NavLink>
          <NavLink to="/emission-factors" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="9" cy="4" rx="7" ry="2.5"/><path d="M2 4v3c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5V4"/><path d="M2 7v3c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5V7"/><path d="M2 10v3c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5v-3"/>
            </svg>
            Emission Factors
          </NavLink>
          <NavLink to="/overrides" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H4a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2V4a2 2 0 00-2-2z"/><path d="M6 6l6 6"/><path d="M12 6l-6 6"/>
            </svg>
            Company Overrides
          </NavLink>
          <NavLink to="/data" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <ellipse cx="9" cy="4" rx="7" ry="2.5" /><path d="M2 4v3c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5V4" /><path d="M2 7v3c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5V7" /><path d="M2 10v3c0 1.38 3.13 2.5 7 2.5s7-1.12 7-2.5v-3" />
            </svg>
            Data Management
          </NavLink>
        </nav>
        <div className="sidebar-footer">
          <NavLink to="/settings" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="9" r="2.5" /><path d="M9 1.5v2" /><path d="M9 14.5v2" /><path d="M1.5 9h2" /><path d="M14.5 9h2" /><path d="M3.7 3.7l1.4 1.4" /><path d="M12.9 12.9l1.4 1.4" /><path d="M3.7 14.3l1.4-1.4" /><path d="M12.9 5.1l1.4-1.4" />
            </svg>
            Settings
          </NavLink>
        </div>
      </aside>
      <div className="content-column">
        <ImpersonationBanner />
        <header className="app-header">
          <div className="header-left">
            <div className="header-breadcrumb">CarbonSight / <span>Dashboard</span></div>
          </div>
          <div className="header-right">
            <div className="header-avatar">AM</div>
          </div>
        </header>
        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
