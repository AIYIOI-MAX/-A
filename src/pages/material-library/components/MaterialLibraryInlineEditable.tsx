import { useEffect, useState, type KeyboardEvent } from 'react'

interface MaterialLibraryInlineEditableProps {
  value: string
  placeholder: string
  multiline?: boolean
  displayMode?: 'button' | 'div'
  className?: string
  displayClassName?: string
  inputClassName?: string
  onSave: (value: string) => Promise<void> | void
}

export default function MaterialLibraryInlineEditable({
  value,
  placeholder,
  multiline = false,
  displayMode = 'button',
  className,
  displayClassName,
  inputClassName,
  onSave,
}: MaterialLibraryInlineEditableProps) {
  const [editing, setEditing] = useState(false)
  const [draftValue, setDraftValue] = useState(value)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!editing) {
      setDraftValue(value)
    }
  }, [editing, value])

  async function commit(nextValue: string) {
    const normalizedValue = nextValue.trim()
    const normalizedCurrent = value.trim()

    if (normalizedValue === normalizedCurrent) {
      setEditing(false)
      setDraftValue(value)
      return
    }

    try {
      setSaving(true)
      await onSave(normalizedValue)
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (!multiline && event.key === 'Enter') {
      event.preventDefault()
      void commit(draftValue)
      return
    }

    if (multiline && event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      void commit(draftValue)
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      setEditing(false)
      setDraftValue(value)
    }
  }

  if (editing) {
    if (multiline) {
      return (
        <textarea
          className={inputClassName}
          rows={3}
          value={draftValue}
          placeholder={placeholder}
          autoFocus
          disabled={saving}
          onChange={(event) => setDraftValue(event.target.value)}
          onBlur={() => void commit(draftValue)}
          onKeyDown={handleKeyDown}
        />
      )
    }

    return (
      <input
        className={inputClassName}
        type="text"
        value={draftValue}
        placeholder={placeholder}
        autoFocus
        disabled={saving}
        onChange={(event) => setDraftValue(event.target.value)}
        onBlur={() => void commit(draftValue)}
        onKeyDown={handleKeyDown}
      />
    )
  }

  const handleStartEditing = () => {
    setDraftValue(value)
    setEditing(true)
  }

  if (displayMode === 'div') {
    return (
      <div className={className} onDoubleClick={handleStartEditing}>
        <span className={displayClassName}>{value.trim() || '-'}</span>
      </div>
    )
  }

  return (
    <button
      type="button"
      className={className}
      onDoubleClick={handleStartEditing}
    >
      <span className={displayClassName}>{value.trim() || '-'}</span>
    </button>
  )
}
