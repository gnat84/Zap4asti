export interface UserAuditInfo {
  id: string | null
  email: string
  first_name?: string | null
  last_name?: string | null
  display_name: string
}

export interface Workshop {
  id: string
  name: string
  created_at: string
  updated_at?: string | null
  created_by?: string | null
  updated_by?: string | null
  deleted_at?: string | null
  deleted_by?: string | null
  created_by_user?: UserAuditInfo | null
  updated_by_user?: UserAuditInfo | null
}

export interface Section {
  id: string
  name: string
  workshop_id: string
  created_by?: string | null
  updated_by?: string | null
  created_at: string
  updated_at?: string | null
  deleted_at?: string | null
  deleted_by?: string | null
  created_by_user?: UserAuditInfo | null
  updated_by_user?: UserAuditInfo | null
}

export interface Line {
  id: string
  name: string
  description: string | null
  workshop_id: string
  section_id: string | null
  inventory_number: string | null
  photo_url: string | null
  photo_urls: string[] | null
  file_url: string | null
  file_urls: string[] | null
  manufacturer_label: string | null
  manufacturer_photo_url: string | null
  panel_photo_url: string | null
  panel_photo_urls: string[] | null
  doc_file_urls?: string[] | null
  doc_photo_urls?: string[] | null
  file_names?: Record<string, string> | null
  credentials_enabled: boolean
  credentials: Array<{ name: string; login: string; password: string }> | null
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
  deleted_at?: string | null
  deleted_by?: string | null
  created_by_user?: UserAuditInfo | null
  updated_by_user?: UserAuditInfo | null
}

export interface PartImageItem {
  id: string
  name?: string | null
  path: string
  created_at: string | null
}

export interface BatteryReplacement {
  slot_index: number
  slot_label: string
  replaced_at: string | null
  replaced_by: string | null
}

export interface BatteryMeasurement {
  slot_index: number
  slot_label: string
  voltage: number | null
  residual_capacity: number | null
}

export type BatteryPlacement = 'internal' | 'external_block'

export interface BatteryThresholds {
  good_min: number
  bad_min: number
}

export interface Part {
  id: string
  name: string
  model: string | null
  description: string | null
  photo_url: string | null
  photo_urls: string[] | null
  file_url: string | null
  file_urls: string[] | null
  file_names?: Record<string, string> | null
  link: string | null
  in_stock: boolean
  inventory_number: string | null
  storage_location: string | null
  scheme_name: string | null
  is_ups: boolean
  is_battery: boolean
  battery_placement: BatteryPlacement | null
  battery_model: string | null
  battery_size: string | null
  battery_count: number | null
  battery_replacements: BatteryReplacement[] | null
  battery_measurements: BatteryMeasurement[] | null
  has_image?: boolean
  images?: PartImageItem[] | null
  workshop_id: string
  line_id: string
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
  deleted_at?: string | null
  deleted_by?: string | null
  created_by_user?: UserAuditInfo | null
  updated_by_user?: UserAuditInfo | null
}

export interface Fault {
  id: string
  line_id: string
  workshop_id: string
  photo_url: string | null
  photo_urls: string[] | null
  symptoms: string
  resolution: string | null
  fault_date: string | null
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
  deleted_at?: string | null
  deleted_by?: string | null
}

export type UserRole = 'admin' | 'responsible' | 'user'

export interface User {
  id: string
  email: string
  role: UserRole
  first_name?: string | null
  last_name?: string | null
  is_active?: boolean
  responsible_workshop_ids?: string[]
  can_view_stock?: boolean
}

export type TrashEntityType = 'workshop' | 'section' | 'line' | 'part' | 'fault'

export interface TrashItem {
  id: string
  entity_type: TrashEntityType
  title: string
  subtitle: string | null
  location_path: string
  deleted_at: string
  expires_at: string
  deleted_by_name: string | null
}

export interface GoogleSheetStockConfig {
  sheet_url: string
  col_code_1c: string
  col_nomenclature: string
  col_quantity: string
}

export interface AppVersion {
  id: string
  version: string
  file_url: string
  created_by: string | null
  created_at: string
}

export interface CctvObject {
  id: string
  workshop_id: string
  name: string
  sort_order: number
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface CctvRecorder {
  id: string
  object_id: string
  workshop_id: string
  name: string
  serial_number: string
  ip_address: string
  model: string
  channels_total: number | null
  sort_order: number
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface CctvCamera {
  id: string
  object_id: string
  recorder_id: string | null
  workshop_id: string
  camera_number: string
  location: string
  ip_address: string
  camera_model: string
  power_connection: string
  sort_order: number
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface CctvSwitch {
  id: string
  object_id: string
  workshop_id: string
  name: string
  location: string
  ip_address: string
  model: string
  ports_info: string
  sort_order: number
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}

export interface CctvAntenna {
  id: string
  object_id: string
  workshop_id: string
  name: string
  role_type: string
  ip_address: string
  model: string
  direction_link: string
  location: string
  sort_order: number
  created_by: string | null
  updated_by: string | null
  created_at: string
  updated_at: string
}
