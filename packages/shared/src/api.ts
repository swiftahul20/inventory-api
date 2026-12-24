export interface PaginationMeta {
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface ValidationErrorItem {
  path: string
  message: string
}

export interface ApiResponse<T = unknown, M = PaginationMeta> {
  code: number
  success: boolean
  message: string
  data?: T
  meta?: M
  error?: ValidationErrorItem[] | string | unknown
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: PaginationMeta
}
