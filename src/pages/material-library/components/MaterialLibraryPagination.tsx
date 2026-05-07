interface MaterialLibraryPaginationProps {
  page: number
  pageCount: number
  total: number
  onPageChange: (page: number) => void
}

export default function MaterialLibraryPagination({
  page,
  pageCount,
  total,
  onPageChange,
}: MaterialLibraryPaginationProps) {
  function changePage(nextPage: number) {
    const safePage = Math.min(Math.max(nextPage, 1), Math.max(pageCount, 1))
    if (safePage !== page) {
      onPageChange(safePage)
    }
  }

  return (
    <div className="material-library-pagination">
      <div className="material-library-pagination__meta">共 {total} 条素材</div>
      <div className="material-library-pagination__actions">
        <button
          type="button"
          className="material-library-secondary-button"
          onClick={() => changePage(page - 1)}
          disabled={page <= 1}
        >
          上一页
        </button>
        <span className="material-library-pagination__page">
          {page} / {pageCount}
        </span>
        <button
          type="button"
          className="material-library-secondary-button"
          onClick={() => changePage(page + 1)}
          disabled={page >= pageCount}
        >
          下一页
        </button>
      </div>
    </div>
  )
}
