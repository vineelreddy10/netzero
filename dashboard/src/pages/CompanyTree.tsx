import { useState, useMemo, useCallback } from 'react'
import { useFrappeGetCall, useFrappePostCall } from 'frappe-react-sdk'
import './CompanyTree.css'

interface User {
  id: string
  name: string
  email: string
  role: string
}

interface Company {
  id: string
  name: string
  industry: string
  status: 'complete' | 'in_progress' | 'pending' | 'setup'
  user_count: number
  last_active: string
  level: number
  parent_id: string | null
  children?: Company[]
  users?: User[]
}

interface FlattenedRow {
  company: Company
  indent: number
  hasChildren: boolean
  isLastChild: boolean
  parentConnections: number[]
}

const MOCK_COMPANIES: Company[] = [
  {
    id: '1', name: 'Global Holdings Inc.', industry: 'Diversified', status: 'complete',
    user_count: 42, last_active: '2 hours ago', level: 0, parent_id: null,
    users: [
      { id: 'u1', name: 'Alice Johnson', email: 'alice@globalholdings.com', role: 'Admin' },
      { id: 'u2', name: 'Bob Chen', email: 'bob@globalholdings.com', role: 'Viewer' },
      { id: 'u3', name: 'Carol Diaz', email: 'carol@globalholdings.com', role: 'Editor' },
    ],
    children: [
      {
        id: '2', name: 'North America Division', industry: 'Multi-Sector', status: 'in_progress',
        user_count: 18, last_active: 'Yesterday', level: 1, parent_id: '1',
        users: [
          { id: 'u4', name: 'David Kim', email: 'david@nadiv.com', role: 'Admin' },
        ],
        children: [
          {
            id: '3', name: 'East Coast Operations', industry: 'Manufacturing', status: 'complete',
            user_count: 8, last_active: '3 days ago', level: 2, parent_id: '2',
            users: [
              { id: 'u5', name: 'Eva Martinez', email: 'eva@eco.com', role: 'Editor' },
              { id: 'u6', name: 'Frank Wilson', email: 'frank@eco.com', role: 'Viewer' },
            ],
          },
          {
            id: '4', name: 'West Coast Operations', industry: 'Technology', status: 'setup',
            user_count: 3, last_active: '5 days ago', level: 2, parent_id: '2',
          },
        ],
      },
      {
        id: '5', name: 'European Division', industry: 'Multi-Sector', status: 'in_progress',
        user_count: 12, last_active: '1 week ago', level: 1, parent_id: '1',
        users: [
          { id: 'u7', name: 'Grace Okafor', email: 'grace@eudiv.com', role: 'Admin' },
          { id: 'u8', name: 'Hans Mueller', email: 'hans@eudiv.com', role: 'Editor' },
        ],
      },
    ],
  },
  {
    id: '6', name: 'Pacific Rim Corp.', industry: 'Energy', status: 'complete',
    user_count: 31, last_active: 'Just now', level: 0, parent_id: null,
    users: [
      { id: 'u9', name: 'Irene Park', email: 'irene@pacrim.com', role: 'Admin' },
      { id: 'u10', name: 'Jack Tanaka', email: 'jack@pacrim.com', role: 'Viewer' },
    ],
    children: [
      {
        id: '7', name: 'Solar Division', industry: 'Renewable Energy', status: 'complete',
        user_count: 14, last_active: '4 hours ago', level: 1, parent_id: '6',
      },
      {
        id: '8', name: 'Wind Division', industry: 'Renewable Energy', status: 'pending',
        user_count: 7, last_active: '2 days ago', level: 1, parent_id: '6',
      },
    ],
  },
  {
    id: '9', name: 'Midwest Manufacturing LLC', industry: 'Manufacturing', status: 'setup',
    user_count: 5, last_active: '2 weeks ago', level: 0, parent_id: null,
  },
]

function flattenTree(
  companies: Company[],
  indent = 0,
  parentConnections: number[] = [],
): FlattenedRow[] {
  const result: FlattenedRow[] = []
  companies.forEach((company, index) => {
    const hasChildren = !!(company.children && company.children.length > 0)
    const lastChild = index === companies.length - 1
    result.push({
      company,
      indent,
      hasChildren,
      isLastChild: lastChild,
      parentConnections: [...parentConnections],
    })
    if (company.children && company.children.length > 0) {
      const newConnections = parentConnections.filter(c => c !== indent)
      if (!lastChild) {
        newConnections.push(indent)
      }
      result.push(...flattenTree(company.children, indent + 1, newConnections))
    }
  })
  return result
}

function statusLabel(status: string): string {
  switch (status) {
    case 'complete': return 'Complete'
    case 'in_progress': return 'In Progress'
    case 'pending': return 'Pending'
    case 'setup': return 'Setup'
    default: return status
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'complete': return 'status-badge-complete'
    case 'in_progress': return 'status-badge-in-progress'
    case 'pending': return 'status-badge-pending'
    case 'setup': return 'status-badge-setup'
    default: return ''
  }
}

export default function CompanyTree() {
  const [search, setSearch] = useState('')
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set(['1', '6']))
  const [expandedUsersId, setExpandedUsersId] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [assignTargetId, setAssignTargetId] = useState<string | null>(null)

  const [newCompany, setNewCompany] = useState({ name: '', industry: '', parent_id: '' })
  const [newUser, setNewUser] = useState({ name: '', email: '', role: '' })

  const {
    data: rawData,
    error: listError,
    isLoading,
    mutate: refresh,
  } = useFrappeGetCall<{ message: Company[] }>(
    'netzero.api.company_tree.list_companies',
    undefined,
    'company_tree_list',
    { revalidateOnFocus: false },
  )

  const { call: createCompany } = useFrappePostCall<{ message: unknown }>(
    'netzero.api.company_tree.create_company',
  )
  const { call: assignUser } = useFrappePostCall<{ message: unknown }>(
    'netzero.api.company_tree.assign_user',
  )

  const apiCompanies: Company[] = rawData?.message ?? []
  const companies: Company[] = apiCompanies.length > 0 ? apiCompanies : MOCK_COMPANIES

  const flatRows = useMemo(() => flattenTree(companies), [companies])

  const filteredRows = useMemo(() => {
    if (!search.trim()) return flatRows
    const q = search.toLowerCase()
    return flatRows.filter(r =>
      r.company.name.toLowerCase().includes(q) ||
      r.company.industry.toLowerCase().includes(q),
    )
  }, [flatRows, search])

  const expandedAncestors = useMemo(() => {
    const ancestors = new Set<string>()
    filteredRows.forEach(r => {
      let id = r.company.parent_id
      while (id) {
        ancestors.add(id)
        const parent = flatRows.find(f => f.company.id === id)
        id = parent?.company.parent_id ?? null
      }
    })
    return ancestors
  }, [filteredRows, flatRows])

  const visibleRows = useMemo(() => {
    const allExpanded = new Set([...expandedIds, ...expandedAncestors])
    const result: FlattenedRow[] = []
    const skipSet = new Set<string>()

    filteredRows.forEach(row => {
      if (row.indent > 0) {
        let parentId = row.company.parent_id
        while (parentId) {
          if (!allExpanded.has(parentId)) {
            skipSet.add(row.company.id)
            return
          }
          const parent = companies.find(c => c.id === parentId)
          parentId = parent?.parent_id ?? null
        }
      }
      result.push(row)
    })

    return result
  }, [filteredRows, expandedIds, expandedAncestors, companies])

  const toggleExpand = useCallback((id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const toggleUsers = useCallback((id: string) => {
    setExpandedUsersId(prev => (prev === id ? null : id))
  }, [])

  const totalCompanies = flatRows.length
  const totalUsers = flatRows.reduce((sum, r) => sum + r.company.user_count, 0)

  const handleAddCompany = async () => {
    if (!newCompany.name.trim()) return
    try {
      await createCompany({
        name: newCompany.name.trim(),
        industry: newCompany.industry.trim(),
        parent_id: newCompany.parent_id || null,
      })
      setShowAddModal(false)
      setNewCompany({ name: '', industry: '', parent_id: '' })
      refresh()
    } catch (err) {
      console.error('Failed to create company:', err)
    }
  }

  const handleAssignUser = async () => {
    if (!newUser.name.trim() || !assignTargetId) return
    try {
      await assignUser({
        company_id: assignTargetId,
        name: newUser.name.trim(),
        email: newUser.email.trim(),
        role: newUser.role || 'Viewer',
      })
      setShowAssignModal(false)
      setNewUser({ name: '', email: '', role: '' })
      setAssignTargetId(null)
      refresh()
    } catch (err) {
      console.error('Failed to assign user:', err)
    }
  }

  const openAssignModal = useCallback((companyId: string) => {
    setAssignTargetId(companyId)
    setNewUser({ name: '', email: '', role: '' })
    setShowAssignModal(true)
  }, [])

  return (
    <div style={{ padding: 'var(--space-6)' }}>
      <div className="page-header">
        <h1 className="page-title">Company Tree</h1>
        <p className="page-description">
          Hierarchical view of your corporate structure. Expand branches, manage companies, and assign users.
        </p>
      </div>

      {/* Summary Bar */}
      <div className="tree-summary">
        <div className="tree-summary-item">
          <span className="tree-summary-digit">{totalCompanies}</span>
          <span className="tree-summary-label">Total Companies</span>
        </div>
        <div className="tree-summary-divider" />
        <div className="tree-summary-item">
          <span className="tree-summary-digit">{totalUsers}</span>
          <span className="tree-summary-label">Total Users</span>
        </div>
      </div>

      {/* Legend */}
      <div className="tree-legend">
        <div className="tree-legend-item">
          <div className="tree-legend-dot root" />
          <span>Root Company</span>
        </div>
        <div className="tree-legend-item">
          <div className="tree-legend-dot child" />
          <span>Subsidiary / Division</span>
        </div>
        <div className="tree-legend-item">
          <div className="tree-legend-dot grandchild" />
          <span>Operational Unit</span>
        </div>
      </div>

      {/* Toolbar */}
      <div className="tree-toolbar">
        <div className="tree-toolbar-left">
          <div className="tree-search">
            <svg className="tree-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
              className="input"
              type="text"
              placeholder="Search companies or industries..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <span className="tree-count">{visibleRows.length} of {totalCompanies} shown</span>
        </div>
        <div className="tree-toolbar-right">
          <button className="btn btn-primary btn-sm" onClick={() => { setNewCompany({ name: '', industry: '', parent_id: '' }); setShowAddModal(true) }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Add Company
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => refresh()}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/>
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="tree-loading">Loading company tree...</div>
      )}

      {/* Error */}
      {listError && (
        <div className="card" style={{ marginBottom: 'var(--space-6)', borderLeft: '3px solid var(--danger)', background: 'var(--danger-bg)' }}>
          <p style={{ color: 'var(--danger)', fontSize: '0.875rem', margin: 0 }}>
            Failed to load company data. Showing mock data for development.
          </p>
        </div>
      )}

      {/* Empty */}
      {!isLoading && visibleRows.length === 0 && (
        <div className="tree-empty">
          {search ? 'No companies match your search.' : 'No companies found. Add your first company to get started.'}
        </div>
      )}

      {/* Tree Table */}
      {!isLoading && visibleRows.length > 0 && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-container">
            <table className="tree-table">
              <thead>
                <tr>
                  <th style={{ width: '32%' }}>Company</th>
                  <th style={{ width: '16%' }}>Industry</th>
                  <th style={{ width: '12%' }}>Status</th>
                  <th style={{ width: '18%' }}>Users</th>
                  <th style={{ width: '12%' }}>Last Active</th>
                  <th style={{ width: '10%', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const rows: React.ReactNode[] = []
                  let lastGroupId: string | null = null

                  visibleRows.forEach((row, idx) => {
                    // Find root company for group spacer
                    let rootId: string | null = row.company.id
                    if (row.indent > 0) {
                      let pid: string | null = row.company.parent_id
                      while (pid) {
                        const p = companies.find(c => c.id === pid)
                        if (p && p.level === 0) { rootId = p.id; break }
                        pid = p?.parent_id ?? null
                      }
                    }

                    if (rootId && rootId !== lastGroupId && idx > 0) {
                      rows.push(
                        <tr key={`spacer-${rootId}`} className="tree-group-spacer">
                          <td colSpan={6}>
                            <div className="tree-group-label">
                              {companies.find(c => c.id === rootId)?.name ?? rootId}
                            </div>
                          </td>
                        </tr>,
                      )
                    }
                    lastGroupId = rootId

                    rows.push(
                      <TreeRow
                        key={row.company.id}
                        row={row}
                        isExpanded={expandedIds.has(row.company.id)}
                        isUsersExpanded={expandedUsersId === row.company.id}
                        onToggleExpand={() => toggleExpand(row.company.id)}
                        onToggleUsers={() => toggleUsers(row.company.id)}
                        onAssignUser={() => openAssignModal(row.company.id)}
                      />,
                    )
                  })

                  return rows
                })()}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Company Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowAddModal(false) }}>
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Add Company</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-row">
                <label className="form-label" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Company Name
                </label>
                <input
                  className="input"
                  type="text"
                  placeholder="Enter company name"
                  value={newCompany.name}
                  onChange={e => setNewCompany(p => ({ ...p, name: e.target.value }))}
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') handleAddCompany() }}
                />
              </div>
              <div className="form-row">
                <label className="form-label" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Industry
                </label>
                <input
                  className="input"
                  type="text"
                  placeholder="e.g. Manufacturing, Technology"
                  value={newCompany.industry}
                  onChange={e => setNewCompany(p => ({ ...p, industry: e.target.value }))}
                />
              </div>
              <div className="form-row">
                <label className="form-label" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Parent Company (optional)
                </label>
                <select
                  className="select"
                  value={newCompany.parent_id}
                  onChange={e => setNewCompany(p => ({ ...p, parent_id: e.target.value }))}
                >
                  <option value="">None — Root Company</option>
                  {flatRows.map(r => (
                    <option key={r.company.id} value={r.company.id}>
                      {'  '.repeat(r.indent)}{r.company.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-sm" onClick={() => setShowAddModal(false)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={handleAddCompany} disabled={!newCompany.name.trim()}>
                Add Company
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign User Modal */}
      {showAssignModal && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setShowAssignModal(false) }}>
          <div className="modal">
            <div className="modal-header">
              <h3 className="modal-title">Assign User</h3>
              <button className="modal-close" onClick={() => setShowAssignModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ fontSize: '0.8125rem', color: 'var(--muted)', marginBottom: 'var(--space-4)' }}>
                Assigning to: <strong style={{ color: 'var(--fg)' }}>
                  {companies.find(c => c.id === assignTargetId)?.name ?? assignTargetId}
                </strong>
              </p>
              <div className="form-row">
                <label className="form-label" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Full Name
                </label>
                <input
                  className="input"
                  type="text"
                  placeholder="Enter user name"
                  value={newUser.name}
                  onChange={e => setNewUser(p => ({ ...p, name: e.target.value }))}
                  autoFocus
                  onKeyDown={e => { if (e.key === 'Enter') handleAssignUser() }}
                />
              </div>
              <div className="form-row">
                <label className="form-label" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Email
                </label>
                <input
                  className="input"
                  type="email"
                  placeholder="user@company.com"
                  value={newUser.email}
                  onChange={e => setNewUser(p => ({ ...p, email: e.target.value }))}
                />
              </div>
              <div className="form-row">
                <label className="form-label" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Role
                </label>
                <select
                  className="select"
                  value={newUser.role}
                  onChange={e => setNewUser(p => ({ ...p, role: e.target.value }))}
                >
                  <option value="">Select role...</option>
                  <option value="Admin">Admin</option>
                  <option value="Editor">Editor</option>
                  <option value="Viewer">Viewer</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-sm" onClick={() => setShowAssignModal(false)}>Cancel</button>
              <button className="btn btn-primary btn-sm" onClick={handleAssignUser} disabled={!newUser.name.trim()}>
                Assign User
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function TreeRow({
  row,
  isExpanded,
  isUsersExpanded,
  onToggleExpand,
  onToggleUsers,
  onAssignUser,
}: {
  row: FlattenedRow
  isExpanded: boolean
  isUsersExpanded: boolean
  onToggleExpand: () => void
  onToggleUsers: () => void
  onAssignUser: () => void
}) {
  const { company, indent, hasChildren, parentConnections } = row

  return (
    <>
      <tr className={indent > 0 ? 'is-child' : ''}>
        <td>
          <div className="company-cell">
            {indent > 0 && (
              <div
                className="tree-indent"
                style={{ width: `${indent * 24}px`, height: '20px' }}
              >
                {parentConnections.map(lvl => (
                  <div
                    key={lvl}
                    style={{
                      position: 'absolute',
                      left: `${lvl * 24 + 8}px`,
                      top: 0,
                      bottom: 0,
                      width: '1.5px',
                      background: 'var(--border-strong)',
                    }}
                  />
                ))}
                <div
                  style={{
                    position: 'absolute',
                    left: `${(indent - 1) * 24 + 8}px`,
                    top: '50%',
                    width: '12px',
                    height: '1.5px',
                    background: 'var(--border-strong)',
                  }}
                />
              </div>
            )}
            <button
              className={`tree-toggle ${isExpanded ? 'expanded' : ''} ${!hasChildren ? 'leaf' : ''}`}
              onClick={hasChildren ? onToggleExpand : undefined}
              aria-label={isExpanded ? 'Collapse' : 'Expand'}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </button>
            <div className={`tree-level-dot ${indent === 0 ? 'root' : ''}`} />
            <span className={`company-name ${indent === 0 ? 'root-company' : ''}`}>
              {company.name}
              {company.industry && (
                <span className="company-industry">— {company.industry}</span>
              )}
            </span>
          </div>
        </td>
        <td>{company.industry || '—'}</td>
        <td>
          <span className={`status-badge ${statusBadgeClass(company.status)}`}>
            {statusLabel(company.status)}
          </span>
        </td>
        <td>
          <button
            className={`user-count-pill ${isUsersExpanded ? 'active' : ''}`}
            onClick={onToggleUsers}
          >
            {company.user_count} {company.user_count === 1 ? 'User' : 'Users'}
            <svg
              width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
              style={{ transform: isUsersExpanded ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s ease' }}
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>
          {isUsersExpanded && company.users && company.users.length > 0 && (
            <div className="user-sub-panel">
              <div className="user-grid">
                <div className="user-grid-header">Name</div>
                <div className="user-grid-header">Email</div>
                <div className="user-grid-header">Role</div>
                {company.users.map(u => (
                  <>
                    <div key={`un-${u.id}`} className="user-grid-cell">{u.name}</div>
                    <div key={`ue-${u.id}`} className="user-grid-cell" style={{ color: 'var(--muted)' }}>{u.email}</div>
                    <div key={`ur-${u.id}`} className="user-grid-cell">
                      <span className="badge badge-neutral">{u.role}</span>
                    </div>
                  </>
                ))}
              </div>
            </div>
          )}
          {isUsersExpanded && (!company.users || company.users.length === 0) && (
            <div className="user-sub-panel">
              <p style={{ fontSize: '0.75rem', color: 'var(--muted)', margin: 0 }}>No users assigned yet.</p>
            </div>
          )}
        </td>
        <td style={{ fontSize: '0.8125rem', color: 'var(--muted)' }}>{company.last_active}</td>
        <td>
          <div className="actions-cell" style={{ justifyContent: 'flex-end' }}>
            <button className="action-icon-btn add-user" onClick={onAssignUser} title="Assign user">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>
              </svg>
            </button>
            <button className="action-icon-btn edit" title="Edit company">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
          </div>
        </td>
      </tr>
    </>
  )
}
