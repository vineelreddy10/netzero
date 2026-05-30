export interface EmissionFactor {
  name: string
  year: string
  factor_id: string
  scope: 'Scope 1' | 'Scope 2' | 'Scope 3' | 'Outside of Scopes'
  level_1: string
  level_2: string
  level_3: string
  level_4: string
  column_text: string
  uom: string
  ghg_unit: string
  conversion_factor: number
}

export interface DataUpload {
  name: string
  title: string
  uploaded_file: string
  status: 'Draft' | 'Processing' | 'Processed' | 'Failed'
  company: string
  reporting_period: string
  country: string
  site_name: string
  file_owner: string
  total_records: number
  total_co2e: number
  scope_summary: string
  error_log: string
  created_at: string
  entries?: EmissionDataEntry[]
}

export interface EmissionDataEntry {
  name: string
  parent: string
  parentfield: string
  parenttype: string
  sheet_name: string
  scope: string
  category: string
  sub_category: string
  type: string
  sub_type: string
  unit: string
  workplace: string
  meter_name: string
  meter_number: string
  month: string
  month_value: number
  emission_factor: string
  calculated_co2e: number
  co2_component: number
  ch4_component: number
  n2o_component: number
  carbon_factor_override: number
  is_matched: boolean
  matching_method: 'Direct' | 'Fallback' | 'Override' | 'None'
}

export interface UploadResult {
  data_upload: string
  status: string
  total_rows: number
  total_co2e: number
  matched_rows: number
  unmatched_rows: number
  errors: string[]
  job_id?: string
}

export interface CategoryMapping {
  name: string
  template_sub_category: string
  template_type: string
  template_sub_type: string
  template_uom: string
  emission_factor: string
  is_active: boolean
}

export interface DataQuality {
  scope_1_pct: number
  scope_2_pct: number
  scope_3_pct: number
  total_records: number
  matched_records: number
}

export interface EmissionFactorListItem {
  name: string
  year: string
  factor_id: string
  scope: string
  level_1: string
  level_2: string
  level_3: string
  uom: string
  ghg_unit: string
  conversion_factor: number
  creation: string
}

export interface EmissionFactorListResponse {
  factors: EmissionFactorListItem[]
  total_count: number
  offset: number
  limit: number
  available_years: string[]
}

export interface Company {
  name: string
  company_name: string
  industry: string | null
  parent_company: string | null
  is_group: number
  tenant_enabled: number
  company_status: 'Draft' | 'Active' | 'Suspended' | 'Archived'
  default_factor_dataset: string | null
  default_reporting_year: string | null
  override_enabled: number
  allow_impersonation: number
  company_logo?: string | null
  date_of_incorporation?: string | null
  email?: string | null
  phone_no?: string | null
  website?: string | null
}

export interface CompanyUser {
  name: string
  full_name: string
  email: string
  user_image: string | null
  enabled: number
}

export interface CompanyListResponse {
  companies: Company[]
}

export interface CompanyUserResponse {
  users: CompanyUser[]
}

export interface EmissionFactorUploadResponse {
  status: string
  total?: number
  created?: number
  updated?: number
  errors?: string[]
  job_id?: string
  message?: string
}

export interface EmissionFactorDeleteResponse {
  status: string
  deleted_count?: number
  message?: string
}
