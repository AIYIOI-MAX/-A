import type { MaterialLibraryItem } from '../types'
import { formatMaterialLibraryCount, formatMaterialLibraryDate } from '../utils/format'

interface MaterialLibraryTableProps {
  items: MaterialLibraryItem[]
  saving: boolean
  onChange: (
    canonicalMaterialName: string,
    field: 'editorName' | 'copywriterName' | 'manualType' | 'remark',
    value: string,
  ) => void
  onSaveRow: (canonicalMaterialName: string) => void
}

export default function MaterialLibraryTable({
  items,
  saving,
  onChange,
  onSaveRow,
}: MaterialLibraryTableProps) {
  return (
    <section className="material-library-panel material-library-panel--table">
      <div className="material-library-table-shell">
        <table className="material-library-table">
          <thead>
            <tr>
              <th>素材</th>
              <th>素材 ID 个数</th>
              <th>原始类型 / 模块</th>
              <th>首次上线</th>
              <th>最近上线</th>
              <th>剪辑</th>
              <th>文案</th>
              <th>人工类型</th>
              <th>备注</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.canonicalMaterialName}>
                <td>
                  <div className="material-library-table__title">{item.primaryMaterialName}</div>
                  <div className="material-library-table__sub">{item.canonicalMaterialName}</div>
                </td>
                <td>{formatMaterialLibraryCount(item.materialIdCount)}</td>
                <td>
                  <div>{item.typeName || '--'}</div>
                  <div className="material-library-table__sub">{item.moduleName || '--'}</div>
                </td>
                <td>{formatMaterialLibraryDate(item.firstOnlineDate)}</td>
                <td>{formatMaterialLibraryDate(item.lastOnlineDate)}</td>
                <td>
                  <input
                    className="material-library-input"
                    value={item.editorName}
                    onChange={(event) =>
                      onChange(item.canonicalMaterialName, 'editorName', event.target.value)
                    }
                    placeholder="剪辑"
                  />
                </td>
                <td>
                  <input
                    className="material-library-input"
                    value={item.copywriterName}
                    onChange={(event) =>
                      onChange(item.canonicalMaterialName, 'copywriterName', event.target.value)
                    }
                    placeholder="文案"
                  />
                </td>
                <td>
                  <input
                    className="material-library-input"
                    value={item.manualType}
                    onChange={(event) =>
                      onChange(item.canonicalMaterialName, 'manualType', event.target.value)
                    }
                    placeholder="类型"
                  />
                </td>
                <td>
                  <textarea
                    className="material-library-textarea"
                    value={item.remark}
                    onChange={(event) =>
                      onChange(item.canonicalMaterialName, 'remark', event.target.value)
                    }
                    placeholder="备注"
                    rows={3}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className="material-library-secondary-button"
                    onClick={() => onSaveRow(item.canonicalMaterialName)}
                    disabled={saving}
                  >
                    单行保存
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
