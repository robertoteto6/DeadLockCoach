import { TrendingUpIcon, TrendingDownIcon, MinusIcon, TargetIcon } from "../common/Icon";
import { useI18n } from "../../i18n/I18nProvider";
import "./WinPrediction.css";

const NEGATIVE_GRADIENT = "linear-gradient(90deg, #475569, #64748b)";

function FactorBar({ label, value, positiveGradient }) {
  return (
    <div className="factor-progress-item">
      <div className="factor-info">
        <span className="factor-label">{label}</span>
        <span className="factor-value">{value}%</span>
      </div>
      <div className="factor-progress-bar">
        <div
          className="factor-progress-fill"
          style={{
            width: `${value}%`,
            background: value >= 50 ? positiveGradient : NEGATIVE_GRADIENT,
          }}
        />
      </div>
    </div>
  );
}

export default function WinPrediction({ prediction }) {
  const { t } = useI18n();
  if (!prediction) return null;
  const teamScaling = prediction.teamScaling || null;

  const getConfidenceColor = (confidence) => {
    switch (confidence) {
      case "high":
        return "#22c55e";
      case "medium":
        return "#fbbf24";
      default:
        return "#64748b";
    }
  };

  const getConfidenceText = (confidence) => {
    switch (confidence) {
      case "high":
        return t("live.confidenceHigh");
      case "medium":
        return t("live.confidenceMedium");
      default:
        return t("live.confidenceLow");
    }
  };

  const getTrendIcon = () => {
    if (prediction.winChance > 55) return <TrendingUpIcon size={24} />;
    if (prediction.winChance < 45) return <TrendingDownIcon size={24} />;
    return <MinusIcon size={24} />;
  };

  const getTrendColor = () => {
    if (prediction.winChance > 55) return "favorable";
    if (prediction.winChance < 45) return "unfavorable";
    return "neutral";
  };

  const phaseHint =
    prediction.phase === "early"
      ? t("live.phaseEarly")
      : prediction.phase === "late"
        ? t("live.phaseLate")
        : prediction.phase === "mid"
          ? t("live.phaseMid")
          : null;

  return (
    <div
      className={`win-prediction ${getTrendColor()} ${prediction.confidence === "high" ? "high-confidence" : ""}`}
      role="region"
      aria-label={t("live.prediction")}
    >
      <div className="prediction-header">
        <TargetIcon size={20} />
        <h3>{t("live.predictionTitle")}</h3>
        <span
          className="confidence-badge"
          style={{
            backgroundColor: getConfidenceColor(prediction.confidence) + "20",
            color: getConfidenceColor(prediction.confidence),
          }}
        >
          {getConfidenceText(prediction.confidence)}
        </span>
        {phaseHint && <span className="prediction-phase-badge">{phaseHint}</span>}
      </div>

      <div className="prediction-main">
        <div className={`trend-icon ${getTrendColor()}`} aria-hidden="true">
          {getTrendIcon()}
        </div>
        <div className="win-chance">
          <span className="percentage" aria-live="polite">
            {prediction.winChance}%
          </span>
          <span className="label">{t("live.winChance")}</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        className="prediction-bar"
        role="img"
        aria-label={t("live.barAria", { mine: prediction.winChance, enemy: prediction.enemyWinChance })}
      >
        <div className="winrate-bar-container live-prediction-bar">
          <div
            className={`winrate-bar team-mine ${getTrendColor()} ${prediction.confidence === "high" ? "high-confidence" : ""}`}
            style={{
              width: `${prediction.winChance}%`,
            }}
          >
            {t("live.yourTeamPct", { pct: prediction.winChance })}
          </div>
          <div
            className="winrate-bar team-enemy"
            style={{
              width: `${prediction.enemyWinChance}%`,
            }}
          >
            {t("live.enemyTeamPct", { pct: prediction.enemyWinChance })}
          </div>
        </div>
      </div>

      {/* Detailed Pillars */}
      {prediction.details && (
        <div className="prediction-details-breakdown">
          <h4>{t("live.breakdown")}</h4>
          <FactorBar
            label={t("live.metaWr")}
            value={prediction.details.winRateFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-cyan, #00d4ff), #4f46e5)"
          />
          <FactorBar
            label={t("live.roleComp")}
            value={prediction.details.compositionFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-green, #2ed573), #0d9488)"
          />
          <FactorBar
            label={t("live.matchupCounters")}
            value={prediction.details.counterFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-amber, #f5a623), #ea580c)"
          />
          <FactorBar
            label={t("live.diversity")}
            value={prediction.details.balanceFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-purple, #a855f7), #6d28d9)"
          />
          {prediction.details.scalingFactor != null && (
            <FactorBar
              label={t("live.scaling")}
              value={prediction.details.scalingFactor}
              positiveGradient="linear-gradient(90deg, #38bdf8, #0284c7)"
            />
          )}
          {prediction.details.momentumFactor != null &&
            prediction.details.momentumFactor !== 50 && (
              <FactorBar
                label={t("live.momentum")}
                value={prediction.details.momentumFactor}
                positiveGradient="linear-gradient(90deg, #f97316, #ea580c)"
              />
            )}
        </div>
      )}

      {/* Scaling Timeline Curve */}
      {teamScaling && (
        <div className="scaling-timeline-section">
          <h4>{t("live.scalingTitle")}</h4>
          <div className="scaling-timeline-grid">
            {['early', 'mid', 'late'].map((phase) => {
              const myVal = teamScaling.myScores[phase];
              const enemyVal = teamScaling.enemyScores[phase];
              const isFavored = myVal >= enemyVal;
              const phaseLabel = phase === 'early'
                ? t("live.phaseEarlyRange")
                : phase === 'mid'
                  ? t("live.phaseMidRange")
                  : t("live.phaseLateRange");
              return (
                <div key={phase} className={`scaling-phase-card ${phase} ${isFavored ? 'favored' : 'unfavored'}`}>
                  <span className="phase-card-title">{phaseLabel}</span>
                  <div className="phase-bars-comparison">
                    <div className="phase-bar-item mine">
                      <span className="team-indicator">{t("live.yourHeroes")}</span>
                      <div className="bar-outer">
                        <div className="bar-inner my-team" style={{ width: `${myVal}%` }} />
                      </div>
                      <span className="score-val">{myVal}%</span>
                    </div>
                    <div className="phase-bar-item enemy">
                      <span className="team-indicator">{t("live.enemies")}</span>
                      <div className="bar-outer">
                        <div className="bar-inner enemy-team" style={{ width: `${enemyVal}%` }} />
                      </div>
                      <span className="score-val">{enemyVal}%</span>
                    </div>
                  </div>
                  <div className="phase-outcome-tip">
                    {isFavored 
                      ? t("live.phaseAdv")
                      : t("live.phaseDis")
                    }
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Factors */}
      {prediction.factors.length > 0 && (
        <div className="prediction-factors">
          <h4>{t("live.keyFactors")}</h4>
          <ul>
            {prediction.factors.map((factor, idx) => (
              <li key={idx} className={factor.type}>
                <span className="factor-dot" />
                {factor.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="prediction-disclaimer">
        {t("live.basedOn")}
      </p>
    </div>
  );
}
