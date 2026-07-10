export default function SettingsDropdown({
  isOpen,
  animating,
  colorblindMode,
  setColorblind,
  fontSize,
  onFontSizeChange,
  highContrast,
  onContrastToggle,
  reduceMotion,
  onReduceMotionToggle,
  tourEnabled,
  onTourToggle,
  onStartTour,
  settingsRef,
}) {
  if (!isOpen) return null;
  return (
    <div
      className={`settings-dropdown ${animating ? "settings-enter" : "settings-exit"}`}
      ref={settingsRef}
      role="dialog"
      aria-modal="true"
      aria-label="Configuración de accesibilidad"
    >
      <h2 className="settings-title">Accesibilidad</h2>
      <div className="settings-section">
        <label htmlFor="colorblind-mode-select">Modo daltónico:</label>
        <select
          id="colorblind-mode-select"
          className="input settings-select"
          value={colorblindMode}
          onChange={(e) => setColorblind(e.target.value)}
        >
          <option value="none">Normal</option>
          <option value="protanopia">Protanopia (sin rojo)</option>
          <option value="deuteranopia">Deuteranopia (sin verde)</option>
          <option value="tritanopia">Tritanopia (sin azul)</option>
          <option value="achromatopsia">Monocromático</option>
        </select>
      </div>
      <div className="settings-section">
        <label>Tamaño de fuente:</label>
        <div className="font-size-controls">
          {["small", "normal", "large"].map((size) => (
            <button
              key={size}
              className={`btn btn-ghost btn-sm ${fontSize === size ? "active" : ""}`}
              onClick={() => onFontSizeChange(size)}
              type="button"
              aria-pressed={fontSize === size}
              aria-label={
                size === "small"
                  ? "Usar fuente pequeña"
                  : size === "large"
                    ? "Usar fuente grande"
                    : "Usar fuente normal"
              }
            >
              {size === "small" ? "A-" : size === "large" ? "A+" : "A"}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-section">
        <label className="checkbox-label">
          <input type="checkbox" checked={highContrast} onChange={onContrastToggle} />
          <span>Alto contraste</span>
        </label>
      </div>
      <div className="settings-section">
        <label className="checkbox-label">
          <input type="checkbox" checked={reduceMotion} onChange={onReduceMotionToggle} />
          <span>Reducir animaciones</span>
        </label>
      </div>
      <div className="settings-section">
        <label className="checkbox-label">
          <input type="checkbox" checked={tourEnabled} onChange={onTourToggle} />
          <span>Habilitar tour</span>
        </label>
      </div>
      <div className="settings-section">
        <button
          className="btn btn-primary btn-sm"
          onClick={onStartTour}
          disabled={!tourEnabled}
          type="button"
        >
          🎯 Iniciar tour
        </button>
      </div>
    </div>
  );
}
