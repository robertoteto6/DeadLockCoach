import { predictWinChance } from "../../utils/predictWinChance";
import { TrendingUpIcon, TrendingDownIcon, MinusIcon, TargetIcon } from "../common/Icon";
import "./WinPrediction.css";

export default function WinPrediction({ matchData, heroMap, counterStats, heroStats = null }) {
  const prediction = predictWinChance(matchData, heroMap, counterStats, heroStats);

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
    <div className={`win-prediction ${getTrendColor()} ${prediction.confidence === 'high' ? 'high-confidence' : ''}`}>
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
        <div className="winrate-bar-container live-prediction-bar">
          <div
            className={`winrate-bar team-mine ${getTrendColor()} ${prediction.confidence === 'high' ? 'high-confidence' : ''}`}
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
          <div className="factor-progress-item">
            <div className="factor-info">
              <span className="factor-label">🏆 Meta & WR de Héroes</span>
              <span className="factor-value">{prediction.details.winRateFactor}%</span>
            </div>
            <div className="factor-progress-bar">
              <div 
                className="factor-progress-fill" 
                style={{ 
                  width: `${prediction.details.winRateFactor}%`, 
                  background: prediction.details.winRateFactor >= 50 
                    ? 'linear-gradient(90deg, var(--accent-cyan, #00d4ff), #4f46e5)' 
                    : 'linear-gradient(90deg, #475569, #64748b)' 
                }} 
              />
            </div>
          </div>
          <div className="factor-progress-item">
            <div className="factor-info">
              <span className="factor-label">⚖️ Composición de Roles</span>
              <span className="factor-value">{prediction.details.compositionFactor}%</span>
            </div>
            <div className="factor-progress-bar">
              <div 
                className="factor-progress-fill" 
                style={{ 
                  width: `${prediction.details.compositionFactor}%`, 
                  background: prediction.details.compositionFactor >= 50 
                    ? 'linear-gradient(90deg, var(--accent-green, #2ed573), #0d9488)' 
                    : 'linear-gradient(90deg, #475569, #64748b)' 
                }} 
              />
            </div>
          </div>
          <div className="factor-progress-item">
            <div className="factor-info">
              <span className="factor-label">⚔️ Counters Matchup</span>
              <span className="factor-value">{prediction.details.counterFactor}%</span>
            </div>
            <div className="factor-progress-bar">
              <div 
                className="factor-progress-fill" 
                style={{ 
                  width: `${prediction.details.counterFactor}%`, 
                  background: prediction.details.counterFactor >= 50 
                    ? 'linear-gradient(90deg, var(--accent-amber, #f5a623), #ea580c)' 
                    : 'linear-gradient(90deg, #475569, #64748b)' 
                }} 
              />
            </div>
          </div>
          <div className="factor-progress-item">
            <div className="factor-info">
              <span className="factor-label">🛡️ Diversidad & Sinergia</span>
              <span className="factor-value">{prediction.details.balanceFactor}%</span>
            </div>
            <div className="factor-progress-bar">
              <div 
                className="factor-progress-fill" 
                style={{ 
                  width: `${prediction.details.balanceFactor}%`, 
                  background: prediction.details.balanceFactor >= 50 
                    ? 'linear-gradient(90deg, var(--accent-purple, #a855f7), #6d28d9)' 
                    : 'linear-gradient(90deg, #475569, #64748b)' 
                }} 
              />
            </div>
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
