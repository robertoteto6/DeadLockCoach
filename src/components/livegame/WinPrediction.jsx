import { TrendingUpIcon, TrendingDownIcon, MinusIcon, TargetIcon } from "../common/Icon";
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
        return "Alta confianza";
      case "medium":
        return "Confianza media";
      default:
        return "Baja confianza";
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
      ? "Fase: Early"
      : prediction.phase === "late"
        ? "Fase: Late"
        : prediction.phase === "mid"
          ? "Fase: Mid"
          : null;

  return (
    <div
      className={`win-prediction ${getTrendColor()} ${prediction.confidence === "high" ? "high-confidence" : ""}`}
      role="region"
      aria-label="Predicción de victoria"
    >
      <div className="prediction-header">
        <TargetIcon size={20} />
        <h3>Predicción de Victoria</h3>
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
          <span className="label">Probabilidad de victoria</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div
        className="prediction-bar"
        role="img"
        aria-label={`Tu equipo ${prediction.winChance} por ciento, enemigo ${prediction.enemyWinChance} por ciento`}
      >
        <div className="winrate-bar-container live-prediction-bar">
          <div
            className={`winrate-bar team-mine ${getTrendColor()} ${prediction.confidence === "high" ? "high-confidence" : ""}`}
            style={{
              width: `${prediction.winChance}%`,
            }}
          >
            Tu equipo: {prediction.winChance}%
          </div>
          <div
            className="winrate-bar team-enemy"
            style={{
              width: `${prediction.enemyWinChance}%`,
            }}
          >
            Enemigo: {prediction.enemyWinChance}%
          </div>
        </div>
      </div>

      {/* Detailed Pillars */}
      {prediction.details && (
        <div className="prediction-details-breakdown">
          <h4>Desglose del Análisis:</h4>
          <FactorBar
            label="🏆 Meta & WR de Héroes"
            value={prediction.details.winRateFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-cyan, #00d4ff), #4f46e5)"
          />
          <FactorBar
            label="⚖️ Composición de Roles"
            value={prediction.details.compositionFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-green, #2ed573), #0d9488)"
          />
          <FactorBar
            label="⚔️ Matchups de Counters"
            value={prediction.details.counterFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-amber, #f5a623), #ea580c)"
          />
          <FactorBar
            label="🛡️ Diversidad & Sinergia"
            value={prediction.details.balanceFactor}
            positiveGradient="linear-gradient(90deg, var(--accent-purple, #a855f7), #6d28d9)"
          />
          {prediction.details.scalingFactor != null && (
            <FactorBar
              label="📈 Escalado de fase"
              value={prediction.details.scalingFactor}
              positiveGradient="linear-gradient(90deg, #38bdf8, #0284c7)"
            />
          )}
          {prediction.details.momentumFactor != null &&
            prediction.details.momentumFactor !== 50 && (
              <FactorBar
                label="⚡ Momentum en vivo"
                value={prediction.details.momentumFactor}
                positiveGradient="linear-gradient(90deg, #f97316, #ea580c)"
              />
            )}
        </div>
      )}

      {/* Scaling Timeline Curve */}
      {teamScaling && (
        <div className="scaling-timeline-section">
          <h4>📊 Curva de Escalado & Poder de Equipos</h4>
          <div className="scaling-timeline-grid">
            {['early', 'mid', 'late'].map((phase) => {
              const myVal = teamScaling.myScores[phase];
              const enemyVal = teamScaling.enemyScores[phase];
              const isFavored = myVal >= enemyVal;
              const phaseLabel = phase === 'early' 
                ? 'Inicio (0-10m)' 
                : phase === 'mid' 
                  ? 'Mitad (10-25m)' 
                  : 'Final (25m+)';
              return (
                <div key={phase} className={`scaling-phase-card ${phase} ${isFavored ? 'favored' : 'unfavored'}`}>
                  <span className="phase-card-title">{phaseLabel}</span>
                  <div className="phase-bars-comparison">
                    <div className="phase-bar-item mine">
                      <span className="team-indicator">Tus Héroes</span>
                      <div className="bar-outer">
                        <div className="bar-inner my-team" style={{ width: `${myVal}%` }} />
                      </div>
                      <span className="score-val">{myVal}%</span>
                    </div>
                    <div className="phase-bar-item enemy">
                      <span className="team-indicator">Enemigos</span>
                      <div className="bar-outer">
                        <div className="bar-inner enemy-team" style={{ width: `${enemyVal}%` }} />
                      </div>
                      <span className="score-val">{enemyVal}%</span>
                    </div>
                  </div>
                  <div className="phase-outcome-tip">
                    {isFavored 
                      ? '🟢 Composición con ventaja en esta fase' 
                      : '🔴 Desventaja en esta fase. ¡Jugad con cautela!'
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
          <h4>Factores Clave:</h4>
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
        Basado en estadísticas de héroes y composición de equipos
      </p>
    </div>
  );
}
