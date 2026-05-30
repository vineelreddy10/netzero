import { useState, useEffect, useRef, useCallback } from 'react'
import { useFrappeAuth } from 'frappe-react-sdk'

interface UserInfo {
  user: string
  full_name: string
  user_image: string
}

export default function UserMenu() {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const { logout } = useFrappeAuth()
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null)

  useEffect(() => {
    const w = window as any
    if (w.user_info) {
      setUserInfo(w.user_info as UserInfo)
    }
  }, [])

  const initials = userInfo
    ? userInfo.full_name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '??'

  const handleLogout = useCallback(async () => {
    setOpen(false)
    try {
      await logout()
    } catch {
      // logout may throw if already logged out
    }
    window.location.href = '/login?redirect-to=/dashboard'
  }, [logout])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  return (
    <div className="user-menu" ref={menuRef}>
      <button className="user-menu-trigger" onClick={() => setOpen((p) => !p)}>
        <span className="user-avatar">{initials}</span>
        <span className="user-menu-chevron">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="user-menu-dropdown">
          <div className="user-menu-header">
            <span className="user-menu-name">{userInfo?.full_name ?? 'User'}</span>
            <span className="user-menu-email">{userInfo?.user ?? ''}</span>
          </div>
          <div className="user-menu-divider" />
          <button className="user-menu-item logout-item" onClick={handleLogout}>
            Logout
          </button>
        </div>
      )}
    </div>
  )
}
