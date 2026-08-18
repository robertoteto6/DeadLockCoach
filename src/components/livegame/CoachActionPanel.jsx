import {
  AlertTriangleIcon,
  BarChartIcon,
  BookOpenIcon,
  ClockIcon,
  TargetIcon,
  TrendingUpIcon,
} from "../common/Icon";
import WinPrediction from "./WinPrediction";
import { formatCompactNumber, phaseLabel } from "../../utils/shared";
import { useI18n } from "../../i18n/I18nProvider";

export default function CoachActionPanel({ model }) {
  const { t } = useI18n();
  const kindLabels = {
    now: t("live.now"),
    next: t("live.next"),
    later: t("live.later"),
  };
  const {
    phase,
    priorityAction,
    actionPlan = [],
    phaseGoals,
    laneTips,
    duoTip,
    topThreat,
    nextItem,
    prediction,
    bestAbilityOrder,
    teamCompAnalysis,
    phaseCounterTips,
    scoreboard,
    laneSource,
    winCondition,
    nextObjective,
    focusTargets,
    playerForm,
  } = model;

  const plan = actionPlan.length > 0 ? actionPlan : [priorityAction].filter(Boolean);

  return (
    <aside className="coach-action-panel">
      <section className={`coach-now-card ${priorityAction.tone}`}>
        <div className="coach-now-label">
          <TargetIcon />
          <span>{t("live.doNow")}</span>
        </div>
        <h2>{priorityAction.title}</h2>
        <p>{priorityAction.body}</p>
      </section>

      {winCondition && (
        <section className={`coach-signal-card wincon ${winCondition.tone}`}>
          <div className="coach-card-heading">
            <TargetIcon />
            <h3>{t("live.howToWin")}</h3>
          </div>
          <p>
            <strong>{winCondition.title}.</strong> {winCondition.body}
          </p>
        </section>
      )}

      {nextObjective && (
        <section className="coach-signal-card objective">
          <div className="coach-card-heading">
            <ClockIcon />
            <h3>{t("live.nextObjectiveTitle")}</h3>
          </div>
          <p>
            <strong>{nextObjective.title}</strong>
            {nextObjective.eta ? ` · ${nextObjective.eta}` : ""}
          </p>
          <p>{nextObjective.body}</p>
        </section>
      )}

      {focusTargets?.hunt && (
        <section className="coach-signal-card advantage">
          <div className="coach-card-heading">
            <TrendingUpIcon size={18} />
            <h3>Cazar</h3>
          </div>
          <p>
            <strong>{focusTargets.hunt.heroName}:</strong> {focusTargets.hunt.advice}
          </p>
        </section>
      )}

      {focusTargets?.respect && (
        <section className={`coach-signal-card ${topThreat?.threat === "danger" ? "danger" : "warning"}`}>
          <div className="coach-card-heading">
            <AlertTriangleIcon size={18} />
            <h3>{t("live.respect")}</h3>
          </div>
          <p>
            <strong>{focusTargets.respect.heroName}:</strong> {focusTargets.respect.advice}
          </p>
        </section>
      )}

      {playerForm && (
        <section className={`coach-signal-card ${playerForm.tone}`}>
          <div className="coach-card-heading">
            <BarChartIcon />
            <h3>{t("live.yourPace")}</h3>
          </div>
          <p>{playerForm.body}</p>
        </section>
      )}

      {plan.length > 1 && (
        <section className="coach-plan-card" aria-label={t("live.actionPlanAria")}>
          <div className="coach-card-heading">
            <TargetIcon />
            <h3>{t("live.actionPlan")}</h3>
          </div>
          <ol className="coach-action-plan">
            {plan.map((step, index) => (
              <li key={`${step.title}-${index}`} className={`coach-plan-step ${step.tone || "neutral"}`}>
                <span className="coach-plan-kind">{kindLabels[step.kind] || t("live.step", { n: index + 1 })}</span>
                <strong>{step.title}</strong>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {scoreboard && (
        <section className="coach-scoreboard-card" aria-label={t("live.scoreboardAria")}>
          <div className="coach-card-heading">
            <BarChartIcon />
            <h3>{t("live.scoreboard")}</h3>
          </div>
          <div className="coach-scoreboard-grid">
            {scoreboard.hasCombat && (
              <div>
                <span>Kills</span>
                <strong>
                  {scoreboard.myKills} - {scoreboard.enemyKills}
                </strong>
              </div>
            )}
            {scoreboard.hasEconomy && (
              <div>
                <span>{t("live.souls")}</span>
                <strong>
                  {formatCompactNumber(scoreboard.myNetWorth)} - {formatCompactNumber(scoreboard.enemyNetWorth)}
                </strong>
              </div>
            )}
          </div>
          {scoreboard.hasEconomy && Math.abs(scoreboard.soulLeadPct) >= 5 && (
            <p>
              {scoreboard.soulLead > 0 ? t("live.soulLead") : t("live.soulDeficit")}
            </p>
          )}
        </section>
      )}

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
            <h3>{t("live.mainThreat")}</h3>
          </div>
          <p>
            {t("live.threatWr", { name: topThreat.enemyName, wr: topThreat.winRate })}
          </p>
          {topThreat.advice && <p>{topThreat.advice}</p>}
        </section>
      )}

      {nextItem && (
        <section className="coach-signal-card item">
          <div className="coach-card-heading">
            <TrendingUpIcon size={18} />
            <h3>{t("live.nextBuySection")}</h3>
          </div>
          <p>
            {nextItem.item.name} ({nextItem.winRate}% WR)
            {nextItem.reactiveTag ? ` - ${nextItem.reactiveTag}` : ""}
          </p>
          {nextItem.why && <p>{nextItem.why}</p>}
        </section>
      )}

      {laneTips.length > 0 && (
        <section className="coach-signal-card lane">
          <div className="coach-card-heading">
            <BookOpenIcon />
            <h3>{laneSource === "auto" ? t("live.laneAuto") : t("live.lane")}</h3>
          </div>
          {laneTips.map((tip) => (
            <p key={tip.opponentName}>
              <strong>{t("live.vs", { name: tip.opponentName })}</strong> {tip.text}
            </p>
          ))}
        </section>
      )}

      {duoTip && (
        <section className="coach-signal-card duo">
          <div className="coach-card-heading">
            <BarChartIcon />
            <h3>{t("live.duo")}</h3>
          </div>
          <p>{duoTip}</p>
        </section>
      )}

      {phaseCounterTips.length > 0 && (
        <section className="coach-signal-card counters">
          <div className="coach-card-heading">
            <AlertTriangleIcon size={18} />
            <h3>{t("live.phaseCounters")}</h3>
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
            <h3>{t("live.abilities")}</h3>
          </div>
          <p>
            {t("live.abilityOrder", {
              order: bestAbilityOrder.order?.join(" - "),
              wr: bestAbilityOrder.winRate,
            })}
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
