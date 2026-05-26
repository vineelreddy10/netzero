import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { FrappeProvider } from 'frappe-react-sdk'
import './index.css'
import './styles/global.css'
import './styles/components.css'
import router from './router'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FrappeProvider>
      <RouterProvider router={router} />
    </FrappeProvider>
  </StrictMode>,
)
