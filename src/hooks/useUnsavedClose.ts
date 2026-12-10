import { useCallback } from 'react'
import { useBackButtonHandler } from './useBackButton'

export const DISCARD_CONFIRM_MESSAGE = 'Вы хотите отменить исправления?'

export function useUnsavedClose(isDirty: boolean, onClose: () => void) {
  const handleClose = useCallback(() => {
    if (!isDirty || window.confirm(DISCARD_CONFIRM_MESSAGE)) {
      onClose()
    }
  }, [isDirty, onClose])

  useBackButtonHandler(true, handleClose)

  return handleClose
}
