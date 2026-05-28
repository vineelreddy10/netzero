// ── Company Emission Factor Override Types ───────────────────

export interface CompanyOverride {
  /** DocType name (override docname) */
  name: string
  /** Company link */
  company: string
  /** Emission factor identifier */
  factor_id: string
  /** Company's custom conversion factor */
  override_conversion_factor: number
  /** Justification for the override */
  override_reason: string | null
  /** Override status: Active or Disabled */
  status: 'Active' | 'Disabled'
  /** Date the override became effective */
  effective_from: string | null
  /** Date the override expires */
  effective_to: string | null
  /** Who approved the override */
  approved_by: string | null
  /** Who created the override */
  created_by: string | null
  /** Creation timestamp */
  creation: string
  /** Last modified timestamp */
  modified: string
}

export interface OverrideComparisonRow {
  /** Override docname */
  name: string
  /** Emission factor identifier */
  factor_id: string
  /** Human-readable factor description from Emission Factor doctype */
  factor_description: string
  /** Scope (Scope 1/2/3/Outside of Scopes) */
  scope: string | null
  /** Level 1 category */
  level_1: string | null
  /** Level 2 category */
  level_2: string | null
  /** Government conversion factor value */
  gov_value: number | null
  /** Government GHG unit */
  gov_unit: string | null
  /** Company override conversion factor value */
  company_value: number
  /** Percentage difference between gov and company values */
  difference_pct: number | null
  /** Override status */
  status: 'Active' | 'Disabled'
  /** Reason/justification for the override */
  override_reason: string | null
  /** Who last modified the override */
  modified_by: string | null
  /** When the override was last modified */
  modified: string
  /** Who created the override */
  created_by: string | null
  /** When the override was created */
  creation: string
  /** Effective from date */
  effective_from: string | null
  /** Effective to date */
  effective_to: string | null
  /** Who approved the override */
  approved_by: string | null
}

export interface OverrideListResponse {
  overrides: OverrideComparisonRow[]
  total_count: number
  /** Available reporting years for filter */
  available_years: string[]
  /** Available scopes for filter */
  available_scopes: string[]
}

export interface OverrideAuditSummary {
  /** Total number of overrides */
  total: number
  /** Number of active overrides */
  active: number
  /** Number of disabled overrides */
  disabled: number
  /** When the most recent override was last modified */
  last_modified: string | null
  /** Count by scope */
  scope_1_count: number
  scope_2_count: number
  scope_3_count: number
}

export interface CreateOverridePayload {
  company: string
  factor_id: string
  override_conversion_factor: number
  override_reason?: string
  effective_from?: string
  effective_to?: string
  approved_by?: string
}

export interface OverrideActionResponse {
  status: string
  message?: string
  override?: CompanyOverride
}
