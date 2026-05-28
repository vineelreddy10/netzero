import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import './CompanyDetail.css'

type Tab =
  | 'overview'
  | 'users'
  | 'emission-config'
  | 'overrides'
  | 'audit'

interface CompanyData {
  name: string
  code: string
  industry: string
  country: string
  created: string
  lastModified: string
  registrationNo: string
  parentCompany: string | null
  subsidiaries: string[]
  status: 'Active' | 'Inactive'
  initials: string
}

interface StatCard {
  label: string
  value: string
  sub: string
  subClass?: string
}

interface InfoItem {
  label: string
  value: string
}

interface UserItem {
  initials: string
  name: string
  email: string
  role: 'Admin' | 'Editor' | 'Viewer'
  lastActive: string
}

interface OverrideItem {
  description: string
  factorId: string
  scope: string
  scopeClass: string
  ukGovValue: string
  companyValue: string
}

interface AuditItem {
  type: 'create' | 'update' | 'disable' | 'delete'
  title: string
  meta: string
}

interface ScopeConfig {
  name: string
  description: string
}

interface EmissionSummaryItem {
  label: string
  value: string
  accent?: boolean
}

const MOCK_COMPANY: CompanyData = {
  name: 'Acme Manufacturing Ltd',
  code: 'company-001',
  industry: 'Manufacturing',
  country: 'United Kingdom',
  created: '12 January 2024',
  lastModified: '14 May 2026',
  registrationNo: 'GB-12345678',
  parentCompany: null,
  subsidiaries: ['Acme Logistics', 'Acme Components'],
  status: 'Active',
  initials: 'AM',
}

const MOCK_STATS: StatCard[] = [
  { label: 'Total Emissions', value: '12,450', sub: 'tCO2e ↓ 4.2% YoY' },
  { label: 'Active Overrides', value: '8', sub: 'Across 3 scopes' },
  { label: 'Assigned Users', value: '12', sub: '3 admins, 7 editors, 2 viewers' },
  { label: 'Reporting Year', value: '2025', sub: 'In progress', subClass: 'text-info' },
]

const MOCK_COMPANY_INFO: InfoItem[] = [
  { label: 'Company ID', value: 'company-001' },
  { label: 'Registration No', value: 'GB-12345678' },
  { label: 'Industry', value: 'Manufacturing' },
  { label: 'Country', value: 'United Kingdom' },
  { label: 'Parent Company', value: '—' },
  { label: 'Subsidiaries', value: '2 (Acme Logistics, Acme Components)' },
  { label: 'Created', value: '12 January 2024' },
  { label: 'Last Modified', value: '14 May 2026' },
]

const MOCK_EMISSION_SUMMARY: EmissionSummaryItem[] = [
  { label: 'Scope 1', value: '3,200 tCO2e' },
  { label: 'Scope 2', value: '5,800 tCO2e' },
  { label: 'Scope 3', value: '3,450 tCO2e' },
  { label: 'Data Completeness', value: '87%', accent: true },
  { label: 'Active Dataset', value: 'UK Gov 2025' },
  { label: 'Override Count', value: '8 factors overridden' },
]

const MOCK_USERS: UserItem[] = [
  { initials: 'SS', name: 'Sarah Smith', email: 'sarah.smith@acme.co.uk', role: 'Admin', lastActive: 'Today, 10:23' },
  { initials: 'JT', name: 'James Taylor', email: 'j.taylor@acme.co.uk', role: 'Admin', lastActive: 'Today, 08:45' },
  { initials: 'DW', name: 'David Wilson', email: 'd.wilson@acme.co.uk', role: 'Editor', lastActive: 'Yesterday, 16:30' },
  { initials: 'EB', name: 'Emma Brown', email: 'emma.brown@acme.co.uk', role: 'Editor', lastActive: 'Yesterday, 14:12' },
  { initials: 'MG', name: 'Mark Green', email: 'm.green@acme.co.uk', role: 'Viewer', lastActive: '20 May 2026' },
]

const MOCK_OVERRIDES: OverrideItem[] = [
  { description: 'Diesel (average biofuel blend)', factorId: 'fuels-001', scope: 'Scope 1', scopeClass: 'badge badge-info', ukGovValue: '2.51233', companyValue: '2.68900' },
  { description: 'Electricity: UK grid (generated)', factorId: 'elec-003', scope: 'Scope 2', scopeClass: 'badge badge-info', ukGovValue: '0.20707', companyValue: '0.19300' },
  { description: 'Natural gas', factorId: 'fuels-005', scope: 'Scope 1', scopeClass: 'badge badge-info', ukGovValue: '0.18385', companyValue: '0.19500' },
]

const MOCK_AUDIT: AuditItem[] = [
  { type: 'create', title: 'Override created — Diesel (average biofuel blend) factor overridden from 2.51233 → 2.68900', meta: 'Sarah Smith · 14 May 2026, 15:42 · Scope 1' },
  { type: 'create', title: 'User assigned — Emma Brown added as Editor', meta: 'James Taylor · 13 May 2026, 10:15' },
  { type: 'update', title: 'Override modified — Electricity: UK grid factor updated from 0.20707 → 0.19300', meta: 'Sarah Smith · 12 May 2026, 09:30 · Scope 2' },
  { type: 'update', title: 'Dataset activated — UK Gov GHG Conversion Factors 2025', meta: 'Sarah Smith · 10 May 2026, 14:00' },
  { type: 'disable', title: 'Override disabled — Petrol (average biofuel blend) factor restored to UK Gov default', meta: 'James Taylor · 9 May 2026, 16:20 · Scope 1' },
  { type: 'create', title: 'Company created — Acme Manufacturing Ltd registered', meta: 'Sarah Smith · 12 January 2024, 11:00' },
]

const SCOPE_CONFIGS: ScopeConfig[] = [
  { name: 'Scope 1 — Direct Emissions', description: 'Stationary combustion, mobile combustion, fugitive emissions, process emissions' },
  { name: 'Scope 2 — Indirect (Energy)', description: 'Purchased electricity, heat, steam, cooling' },
  { name: 'Scope 3 — Value Chain', description: 'Purchased goods, business travel, employee commuting, waste, transport' },
]

const EMISSION_DATASET_INFO: InfoItem[] = [
  { label: 'Dataset', value: 'UK Government GHG Conversion Factors 2025' },
  { label: 'Reporting Year', value: '2025' },
  { label: 'Published', value: '5 June 2025' },
  { label: 'Total Factors', value: '5,832' },
  { label: 'Company Overrides', value: '8 active' },
]

function getRoleBadge(role: UserItem['role']) {
  if (role === 'Admin') return <span className="badge" style={{ background: 'var(--accent-light)', color: 'var(--accent-text)' }}>{role}</span>
  if (role === 'Editor') return <span className="badge badge-info">{role}</span>
  return <span className="badge badge-neutral">{role}</span>
}

function getAvatarClass(role: UserItem['role']) {
  if (role === 'Admin') return 'user-avatar-sm admin'
  if (role === 'Editor') return 'user-avatar-sm editor'
  return 'user-avatar-sm viewer'
}

export default function CompanyDetail() {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<Tab>('overview')

  const company = MOCK_COMPANY
  const tabLabels: { id: Tab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'users', label: 'Users' },
    { id: 'emission-config', label: 'Emission Configuration' },
    { id: 'overrides', label: 'Overrides' },
    { id: 'audit', label: 'Audit Logs' },
  ]

  return (
    <div>
      {/* Detail Header */}
      <div className="detail-header">
        <div className="detail-meta">
          <div className="detail-avatar">{company.initials}</div>
          <div>
            <div className="detail-title">{company.name}</div>
            <div className="detail-sub">
              {company.code} · {company.industry} · Created {company.created}
            </div>
          </div>
        </div>
        <div className="detail-actions">
          <span className="badge badge-success">{company.status}</span>
          <button className="btn btn-secondary btn-sm">Edit Company</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {tabLabels.map(t => (
          <button
            key={t.id}
            className={`tab ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ========== TAB: Overview ========== */}
      {activeTab === 'overview' && (
        <div className="tab-panel active">
          <div className="overview-stats">
            {MOCK_STATS.map((stat, i) => (
              <div key={i} className="overview-stat-card">
                <div className="stat-label">{stat.label}</div>
                <div className="stat-value">{stat.value}</div>
                <div className={`stat-sub ${stat.subClass ?? ''}`}>{stat.sub}</div>
              </div>
            ))}
          </div>

          <div className="grid-2" style={{ marginBottom: 'var(--space-6)' }}>
            <div className="card">
              <div className="card-title" style={{ marginBottom: 'var(--space-4)' }}>Company Information</div>
              <div className="info-grid">
                {MOCK_COMPANY_INFO.map((item, i) => (
                  <div key={i} className="info-item">
                    <span className="info-label">{item.label}</span>
                    <span className="info-value">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <div className="card-title" style={{ marginBottom: 'var(--space-4)' }}>Emission Summary</div>
              <div className="info-grid">
                {MOCK_EMISSION_SUMMARY.map((item, i) => (
                  <div key={i} className="info-item">
                    <span className="info-label">{item.label}</span>
                    <span className="info-value" style={item.accent ? { color: 'var(--success)' } : undefined}>
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header" style={{ marginBottom: 'var(--space-3)' }}>
              <div className="card-title">Quick Actions</div>
            </div>
            <div className="flex gap-3" style={{ flexWrap: 'wrap' }}>
              <Link to="/company-tree" className="btn btn-secondary btn-sm">View Company Tree</Link>
              <Link to="/emission-factors" className="btn btn-secondary btn-sm">Browse Emission Factors</Link>
              <Link to="/overrides" className="btn btn-secondary btn-sm">Manage Overrides</Link>
              <a href="/dashboard" className="btn btn-secondary btn-sm">View Dashboard</a>
            </div>
          </div>
        </div>
      )}

      {/* ========== TAB: Users ========== */}
      {activeTab === 'users' && (
        <div className="tab-panel active">
          <div className="card-header" style={{ padding: 0, marginBottom: 'var(--space-4)' }}>
            <div className="card-title">Assigned Users (12)</div>
            <button className="btn btn-primary btn-sm">+ Assign User</button>
          </div>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="user-row" style={{
              background: 'var(--surface-alt)',
              borderBottom: '2px solid var(--border)',
              fontSize: '0.6875rem',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: 'var(--muted)',
            }}>
              <span>User</span><span>Role</span><span>Last Active</span><span></span>
            </div>
            {MOCK_USERS.map((user, i) => (
              <div key={i} className="user-row">
                <div className="user-name-cell">
                  <div className={getAvatarClass(user.role)}>{user.initials}</div>
                  <div>
                    <strong>{user.name}</strong><br />
                    <span className="text-xs text-muted">{user.email}</span>
                  </div>
                </div>
                {getRoleBadge(user.role)}
                <span className="text-xs text-muted">{user.lastActive}</span>
                <button className="btn btn-ghost btn-sm">Manage</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========== TAB: Emission Configuration ========== */}
      {activeTab === 'emission-config' && (
        <div className="tab-panel active">
          <div className="card" style={{ marginBottom: 'var(--space-6)' }}>
            <div className="card-title" style={{ marginBottom: 'var(--space-4)' }}>Scope Configuration</div>
            {SCOPE_CONFIGS.map((scope, i) => (
              <div key={i} className="scope-row">
                <div>
                  <div className="scope-name">{scope.name}</div>
                  <div className="scope-desc">{scope.description}</div>
                </div>
                <span className="badge badge-success">Active</span>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-title" style={{ marginBottom: 'var(--space-4)' }}>Active Emission Factor Dataset</div>
            <div className="info-grid">
              {EMISSION_DATASET_INFO.map((item, i) => (
                <div key={i} className="info-item">
                  <span className="info-label">{item.label}</span>
                  <span className="info-value">
                    {item.label === 'Dataset' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        {item.value} <span className="badge badge-success">Active</span>
                      </span>
                    ) : item.value}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex gap-3" style={{ marginTop: 'var(--space-4)' }}>
              <Link to="/emission-factors" className="btn btn-secondary btn-sm">View All Datasets</Link>
              <Link to="/overrides" className="btn btn-secondary btn-sm">Manage Overrides</Link>
            </div>
          </div>
        </div>
      )}

      {/* ========== TAB: Overrides ========== */}
      {activeTab === 'overrides' && (
        <div className="tab-panel active">
          <div className="card-header" style={{ padding: 0, marginBottom: 'var(--space-4)' }}>
            <div className="card-title">Active Company Overrides (8)</div>
            <Link to="/overrides" className="btn btn-primary btn-sm">+ Create Override</Link>
          </div>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="override-row header-row">
              <span>Factor Description</span><span>Scope</span><span>UK Gov Value</span><span>Company Value</span><span></span>
            </div>
            <div className="override-row">
              <span><strong>Diesel (average biofuel blend)</strong><br /><span className="text-xs text-muted">fuels-001</span></span>
              <span><span className="badge" style={{ background: 'var(--accent-light)', color: 'var(--accent-text)' }}>Scope 1</span></span>
              <span className="text-mono">2.51233</span>
              <span className="text-mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>2.68900</span>
              <span><Link to="/overrides" className="btn btn-ghost btn-sm">View</Link></span>
            </div>
            <div className="override-row">
              <span><strong>Electricity: UK grid (generated)</strong><br /><span className="text-xs text-muted">elec-003</span></span>
              <span><span className="badge badge-info">Scope 2</span></span>
              <span className="text-mono">0.20707</span>
              <span className="text-mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>0.19300</span>
              <span><Link to="/overrides" className="btn btn-ghost btn-sm">View</Link></span>
            </div>
            <div className="override-row">
              <span><strong>Natural gas</strong><br /><span className="text-xs text-muted">fuels-005</span></span>
              <span><span className="badge" style={{ background: 'var(--accent-light)', color: 'var(--accent-text)' }}>Scope 1</span></span>
              <span className="text-mono">0.18385</span>
              <span className="text-mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>0.19500</span>
              <span><Link to="/overrides" className="btn btn-ghost btn-sm">View</Link></span>
            </div>
          </div>
        </div>
      )}

      {/* ========== TAB: Audit Logs ========== */}
      {activeTab === 'audit' && (
        <div className="tab-panel active">
          <div className="card-header" style={{ padding: 0, marginBottom: 'var(--space-4)' }}>
            <div className="card-title">Audit Trail</div>
            <span className="badge badge-neutral">Last 30 days</span>
          </div>
          <div className="card">
            {MOCK_AUDIT.map((entry, i) => (
              <div key={i} className="audit-item">
                <div className={`audit-dot ${entry.type}`}></div>
                <div className="audit-body">
                  <div className="audit-title"><strong>{entry.title}</strong></div>
                  <div className="audit-meta">{entry.meta}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
