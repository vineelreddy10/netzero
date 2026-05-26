import { useState } from 'react'
import {
  useFrappeGetCall,
  useFrappePostCall,
  useFrappeGetDocList,
  useFrappeFileUpload,
} from 'frappe-react-sdk'
import type {
  DataUpload,
  UploadResult,
  DataQuality,
} from '../types/emission'
import type { FrappeResponse } from '../types/api'

export function useUploadList() {
  return useFrappeGetDocList<DataUpload>('Data Upload', {
    fields: ['name', 'title', 'status', 'total_records', 'total_co2e', 'creation'],
    orderBy: { field: 'creation', order: 'desc' },
    limit: 50,
  })
}

export function useUploadDetail(name: string | null) {
  return useFrappeGetCall<FrappeResponse<DataUpload>>(
    'netzero.api.endpoints.get_upload_detail',
    name ? { name } : undefined,
    name ? `upload_detail_${name}` : undefined,
  )
}

export function useUploadFile() {
  const { call: frappeCall, loading: processingLoading, error, reset } = useFrappePostCall<FrappeResponse<UploadResult>>(
    'netzero.api.endpoints.upload_data_file',
  )
  const { upload: uploadFileApi, loading: uploadLoading } = useFrappeFileUpload()

  const uploadFile = async (file: File, title?: string, year?: string) => {
    try {
      const fileResult = await uploadFileApi(file, { isPrivate: false } as any)
      const result = await frappeCall({
        file_url: fileResult.file_url,
        file_name: file.fileName ?? file.name,
        title: title || file.name,
        year: year || String(new Date().getFullYear()),
      })
      return result
    } catch (err) {
      console.error('Upload failed:', err)
      throw err
    }
  }

  return {
    call: uploadFile,
    loading: processingLoading || uploadLoading,
    error,
    reset,
  }
}

export function useUploadCall() {
  return useFrappePostCall<FrappeResponse<UploadResult>>(
    'netzero.api.endpoints.upload_data_file',
  )
}

export function useDataQuality() {
  const result = useFrappeGetCall<FrappeResponse<DataQuality>>(
    'netzero.api.endpoints.get_data_quality',
    undefined,
    'data_quality',
    {},
  )
  
  const data: DataQuality = result.data?.message ?? {
    scope_1_pct: 0,
    scope_2_pct: 0,
    scope_3_pct: 0,
    total_records: 0,
    matched_records: 0,
  }
  
  return {
    ...result,
    data,
  }
}
