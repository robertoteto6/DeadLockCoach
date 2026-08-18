import { useI18n } from "../../i18n/I18nProvider";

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
  const { locale, setLocale, t } = useI18n();

  if (!isOpen) return null;
  return (
    <div
      className={`settings-dropdown ${animating ? "settings-enter" : "settings-exit"}`}
      ref={settingsRef}
      role="dialog"
      aria-modal="true"
      aria-label={t("settings.dialog")}
    >
      <h2 className="settings-title">{t("settings.title")}</h2>
      <div className="settings-section">
        <label id="language-switch-label">{t("settings.language")}</label>
        <div className="language-switch" role="group" aria-labelledby="language-switch-label">
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${locale === "es" ? "active" : ""}`}
            onClick={() => setLocale("es")}
            aria-pressed={locale === "es"}
          >
            {t("settings.languageEs")}
          </button>
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${locale === "en" ? "active" : ""}`}
            onClick={() => setLocale("en")}
            aria-pressed={locale === "en"}
          >
            {t("settings.languageEn")}
          </button>
        </div>
      </div>
      <h3 className="settings-subtitle">{t("settings.accessibility")}</h3>
      <div className="settings-section">
        <label htmlFor="colorblind-mode-select">{t("settings.colorblind")}</label>
        <select
          id="colorblind-mode-select"
          className="input settings-select"
          value={colorblindMode}
          onChange={(e) => setColorblind(e.target.value)}
        >
          <option value="none">{t("settings.colorblindNone")}</option>
          <option value="protanopia">{t("settings.colorblindProtanopia")}</option>
          <option value="deuteranopia">{t("settings.colorblindDeuteranopia")}</option>
          <option value="tritanopia">{t("settings.colorblindTritanopia")}</option>
          <option value="achromatopsia">{t("settings.colorblindAchromatopsia")}</option>
        </select>
      </div>
      <div className="settings-section">
        <label>{t("settings.fontSize")}</label>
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
                  ? t("settings.fontSmall")
                  : size === "large"
                    ? t("settings.fontLarge")
                    : t("settings.fontNormal")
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
          <span>{t("settings.highContrast")}</span>
        </label>
      </div>
      <div className="settings-section">
        <label className="checkbox-label">
          <input type="checkbox" checked={reduceMotion} onChange={onReduceMotionToggle} />
          <span>{t("settings.reduceMotion")}</span>
        </label>
      </div>
      <div className="settings-section">
        <label className="checkbox-label">
          <input type="checkbox" checked={tourEnabled} onChange={onTourToggle} />
          <span>{t("settings.enableTour")}</span>
        </label>
      </div>
      <div className="settings-section">
        <button
          className="btn btn-primary btn-sm"
          onClick={onStartTour}
          disabled={!tourEnabled}
          type="button"
        >
          {t("settings.startTour")}
        </button>
      </div>
    </div>
  );
}
