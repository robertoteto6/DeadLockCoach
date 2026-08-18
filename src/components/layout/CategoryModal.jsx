import { useEffect } from "react";
import useModalTransition from "../../hooks/useModalTransition";
import useFocusTrap from "../../hooks/useFocusTrap";
import { useI18n } from "../../i18n/I18nProvider";

export default function CategoryModal({
  isOpen,
  categoryName,
  setCategoryName,
  existingCategories,
  onSave,
  onClose,
}) {
  const { t } = useI18n();
  const { visible, animating } = useModalTransition(isOpen, 200);
  const modalRef = useFocusTrap(visible);

  useEffect(() => {
    if (!visible) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <div className={`modal-overlay ${animating ? "modal-enter" : "modal-exit"}`} onClick={onClose}>
      <div
        className="modal-content"
        onClick={(e) => e.stopPropagation()}
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("category.dialog")}
      >
        <div className="modal-header">
          <h3>{t("category.title")}</h3>
          <button className="modal-close" onClick={onClose} aria-label={t("common.close")}>
            ✕
          </button>
        </div>
        <div className="modal-body">
          <label htmlFor="category-name-input">{t("category.name")}</label>
          <input
            id="category-name-input"
            type="text"
            className="input"
            placeholder={t("category.placeholder")}
            value={categoryName}
            onChange={(e) => setCategoryName(e.target.value)}
            list="existing-categories"
          />
          <datalist id="existing-categories">
            {existingCategories.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={onClose}>
              {t("common.cancel")}
            </button>
            <button className="btn btn-primary" onClick={onSave}>
              {t("common.save")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
