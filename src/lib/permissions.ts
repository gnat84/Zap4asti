import type { User, UserRole } from '@/types'

/**
 * Normalizes a role string to a supported UserRole.
 */
export function normalizeUserRole(raw: string | null | undefined): UserRole {
  if (raw === 'admin' || raw === 'responsible') return raw
  return 'user'
}

/**
 * Returns true when user is active and has administrator role.
 */
export function isActiveAdmin(user: Pick<User, 'role' | 'is_active'> | null | undefined): boolean {
  return Boolean(user && user.role === 'admin' && user.is_active !== false)
}

/**
 * Returns true when user is active and can create/edit items (sections, lines, parts, faults)
 * inside the specified workshop.
 * - admin: everywhere
 * - user: everywhere (preserves legacy behavior)
 * - responsible: strictly in assigned workshops
 */
export function canModifyWorkshopContent(
  user: Pick<User, 'role' | 'is_active' | 'responsible_workshop_ids'> | null | undefined,
  workshopId?: string | null
): boolean {
  if (!user || user.is_active === false) return false
  if (user.role === 'admin' || user.role === 'user') return true
  if (user.role === 'responsible') {
    if (!workshopId) return false
    return (user.responsible_workshop_ids ?? []).includes(workshopId)
  }
  return false
}

/**
 * Returns true when user is active and can soft-delete sections, lines, parts, or faults
 * inside the specified workshop.
 */
export function canDeleteWorkshopContent(
  user: Pick<User, 'role' | 'is_active' | 'responsible_workshop_ids'> | null | undefined,
  workshopId?: string | null
): boolean {
  if (!user || user.is_active === false) return false
  if (user.role === 'admin') return true
  if (user.role === 'responsible') {
    if (!workshopId) return false
    return (user.responsible_workshop_ids ?? []).includes(workshopId)
  }
  return false
}

/**
 * Returns true when user can create or rename a workshop object itself.
 * Responsible users cannot create, rename, or delete workshops themselves.
 */
export function canManageWorkshops(
  user: Pick<User, 'role' | 'is_active'> | null | undefined
): boolean {
  if (!user || user.is_active === false) return false
  return user.role === 'admin' || user.role === 'user'
}

/**
 * Returns true when user can delete a workshop object itself (admin only).
 */
export function canDeleteWorkshops(
  user: Pick<User, 'role' | 'is_active'> | null | undefined
): boolean {
  return isActiveAdmin(user)
}

/**
 * Returns human-readable Russian label for a user role.
 */
export function formatRoleLabel(role: string | null | undefined): string {
  if (role === 'admin') return 'Администратор'
  if (role === 'responsible') return 'Ответственный'
  return 'Пользователь'
}

/**
 * Returns true when active user can see the "Склад" button in the sidebar.
 */
export function canAccessStock(
  user: Pick<User, 'role' | 'is_active' | 'can_view_stock'> | null | undefined
): boolean {
  if (!user || user.is_active === false) return false
  if (user.role === 'admin') return true
  return user.can_view_stock === true
}

/**
 * Returns true when active user can view "Видеонаблюдение" objects & cameras
 * (admin or responsible assigned specifically to that workshop).
 */
export function canViewCctv(
  user: Pick<User, 'role' | 'is_active' | 'responsible_workshop_ids'> | null | undefined,
  workshopId?: string | null
): boolean {
  return canDeleteWorkshopContent(user, workshopId)
}
