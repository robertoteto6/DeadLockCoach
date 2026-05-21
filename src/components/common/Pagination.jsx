import './Pagination.css';

export default function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  const handlePageChange = (p) => {
    onPageChange(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    window.dispatchEvent(
      new CustomEvent("app-title-update", {
        detail: `Página ${p} de ${totalPages}`,
      })
    );
  };

  const pages = [];
  const maxVisible = 5;
  let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  let end = Math.min(totalPages, start + maxVisible - 1);
  start = Math.max(1, end - maxVisible + 1);

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  return (
    <nav className="pagination" aria-label="Paginación">
      <button
        className="pagination-btn"
        disabled={currentPage === 1}
        onClick={() => handlePageChange(currentPage - 1)}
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
          className={`pagination-btn ${p === currentPage ? 'active' : ''}`}
          onClick={() => handlePageChange(p)}
          aria-label={`Ir a página ${p}`}
          aria-current={p === currentPage ? 'page' : undefined}
        >
          {p}
        </button>
      ))}
      {end < totalPages && (
        <>
          {end < totalPages - 1 && <span className="pagination-dots" aria-hidden="true">...</span>}
          <button className="pagination-btn" onClick={() => handlePageChange(totalPages)} aria-label={`Ir a página ${totalPages}`}>{totalPages}</button>
        </>
      )}
      <button
        className="pagination-btn"
        disabled={currentPage === totalPages}
        onClick={() => handlePageChange(currentPage + 1)}
        aria-label="Página siguiente"
      >
        →
      </button>
    </nav>
  );
}
