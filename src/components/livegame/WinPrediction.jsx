import { predictWinChance } from "../../utils/predictWinChance";
import { TrendingUpIcon, TrendingDownIcon, MinusIcon, TargetIcon } from "../common/Icon";
import "./WinPrediction.css";

export default function WinPrediction({ matchData, heroMap, counterStats }) {
  const prediction = predictWinChance(matchData, heroMap, counterStats);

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

  return (
    <div className={`win-prediction ${getTrendColor()}`}>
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
      </div>

      <div className="prediction-main">
        <div className={`trend-icon ${getTrendColor()}`}>{getTrendIcon()}</div>
        <div className="win-chance">
          <span className="percentage">{prediction.winChance}%</span>
          <span className="label">Probabilidad de victoria</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="prediction-bar">
        <div className="bar-container">
          <div
            className="bar-fill"
            style={{
              width: `${prediction.winChance}%`,
              backgroundColor: getConfidenceColor(prediction.confidence),
            }}
          />
        </div>
        <div className="bar-labels">
          <span>Tu equipo</span>
          <span>Enemigo ({prediction.enemyWinChance}%)</span>
        </div>
      </div>

      {/* Factors */}
      {prediction.factors.length > 0 && (
        <div className="prediction-factors">
          <h4>Factores:</h4>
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
