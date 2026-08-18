import { useState, useEffect } from "react";
import { useI18n } from "../../i18n/I18nProvider";
import { scrollToPosition } from "../../utils/shared";
import "./ScrollToTop.css";

export default function ScrollToTop() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 400);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      className="scroll-to-top"
      onClick={() => scrollToPosition({ top: 0 })}
      aria-label={t("scrollTop")}
    >
      ↑
    </button>
  );
}
