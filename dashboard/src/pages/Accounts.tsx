import { useState } from 'react'
import { useFrappeGetCall, useFrappePostCall } from 'frappe-react-sdk'
import type { Company } from '../types/emission'
import MultiSelect from '../components/MultiSelect'
import './Accounts.css'

const STATUS_CLASS: Record<string, string> = {
  'Active': 'status-active',
  'Draft': 'status-draft',
  'Suspended': 'status-suspended',
  'Archived': 'status-archived',
}

const COUNTRIES: [string, string][] = [
  ['', '— Select —'],
  ['India', 'INR'],
  ['United Kingdom', 'GBP'],
  ['United States', 'USD'],
  ['Germany', 'EUR'],
  ['France', 'EUR'],
  ['Sweden', 'SEK'],
  ['Norway', 'NOK'],
  ['Netherlands', 'EUR'],
  ['Australia', 'AUD'],
  ['Canada', 'CAD'],
  ['Japan', 'JPY'],
  ['Singapore', 'SGD'],
  ['United Arab Emirates', 'AED'],
]

const CURRENCY_MAP: Record<string, string> = {
  'India': 'INR',
  'United Kingdom': 'GBP',
  'United States': 'USD',
  'Germany': 'EUR',
  'France': 'EUR',
  'Sweden': 'SEK',
  'Norway': 'NOK',
  'Netherlands': 'EUR',
  'Australia': 'AUD',
  'Canada': 'CAD',
  'Japan': 'JPY',
  'Singapore': 'SGD',
  'United Arab Emirates': 'AED',
}

export default function Accounts() {
  const [search, setSearch] = useState('')
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [showCreate, setShowCreate] = useState(false)
  const [showAddUser, setShowAddUser] = useState(false)
  const [editCompany, setEditCompany] = useState<Company | null>(null)
  const [viewMode, setViewMode] = useState<'tree' | 'list'>('tree')

  const { data: listRes, mutate: refreshList, isLoading } = useFrappeGetCall<{ message: { companies: Company[] } }>(
    'netzero.api.endpoints.get_company_list',
    undefined,
    'company_list',
  )

  const companies = listRes?.message?.companies ?? []
  const searchLower = search.toLowerCase().trim()

  const getChildren = (parentId: string | null) =>
    companies.filter((c) => (c.parent_company ?? null) === parentId)

  const flattenAll = (): Company[] =>
    companies.filter((c) => {
      if (!searchLower) return true
      return (c.company_name ?? '').toLowerCase().includes(searchLower)
    })

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const totalCompanies = companies.length

  const matchesSearch = (c: Company) => {
    if (!searchLower) return true
    return (c.company_name ?? '').toLowerCase().includes(searchLower)
  }

  const renderRow = (company: Company, level: number) => {
    const children = getChildren(company.name)
    const hasChildren = children.length > 0
    const isExpanded = expanded.has(company.name)
    const hidden = level > 0 && !expanded.has(company.parent_company ?? '')

    return (
      <div key={company.name}>
        <div className="tree-row" data-level={Math.min(level, 3)} style={{ display: hidden ? 'none' : undefined }}>
          <div className="cell-name">
            <div className="name-content" style={{ paddingLeft: level > 0 ? `${level * 20}px` : undefined }}>
              {hasChildren ? (
                <button className={`toggle ${isExpanded ? 'expanded' : ''}`} onClick={() => toggleExpand(company.name)} aria-label={isExpanded ? 'Collapse' : 'Expand'}>
                  <span className="arrow">▶</span>
                </button>
              ) : (
                <span className="toggle-placeholder" />
              )}
              <span className="company-name">{company.company_name}</span>
              {level === 0 && hasChildren && <span className="parent-label">Parent</span>}
            </div>
          </div>
          <div className="cell-industry">—</div>
          <div>
            <span className={`status-badge ${STATUS_CLASS[company.company_status] ?? 'status-draft'}`}>
              {company.company_status}
            </span>
          </div>
          <div className="cell-tenant">
            {company.tenant_enabled ? <span className="badge badge-success">Yes</span> : <span className="badge badge-muted">No</span>}
          </div>
          <div className="cell-actions">
            <button className="btn btn-ghost btn-sm" onClick={() => setEditCompany(company)}>Edit</button>
          </div>
        </div>
        {hasChildren && isExpanded && children.map((child) => renderRow(child, level + 1))}
      </div>
    )
  }

  const renderTree = () => {
    const roots = companies.filter((c) => (c.parent_company ?? null) === null)
    const filtered = roots.filter((r) => {
      if (!searchLower) return true
      return matchesSearch(r) || getChildren(r.name).some((c) => matchesSearch(c))
    })

    if (filtered.length === 0) {
      return (
        <div className="empty-state">
          <h3>No companies found</h3>
          <p>{search ? 'No results match your search.' : 'No companies exist yet.'}</p>
        </div>
      )
    }

    return <>{filtered.map((root) => renderRow(root, 0))}</>
  }

  const renderListView = () => {
    const flat = flattenAll().sort((a, b) => (a.company_name ?? '').localeCompare(b.company_name ?? ''))

    if (flat.length === 0) {
      return (
        <div className="empty-state">
          <h3>No companies found</h3>
          <p>{search ? 'No results match your search.' : 'No companies exist yet.'}</p>
        </div>
      )
    }

    return flat.map((c) => (
      <div key={c.name} className="tree-row">
        <div className="cell-name">
          <div className="name-content">
            <span className="company-name">{c.company_name}</span>
          </div>
        </div>
        <div className="cell-industry">{c.parent_company ?? '—'}</div>
        <div>
          <span className={`status-badge ${STATUS_CLASS[c.company_status] ?? 'status-draft'}`}>{c.company_status}</span>
        </div>
        <div className="cell-tenant">
          {c.tenant_enabled ? <span className="badge badge-success">Yes</span> : <span className="badge badge-muted">No</span>}
        </div>
        <div className="cell-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => setEditCompany(c)}>Edit</button>
        </div>
      </div>
    ))
  }

  if (isLoading) {
    return <div className="page-loading">Loading...</div>
  }

  return (
    <div className="accounts-page">
      <div className="page-header">
        <h1 className="page-title">Landing &amp; Accounts</h1>
        <p className="page-description">
          View and manage companies in the SaaS tenant hierarchy.
        </p>
      </div>

      <div className="legend">
        <span className="legend-item">
          <span className="legend-dot parent" /> Parent company
        </span>
        <span className="legend-item">
          <span className="legend-dot child" /> Child company
        </span>
        <span className="legend-item">
          <span className="legend-dot grandchild" /> Grandchild company
        </span>
      </div>

      <div className="tree-toolbar">
        <input
          className="input"
          type="search"
          placeholder="Search companies..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="tree-toolbar-spacer" />
        <div className="view-toggle">
          <button className={`view-toggle-btn${viewMode === 'tree' ? ' active' : ''}`} onClick={() => setViewMode('tree')}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <rect x="1" y="1" width="6" height="5" rx="0.5" />
              <rect x="9" y="1" width="6" height="5" rx="0.5" />
              <rect x="1" y="9" width="6" height="6" rx="0.5" />
              <rect x="9" y="9" width="6" height="6" rx="0.5" />
            </svg>
            Tree
          </button>
          <button className={`view-toggle-btn${viewMode === 'list' ? ' active' : ''}`} onClick={() => setViewMode('list')}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <line x1="2" y1="3" x2="14" y2="3" />
              <line x1="2" y1="8" x2="14" y2="8" />
              <line x1="2" y1="13" x2="14" y2="13" />
            </svg>
            List
          </button>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="9" y1="3" x2="9" y2="15" />
            <line x1="3" y1="9" x2="15" y2="9" />
          </svg>
          Add Company
        </button>
        <button className="btn btn-secondary" onClick={() => setShowAddUser(true)}>
          <svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />
            <path d="M3 16v-1a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v1" />
            <line x1="13" y1="4" x2="17" y2="4" />
            <line x1="15" y1="2" x2="15" y2="6" />
          </svg>
          Assign Users
        </button>
      </div>

      <div className="tree-table">
        <div className="th-row">
          <div>Company</div>
          <div>{viewMode === 'tree' ? 'Industry' : 'Parent'}</div>
          <div>Status</div>
          <div>Tenant</div>
          <div style={{ textAlign: 'right' }}>Actions</div>
        </div>
        {viewMode === 'tree' ? renderTree() : renderListView()}
      </div>

      <div className="summary-bar">
        <span>
          Total: <strong>{totalCompanies}</strong> companies
        </span>
      </div>

      {showCreate && (
        <CreateCompanyModal
          companies={companies}
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false)
            refreshList()
          }}
        />
      )}

      {showAddUser && (
        <AssignUserModal
          companies={companies}
          onClose={() => setShowAddUser(false)}
          onAssigned={() => setShowAddUser(false)}
        />
      )}

      {editCompany && (
        <EditCompanyModal
          company={editCompany}
          onClose={() => setEditCompany(null)}
          onSaved={() => {
            setEditCompany(null)
            refreshList()
          }}
        />
      )}
    </div>
  )
}

function CreateCompanyModal({
  companies,
  onClose,
  onCreated,
}: {
  companies: Company[]
  onClose: () => void
  onCreated: () => void
}) {
  const [name, setName] = useState('')
  const [isGroup, setIsGroup] = useState(false)
  const [parent, setParent] = useState('')
  const [country, setCountry] = useState('')
  const [currency, setCurrency] = useState('')
  const [tenantEnabled, setTenantEnabled] = useState(true)
  const [companyStatus, setCompanyStatus] = useState('Active')
  const [defaultDataset, setDefaultDataset] = useState('')
  const [defaultYear, setDefaultYear] = useState('')
  const [overrideEnabled, setOverrideEnabled] = useState(false)
  const [allowImpersonation, setAllowImpersonation] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { call: insertCompany, loading } = useFrappePostCall('frappe.client.insert')

  const groupCompanies = companies.filter((c) => c.is_group)

  const autoAbbr = name.trim()
    ? name.trim().toUpperCase().replace(/[\s]+/g, '_').replace(/[^A-Z0-9_]/g, '').slice(0, 8)
    : ''

  const handleCountryChange = (val: string) => {
    setCountry(val)
    if (CURRENCY_MAP[val]) setCurrency(CURRENCY_MAP[val])
  }

  const handleSubmit = async () => {
    if (!name.trim()) { setError('Company name is required.'); return }
    if (!currency) { setError('Default currency is required.'); return }
    setError(null)

    try {
      const doc: Record<string, any> = {
        doctype: 'Company',
        company_name: name.trim(),
        abbr: autoAbbr,
        default_currency: currency,
        is_group: isGroup ? 1 : 0,
        tenant_enabled: tenantEnabled ? 1 : 0,
        company_status: companyStatus,
        override_enabled: overrideEnabled ? 1 : 0,
        allow_impersonation: allowImpersonation ? 1 : 0,
      }
      if (parent) doc.parent_company = parent
      if (country) doc.country = country
      if (defaultDataset) doc.default_factor_dataset = defaultDataset
      if (defaultYear) doc.default_reporting_year = defaultYear

      await insertCompany({ doc })
      onCreated()
    } catch (err: any) {
      const msg = err?.messages?.[0] || err?.message || 'Failed to create company.'
      setError(msg)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h3 className="modal-title">Add Company</h3>

        {error && <div className="modal-error">{error}</div>}

        <div className="modal-body">
          <div className="modal-section">
            <h4 className="modal-section-title">Company Details</h4>

            <div className="input-group">
              <label>Company Name *</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Acme Corp" autoFocus />
              {name.trim() && <span className="input-hint">Abbreviation: {autoAbbr}</span>}
            </div>

            <div className="input-row">
              <div className="input-group">
                <label>Country</label>
                <select value={country} onChange={(e) => handleCountryChange(e.target.value)}>
                  <option value="">— Select —</option>
                  <option value="India">India</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="United States">United States</option>
                  <option value="Germany">Germany</option>
                  <option value="France">France</option>
                  <option value="Sweden">Sweden</option>
                  <option value="Norway">Norway</option>
                  <option value="Netherlands">Netherlands</option>
                  <option value="Australia">Australia</option>
                  <option value="Canada">Canada</option>
                  <option value="Japan">Japan</option>
                  <option value="Singapore">Singapore</option>
                  <option value="United Arab Emirates">United Arab Emirates</option>
                </select>
              </div>

              <div className="input-group">
                <label>Default Currency *</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  <option value="">— Select —</option>
                  <option value="INR">INR - Indian Rupee</option>
                  <option value="GBP">GBP - British Pound</option>
                  <option value="USD">USD - US Dollar</option>
                  <option value="EUR">EUR - Euro</option>
                  <option value="SEK">SEK - Swedish Krona</option>
                  <option value="NOK">NOK - Norwegian Krone</option>
                  <option value="AUD">AUD - Australian Dollar</option>
                  <option value="CAD">CAD - Canadian Dollar</option>
                  <option value="JPY">JPY - Japanese Yen</option>
                  <option value="SGD">SGD - Singapore Dollar</option>
                  <option value="AED">AED - UAE Dirham</option>
                </select>
              </div>
            </div>

            <div className="input-row">
              <div className="input-group">
                <label>Parent Company</label>
                <select value={parent} onChange={(e) => setParent(e.target.value)}>
                  <option value="">— None (standalone) —</option>
                  {groupCompanies.map((c) => (
                    <option key={c.name} value={c.name}>{c.company_name}</option>
                  ))}
                </select>
                {groupCompanies.length === 0 && <span className="input-hint">No group companies available</span>}
              </div>

              <div className="input-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={isGroup} onChange={(e) => setIsGroup(e.target.checked)} />
                  <span>Group Company</span>
                </label>
              </div>
            </div>
          </div>

          <div className="modal-section">
            <h4 className="modal-section-title">SaaS Settings</h4>

            <div className="input-row">
              <div className="input-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={tenantEnabled} onChange={(e) => setTenantEnabled(e.target.checked)} />
                  <span>Tenant Enabled</span>
                </label>
              </div>

              <div className="input-group">
                <label>Company Status</label>
                <select value={companyStatus} onChange={(e) => setCompanyStatus(e.target.value)}>
                  <option value="Draft">Draft</option>
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>
          </div>

          <div className="modal-section">
            <h4 className="modal-section-title">SaaS Details</h4>

            <div className="input-row">
              <div className="input-group">
                <label>Default Factor Dataset</label>
                <input type="text" value={defaultDataset} onChange={(e) => setDefaultDataset(e.target.value)} placeholder="e.g. UK GHG Conversion Factors 2025" />
              </div>

              <div className="input-group">
                <label>Default Reporting Year</label>
                <input type="text" value={defaultYear} onChange={(e) => setDefaultYear(e.target.value)} placeholder="e.g. 2025" />
              </div>
            </div>

            <div className="input-row">
              <div className="input-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={overrideEnabled} onChange={(e) => setOverrideEnabled(e.target.checked)} />
                  <span>Override Enabled</span>
                </label>
              </div>

              <div className="input-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={allowImpersonation} onChange={(e) => setAllowImpersonation(e.target.checked)} />
                  <span>Allow Impersonation</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? 'Creating...' : 'Add Company'}
          </button>
        </div>
      </div>
    </div>
  )
}

function AssignUserModal({
  companies,
  onClose,
  onAssigned,
}: {
  companies: Company[]
  onClose: () => void
  onAssigned: () => void
}) {
  const [tab, setTab] = useState<'existing' | 'new'>('existing')
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  // ---- Existing User flow ----
  const [searchQuery, setSearchQuery] = useState('')
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedUser, setSelectedUser] = useState<{ name: string; full_name: string; role?: string; companies?: string[] } | null>(null)
  const { data: usersRes } = useFrappeGetCall<{ message: { users: { name: string; full_name: string; email: string; enabled: number; role?: string; companies?: string[] }[] } }>(
    'netzero.api.endpoints.get_permissions_users',
    undefined,
    'assign_users_list',
    { revalidateOnFocus: false }
  )
  const allUsers = (usersRes?.message?.users ?? []).filter((u) => u.enabled)
  const filteredUsers = searchQuery.trim()
    ? allUsers.filter((u) =>
        (u.full_name ?? u.name).toLowerCase().includes(searchQuery.toLowerCase()) ||
        (u.email ?? '').toLowerCase().includes(searchQuery.toLowerCase())
      )
    : allUsers

  const [assignRole, setAssignRole] = useState('Company Admin')
  const [selectedCos, setSelectedCos] = useState<string[]>([])
  const { call: assignCall, loading: assigningExisting } = useFrappePostCall('netzero.api.endpoints.update_user_role')

  const handleExistingSubmit = async () => {
    if (!selectedUser) { setError('Select a user.'); return }
    if (selectedCos.length === 0) { setError('Select at least one company.'); return }
    setError(null)
    try {
      await assignCall({ user: selectedUser.name, role: assignRole, companies: selectedCos.join(',') })
      setSuccess(true)
      setTimeout(() => onAssigned(), 800)
    } catch (err: any) {
      setError(err?.messages?.[0] || err?.message || 'Failed to assign user.')
    }
  }

  // ---- New User flow ----
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newRole, setNewRole] = useState('Company Admin')
  const [newCos, setNewCos] = useState<string[]>([])
  const { call: createCall, loading: creatingNew } = useFrappePostCall('netzero.api.endpoints.create_user_with_permissions')

  const handleNewSubmit = async () => {
    if (!newName.trim()) { setError('Name is required.'); return }
    if (!newEmail.trim()) { setError('Email is required.'); return }
    if (newCos.length === 0) { setError('Select at least one company.'); return }
    setError(null)
    try {
      await createCall({ email: newEmail.trim(), full_name: newName.trim(), role: newRole, companies: newCos.join(',') })
      setSuccess(true)
      setTimeout(() => onAssigned(), 800)
    } catch (err: any) {
      setError(err?.messages?.[0] || err?.message || 'Failed to create user.')
    }
  }

  if (success) {
    return (
      <div className="modal-overlay">
        <div className="modal">
          <h3 className="modal-title">Assign User</h3>
          <div className="success-message">User assigned successfully!</div>
        </div>
      </div>
    )
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h3 className="modal-title">Assign User</h3>

        {error && <div className="modal-error">{error}</div>}

        <div className="modal-tabs">
          <button
            className={`modal-tab ${tab === 'existing' ? 'active' : ''}`}
            onClick={() => setTab('existing')}
          >
            Existing User
          </button>
          <button
            className={`modal-tab ${tab === 'new' ? 'active' : ''}`}
            onClick={() => setTab('new')}
          >
            New User
          </button>
        </div>

        {tab === 'existing' && (
          <div className="modal-body">
            <div className="input-group">
              <label>Search User</label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Type name or email..."
                autoFocus
                onFocus={() => setShowDropdown(true)}
                onBlur={() => setTimeout(() => setShowDropdown(false), 150)}
              />
            </div>

            {!selectedUser && showDropdown && (
              <div className="user-search-results">
                {filteredUsers.length === 0 ? (
                  <div className="multi-select-empty">No users found</div>
                ) : (
                  filteredUsers.slice(0, 8).map((u) => (
                    <div
                      key={u.name}
                      className="multi-select-option"
                      onMouseDown={(e) => { e.preventDefault(); setSelectedUser(u); setAssignRole(u.role || 'Company Admin'); setSelectedCos(u.companies || []); setSearchQuery('') }}
                    >
                      <span className="user-name">{u.full_name}</span>
                      <span className="user-email">{u.email || u.name}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {selectedUser && (
              <>
                <div className="selected-user-badge">
                  <div className="user-badge-avatar">{selectedUser.full_name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)}</div>
                  <div>
                    <div className="user-badge-name">{selectedUser.full_name}</div>
                    <div className="user-badge-change" onClick={() => setSelectedUser(null)}>Change</div>
                  </div>
                </div>

                <div className="input-group">
                  <label>Role</label>
                  <select value={assignRole} onChange={(e) => setAssignRole(e.target.value)}>
                    <option value="Company Admin">Company Admin</option>
                    <option value="Company User">Company User</option>
                    <option value="Viewer">Viewer</option>
                  </select>
                </div>

                <div className="input-group">
                  <label>Companies *</label>
                  <MultiSelect
                    options={companies.map((c) => ({ value: c.name, label: c.company_name }))}
                    selected={selectedCos}
                    onChange={setSelectedCos}
                    placeholder="Search companies..."
                  />
                </div>

                <div className="modal-actions">
                  <button className="btn btn-secondary" onClick={onClose} disabled={assigningExisting}>Cancel</button>
                  <button className="btn btn-primary" onClick={handleExistingSubmit} disabled={assigningExisting}>
                    {assigningExisting ? 'Assigning...' : 'Assign'}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'new' && (
          <div className="modal-body">
            <div className="input-group">
              <label>Full Name *</label>
              <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Full name" autoFocus />
            </div>

            <div className="input-group">
              <label>Email *</label>
              <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="user@company.com" />
            </div>

            <div className="input-group">
              <label>Role</label>
              <select value={newRole} onChange={(e) => setNewRole(e.target.value)}>
                <option value="Company Admin">Company Admin</option>
                <option value="Company User">Company User</option>
                <option value="Viewer">Viewer</option>
              </select>
            </div>

            <div className="input-group">
              <label>Companies *</label>
              <MultiSelect
                options={companies.map((c) => ({ value: c.name, label: c.company_name }))}
                selected={newCos}
                onChange={setNewCos}
                placeholder="Search companies..."
              />
            </div>

            <div className="modal-actions">
              <button className="btn btn-secondary" onClick={onClose} disabled={creatingNew}>Cancel</button>
              <button className="btn btn-primary" onClick={handleNewSubmit} disabled={creatingNew}>
                {creatingNew ? 'Creating...' : 'Create & Assign'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function EditCompanyModal({
  company,
  onClose,
  onSaved,
}: {
  company: Company
  onClose: () => void
  onSaved: () => void
}) {
  const [tenantEnabled, setTenantEnabled] = useState(!!company.tenant_enabled)
  const [companyStatus, setCompanyStatus] = useState(company.company_status)
  const [defaultDataset, setDefaultDataset] = useState(company.default_factor_dataset ?? '')
  const [defaultYear, setDefaultYear] = useState(company.default_reporting_year ?? '')
  const [overrideEnabled, setOverrideEnabled] = useState(!!company.override_enabled)
  const [allowImpersonation, setAllowImpersonation] = useState(!!company.allow_impersonation)
  const [error, setError] = useState<string | null>(null)

  const { call: updateSettings, loading } = useFrappePostCall('netzero.api.endpoints.update_company_saas_settings')

  const handleSubmit = async () => {
    setError(null)
    try {
      await updateSettings({
        company: company.name,
        tenant_enabled: tenantEnabled ? 1 : 0,
        company_status: companyStatus,
        default_factor_dataset: defaultDataset || null,
        default_reporting_year: defaultYear || null,
        override_enabled: overrideEnabled ? 1 : 0,
        allow_impersonation: allowImpersonation ? 1 : 0,
      })
      onSaved()
    } catch (err: any) {
      const msg = err?.messages?.[0] || err?.message || 'Failed to update company.'
      setError(msg)
    }
  }

  return (
    <div className="modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h3 className="modal-title">Edit SaaS Settings — {company.company_name}</h3>

        {error && <div className="modal-error">{error}</div>}

        <div className="modal-body">
          <div className="modal-section">
            <h4 className="modal-section-title">SaaS Settings</h4>

            <div className="input-row">
              <div className="input-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={tenantEnabled} onChange={(e) => setTenantEnabled(e.target.checked)} />
                  <span>Tenant Enabled</span>
                </label>
              </div>

              <div className="input-group">
                <label>Company Status</label>
                <select value={companyStatus} onChange={(e) => setCompanyStatus(e.target.value)}>
                  <option value="Draft">Draft</option>
                  <option value="Active">Active</option>
                  <option value="Suspended">Suspended</option>
                  <option value="Archived">Archived</option>
                </select>
              </div>
            </div>
          </div>

          <div className="modal-section">
            <h4 className="modal-section-title">SaaS Details</h4>

            <div className="input-row">
              <div className="input-group">
                <label>Default Factor Dataset</label>
                <input type="text" value={defaultDataset} onChange={(e) => setDefaultDataset(e.target.value)} placeholder="e.g. UK GHG Conversion Factors 2025" />
              </div>

              <div className="input-group">
                <label>Default Reporting Year</label>
                <input type="text" value={defaultYear} onChange={(e) => setDefaultYear(e.target.value)} placeholder="e.g. 2025" />
              </div>
            </div>

            <div className="input-row">
              <div className="input-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={overrideEnabled} onChange={(e) => setOverrideEnabled(e.target.checked)} />
                  <span>Override Enabled</span>
                </label>
              </div>

              <div className="input-group">
                <label className="checkbox-label">
                  <input type="checkbox" checked={allowImpersonation} onChange={(e) => setAllowImpersonation(e.target.checked)} />
                  <span>Allow Impersonation</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
