import { useEffect, type ReactNode } from 'react'

interface AccountOperationsDetailDrawerProps {
  title: string
  breadcrumbItems?: string[]
  onBack?: () => void
  onClose: () => void
  children: ReactNode
}

export default function AccountOperationsDetailDrawer({
  title,
  breadcrumbItems = [],
  onBack,
  onClose,
  children,
}: AccountOperationsDetailDrawerProps) {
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
    <div className="account-operations-drawer" role="dialog" aria-modal="true" aria-label={title}>
      <button
        type="button"
        className="account-operations-drawer__backdrop"
        aria-label="关闭详情"
        onClick={onClose}
      />

      <aside className="account-operations-drawer__panel">
        <header className="account-operations-drawer__header">
          <div className="account-operations-drawer__header-main">
            <div className="account-operations-drawer__eyebrow">Detail Drawer</div>
            <h2 className="account-operations-drawer__title">{title}</h2>
            {breadcrumbItems.length > 0 ? (
              <div className="account-operations-drawer__breadcrumbs" aria-label="当前层级">
                {breadcrumbItems.map((item) => (
                  <span key={item} className="account-operations-drawer__breadcrumb">
                    {item}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="account-operations-drawer__actions">
            {onBack ? (
              <button
                type="button"
                className="account-operations-secondary-button"
                onClick={onBack}
              >
                返回上一级
              </button>
            ) : null}

            <button
              type="button"
              className="account-operations-secondary-button"
              onClick={onClose}
            >
              关闭
            </button>
          </div>
        </header>

        <div className="account-operations-drawer__content">{children}</div>
      </aside>
    </div>
  )
}
