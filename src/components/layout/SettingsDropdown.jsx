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
      <h4>Accesibilidad</h4>
      <div className="settings-section">
        <label>Modo daltónico:</label>
        <select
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
        <button className="btn btn-primary btn-sm" onClick={onStartTour} disabled={!tourEnabled}>
          🎯 Iniciar tour
        </button>
      </div>
    </div>
  );
}
