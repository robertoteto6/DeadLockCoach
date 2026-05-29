import {
  AlertTriangleIcon,
  BarChartIcon,
  BookOpenIcon,
  ClockIcon,
  TargetIcon,
  TrendingUpIcon,
} from "../common/Icon";
import WinPrediction from "./WinPrediction";

function phaseLabel(phase) {
  if (phase === "mid") return "Mid game";
  if (phase === "late") return "Late game";
  return "Early game";
}

export default function CoachActionPanel({ model }) {
  const {
    phase,
    priorityAction,
    phaseGoals,
    laneTips,
    duoTip,
    topThreat,
    nextItem,
    prediction,
    bestAbilityOrder,
    teamCompAnalysis,
    phaseCounterTips,
  } = model;

  return (
    <aside className="coach-action-panel">
      <section className={`coach-now-card ${priorityAction.tone}`}>
        <div className="coach-now-label">
          <TargetIcon />
          <span>Que hacer ahora</span>
        </div>
        <h2>{priorityAction.title}</h2>
        <p>{priorityAction.body}</p>
      </section>

      <section className="coach-phase-card">
        <div className="coach-card-heading">
          <ClockIcon />
          <h3>{phaseLabel(phase)}</h3>
        </div>
        <ul>
          {phaseGoals.map((goal) => (
            <li key={goal}>{goal}</li>
          ))}
        </ul>
      </section>

      {topThreat && (
        <section className={`coach-signal-card ${topThreat.threat}`}>
          <div className="coach-card-heading">
            <AlertTriangleIcon size={18} />
            <h3>Amenaza principal</h3>
          </div>
          <p>
            {topThreat.enemyName}: {topThreat.winRate}% WR en el enfrentamiento.
          </p>
        </section>
      )}

      {nextItem && (
        <section className="coach-signal-card item">
          <div className="coach-card-heading">
            <TrendingUpIcon size={18} />
            <h3>Siguiente compra</h3>
          </div>
          <p>
            {nextItem.item.name} ({nextItem.winRate}% WR)
            {nextItem.reactiveTag ? ` - ${nextItem.reactiveTag}` : ""}
          </p>
        </section>
      )}

      {laneTips.length > 0 && (
        <section className="coach-signal-card lane">
          <div className="coach-card-heading">
            <BookOpenIcon />
            <h3>Linea</h3>
          </div>
          {laneTips.map((tip) => (
            <p key={tip.opponentName}>
              <strong>vs {tip.opponentName}:</strong> {tip.text}
            </p>
          ))}
        </section>
      )}

      {duoTip && (
        <section className="coach-signal-card duo">
          <div className="coach-card-heading">
            <BarChartIcon />
            <h3>Duo</h3>
          </div>
          <p>{duoTip}</p>
        </section>
      )}

      {phaseCounterTips.length > 0 && (
        <section className="coach-signal-card counters">
          <div className="coach-card-heading">
            <AlertTriangleIcon size={18} />
            <h3>Counters de fase</h3>
          </div>
          {phaseCounterTips.map((tip) => (
            <p key={tip.text}>{tip.text}</p>
          ))}
        </section>
      )}

      {bestAbilityOrder && (
        <section className="coach-signal-card ability">
          <div className="coach-card-heading">
            <BookOpenIcon />
            <h3>Habilidades</h3>
          </div>
          <p>
            Orden {bestAbilityOrder.order?.join(" - ")} con {bestAbilityOrder.winRate}% WR.
          </p>
        </section>
      )}

      {teamCompAnalysis?.insights?.length > 0 && (
        <section className="coach-signal-card comp">
          <div className="coach-card-heading">
            <BarChartIcon />
            <h3>Composicion</h3>
          </div>
          {teamCompAnalysis.insights.map((insight) => (
            <p key={insight.text}>{insight.text}</p>
          ))}
        </section>
      )}

      {prediction && <WinPrediction prediction={prediction} />}
    </aside>
  );
}
