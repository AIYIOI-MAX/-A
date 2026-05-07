import { useEffect, type ReactNode } from 'react'

interface KpiProgressModalProps {
  children: ReactNode
  onClose: () => void
}

export default function KpiProgressModal({
  children,
  onClose,
}: KpiProgressModalProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow

    function handleKeyDown(event: KeyboardEvent) {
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
    <div className="kpi-progress-modal" role="dialog" aria-modal="true">
      <button
        type="button"
        className="kpi-progress-modal__backdrop"
        aria-label="关闭指标设置"
        onClick={onClose}
      />
      <div className="kpi-progress-modal__viewport">
        {children}
      </div>
    </div>
  )
}
