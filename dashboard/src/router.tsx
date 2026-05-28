import { createBrowserRouter } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import AppShell from './layout/AppShell'
import DataManagement from './pages/DataManagement'
import EmissionFactors from './pages/EmissionFactors'

// Lazy load Phase 2 pages (to be created in subsequent tasks)
const CompanyTree = lazy(() => import('./pages/CompanyTree'))
const CompanyDetail = lazy(() => import('./pages/CompanyDetail'))
const CompanyOverrides = lazy(() => import('./pages/CompanyOverrides'))
const Settings = lazy(() => import('./pages/Settings'))
const Administration = lazy(() => import('./pages/Administration'))

// Placeholder wrapper for lazy routes not yet implemented
const Placeholder = ({ title }: { title: string }) => (
  <div style={{ padding: 'var(--space-6)', fontSize: '14px', color: 'var(--fg-muted)' }}>
    {title} — Coming Soon
  </div>
)

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Placeholder title="Home" /> },
      { path: 'accounts', element: <Placeholder title="Landing & Accounts" /> },
      { path: 'home', element: <Placeholder title="Company Home" /> },
      { path: 'company-tree', element: <Suspense fallback={<Placeholder title="Company Tree" />}><CompanyTree /></Suspense> },
      { path: 'company-detail/:id', element: <Suspense fallback={<Placeholder title="Company Detail" />}><CompanyDetail /></Suspense> },
      { path: 'emission-factors', element: <EmissionFactors /> },
      { path: 'overrides', element: <Suspense fallback={<Placeholder title="Company Overrides" />}><CompanyOverrides /></Suspense> },
      { path: 'data', element: <DataManagement /> },
      { path: 'settings', element: <Suspense fallback={<Placeholder title="Settings" />}><Settings /></Suspense> },
      { path: 'administration', element: <Suspense fallback={<Placeholder title="Administration" />}><Administration /></Suspense> },
      // Hidden routes (still accessible but not in sidebar):
      { path: 'analytics', element: <Placeholder title="Analytics" /> },
      { path: 'reports', element: <Placeholder title="Reports" /> },
      { path: 'dashboard-view', element: <Placeholder title="Dashboard" /> },
      { path: '*', element: <Placeholder title="Page" /> },
    ]
  }
], { basename: '/dashboard' })

export default router
