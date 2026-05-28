import { useState, useEffect } from 'react'
import { useCurrentCompany } from '../hooks/useOverrides'
import {
  useSettingsGet,
  useSettingsUpdate,
  useCompanyDetail,
} from '../hooks/useSettings'
import type { NetzeroSettingsData } from '../hooks/useSettings'
import './Settings.css'

export default function Settings() {
  /* ── Data fetching ──────────────────────────────────────── */
  const { data: companyData } = useCurrentCompany()
  const company = companyData?.message?.company ?? ''

  const { data: companyDetailData, isLoading: companyLoading } =
    useCompanyDetail(company)
  const companyDetail = companyDetailData?.message

  const {
    data: settingsData,
    isLoading: settingsLoading,
    mutate: refreshSettings,
  } = useSettingsGet()
  const settings = settingsData?.message

  const { call: updateSettings, loading: updating } = useSettingsUpdate()

  /* ── Form state ──────────────────────────────────────────── */
  const [form, setForm] = useState<Partial<NetzeroSettingsData>>({})
  const [dirty, setDirty] = useState(false)
  const [message, setMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  // Initialise form when settings are first loaded
  useEffect(() => {
    if (settings && !dirty) {
      setForm({
        default_upload_limit: settings.default_upload_limit,
        default_retention_days: settings.default_retention_days,
        allow_self_registration: settings.allow_self_registration,
        allowed_domains: settings.allowed_domains ?? '',
        default_factor_dataset: settings.default_factor_dataset,
        max_active_overrides: settings.max_active_overrides,
        track_override_usage: settings.track_override_usage,
      })
    }
  }, [settings, dirty])

  const handleChange = (field: keyof NetzeroSettingsData, value: any) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setDirty(true)
    setMessage(null)
  }

  const handleCheck = (field: keyof NetzeroSettingsData) => {
    setForm((prev) => ({ ...prev, [field]: !prev[field] }))
    setDirty(true)
    setMessage(null)
  }

  const handleSave = async () => {
    setMessage(null)
    try {
      const result = await updateSettings(form)
      const saved = result.message
      if (saved) {
        setForm({
          default_upload_limit: saved.default_upload_limit,
          default_retention_days: saved.default_retention_days,
          allow_self_registration: saved.allow_self_registration,
          allowed_domains: saved.allowed_domains ?? '',
          default_factor_dataset: saved.default_factor_dataset,
          max_active_overrides: saved.max_active_overrides,
          track_override_usage: saved.track_override_usage,
        })
        setDirty(false)
        setMessage({ type: 'success', text: 'Settings saved successfully.' })
        refreshSettings()
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'exception' in err
            ? String((err as { exception: string }).exception)
            : 'Failed to save settings. Only superadmins can update system settings.'
      setMessage({ type: 'error', text: msg })
    }
  }

  const handleReset = () => {
    if (settings) {
      setForm({
        default_upload_limit: settings.default_upload_limit,
        default_retention_days: settings.default_retention_days,
        allow_self_registration: settings.allow_self_registration,
        allowed_domains: settings.allowed_domains ?? '',
        default_factor_dataset: settings.default_factor_dataset,
        max_active_overrides: settings.max_active_overrides,
        track_override_usage: settings.track_override_usage,
      })
    }
    setDirty(false)
    setMessage(null)
  }

  const loading = settingsLoading || companyLoading

  if (loading) {
    return (
      <div
        style={{
          padding: 'var(--space-6)',
          fontSize: '14px',
          color: 'var(--muted)',
        }}
      >
        Loading settings…
      </div>
    )
  }

  return (
    <div className="settings-grid">
      {/* ── Page header ──────────────────────────────────── */}
      <div className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-description">
          Configure company settings and system-wide preferences.
        </p>
      </div>

      {/* ── Company Profile ───────────────────────────────── */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">Company Profile</h2>
        </div>

        <div className="company-fields">
          <div className="field-display">
            <span className="field-display-label">Company Name</span>
            <span className="field-display-value">
              {companyDetail?.company_name ?? '—'}
            </span>
          </div>
          <div className="field-display">
            <span className="field-display-label">Company Code</span>
            <span className="field-display-value">
              {companyDetail?.company_code ?? '—'}
            </span>
          </div>
          <div className="field-display">
            <span className="field-display-label">Country</span>
            <span className="field-display-value">
              {companyDetail?.country ?? '—'}
            </span>
          </div>
          <div className="field-display">
            <span className="field-display-label">Upload Limit / Day</span>
            <span className="field-display-value">
              {companyDetail?.upload_limit_per_day ?? '—'}
            </span>
          </div>
          <div className="field-display">
            <span className="field-display-label">Retention Period</span>
            <span className="field-display-value">
              {companyDetail?.upload_retention_days
                ? `${companyDetail.upload_retention_days} days`
                : '—'}
            </span>
          </div>
          <div className="field-display">
            <span className="field-display-label">Default Reporting Year</span>
            <span className="field-display-value">
              {companyDetail?.default_reporting_year ?? '—'}
            </span>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="co-factor-dataset">
              Default Factor Dataset
            </label>
            <input
              id="co-factor-dataset"
              className="input"
              type="text"
              value={companyDetail?.default_factor_dataset ?? ''}
              disabled
            />
            <span className="form-help">
              Configured on the company record.
            </span>
          </div>
        </div>
      </div>

      {/* ── System Settings ───────────────────────────────── */}
      <div className="card">
        <div className="card-header">
          <h2 className="card-title">System Settings</h2>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="default-upload-limit">
              Default Upload Limit Per Day
            </label>
            <input
              id="default-upload-limit"
              className="input"
              type="number"
              min={1}
              value={form.default_upload_limit ?? 100}
              onChange={(e) =>
                handleChange('default_upload_limit', Number(e.target.value))
              }
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="default-retention-days">
              Default Upload Retention Days
            </label>
            <input
              id="default-retention-days"
              className="input"
              type="number"
              min={1}
              value={form.default_retention_days ?? 365}
              onChange={(e) =>
                handleChange('default_retention_days', Number(e.target.value))
              }
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label" htmlFor="default-factor-dataset">
              Default Factor Dataset
            </label>
            <input
              id="default-factor-dataset"
              className="input"
              type="text"
              value={form.default_factor_dataset ?? ''}
              onChange={(e) =>
                handleChange('default_factor_dataset', e.target.value)
              }
            />
            <span className="form-help">
              Global default emission factor dataset (e.g. UK-Gov-2025).
            </span>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="max-active-overrides">
              Max Active Overrides Per Company
            </label>
            <input
              id="max-active-overrides"
              className="input"
              type="number"
              min={1}
              value={form.max_active_overrides ?? 50}
              onChange={(e) =>
                handleChange('max_active_overrides', Number(e.target.value))
              }
            />
          </div>
        </div>

        <div className="checkbox-row">
          <input
            id="track-override-usage"
            type="checkbox"
            checked={!!form.track_override_usage}
            onChange={() => handleCheck('track_override_usage')}
          />
          <label className="checkbox-label" htmlFor="track-override-usage">
            Track Override Usage
          </label>
        </div>

        <div className="checkbox-row">
          <input
            id="allow-self-registration"
            type="checkbox"
            checked={!!form.allow_self_registration}
            onChange={() => handleCheck('allow_self_registration')}
          />
          <label
            className="checkbox-label"
            htmlFor="allow-self-registration"
          >
            Allow Self Registration
          </label>
        </div>

        <div className="form-group" style={{ marginTop: 'var(--space-3)' }}>
          <label className="form-label" htmlFor="allowed-domains">
            Allowed Email Domains
          </label>
          <textarea
            id="allowed-domains"
            className="input"
            value={form.allowed_domains ?? ''}
            onChange={(e) =>
              handleChange('allowed_domains', e.target.value)
            }
            placeholder="example.com&#10;mycompany.org"
          />
          <span className="form-help">
            One domain per line. Leave empty to allow all domains.
          </span>
        </div>

        <div className="settings-actions">
          {message && (
            <span className={`save-message ${message.type}`}>
              {message.type === 'success' ? '\u2713 ' : '\u2717 '}
              {message.text}
            </span>
          )}
          {dirty && (
            <button
              className="btn btn-secondary"
              onClick={handleReset}
              disabled={updating}
            >
              Reset
            </button>
          )}
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={updating || !dirty}
          >
            {updating ? 'Saving…' : 'Save Settings'}
          </button>
        </div>
      </div>
    </div>
  )
}
