import { useState, useMemo } from 'react'
import { useFrappeGetCall, useFrappePostCall } from 'frappe-react-sdk'
import MultiSelect from '../components/MultiSelect'
import './Permissions.css'

interface PermissionUser {
  name: string
  full_name: string
  email: string
  role: string
  companies: string[]
  enabled: number
}

interface PermissionsResponse {
  users: PermissionUser[]
  total: number
}

const ROLE_OPTIONS = [
  'NetZero Superadmin',
  'Company Admin',
  'Company User',
  'Viewer',
] as const

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((w) => w[0])
    .filter(Boolean)
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export default function Permissions() {
  const [search, setSearch] = useState('')
  const [showAdd, setShowAdd] = useState(false)
  const [editUser, setEditUser] = useState<PermissionUser | null>(null)

  const { data: listRes, mutate: refreshList, isLoading } = useFrappeGetCall<{ message: PermissionsResponse }>(
    'netzero.api.endpoints.get_permissions_users',
    undefined,
    'permissions_users',
  )

  const { data: companiesRes } = useFrappeGetCall<{ message: { companies: { name: string; company_name: string }[] } }>(
    'netzero.api.endpoints.get_company_list',
    undefined,
    'company_list',
  )

  const { call: createUser, loading: creating } = useFrappePostCall('netzero.api.endpoints.create_user_with_permissions')
  const { call: updateRole, loading: updating } = useFrappePostCall('netzero.api.endpoints.update_user_role')
  const { call: removeUser, loading: deleting } = useFrappePostCall('netzero.api.endpoints.remove_user')

  const users = listRes?.message?.users ?? []
  const companies = companiesRes?.message?.companies ?? []

  const searchLower = search.toLowerCase().trim()

  const filteredUsers = useMemo(() => {
    if (!searchLower) return users
    return users.filter(
      (u) =>
        (u.full_name ?? '').toLowerCase().includes(searchLower) ||
        (u.email ?? '').toLowerCase().includes(searchLower) ||
        (u.role ?? '').toLowerCase().includes(searchLower) ||
        (u.full_name ?? u.name ?? '').toLowerCase().includes(searchLower),
    )
  }, [users, searchLower])

  const superadmins = users.filter((u) => u.role === 'NetZero Superadmin').length
  const companyAdmins = users.filter((u) => u.role === 'Company Admin').length

  const handleRoleChange = async (user: PermissionUser, newRole: string) => {
    try {
      await updateRole({ user: user.name, role: newRole, companies: (user.companies || []).join(",") })
      refreshList()
    } catch {
    }
  }

  const handleDelete = async (user: PermissionUser) => {
    if (!window.confirm(`Remove user "${user.full_name || user.email}"? This action cannot be undone.`)) return
    try {
      await removeUser({ user: user.name })
      refreshList()
    } catch {
      // noop
    }
  }

  if (isLoading) {
    return <div className="page-loading">Loading...</div>
  }

  return (
    <div className="permissions-page">
      <div className="page-header">
        <h1 className="page-title">Permissions Management</h1>
        <p className="page-description">
          Manage user roles, company assignments, and access permissions.
        </p>
      </div>

      <div className="permissions-toolbar">
        <div className="search-wrapper">
          <svg className="search-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="6.5" cy="6.5" r="5" />
            <line x1="10.5" y1="10.5" x2="14" y2="14" />
          </svg>
          <input
            className="input"
            type="search"
            placeholder="Search users..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="permissions-toolbar-spacer" />
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="9" y1="3" x2="9" y2="15" />
            <line x1="3" y1="9" x2="15" y2="9" />
          </svg>
          Add User
        </button>
      </div>

      <div className="permissions-table">
        <div className="th-row">
          <div>User</div>
          <div>Full Name</div>
          <div>Role</div>
          <div>Company</div>
          <div>Enabled</div>
          <div className="th-actions">Actions</div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="empty-state">
            <h3>No users found</h3>
            <p>{search ? 'No results match your search.' : 'No users exist yet.'}</p>
          </div>
        ) : (
          filteredUsers.map((user) => (
            <div key={user.name} className="tree-row">
              <div>
                <div className="user-cell">
                  <span className="user-avatar">{getInitials(user.full_name)}</span>
                  <div>
                    <div>{user.email}</div>
                  </div>
                </div>
              </div>
              <div>
                <span className="user-email">{user.full_name}</span>
              </div>
              <div>
                <select
                  className="role-select"
                  value={user.role}
                  onChange={(e) => handleRoleChange(user, e.target.value)}
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <div className="cell-companies">
                  {user.companies && user.companies.length > 0
                    ? user.companies.map((c) => <span key={c} className="company-badge">{c}</span>)
                    : <span className="muted">—</span>}
                </div>
              </div>
              <div>
                {user.enabled ? (
                  <span className="badge badge-success">Enabled</span>
                ) : (
                  <span className="badge" style={{ background: 'var(--surface-alt)', color: 'var(--muted)' }}>Disabled</span>
                )}
              </div>
              <div className="cell-actions">
                <button
                  className="btn-icon"
                  title="Edit user"
                  onClick={() => setEditUser(user)}
                >
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 2l3 3-8 8H3v-3z" />
                  </svg>
                </button>
                <button
                  className="btn-icon btn-icon-danger"
                  title="Remove user"
                  onClick={() => handleDelete(user)}
                  disabled={deleting}
                >
                  <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 4h12M5 4V2.5A1.5 1.5 0 0 1 6.5 1h3A1.5 1.5 0 0 1 11 2.5V4M13 7l-.636 6.36A2 2 0 0 1 10.372 15H5.628a2 2 0 0 1-1.992-1.64L3 7" />
                  </svg>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{users.length}</div>
          <div className="stat-label">Total Users</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{superadmins}</div>
          <div className="stat-label">Superadmins</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{companyAdmins}</div>
          <div className="stat-label">Company Admins</div>
        </div>
      </div>

      {showAdd && (
        <AddUserModal
          companies={companies}
          onClose={() => setShowAdd(false)}
          onCreated={() => {
            setShowAdd(false)
            refreshList()
          }}
          createUser={createUser}
          creating={creating}
        />
      )}

      {editUser && (
        <EditUserModal
          user={editUser}
          companies={companies}
          onClose={() => setEditUser(null)}
          onSaved={() => {
            setEditUser(null)
            refreshList()
          }}
          updateRole={updateRole}
          updating={updating}
        />
      )}
    </div>
  )
}

function AddUserModal({
  companies,
  onClose,
  onCreated,
  createUser,
  creating,
}: {
  companies: { name: string; company_name: string }[]
  onClose: () => void
  onCreated: () => void
  createUser: (...args: any[]) => any
  creating: boolean
}) {
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState('Company User')
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!email.trim()) { setError('Email is required.'); return }
    if (!fullName.trim()) { setError('Full name is required.'); return }
    if (selectedCompanies.length === 0) { setError('At least one company is required.'); return }
    setError(null)

    try {
      await createUser({
        email: email.trim().toLowerCase(),
        full_name: fullName.trim(),
        role,
        companies: selectedCompanies.join(","),
      })
      onCreated()
    } catch (err: any) {
      const msg = err?.messages?.[0] || err?.message || 'Failed to create user.'
      setError(msg)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal permissions-modal">
        <h3 className="modal-title">Add User</h3>

        {error && <div className="modal-error">{error}</div>}

        <div className="input-group">
          <label>Email *</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@company.com"
            autoFocus
          />
        </div>

        <div className="input-group">
          <label>Full Name *</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
          />
        </div>

        <div className="input-group">
          <label>Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        <div className="input-group">
          <label>Companies *</label>
          <MultiSelect
            options={companies.map((c) => ({ value: c.name, label: c.company_name }))}
            selected={selectedCompanies}
            onChange={setSelectedCompanies}
            placeholder="Search companies..."
          />
        </div>

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={creating}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={creating}>
            {creating ? 'Adding...' : 'Add User'}
          </button>
        </div>
      </div>
    </div>
  )
}

function EditUserModal({
  user,
  companies,
  onClose,
  onSaved,
  updateRole,
  updating,
}: {
  user: PermissionUser
  companies: { name: string; company_name: string }[]
  onClose: () => void
  onSaved: () => void
  updateRole: (...args: any[]) => any
  updating: boolean
}) {
  const [email] = useState(user.email)
  const [fullName, setFullName] = useState(user.full_name)
  const [role, setRole] = useState(user.role)
  const [selectedCompanies, setSelectedCompanies] = useState<string[]>(user.companies || [])
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!fullName.trim()) { setError('Full name is required.'); return }
    if (selectedCompanies.length === 0) { setError('At least one company is required.'); return }
    setError(null)

    try {
      await updateRole({
        user: user.name,
        role,
        companies: selectedCompanies.join(","),
      })
      onSaved()
    } catch (err: any) {
      const msg = err?.messages?.[0] || err?.message || 'Failed to update user.'
      setError(msg)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal permissions-modal">
        <h3 className="modal-title">Edit User — {user.full_name}</h3>

        {error && <div className="modal-error">{error}</div>}

        <div className="input-group">
          <label>Email</label>
          <input type="email" value={email} disabled />
        </div>

        <div className="input-group">
          <label>Full Name *</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
          />
        </div>

        <div className="input-group">
          <label>Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {ROLE_OPTIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </div>

        <div className="input-group">
          <label>Companies *</label>
          <MultiSelect
            options={companies.map((c) => ({ value: c.name, label: c.company_name }))}
            selected={selectedCompanies}
            onChange={setSelectedCompanies}
            placeholder="Search companies..."
          />
        </div>

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={updating}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={updating}>
            {updating ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  )
}
