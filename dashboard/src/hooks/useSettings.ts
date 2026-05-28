import { useFrappeGetCall, useFrappePostCall } from 'frappe-react-sdk'
import type { FrappeResponse } from '../types/api'

export interface NetzeroSettingsData {
  default_upload_limit: number
  default_retention_days: number
  allow_self_registration: boolean
  allowed_domains: string
  default_factor_dataset: string
  max_active_overrides: number
  track_override_usage: boolean
}

export interface CompanyDetailData {
  company_name: string
  company_code: string
  country: string
  default_factor_dataset: string | null
  default_reporting_year: string | null
  upload_limit_per_day: number
  upload_retention_days: number
}

export function useSettingsGet() {
  return useFrappeGetCall<FrappeResponse<NetzeroSettingsData>>(
    'netzero.api.endpoints.get_netzero_settings',
    undefined,
    'netzero_settings',
  )
}

export function useSettingsUpdate() {
  return useFrappePostCall<FrappeResponse<NetzeroSettingsData>>(
    'netzero.api.endpoints.update_netzero_settings',
  )
}

export function useCompanyDetail(company: string) {
  return useFrappeGetCall<FrappeResponse<CompanyDetailData>>(
    'netzero.api.endpoints.get_company_detail',
    company ? { company } : undefined,
    company ? `company_detail_${company}` : undefined,
  )
}
