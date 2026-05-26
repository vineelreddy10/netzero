export interface FrappeResponse<T> {
  message: T
  _server_messages?: string[]
}

export interface FrappeDocListResponse<T> {
  data: T[]
}

export interface FrappeError {
  exc_type: string
  exception: string
  _server_messages: string[]
}

export interface FileUploadResponse {
  file_url: string
  file_name: string
}
