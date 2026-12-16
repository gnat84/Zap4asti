import { useState, useRef, useMemo } from 'react'
import { useAuth } from '@/hooks/useAuth'
import { useWorkshops } from '@/hooks/useWorkshops'
import { Navigate } from 'react-router-dom'
import { Breadcrumb } from '@/components/Breadcrumb'
import { formatRoleLabel } from '@/lib/permissions'
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useResetPassword,
  useToggleRole,
  useSetUserActiveStatus,
  type ProfileUser,
} from '@/hooks/useUsers'
import { Users, Shield, ShieldOff, Plus, Key, Trash2, Pencil, X, UserX, UserCheck, UserCog } from 'lucide-react'
import { useBackButtonHandler } from '@/hooks/useBackButton'
import { useUnsavedClose } from '@/hooks/useUnsavedClose'
import { formatDate } from '@/lib/utils'

export function AdminPage() {
  const { user: currentUser, isAdmin, loading: authLoading } = useAuth()
  const [showCreate, setShowCreate] = useState(false)
  const [editingUser, setEditingUser] = useState<ProfileUser | null>(null)
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [actionError, setActionError] = useState('')

  useBackButtonHandler(showCreate || Boolean(editingUser), () => {
    setShowCreate(false)
    setEditingUser(null)
  })

  const { data: users = [], isLoading, error } = useUsers()
  const { data: workshops = [] } = useWorkshops()
  const workshopNameById = useMemo(() => {
    const map: Record<string, string> = {}
    workshops.forEach((w) => {
      map[w.id] = w.name
    })
    return map
  }, [workshops])
  const deleteUserMutation = useDeleteUser()
  const resetPasswordMutation = useResetPassword()
  const toggleRoleMutation = useToggleRole()
  const setActiveMutation = useSetUserActiveStatus()

  const activeCount = users.filter((u) => u.is_active !== false).length
  const inactiveCount = users.length - activeCount
  const filteredUsers = users.filter((u) => {
    const isActive = u.is_active !== false
    if (statusFilter === 'active') return isActive
    if (statusFilter === 'inactive') return !isActive
    return true
  })

  const handleToggleRole = (user: ProfileUser) => {
    setActionError('')
    const newRole = user.role === 'admin' ? 'user' : 'admin'
    toggleRoleMutation.mutate(
      { userId: user.id, newRole },
      { onError: (e) => setActionError(e.message) }
    )
  }

  const handleToggleActive = (user: ProfileUser) => {
    setActionError('')
    const isCurrentlyActive = user.is_active !== false
    if (isCurrentlyActive && user.id === currentUser?.id) {
      setActionError('Нельзя деактивировать самого себя')
      return
    }
    const label = [user.last_name, user.first_name].filter(Boolean).join(' ').trim() || user.email
    const msg = isCurrentlyActive
      ? `Деактивировать пользователя ${label}? Вход в систему будет заблокирован, но его история и записи сохранятся.`
      : `Активировать пользователя ${label}?`
    if (!confirm(msg)) return
    setActiveMutation.mutate(
      { userId: user.id, active: !isCurrentlyActive },
      { onError: (e) => setActionError(e.message) }
    )
  }

  const handleResetPassword = (user: ProfileUser) => {
    setActionError('')
    const newPass = prompt(`Новый пароль для ${user.email}:`)
    if (!newPass || newPass.length < 6) return
    resetPasswordMutation.mutate(
      { userId: user.id, newPassword: newPass },
      {
        onSuccess: () => alert('Пароль обновлён'),
        onError: (e) => setActionError(e.message),
      }
    )
  }

  const handleDelete = (user: ProfileUser) => {
    setActionError('')
    if (!confirm(`Удалить пользователя ${user.email}?`)) return
    deleteUserMutation.mutate(user.id, {
      onError: (e) => setActionError(e.message),
    })
  }

  if (authLoading) return <p className="text-gray-500 py-8 text-center">Загрузка...</p>
  if (!isAdmin) return <Navigate to="/" replace />

  return (
    <div>
      <Breadcrumb items={[{ label: 'Пользователи', path: '/admin' }]} />
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-xl md:text-2xl font-bold">Пользователи</h2>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Добавить
        </button>
      </div>

      {(error || actionError) && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          {actionError || error?.message}
        </div>
      )}

      {users.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              statusFilter === 'all'
                ? 'bg-blue-50 border-blue-300 text-blue-700'
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            Все ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('active')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              statusFilter === 'active'
                ? 'bg-green-50 border-green-300 text-green-700'
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            Активные ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('inactive')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              statusFilter === 'inactive'
                ? 'bg-red-50 border-red-300 text-red-700'
                : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            Деактивированные ({inactiveCount})
          </button>
        </div>
      )}

      {isLoading ? (
        <p className="text-gray-500 py-8 text-center">Загрузка...</p>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((u) => {
            const fullName = [u.last_name, u.first_name].filter(Boolean).join(' ').trim()
            const isActive = u.is_active !== false
            const isSelf = u.id === currentUser?.id
            return (
              <div
                key={u.id}
                className={`border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 ${
                  isActive
                    ? 'bg-white border-gray-200'
                    : 'bg-gray-50 border-gray-200 opacity-80'
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      !isActive
                        ? 'bg-red-100'
                        : u.role === 'admin'
                          ? 'bg-purple-100'
                          : u.role === 'responsible'
                            ? 'bg-blue-100'
                            : 'bg-gray-100'
                    }`}
                  >
                    {!isActive ? (
                      <UserX className="w-5 h-5 text-red-600" />
                    ) : u.role === 'admin' ? (
                      <Shield className="w-5 h-5 text-purple-600" />
                    ) : u.role === 'responsible' ? (
                      <UserCog className="w-5 h-5 text-blue-600" />
                    ) : (
                      <Users className="w-5 h-5 text-gray-500" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    {fullName ? (
                      <>
                        <p className="font-semibold text-gray-900 truncate">{fullName}</p>
                        <p className="text-xs text-gray-500 truncate">{u.email}</p>
                      </>
                    ) : (
                      <p className="font-semibold text-gray-900 truncate">{u.email}</p>
                    )}
                    <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-gray-500 mt-1 items-center">
                      <span
                        className={`px-1.5 py-0.5 rounded font-medium ${
                          u.role === 'admin'
                            ? 'bg-purple-100 text-purple-700'
                            : u.role === 'responsible'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {formatRoleLabel(u.role)}
                      </span>
                      {u.role === 'responsible' && (
                        <span className="text-blue-700">
                          {(u.responsible_workshop_ids ?? []).length > 0
                            ? `Цеха: ${(u.responsible_workshop_ids ?? []).map((wid) => workshopNameById[wid] || '...').join(', ')}`
                            : 'Цеха не выбраны'}
                        </span>
                      )}
                      {(u.role === 'admin' || u.can_view_stock) && (
                        <span className="px-1.5 py-0.5 rounded font-medium bg-emerald-100 text-emerald-700">
                          Склад
                        </span>
                      )}
                      {!isActive && (
                        <span className="px-1.5 py-0.5 rounded font-medium bg-red-100 text-red-700">
                          Деактивирован
                        </span>
                      )}
                      <span>Создан: {formatDate(u.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => setEditingUser(u)}
                    className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors"
                    title="Редактировать"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleToggleRole(u)}
                    className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                    title={u.role === 'admin' ? 'Снять admin' : 'Сделать admin'}
                  >
                    {u.role === 'admin' ? (
                      <ShieldOff className="w-4 h-4 text-purple-600" />
                    ) : (
                      <Shield className="w-4 h-4 text-gray-400" />
                    )}
                  </button>
                  <button
                    onClick={() => handleResetPassword(u)}
                    className="p-2 rounded-lg hover:bg-gray-100 transition-colors"
                    title="Сменить пароль"
                  >
                    <Key className="w-4 h-4 text-gray-400" />
                  </button>
                  <button
                    onClick={() => handleToggleActive(u)}
                    disabled={isActive && isSelf}
                    className={`p-2 rounded-lg transition-colors ${
                      isActive && isSelf
                        ? 'opacity-30 cursor-not-allowed'
                        : isActive
                          ? 'hover:bg-amber-50'
                          : 'hover:bg-green-50'
                    }`}
                    title={
                      isActive && isSelf
                        ? 'Нельзя деактивировать себя'
                        : isActive
                          ? 'Деактивировать'
                          : 'Активировать'
                    }
                  >
                    {isActive ? (
                      <UserX className="w-4 h-4 text-amber-600" />
                    ) : (
                      <UserCheck className="w-4 h-4 text-green-600" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(u)}
                    className="p-2 rounded-lg hover:bg-red-50 transition-colors"
                    title="Удалить"
                  >
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </button>
                </div>
              </div>
            )
          })}
          {filteredUsers.length === 0 && (
            <p className="text-center text-gray-500 py-8">Нет пользователей</p>
          )}
        </div>
      )}

      {showCreate && (
        <UserModal onClose={() => setShowCreate(false)} />
      )}

      {editingUser && (
        <UserModal initialData={editingUser} onClose={() => setEditingUser(null)} />
      )}
    </div>
  )
}

interface UserModalProps {
  initialData?: ProfileUser | null
  onClose: () => void
}

function UserModal({ initialData, onClose }: UserModalProps) {
  const isEditing = Boolean(initialData)
  const { data: workshops = [] } = useWorkshops()
  const [firstName, setFirstName] = useState(initialData?.first_name ?? '')
  const [lastName, setLastName] = useState(initialData?.last_name ?? '')
  const [email, setEmail] = useState(initialData?.email ?? '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState(initialData?.role ?? 'user')
  const [selectedWorkshopIds, setSelectedWorkshopIds] = useState<string[]>(
    initialData?.responsible_workshop_ids ?? []
  )
  const [canViewStock, setCanViewStock] = useState<boolean>(
    Boolean(initialData?.can_view_stock)
  )
  const [error, setError] = useState('')

  const initialSnapshotRef = useRef(
    JSON.stringify({
      firstName: initialData?.first_name ?? '',
      lastName: initialData?.last_name ?? '',
      email: initialData?.email ?? '',
      password: '',
      role: initialData?.role ?? 'user',
      selectedWorkshopIds: initialData?.responsible_workshop_ids ?? [],
      canViewStock: Boolean(initialData?.can_view_stock),
    })
  )
  const isDirty =
    JSON.stringify({
      firstName,
      lastName,
      email,
      password,
      role,
      selectedWorkshopIds,
      canViewStock,
    }) !== initialSnapshotRef.current
  const requestClose = useUnsavedClose(isDirty, onClose)

  const createUserMutation = useCreateUser()
  const updateUserMutation = useUpdateUser()

  const toggleWorkshopSelection = (workshopId: string) => {
    setSelectedWorkshopIds((prev) =>
      prev.includes(workshopId) ? prev.filter((id) => id !== workshopId) : [...prev, workshopId]
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    if (role === 'responsible' && selectedWorkshopIds.length === 0) {
      setError('Выберите хотя бы один цех для роли «Ответственный»')
      return
    }

    if (isEditing && initialData) {
      updateUserMutation.mutate(
        {
          userId: initialData.id,
          firstName: firstName || null,
          lastName: lastName || null,
          email: email || null,
          role,
          responsibleWorkshopIds: role === 'responsible' ? selectedWorkshopIds : [],
          canViewStock: role === 'admin' ? true : canViewStock,
        },
        {
          onSuccess: () => onClose(),
          onError: (e) => setError(e.message),
        }
      )
    } else {
      createUserMutation.mutate(
        {
          email,
          password,
          firstName: firstName || null,
          lastName: lastName || null,
          role,
          responsibleWorkshopIds: role === 'responsible' ? selectedWorkshopIds : [],
          canViewStock: role === 'admin' ? true : canViewStock,
        },
        {
          onSuccess: () => onClose(),
          onError: (e) => setError(e.message),
        }
      )
    }
  }

  const isPending = createUserMutation.isPending || updateUserMutation.isPending

  return (
    <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl sm:rounded-lg p-6 w-full sm:max-w-md sm:m-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">
            {isEditing ? 'Редактировать пользователя' : 'Новый пользователь'}
          </h2>
          <button type="button" onClick={requestClose} className="p-1 text-gray-500 hover:text-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Фамилия</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Иванов"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Имя</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Иван"
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
              required
            />
          </div>

          {!isEditing && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Пароль</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base"
                required
                minLength={6}
                placeholder="Минимум 6 символов"
              />
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Роль</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-base bg-white"
            >
              <option value="user">Пользователь (user)</option>
              <option value="responsible">Ответственный за цех(а) (responsible)</option>
              <option value="admin">Администратор (admin)</option>
            </select>
          </div>

          {role === 'responsible' && (
            <div className="p-3 bg-blue-50/60 border border-blue-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900">
                  Ответственный за цеха ({selectedWorkshopIds.length})
                </span>
                {workshops.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedWorkshopIds(
                        selectedWorkshopIds.length === workshops.length
                          ? []
                          : workshops.map((w) => w.id)
                      )
                    }
                    className="text-xs text-blue-600 hover:underline"
                  >
                    {selectedWorkshopIds.length === workshops.length ? 'Снять все' : 'Выбрать все'}
                  </button>
                )}
              </div>
              {workshops.length === 0 ? (
                <p className="text-xs text-gray-500">Нет доступных цехов</p>
              ) : (
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {workshops.map((w) => (
                    <label
                      key={w.id}
                      className="flex items-center gap-2.5 p-1.5 rounded hover:bg-blue-100/50 cursor-pointer text-sm text-gray-800"
                    >
                      <input
                        type="checkbox"
                        checked={selectedWorkshopIds.includes(w.id)}
                        onChange={() => toggleWorkshopSelection(w.id)}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span className="truncate">{w.name}</span>
                    </label>
                  ))}
                </div>
              )}
              <p className="text-xs text-blue-700">
                В выбранных цехах может создавать, редактировать и удалять карточки; в остальных цехах — только просмотр и копирование к себе.
              </p>
            </div>
          )}

          <div>
            <label className="flex items-center gap-2.5 cursor-pointer text-sm text-gray-800">
              <input
                type="checkbox"
                checked={role === 'admin' ? true : canViewStock}
                disabled={role === 'admin'}
                onChange={(e) => setCanViewStock(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 disabled:opacity-60"
              />
              <span>
                Показывать кнопку «Склад» (таблица остатков)
                {role === 'admin' && ' — всегда для admin'}
              </span>
            </label>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={requestClose}
              className="flex-1 px-4 py-2.5 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium"
            >
              {isPending ? 'Сохранение...' : isEditing ? 'Сохранить' : 'Создать'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
