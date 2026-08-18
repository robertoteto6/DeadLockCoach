import { useEffect, useRef } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import "./KeyboardShortcuts.css";

export default function KeyboardShortcuts({ isOpen, onClose, modalRef }) {
  const { t } = useI18n();
  const internalRef = useRef(null);
  const ref = modalRef || internalRef;

  useEffect(() => {
    if (isOpen && ref.current) {
      const focusableElements = ref.current.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      const firstElement = focusableElements[0];
      if (firstElement) {
        firstElement.focus();
      }
    }
  }, [isOpen, ref]);

  if (!isOpen) return null;

  const shortcuts = [
    {
      category: t("shortcuts.nav"),
      keys: [
        { key: "G + H", action: t("shortcuts.goHeroes") },
        { key: "G + D", action: t("shortcuts.goHome") },
        { key: "G + I", action: t("shortcuts.goItems") },
        { key: "G + B", action: t("shortcuts.goBuilds") },
        { key: "G + C", action: t("shortcuts.goCounter") },
        { key: "G + L", action: t("shortcuts.goLeaderboard") },
        { key: "G + P", action: t("shortcuts.goProfile") },
        { key: "G + V", action: t("shortcuts.goLive") },
        { key: "G + R", action: t("shortcuts.goActive") },
        { key: "G + M", action: t("shortcuts.goCompare") },
        { key: "G + A", action: t("shortcuts.goAchievements") },
      ],
    },
    {
      category: t("shortcuts.search"),
      keys: [
        { key: "/", action: t("shortcuts.openSearch") },
        { key: "Ctrl + K / ⌘ + K", action: t("shortcuts.openSearchAlt") },
        { key: "Esc", action: t("shortcuts.closeModals") },
      ],
    },
    {
      category: t("shortcuts.results"),
      keys: [
        { key: "↑ / ↓", action: t("shortcuts.moveResults") },
        { key: "Enter", action: t("shortcuts.selectResult") },
      ],
    },
    {
      category: t("shortcuts.page"),
      keys: [
        { key: "?", action: t("shortcuts.togglePanel") },
        { key: "← / →", action: t("shortcuts.changePage") },
        { key: "S", action: t("shortcuts.cycleSort") },
        { key: "V", action: t("shortcuts.toggleView") },
      ],
    },
    {
      category: t("shortcuts.live"),
      keys: [
        { key: "R", action: t("shortcuts.refreshMatch") },
        { key: "M", action: t("shortcuts.toggleOverlay") },
      ],
    },
  ];

  return (
    <div className="keyboard-shortcuts-overlay" onClick={onClose}>
      <div
        className="keyboard-shortcuts-modal"
        onClick={(e) => e.stopPropagation()}
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={t("shortcuts.dialog")}
      >
        <div className="keyboard-shortcuts-header">
          <h2>{t("shortcuts.title")}</h2>
          <button className="modal-close" onClick={onClose} aria-label={t("common.close")}>
            ✕
          </button>
        </div>
        <div className="keyboard-shortcuts-content">
          {shortcuts.map((section, i) => (
            <div key={i} className="shortcut-section">
              <h3>{section.category}</h3>
              <div className="shortcuts-list">
                {section.keys.map((shortcut, j) => (
                  <div key={j} className="shortcut-item">
                    <kbd>{shortcut.key}</kbd>
                    <span>{shortcut.action}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="keyboard-shortcuts-footer">
          <p>{t("shortcuts.tip")}</p>
        </div>
      </div>
    </div>
  );
}
