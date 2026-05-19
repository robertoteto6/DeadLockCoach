import { useEffect, useRef } from "react";
import "./KeyboardShortcuts.css";

export default function KeyboardShortcuts({ isOpen, onClose, modalRef }) {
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
      category: "Navegación Global",
      keys: [
        { key: "G + H", action: "Ir a Héroes" },
        { key: "G + D", action: "Ir a Dashboard" },
        { key: "G + I", action: "Ir a Ítems" },
        { key: "G + B", action: "Ir a Builds" },
        { key: "G + C", action: "Ir a Counter-Pick" },
        { key: "G + L", action: "Ir a Leaderboard" },
        { key: "G + P", action: "Ir a Perfil" },
      ],
    },
    {
      category: "Búsqueda",
      keys: [
        { key: "/", action: "Abrir búsqueda rápida" },
        { key: "Ctrl + K / ⌘ + K", action: "Abrir búsqueda rápida (alternativo)" },
        { key: "Esc", action: "Cerrar modales" },
      ],
    },
    {
      category: "Navegación en Resultados",
      keys: [
        { key: "↑ / ↓", action: "Navegar resultados" },
        { key: "Enter", action: "Seleccionar resultado" },
      ],
    },
    {
      category: "Atajos de Página",
      keys: [
        { key: "?", action: "Mostrar / ocultar este panel" },
        { key: "← / →", action: "Página anterior / siguiente" },
        { key: "S", action: "Alternar ordenación" },
        { key: "V", action: "Alternar vista (Cuadrícula / Compacta)" },
      ],
    },
    {
      category: "Juego en Directo",
      keys: [
        { key: "R", action: "Refrescar datos de partida" },
        { key: "M", action: "Minimizar / maximizar overlay" },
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
        aria-label="Atajos de teclado"
      >
        <div className="keyboard-shortcuts-header">
          <h2>⌨️ Atajos de Teclado</h2>
          <button className="modal-close" onClick={onClose} aria-label="Cerrar">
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
          <p>
            Tip: Presiona <kbd>G</kbd> luego una tecla para navegación rápida
          </p>
        </div>
      </div>
    </div>
  );
}
