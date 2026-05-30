import { createBrowserRouter } from 'react-router-dom'
import AppShell from './layout/AppShell'
import DataManagement from './pages/DataManagement'
import EmissionFactors from './pages/EmissionFactors'
import Accounts from './pages/Accounts'
import Permissions from './pages/Permissions'

const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <div>Home — Select a page</div> },
      { path: 'data', element: <DataManagement /> },
      { path: 'emission-factors', element: <EmissionFactors /> },
      { path: 'accounts', element: <Accounts /> },
      { path: 'permissions', element: <Permissions /> },
      { path: 'home', element: <div>Company Home — Coming Soon</div> },
      { path: 'analytics', element: <div>Analytics — Coming Soon</div> },
      { path: 'reports', element: <div>Reports — Coming Soon</div> },
      { path: 'dashboard-view', element: <div>Dashboard — Coming Soon</div> },
      { path: '*', element: <div>Coming Soon</div> },
    ]
  }
], { basename: '/dashboard' })

export default router