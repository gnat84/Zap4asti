import { createContext } from 'react'
import type { User } from '@/types'

export interface AuthContextType {
  user: User | null
  loading: boolean
  isAdmin: boolean
  isResponsible: boolean
  responsibleWorkshopIds: string[]
  canViewStock: boolean
  canManageWorkshops: boolean
  canDeleteWorkshops: boolean
  canModifyInWorkshop: (workshopId?: string | null) => boolean
  canDeleteInWorkshop: (workshopId?: string | null) => boolean
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>
  signOut: () => Promise<void>
}

export const DEACTIVATED_NOTICE_KEY = 'auth_deactivated_notice'

export const AuthContext = createContext<AuthContextType | undefined>(undefined)
