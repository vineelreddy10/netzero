import { useFrappeGetCall, useFrappePostCall } from 'frappe-react-sdk'
import type {
  OverrideListResponse,
  OverrideAuditSummary,
  OverrideActionResponse,
} from '../types/overrides'
import type { FrappeResponse } from '../types/api'

export function useCurrentCompany() {
  return useFrappeGetCall<FrappeResponse<{ company: string }>>(
    'netzero.api.overrides.get_current_company',
    undefined,
    'current_company',
  )
}

export function useOverrideList(
  company: string,
  year?: string,
  factorId?: string,
  scope?: string,
  status?: string,
  limit = 50,
  offset = 0,
) {
  return useFrappeGetCall<FrappeResponse<OverrideListResponse>>(
    'netzero.api.overrides.list_company_overrides',
    {
      company,
      year: year || undefined,
      factor_id: factorId || undefined,
      scope: scope || undefined,
      status: status || undefined,
      limit: String(limit),
      offset: String(offset),
    },
    `overrides_${company}_${year || 'all'}_${scope || 'all'}_${status || 'all'}_${offset}`,
  )
}

export function useOverrideStats(company: string) {
  return useFrappeGetCall<FrappeResponse<OverrideAuditSummary>>(
    'netzero.api.overrides.get_override_stats',
    { company },
    `override_stats_${company}`,
  )
}

export function useCreateOverride() {
  return useFrappePostCall<FrappeResponse<OverrideActionResponse>>(
    'netzero.api.overrides.create_override',
  )
}

export function useDisableOverride() {
  return useFrappePostCall<FrappeResponse<OverrideActionResponse>>(
    'netzero.api.overrides.disable_override',
  )
}

export function useReEnableOverride() {
  return useFrappePostCall<FrappeResponse<OverrideActionResponse>>(
    'netzero.api.overrides.re_enable_override',
  )
}
