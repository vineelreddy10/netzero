import {
  useFrappeGetCall,
  useFrappePostCall,
  useFrappeFileUpload,
} from 'frappe-react-sdk'
import type {
  EmissionFactorListResponse,
  EmissionFactorUploadResponse,
  EmissionFactorDeleteResponse,
  DatasetListResponse,
  DatasetUploadResponse,
  DatasetActivateResponse,
} from '../types/emission'
import type { FrappeResponse } from '../types/api'

export function useFactorList(year?: string, scope?: string, level_1?: string, limit = 50, offset = 0) {
  return useFrappeGetCall<FrappeResponse<EmissionFactorListResponse>>(
    'netzero.api.emission_factors.list_emission_factors',
    { year, scope, level_1, limit: String(limit), offset: String(offset) },
    `factors_${year || 'all'}_${scope || 'all'}_${offset}`,
  )
}

export function useFactorUpload() {
  const { call, loading, error, reset } = useFrappePostCall<FrappeResponse<EmissionFactorUploadResponse>>(
    'netzero.api.emission_factors.upload_emission_factors',
  )
  const { upload: uploadFileApi, loading: fileLoading } = useFrappeFileUpload()

  const uploadFile = async (file: File, default_year?: string, replace_year = false) => {
    const fileResult = await uploadFileApi(file, { isPrivate: false } as any)
    const result = await call({ file_url: fileResult.file_url, default_year: default_year || '', replace_year: String(replace_year) })
    return result
  }

  return { call: uploadFile, loading: loading || fileLoading, error, reset }
}

export function useFactorDeleteAll() {
  return useFrappePostCall<FrappeResponse<EmissionFactorDeleteResponse>>(
    'netzero.api.emission_factors.delete_all_emission_factors',
  )
}

export function useFactorDelete() {
  return useFrappePostCall<FrappeResponse<EmissionFactorDeleteResponse>>(
    'netzero.api.emission_factors.delete_emission_factor',
  )
}

export function useDatasetList() {
  return useFrappeGetCall<FrappeResponse<DatasetListResponse>>(
    'netzero.api.emission_factors.list_datasets',
    undefined,
    'datasets',
  )
}

export function useDatasetUpload() {
  const { call, loading, error, reset } = useFrappePostCall<FrappeResponse<DatasetUploadResponse>>(
    'netzero.api.emission_factors.upload_dataset',
  )
  const { upload: uploadFileApi, loading: fileLoading } = useFrappeFileUpload()

  const uploadFile = async (file: File, dataset: string, default_year?: string, replace_year = false) => {
    const fileResult = await uploadFileApi(file, { isPrivate: false } as any)
    const result = await call({
      file_url: fileResult.file_url,
      dataset,
      default_year: default_year || '',
      replace_year: String(replace_year),
    })
    return result
  }

  return { call: uploadFile, loading: loading || fileLoading, error, reset }
}

export function useDatasetActivate() {
  return useFrappePostCall<FrappeResponse<DatasetActivateResponse>>(
    'netzero.api.emission_factors.activate_dataset',
  )
}
