import { DATA_IMPORT_CONFIRM_TEXT } from './constants'
import { useDataImportPage } from './hooks/useDataImportPage'
import './styles/data-import.css'

function formatDateTime(value: string | null) {
  if (!value) {
    return '--'
  }

  const parsedDate = new Date(value)
  if (Number.isNaN(parsedDate.getTime())) {
    return value
  }

  return parsedDate.toLocaleString('zh-CN', {
    hour12: false,
  })
}

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`
  }

  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`
  }

  return `${(size / (1024 * 1024)).toFixed(2)} MB`
}

function getStatusLabel(status: string) {
  switch (status) {
    case 'pending':
      return '\u961f\u5217\u4e2d'
    case 'importing':
      return '\u5bfc\u5165\u4e2d'
    case 'etl_running':
      return 'ETL \u8fd0\u884c\u4e2d'
    case 'success':
      return '\u5df2\u5b8c\u6210'
    case 'failed':
      return '\u5931\u8d25'
    case 'validated':
      return '\u5df2\u6821\u9a8c'
    case 'imported':
      return '\u5df2\u5bfc\u5165'
    default:
      return status
  }
}

function DataImportPage() {
  const {
    importMode,
    selectedFileEntries,
    selectedFileCount,
    currentJob,
    loadingJob,
    submitting,
    canSubmit,
    submitHint,
    errorMessage,
    replaceMissingLabels,
    replaceConfirmationOpen,
    replaceConfirmationValue,
    setImportMode,
    selectFile,
    requestSubmit,
    closeReplaceConfirmation,
    confirmReplaceSubmission,
    setReplaceConfirmationValue,
  } = useDataImportPage()

  return (
    <div className="data-import-page">
      <section className="data-import-hero">
        <div className="data-import-hero__eyebrow">Data Import</div>
        <h1 className="data-import-hero__title">{'\u539f\u8868\u5bfc\u5165\u4e2d\u5fc3'}</h1>
        <p className="data-import-hero__desc">
          {
            '\u4e0a\u4f20\u6295\u653e\u3001\u7ebf\u7d22\u3001\u5efa\u6863\u3001\u5230\u9662\u56db\u5f20\u539f\u8868\uff0c\u540e\u7aef\u4f1a\u5728\u5199\u5165 ODS \u540e\u81ea\u52a8\u89e6\u53d1 ETL\u3002'
          }
        </p>
      </section>

      <section className="data-import-panel">
        <div className="data-import-panel__header">
          <div>
            <h2 className="data-import-panel__title">{'\u5bfc\u5165\u6a21\u5f0f'}</h2>
            <p className="data-import-panel__desc">{submitHint}</p>
          </div>
          <div className="data-import-mode-switch">
            <button
              type="button"
              className={[
                'data-import-mode-switch__button',
                importMode === 'append' ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setImportMode('append')}
            >
              {'\u8ffd\u52a0\u5bfc\u5165'}
            </button>
            <button
              type="button"
              className={[
                'data-import-mode-switch__button',
                importMode === 'replace' ? 'is-active is-danger' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setImportMode('replace')}
            >
              {'\u5168\u91cf\u8986\u76d6'}
            </button>
          </div>
        </div>

        {importMode === 'replace' ? (
          <div className="data-import-alert data-import-alert--danger">
            <strong>{'\u98ce\u9669\u63d0\u793a'}</strong>
            <span>
              {
                replaceMissingLabels.length > 0
                  ? `\u5168\u91cf\u8986\u76d6\u5fc5\u987b\u540c\u65f6\u4e0a\u4f20\u56db\u5f20\u539f\u8868\uff0c\u5f53\u524d\u7f3a\u5c11\uff1a${replaceMissingLabels.join('\u3001')}`
                  : '\u5c06\u5148\u6e05\u7a7a\u56db\u5f20 ODS \u539f\u8868\uff0c\u518d\u5199\u5165\u672c\u6b21\u5b8c\u6574\u5feb\u7167\uff0c\u5e76\u91cd\u8dd1\u6574\u6761 ETL \u94fe\u8def\u3002'
              }
            </span>
          </div>
        ) : (
          <div className="data-import-alert">
            <strong>{'\u8ffd\u52a0\u89c4\u5219'}</strong>
            <span>
              {
                '\u53ef\u5355\u72ec\u4e0a\u4f20 1 \u5230 4 \u5f20\u539f\u8868\u3002\u7cfb\u7edf\u4f1a\u6309 id \u8df3\u8fc7\u5df2\u5b58\u5728\u6570\u636e\uff0c\u4ec5\u5199\u5165\u65b0\u589e\u884c\u3002'
              }
            </span>
          </div>
        )}

        <div className="data-import-grid">
          {selectedFileEntries.map((item) => (
            <article key={item.fileKey} className="data-import-card">
              <div className="data-import-card__header">
                <div>
                  <h3 className="data-import-card__title">{item.label}</h3>
                  <p className="data-import-card__table">{item.sourceTable}</p>
                </div>
                <span className="data-import-card__format">CSV / XLSX</span>
              </div>

              <p className="data-import-card__desc">{item.description}</p>

              {item.file ? (
                <div className="data-import-card__file">
                  <strong className="data-import-card__file-name">{item.file.name}</strong>
                  <span className="data-import-card__file-meta">
                    {formatFileSize(item.file.size)}
                  </span>
                </div>
              ) : (
                <div className="data-import-card__empty">
                  {'\u5c1a\u672a\u9009\u62e9\u6587\u4ef6'}
                </div>
              )}

              <div className="data-import-card__actions">
                <label className="data-import-card__action-button">
                  <input
                    type="file"
                    accept=".csv,.xlsx"
                    className="data-import-card__input"
                    onChange={(event) =>
                      selectFile(item.fileKey, event.target.files?.[0] ?? null)
                    }
                  />
                  {item.file ? '\u66f4\u6362\u6587\u4ef6' : '\u9009\u62e9\u6587\u4ef6'}
                </label>
                {item.file ? (
                  <button
                    type="button"
                    className="data-import-card__ghost-button"
                    onClick={() => selectFile(item.fileKey, null)}
                  >
                    {'\u79fb\u9664'}
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>

        <div className="data-import-submit">
          <div className="data-import-submit__meta">
            <span>{`\u5df2\u9009\u6587\u4ef6\uff1a${selectedFileCount} / 4`}</span>
            <span>
              {
                importMode === 'replace'
                  ? '\u5168\u91cf\u8986\u76d6\u4ec5\u5728\u56db\u8868\u9f50\u5168\u65f6\u53ef\u63d0\u4ea4'
                  : '\u53ef\u4ee5\u76f4\u63a5\u89e6\u53d1\u589e\u91cf\u5bfc\u5165'
              }
            </span>
          </div>
          <button
            type="button"
            className="data-import-submit__button"
            onClick={requestSubmit}
            disabled={!canSubmit}
          >
            {
              submitting || (currentJob && ['pending', 'importing', 'etl_running'].includes(currentJob.status))
                ? '\u4efb\u52a1\u5904\u7406\u4e2d...'
                : '\u5f00\u59cb\u5bfc\u5165\u5e76\u8fd0\u884c ETL'
            }
          </button>
        </div>

        {errorMessage ? (
          <div className="data-import-feedback data-import-feedback--error">
            {errorMessage}
          </div>
        ) : null}
      </section>

      <section className="data-import-panel">
        <div className="data-import-panel__header">
          <div>
            <h2 className="data-import-panel__title">{'\u4efb\u52a1\u72b6\u6001'}</h2>
            <p className="data-import-panel__desc">
              {
                '\u4f1a\u81ea\u52a8\u8f6e\u8be2\u6700\u65b0\u4efb\u52a1\uff0c\u76f4\u5230 ODS \u5199\u5165\u548c ETL \u5168\u90e8\u5b8c\u6210\u3002'
              }
            </p>
          </div>
          {currentJob ? (
            <span className={`data-import-status-badge is-${currentJob.status}`}>
              {getStatusLabel(currentJob.status)}
            </span>
          ) : null}
        </div>

        {loadingJob ? (
          <div className="data-import-state">{'\u6b63\u5728\u6062\u590d\u4e0a\u4e00\u6b21\u5bfc\u5165\u4efb\u52a1...'}</div>
        ) : !currentJob ? (
          <div className="data-import-state">{'\u6682\u65e0\u5bfc\u5165\u4efb\u52a1\u8bb0\u5f55'}</div>
        ) : (
          <>
            <div className="data-import-job-summary">
              <div className="data-import-job-summary__item">
                <span>{'\u4efb\u52a1 ID'}</span>
                <strong>{currentJob.jobId}</strong>
              </div>
              <div className="data-import-job-summary__item">
                <span>{'\u5bfc\u5165\u6a21\u5f0f'}</span>
                <strong>
                  {currentJob.importMode === 'replace'
                    ? '\u5168\u91cf\u8986\u76d6'
                    : '\u8ffd\u52a0\u5bfc\u5165'}
                </strong>
              </div>
              <div className="data-import-job-summary__item">
                <span>{'\u521b\u5efa\u65f6\u95f4'}</span>
                <strong>{formatDateTime(currentJob.createdAt)}</strong>
              </div>
              <div className="data-import-job-summary__item">
                <span>{'\u5f00\u59cb\u65f6\u95f4'}</span>
                <strong>{formatDateTime(currentJob.startedAt)}</strong>
              </div>
              <div className="data-import-job-summary__item">
                <span>{'\u5b8c\u6210\u65f6\u95f4'}</span>
                <strong>{formatDateTime(currentJob.finishedAt)}</strong>
              </div>
              <div className="data-import-job-summary__item">
                <span>{'ETL'}</span>
                <strong>{currentJob.etlMessage || '--'}</strong>
              </div>
            </div>

            <div className="data-import-kpi-grid">
              <div className="data-import-kpi-card">
                <span>{'\u603b\u884c\u6570'}</span>
                <strong>{currentJob.summary.rowCount}</strong>
              </div>
              <div className="data-import-kpi-card">
                <span>{'\u65b0\u589e\u5199\u5165'}</span>
                <strong>{currentJob.summary.insertedRowCount}</strong>
              </div>
              <div className="data-import-kpi-card">
                <span>{'\u8df3\u8fc7\u91cd\u590d'}</span>
                <strong>{currentJob.summary.skippedRowCount}</strong>
              </div>
              <div className="data-import-kpi-card">
                <span>{'\u5220\u9664\u65e7\u6570\u636e'}</span>
                <strong>{currentJob.summary.deletedRowCount}</strong>
              </div>
            </div>

            <div className="data-import-table-wrap">
              <table className="data-import-table">
                <thead>
                  <tr>
                    <th>{'\u539f\u8868'}</th>
                    <th>{'\u6587\u4ef6\u540d'}</th>
                    <th>{'\u72b6\u6001'}</th>
                    <th>{'\u603b\u884c\u6570'}</th>
                    <th>{'\u65b0\u589e\u5199\u5165'}</th>
                    <th>{'\u8df3\u8fc7'}</th>
                    <th>{'\u5220\u9664'}</th>
                    <th>{'\u5907\u6ce8'}</th>
                  </tr>
                </thead>
                <tbody>
                  {currentJob.files.map((item) => (
                    <tr key={item.fileKey}>
                      <td>
                        <strong>{item.sourceLabel}</strong>
                        <span className="data-import-table__sub">{item.sourceTable}</span>
                      </td>
                      <td>{item.originalName}</td>
                      <td>{getStatusLabel(item.status)}</td>
                      <td>{item.rowCount}</td>
                      <td>{item.insertedRowCount}</td>
                      <td>{item.skippedRowCount}</td>
                      <td>{item.deletedRowCount}</td>
                      <td>{item.message || '--'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {currentJob.errorMessage ? (
              <div className="data-import-feedback data-import-feedback--error">
                {currentJob.errorMessage}
              </div>
            ) : null}
          </>
        )}
      </section>

      {replaceConfirmationOpen ? (
        <div className="data-import-modal-layer" role="presentation">
          <div className="data-import-modal__backdrop" onClick={closeReplaceConfirmation} />
          <section
            className="data-import-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="data-import-replace-title"
          >
            <div className="data-import-modal__header">
              <div>
                <div className="data-import-modal__eyebrow">REPLACE MODE</div>
                <h3 id="data-import-replace-title" className="data-import-modal__title">
                  {'\u786e\u8ba4\u5168\u91cf\u8986\u76d6'}
                </h3>
              </div>
              <button
                type="button"
                className="data-import-card__ghost-button"
                onClick={closeReplaceConfirmation}
              >
                {'\u5173\u95ed'}
              </button>
            </div>

            <div className="data-import-modal__body">
              <p className="data-import-modal__desc">
                {
                  '\u786e\u8ba4\u540e\u4f1a\u6e05\u7a7a\u56db\u5f20 ODS \u539f\u8868\uff0c\u5199\u5165\u4f60\u672c\u6b21\u4e0a\u4f20\u7684\u5b8c\u6574\u5feb\u7167\uff0c\u7136\u540e\u91cd\u8dd1\u6574\u6761 ETL \u94fe\u8def\u3002'
                }
              </p>

              <div className="data-import-modal__list">
                {selectedFileEntries.map((item) => (
                  <div key={item.fileKey} className="data-import-modal__list-item">
                    <span>{item.label}</span>
                    <strong>{item.file?.name || '--'}</strong>
                  </div>
                ))}
              </div>

              <label className="data-import-modal__confirm">
                <span>
                  {`\u8bf7\u8f93\u5165\u201c${DATA_IMPORT_CONFIRM_TEXT}\u201d\u540e\u7ee7\u7eed`}
                </span>
                <input
                  className="data-import-modal__input"
                  type="text"
                  value={replaceConfirmationValue}
                  onChange={(event) => setReplaceConfirmationValue(event.target.value)}
                />
              </label>
            </div>

            <div className="data-import-modal__footer">
              <button
                type="button"
                className="data-import-card__ghost-button"
                onClick={closeReplaceConfirmation}
              >
                {'\u53d6\u6d88'}
              </button>
              <button
                type="button"
                className="data-import-submit__button is-danger"
                onClick={confirmReplaceSubmission}
              >
                {'\u786e\u8ba4\u5168\u91cf\u8986\u76d6'}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}

export default DataImportPage
