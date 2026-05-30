import { NavLink, Outlet } from 'react-router-dom'
import UserMenu from '../components/UserMenu'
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
          <div className="sidebar-section-label">Main</div>
          <NavLink to="/accounts" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Landing &amp; Accounts
          </NavLink>
          <NavLink to="/home" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Company Home
          </NavLink>
          <NavLink to="/data" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Data Management
          </NavLink>
          <NavLink to="/permissions" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Permissions
          </NavLink>
          <NavLink to="/emission-factors" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Emission Factors
          </NavLink>
          <NavLink to="/analytics" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Analytics
          </NavLink>
          <NavLink to="/reports" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Reports
          </NavLink>
          <NavLink to="/dashboard-view" className={({ isActive }) => isActive ? 'sidebar-link active' : 'sidebar-link'}>
            Dashboard
          </NavLink>
        </nav>
      </aside>
      <header className="app-header">
        <div className="header-left">
          <div className="header-breadcrumb">CarbonSight / Data Management</div>
        </div>
        <div className="header-right">
          <UserMenu />
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  )
}