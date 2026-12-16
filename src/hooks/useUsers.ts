import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { createUser, updateUser, deleteUser, resetPassword, setUserActiveStatus } from '@/lib/adminApi'

export interface ProfileUser {
  id: string
  email: string
  role: string
  first_name?: string | null
  last_name?: string | null
  is_active?: boolean
  deactivated_at?: string | null
  responsible_workshop_ids?: string[] | null
  can_view_stock?: boolean
  created_at: string
}

export const userKeys = {
  all: ['users'] as const,
}

export function useUsers() {
  return useQuery({
    queryKey: userKeys.all,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as ProfileUser[]
    },
  })
}

export function useCreateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      email,
      password,
      firstName,
      lastName,
      role,
      responsibleWorkshopIds,
      canViewStock,
    }: {
      email: string
      password: string
      firstName?: string | null
      lastName?: string | null
      role?: string
      responsibleWorkshopIds?: string[]
      canViewStock?: boolean
    }) => {
      return createUser(email, password, {
        firstName,
        lastName,
        role,
        responsibleWorkshopIds,
        canViewStock,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
    },
  })
}

export function useUpdateUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({
      userId,
      ...data
    }: {
      userId: string
      firstName?: string | null
      lastName?: string | null
      email?: string | null
      role?: string | null
      responsibleWorkshopIds?: string[]
      canViewStock?: boolean
    }) => {
      return updateUser(userId, data)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
    },
  })
}

export function useDeleteUser() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (userId: string) => {
      return deleteUser(userId)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
    },
  })
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async ({ userId, newPassword }: { userId: string; newPassword: string }) => {
      return resetPassword(userId, newPassword)
    },
  })
}

export function useToggleRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ userId, newRole }: { userId: string; newRole: string }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ role: newRole })
        .eq('id', userId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
    },
  })
}

export function useSetUserActiveStatus() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ userId, active }: { userId: string; active: boolean }) => {
      return setUserActiveStatus(userId, active)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.all })
    },
  })
}
