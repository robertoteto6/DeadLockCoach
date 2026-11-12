import { useMemo, useState } from "react";
import { getHeroImageUrl, getItemImageUrl } from "../../api/deadlockApi";
import { getHeroRole, getHeroRoleLabel } from "../../utils/coachingEngine";
import {
  ActivityIcon,
  ZapIcon,
  TrendingUpIcon,
  AlertTriangleIcon,
  Maximize2Icon,
  Minimize2Icon,
  XIcon,
} from "../common/Icon";
import { useI18n } from "../../i18n/I18nProvider";
import "./LiveGameOverlay.css";

export default function LiveGameOverlay({
  playerHero,
  itemRecommendations,
  counterAnalysis,
  getElapsedTime,
  getGamePhase,
  onExpand,
  onClose,
  purchasedItems = [],
  prediction,
  priorityAction,
  nextObjective,
  focusTargets,
}) {
  const { t } = useI18n();
  const [isMinimized, setIsMinimized] = useState(false);
  const [showItems, setShowItems] = useState(true);

  const gamePhase = getGamePhase();
  const elapsedTime = getElapsedTime();

  // Get top 3 items for current phase, excluding purchased ones
  const topItems = useMemo(() => {
    return itemRecommendations
      ?.filter((rec) => !purchasedItems.includes(rec.item.id))
      .slice(0, 3) || [];
  }, [itemRecommendations, purchasedItems]);

  // Get overall counter status
  const counterStatus = useMemo(() => {
    if (!counterAnalysis || counterAnalysis.length === 0) return "neutral";
    const dangerCount = counterAnalysis.filter((c) => c.threat === "danger").length;
    const advantageCount = counterAnalysis.filter((c) => c.threat === "advantage").length;
    if (dangerCount > advantageCount) return "danger";
    if (advantageCount > dangerCount) return "advantage";
    return "neutral";
  }, [counterAnalysis]);

  // Phase colors
  const phaseColors = {
    early: "#4ade80",
    mid: "#fbbf24",
    late: "#f87171",
  };

  if (isMinimized) {
    return (
      <button
        type="button"
        className="live-game-overlay minimized"
        onClick={() => setIsMinimized(false)}
        aria-label={t("live.expandOverlay")}
        aria-expanded={false}
      >
        <ActivityIcon className="pulse-icon" />
        {elapsedTime && <span className="mini-timer">{elapsedTime}</span>}
        {prediction ? (
          <span className={`overlay-mini-prediction-badge ${prediction.winChance >= 50 ? 'favored' : 'unfavored'}`}>
            {prediction.winChance}%
          </span>
        ) : (
          <span className={`counter-dot ${counterStatus}`} />
        )}
      </button>
    );
  }

  return (
    <div className="live-game-overlay">
      {/* Header */}
      <div className="overlay-header">
        <div className="overlay-title">
          <ActivityIcon className="pulse-icon" />
          <span className="game-timer">{elapsedTime || "--:--"}</span>
          <span className="phase-indicator" style={{ backgroundColor: phaseColors[gamePhase] }}>
            {gamePhase === "early" ? "E" : gamePhase === "mid" ? "M" : "L"}
          </span>
          {prediction && (
            <span className={`overlay-prediction-badge ${prediction.winChance >= 50 ? 'favored' : 'unfavored'}`}>
              {prediction.winChance}% {t("live.wrShort")}
            </span>
          )}
        </div>
        <div className="overlay-controls">
          <button
            className="control-btn"
            onClick={() => setShowItems(!showItems)}
            title={showItems ? t("live.hideItems") : t("live.showItems")}
            aria-label={showItems ? t("live.hideItems") : t("live.showItems")}
          >
            <ZapIcon size={14} />
          </button>
          <button className="control-btn" onClick={() => setIsMinimized(true)} title={t("live.minimize")} aria-label={t("live.minimize")}>
            <Minimize2Icon size={14} />
          </button>
          <button className="control-btn expand" onClick={onExpand} title={t("live.expandFull")} aria-label={t("live.expandFull")}>
            <Maximize2Icon size={14} />
          </button>
          <button className="control-btn close" onClick={onClose} title={t("common.close")} aria-label={t("common.close")}>
            <XIcon size={14} />
          </button>
        </div>
      </div>

      {/* Hero Info */}
      {playerHero && (
        <div className="overlay-hero">
          <img
            src={getHeroImageUrl(playerHero)}
            alt={playerHero.name}
            className="overlay-hero-image"
            onError={(e) => {
              e.target.style.display = "none";
            }}
          />
          <div className="overlay-hero-info">
            <span className="hero-name">{playerHero.name}</span>
            <span className={`role-badge ${getHeroRole(playerHero.name)}`}>
              {getHeroRoleLabel(playerHero.name)}
            </span>
          </div>
        </div>
      )}

      {/* Counter Status */}
      {counterAnalysis && counterAnalysis.length > 0 && (
        <div className={`overlay-counters ${counterStatus}`}>
          <div className="counter-header">
            {counterStatus === "danger" && <AlertTriangleIcon size={14} />}
            {counterStatus === "advantage" && <TrendingUpIcon size={14} />}
            {counterStatus === "neutral" && <ActivityIcon size={14} />}
            <span>
              {counterStatus === "danger"
                ? "Counters desfavorables"
                : counterStatus === "advantage"
                  ? "Counters favorables"
                  : "Counters neutrales"}
            </span>
          </div>
        </div>
      )}

      {/* Item Recommendations */}
      {showItems && topItems.length > 0 && (
        <div className="overlay-items">
          <span className="items-label">{t("live.recommended")}</span>
          <div className="items-grid">
            {topItems.map((rec, idx) => (
              <div
                key={idx}
                className={`item-thumb ${rec.matchesPhase ? "phase-match" : ""}`}
                title={`${rec.item.name} - ${rec.winRate}% WR`}
              >
                <img
                  src={getItemImageUrl(rec.item)}
                  alt={rec.item.name}
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
                <span className="item-winrate">{rec.winRate}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Priority tip from the live coach */}
      <div className="overlay-tips">
        <span className="tips-label">{priorityAction?.title || "Consejo"}:</span>
        <p className="tip-text">
          {priorityAction?.body ||
            (gamePhase === "early"
              ? "Prioriza movilidad y sustain"
              : gamePhase === "mid"
                ? t("live.groupUp")
                : "Teamfights decisivas - no te separes")}
        </p>
        {nextObjective && (
          <p className="tip-text overlay-objective">
            Objetivo: {nextObjective.title}
          </p>
        )}
        {focusTargets?.hunt && (
          <p className="tip-text overlay-focus">Caza: {focusTargets.hunt.heroName}</p>
        )}
      </div>
    </div>
  );
}
