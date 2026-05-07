import { useEffect, type ReactNode } from 'react'

interface AccountOperationsModalProps {
  children: ReactNode
  onClose: () => void
  size?: 'default' | 'wide' | 'full'
}

export default function AccountOperationsModal({
  children,
  onClose,
  size = 'wide',
}: AccountOperationsModalProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  return (
    <div className="account-operations-modal" role="dialog" aria-modal="true">
      <button
        type="button"
        className="account-operations-modal__backdrop"
        aria-label="关闭弹窗"
        onClick={onClose}
      />
      <div className={`account-operations-modal__viewport account-operations-modal__viewport--${size}`}>
        {children}
      </div>
    </div>
  )
}
