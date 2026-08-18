import { scrollToPosition } from "../../utils/shared";
import { useI18n } from "../../i18n/I18nProvider";
import "./Pagination.css";

export default function Pagination({ currentPage, totalPages, onPageChange }) {
  const { t } = useI18n();
  const safeTotalPages = Math.max(0, Math.floor(Number(totalPages) || 0));
  const safeCurrentPage = Math.min(
    Math.max(1, Math.floor(Number(currentPage) || 1)),
    Math.max(safeTotalPages, 1)
  );
  if (safeTotalPages <= 1) return null;

  const handlePageChange = (p) => {
    const nextPage = Math.min(Math.max(1, p), safeTotalPages);
    onPageChange(nextPage);
    // Keep scroll restoration local to the list; don't overwrite document title.
    scrollToPosition({ top: 0 });
  };

  const pages = [];
  const maxVisible = 5;
  let start = Math.max(1, safeCurrentPage - Math.floor(maxVisible / 2));
  let end = Math.min(safeTotalPages, start + maxVisible - 1);
  start = Math.max(1, end - maxVisible + 1);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  return (
    <nav className="pagination" aria-label={t("pagination.nav")}>
      <button
        className="pagination-btn"
        disabled={safeCurrentPage === 1}
        onClick={() => handlePageChange(safeCurrentPage - 1)}
        aria-label={t("pagination.prev")}
      >
        ←
      </button>
      {start > 1 && (
        <>
          <button className="pagination-btn" onClick={() => handlePageChange(1)} aria-label={t("pagination.first")}>1</button>
          {start > 2 && <span className="pagination-dots" aria-hidden="true">...</span>}
        </>
      )}
      {pages.map(p => (
        <button
          key={p}
          className={`pagination-btn ${p === safeCurrentPage ? 'active' : ''}`}
          onClick={() => handlePageChange(p)}
          aria-label={t("pagination.goTo", { page: p })}
          aria-current={p === safeCurrentPage ? 'page' : undefined}
        >
          {p}
        </button>
      ))}
      {end < safeTotalPages && (
        <>
          {end < safeTotalPages - 1 && <span className="pagination-dots" aria-hidden="true">...</span>}
          <button className="pagination-btn" onClick={() => handlePageChange(safeTotalPages)} aria-label={t("pagination.goTo", { page: safeTotalPages })}>{safeTotalPages}</button>
        </>
      )}
      <button
        className="pagination-btn"
        disabled={safeCurrentPage === safeTotalPages}
        onClick={() => handlePageChange(safeCurrentPage + 1)}
        aria-label={t("pagination.next")}
      >
        →
      </button>
    </nav>
  );
}
