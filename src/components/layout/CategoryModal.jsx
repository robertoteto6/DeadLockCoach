export default function CategoryModal({
  isOpen,
  categoryName,
  setCategoryName,
  existingCategories,
  onSave,
  onClose,
}) {
  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Asignar categoría"
      >
        <div className="modal-header">
          <h3>🏷️ Asignar Categoría</h3>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <label htmlFor="category-name-input">Nombre de la categoría:</label>
          <input
            id="category-name-input"
            type="text"
            className="input"
            placeholder="Ej: Meta, Para probar, Favoritos..."
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            autoFocus
            list="existing-categories"
          />
          <datalist id="existing-categories">
            {existingCategories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button className="btn btn-primary" onClick={onSave}>
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
