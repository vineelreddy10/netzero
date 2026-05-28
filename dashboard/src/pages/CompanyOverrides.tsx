import { useState, useEffect } from 'react'
import {
  useOverrideList,
  useOverrideStats,
  useCreateOverride,
  useDisableOverride,
  useReEnableOverride,
  useCurrentCompany,
} from '../hooks/useOverrides'
import type { OverrideComparisonRow, OverrideAuditSummary } from '../types/overrides'

type ScopeFilter = 'all' | 'Scope 1' | 'Scope 2' | 'Scope 3' | 'Outside of Scopes'
type StatusFilter = 'all' | 'Active' | 'Disabled'

export default function CompanyOverrides() {
  const { data: companyData } = useCurrentCompany()
  const company = companyData?.message?.company ?? ''

  const [yearFilter, setYearFilter] = useState('')
  const [factorIdSearch, setFactorIdSearch] = useState('')
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createForm, setCreateForm] = useState({
    factor_id: '',
    override_conversion_factor: '',
    override_reason: '',
    effective_from: '',
    effective_to: '',
  })
  const [error, setError] = useState<string | null>(null)

  const {
    data: listData,
    isLoading: listLoading,
    mutate: refreshList,
  } = useOverrideList(
    company,
    yearFilter || undefined,
    factorIdSearch || undefined,
    scopeFilter !== 'all' ? scopeFilter : undefined,
    statusFilter !== 'all' ? statusFilter : undefined,
  )

  const { data: statsData, mutate: refreshStats } = useOverrideStats(company)
  const { call: createOverride, loading: creating } = useCreateOverride()
  const { call: disableOverride, loading: disabling } = useDisableOverride()
  const { call: reEnableOverride, loading: reenabling } = useReEnableOverride()

  const overrides: OverrideComparisonRow[] = listData?.message?.overrides ?? []
  const availableYears: string[] = listData?.message?.available_years ?? []
  const stats: OverrideAuditSummary | null = statsData?.message ?? null

  const toggleExpand = (rowName: string) => {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(rowName)) next.delete(rowName)
      else next.add(rowName)
      return next
    })
  }

  const handleDisable = async (name: string) => {
    if (!window.confirm('Disable this override? It will no longer be applied to calculations.')) return
    setError(null)
    try {
      await disableOverride({ name })
      refreshList()
      refreshStats()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to disable override'
      setError(msg)
    }
  }

  const handleReEnable = async (name: string) => {
    setError(null)
    try {
      await reEnableOverride({ name })
      refreshList()
      refreshStats()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to re-enable override'
      setError(msg)
    }
  }

  const handleEdit = (_row: OverrideComparisonRow) => {
    alert('Edit functionality will be available in a future update.')
  }

  const handleCreate = async () => {
    setError(null)
    if (!createForm.factor_id || !createForm.override_conversion_factor) {
      setError('Factor ID and Override Value are required')
      return
    }
    try {
      await createOverride({
        company,
        factor_id: createForm.factor_id,
        override_conversion_factor: parseFloat(createForm.override_conversion_factor),
        override_reason: createForm.override_reason || undefined,
        effective_from: createForm.effective_from || undefined,
        effective_to: createForm.effective_to || undefined,
      })
      setShowCreateModal(false)
      setCreateForm({
        factor_id: '',
        override_conversion_factor: '',
        override_reason: '',
        effective_from: '',
        effective_to: '',
      })
      refreshList()
      refreshStats()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create override'
      setError(msg)
    }
  }

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowCreateModal(false)
    }
    if (showCreateModal) {
      document.addEventListener('keydown', handler)
      return () => document.removeEventListener('keydown', handler)
    }
  }, [showCreateModal])

  const formatDiff = (pct: number | null): string => {
    if (pct === null || pct === undefined) return '—'
    const sign = pct >= 0 ? '+' : ''
    return `${sign}${pct}%`
  }

  const formatDate = (dt: string | null): string => {
    if (!dt) return '—'
    const d = new Date(dt)
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  }

  const noCompany = !company

  return (
    <div className="override-page" style={{ padding: 'var(--space-6)' }}>
      <div className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">Company Overrides</h1>
            <p className="page-description">
              Manage emission factor overrides for your company. Approved overrides take priority over government defaults.
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => setShowCreateModal(true)}
            disabled={noCompany}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="7" y1="1" x2="7" y2="13" /><line x1="1" y1="7" x2="13" y2="7" />
            </svg>
            Create Override
          </button>
        </div>
      </div>

      {error && (
        <div className="card mb-4" style={{ borderColor: 'var(--danger)', background: 'var(--danger-bg)', color: 'var(--danger)' }}>
          <div className="flex items-center gap-2">
            <span style={{ fontWeight: 600 }}>Error:</span> {error}
            <button
              className="btn btn-ghost btn-sm ml-auto"
              onClick={() => setError(null)}
              style={{ color: 'var(--danger)' }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="card mb-6">
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 200px 160px 140px auto',
          gap: 'var(--space-3)',
          alignItems: 'end',
        }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)' }}>
              Reporting Year
            </label>
            <select
              className="input"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
              disabled={noCompany}
            >
              <option value="">All Years</option>
              {availableYears.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)' }}>
              Factor ID
            </label>
            <input
              className="input"
              type="text"
              placeholder="Search factor ID..."
              value={factorIdSearch}
              onChange={(e) => setFactorIdSearch(e.target.value)}
              disabled={noCompany}
            />
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)' }}>
              Scope
            </label>
            <select
              className="input"
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as ScopeFilter)}
              disabled={noCompany}
            >
              <option value="all">All Scopes</option>
              <option value="Scope 1">Scope 1</option>
              <option value="Scope 2">Scope 2</option>
              <option value="Scope 3">Scope 3</option>
              <option value="Outside of Scopes">Outside of Scopes</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 500, color: 'var(--muted)', marginBottom: 'var(--space-1)' }}>
              Status
            </label>
            <select
              className="input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              disabled={noCompany}
            >
              <option value="all">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Disabled">Disabled</option>
            </select>
          </div>
          {listLoading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: '0.75rem', color: 'var(--muted)' }}>
              <span className="text-muted">Loading...</span>
            </div>
          )}
        </div>
      </div>

      {noCompany ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
          <p className="text-muted">No company assigned. Please select a company to manage overrides.</p>
        </div>
      ) : (
        <>
          <div className="card p-0" style={{ overflow: 'hidden' }}>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '30px' }}></th>
                    <th>Factor Description</th>
                    <th>Scope</th>
                    <th style={{ color: 'var(--info)' }}>UK Gov Value</th>
                    <th style={{ color: 'var(--warning)' }}>Company Value</th>
                    <th>Status</th>
                    <th style={{ width: '120px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {overrides.length === 0 && !listLoading ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--muted)' }}>
                        No overrides found. Create your first override to get started.
                      </td>
                    </tr>
                  ) : (
                    overrides.map((row) => {
                      const isExpanded = expandedRows.has(row.name)
                      const isDisabled = row.status === 'Disabled'

                      return (
                        <tr key={row.name} onClick={() => toggleExpand(row.name)} style={{ cursor: 'pointer' }}>
                          <td style={{ opacity: isDisabled ? 0.6 : 1 }}>
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 12 12"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              style={{
                                transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                                transition: 'transform 0.15s ease',
                                opacity: isDisabled ? 0.6 : 1,
                              }}
                            >
                              <path d="M4 2l4 4-4 4" />
                            </svg>
                          </td>
                          <td style={{ opacity: isDisabled ? 0.6 : 1 }}>
                            <div>
                              <span className="text-mono" style={{ fontSize: '0.75rem', color: 'var(--muted)', display: 'block', marginBottom: '2px' }}>
                                {row.factor_id}
                              </span>
                              <span style={{ fontWeight: 500 }}>
                                {row.factor_description || row.factor_id}
                              </span>
                            </div>
                          </td>
                          <td style={{ opacity: isDisabled ? 0.6 : 1 }}>
                            <ScopeBadge scope={row.scope} />
                          </td>
                          <td style={{ opacity: isDisabled ? 0.6 : 1 }}>
                            <span style={{ color: 'var(--info)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                              {row.gov_value != null ? row.gov_value.toFixed(5) : '—'}
                            </span>
                            {row.gov_unit && (
                              <span style={{ fontSize: '0.7rem', color: 'var(--muted)', marginLeft: '4px' }}>
                                {row.gov_unit}
                              </span>
                            )}
                          </td>
                          <td style={{ opacity: isDisabled ? 0.6 : 1 }}>
                            <span style={{ color: 'var(--warning)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                              {row.company_value.toFixed(5)}
                            </span>
                          </td>
                          <td style={{ opacity: isDisabled ? 0.6 : 1 }}>
                            <StatusBadge status={row.status} />
                          </td>
                          <td style={{ opacity: isDisabled ? 0.6 : 1 }}>
                            <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleEdit(row)}
                                disabled={isDisabled}
                                title="Edit override"
                              >
                                <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                                  <path d="M9 1.5l2.5 2.5-7.5 7.5H1.5V9z" />
                                </svg>
                              </button>
                              {isDisabled ? (
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => handleReEnable(row.name)}
                                  disabled={reenabling}
                                  title="Re-enable override"
                                  style={{ color: 'var(--success)' }}
                                >
                                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M1.5 6.5a5 5 0 019-3" /><path d="M10.5 1.5v4h-4" />
                                  </svg>
                                </button>
                              ) : (
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => handleDisable(row.name)}
                                  disabled={disabling}
                                  title="Disable override"
                                  style={{ color: 'var(--danger)' }}
                                >
                                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                    <line x1="3" y1="6.5" x2="10" y2="6.5" />
                                  </svg>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })
                  )}
                  {overrides.map((row) => {
                    const isExpanded = expandedRows.has(row.name)
                    if (!isExpanded) return null
                    const isDisabled = row.status === 'Disabled'

                    return (
                      <tr key={`${row.name}-detail`} className="override-detail-row">
                        <td colSpan={7}>
                          <div style={{
                            padding: 'var(--space-4) var(--space-6)',
                            borderTop: '1px solid var(--border)',
                            background: 'var(--surface-alt)',
                            display: 'grid',
                            gridTemplateColumns: 'repeat(4, 1fr)',
                            gap: 'var(--space-4)',
                            opacity: isDisabled ? 0.6 : 1,
                          }}>
                            <div>
                              <div className="stat-label">Difference</div>
                              <div style={{
                                fontSize: '1.125rem',
                                fontWeight: 600,
                                color: (row.difference_pct ?? 0) > 0 ? 'var(--warning)' : 'var(--success)',
                                fontFamily: 'var(--font-mono)',
                              }}>
                                {formatDiff(row.difference_pct)}
                              </div>
                            </div>
                            <div style={{ gridColumn: 'span 2' }}>
                              <div className="stat-label">Reason</div>
                              <div style={{ fontSize: '0.8125rem', color: 'var(--fg)' }}>
                                {row.override_reason || 'No reason provided'}
                              </div>
                            </div>
                            <div>
                              <div className="stat-label">Modified By</div>
                              <div style={{ fontSize: '0.8125rem', color: 'var(--fg)' }}>
                                {row.modified_by || '—'}
                              </div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: 'var(--space-1)' }}>
                                {formatDate(row.modified)}
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {stats && (
            <div className="card mt-6">
              <h3 className="card-title mb-4">Audit Summary</h3>
              <div className="grid-4" style={{ marginBottom: 'var(--space-4)' }}>
                <div className="stat">
                  <div className="stat-value">{stats.total}</div>
                  <div className="stat-label">Total Overrides</div>
                </div>
                <div className="stat">
                  <div className="stat-value">{stats.last_modified ? formatDate(stats.last_modified) : '—'}</div>
                  <div className="stat-label">Last Modified</div>
                </div>
                <div className="stat">
                  <div className="stat-value" style={{ color: 'var(--success)' }}>{stats.active}</div>
                  <div className="stat-label">Active</div>
                </div>
                <div className="stat">
                  <div className="stat-value" style={{ color: 'var(--danger)' }}>{stats.disabled}</div>
                  <div className="stat-label">Disabled</div>
                </div>
              </div>
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 'var(--space-4)' }}>
                <div className="stat-label mb-2">Scope Distribution</div>
                <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                  <ScopeStat label="Scope 1" count={stats.scope_1_count} total={stats.total} color="var(--info)" />
                  <ScopeStat label="Scope 2" count={stats.scope_2_count} total={stats.total} color="var(--warning)" />
                  <ScopeStat label="Scope 3" count={stats.scope_3_count} total={stats.total} color="var(--success)" />
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {showCreateModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
          }}
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="card"
            style={{ width: '480px', maxWidth: '95vw', maxHeight: '90vh', overflow: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="card-header mb-4">
              <h3 className="card-title">Create Override</h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => setShowCreateModal(false)}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <line x1="1" y1="1" x2="13" y2="13" /><line x1="13" y1="1" x2="1" y2="13" />
                </svg>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <label className="stat-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>
                  Emission Factor ID
                </label>
                <input
                  className="input"
                  type="text"
                  placeholder="e.g. Fuels - Solid fuels - Coal (industrial)"
                  value={createForm.factor_id}
                  onChange={(e) => setCreateForm((p) => ({ ...p, factor_id: e.target.value }))}
                />
              </div>
              <div>
                <label className="stat-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>
                  Override Conversion Factor
                </label>
                <input
                  className="input"
                  type="number"
                  step="0.00001"
                  placeholder="0.00000"
                  value={createForm.override_conversion_factor}
                  onChange={(e) => setCreateForm((p) => ({ ...p, override_conversion_factor: e.target.value }))}
                />
              </div>
              <div>
                <label className="stat-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>
                  Reason (optional)
                </label>
                <textarea
                  className="input"
                  rows={3}
                  placeholder="Why is this override needed?"
                  value={createForm.override_reason}
                  onChange={(e) => setCreateForm((p) => ({ ...p, override_reason: e.target.value }))}
                  style={{ resize: 'vertical' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                <div>
                  <label className="stat-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>
                    Effective From
                  </label>
                  <input
                    className="input"
                    type="date"
                    value={createForm.effective_from}
                    onChange={(e) => setCreateForm((p) => ({ ...p, effective_from: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="stat-label" style={{ display: 'block', marginBottom: 'var(--space-1)' }}>
                    Effective To
                  </label>
                  <input
                    className="input"
                    type="date"
                    value={createForm.effective_to}
                    onChange={(e) => setCreateForm((p) => ({ ...p, effective_to: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between mt-6" style={{ gap: 'var(--space-3)' }}>
              <button
                className="btn btn-secondary"
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleCreate}
                disabled={creating || !createForm.factor_id || !createForm.override_conversion_factor}
              >
                {creating ? 'Creating...' : 'Create Override'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ScopeBadge({ scope }: { scope: string | null }) {
  if (!scope) return <span className="badge badge-neutral">N/A</span>

  const colorMap: Record<string, string> = {
    'Scope 1': 'info',
    'Scope 2': 'warning',
    'Scope 3': 'success',
    'Outside of Scopes': 'neutral',
  }
  const variant = colorMap[scope] ?? 'neutral'

  return (
    <span className={`badge badge-${variant}`} style={{ textTransform: 'uppercase', fontSize: '0.7rem' }}>
      {scope}
    </span>
  )
}

function StatusBadge({ status }: { status: 'Active' | 'Disabled' }) {
  if (status === 'Active') {
    return (
      <span className="badge badge-success">
        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />
        Active
      </span>
    )
  }
  return (
    <span className="badge badge-neutral">
      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'var(--muted)', display: 'inline-block' }} />
      Disabled
    </span>
  )
}

function ScopeStat({ label, count, total, color }: { label: string; count: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((count / total) * 100) : 0
  return (
    <div style={{ flex: 1 }}>
      <div className="flex justify-between mb-1" style={{ fontSize: '0.75rem' }}>
        <span style={{ color: 'var(--muted)' }}>{label}</span>
        <span style={{ fontWeight: 600 }}>{count}</span>
      </div>
      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  )
}
