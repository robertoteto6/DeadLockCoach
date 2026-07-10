import './Pagination.css';

export default function Pagination({ currentPage, totalPages, onPageChange }) {
  const safeTotalPages = Math.max(0, Math.floor(Number(totalPages) || 0));
  const safeCurrentPage = Math.min(
    Math.max(1, Math.floor(Number(currentPage) || 1)),
    Math.max(safeTotalPages, 1)
  );
  if (safeTotalPages <= 1) return null;

  const handlePageChange = (p) => {
    const nextPage = Math.min(Math.max(1, p), safeTotalPages);
    onPageChange(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.dispatchEvent(
      new CustomEvent("app-title-update", {
        detail: `Página ${nextPage} de ${safeTotalPages}`,
      })
    );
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
    <nav className="pagination" aria-label="Paginación">
      <button
        className="pagination-btn"
        disabled={safeCurrentPage === 1}
        onClick={() => handlePageChange(safeCurrentPage - 1)}
        aria-label="Página anterior"
      >
        ←
      </button>
      {start > 1 && (
        <>
          <button className="pagination-btn" onClick={() => handlePageChange(1)} aria-label="Ir a página 1">1</button>
          {start > 2 && <span className="pagination-dots" aria-hidden="true">...</span>}
        </>
      )}
      {pages.map(p => (
        <button
          key={p}
          className={`pagination-btn ${p === safeCurrentPage ? 'active' : ''}`}
          onClick={() => handlePageChange(p)}
          aria-label={`Ir a página ${p}`}
          aria-current={p === safeCurrentPage ? 'page' : undefined}
        >
          {p}
        </button>
      ))}
      {end < safeTotalPages && (
        <>
          {end < safeTotalPages - 1 && <span className="pagination-dots" aria-hidden="true">...</span>}
          <button className="pagination-btn" onClick={() => handlePageChange(safeTotalPages)} aria-label={`Ir a página ${safeTotalPages}`}>{safeTotalPages}</button>
        </>
      )}
      <button
        className="pagination-btn"
        disabled={safeCurrentPage === safeTotalPages}
        onClick={() => handlePageChange(safeCurrentPage + 1)}
        aria-label="Página siguiente"
      >
        →
      </button>
    </nav>
  );
}
