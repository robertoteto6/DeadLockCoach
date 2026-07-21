import { getHeroRole } from "./coachingEngine";
import { asArray, getMatchCount } from "./shared";

const DEFAULT_RESULT = {
  winChance: 50,
  confidence: "low",
  factors: [],
  enemyWinChance: 50,
  isFavored: false,
  phase: "mid",
  teamScaling: null,
  details: {
    winRateFactor: 50,
    compositionFactor: 50,
    counterFactor: 50,
    balanceFactor: 50,
    scalingFactor: 50,
    momentumFactor: 50,
  },
};

function normalizeTeam(team) {
  if (
    team === "amber" ||
    team === 0 ||
    team === "0" ||
    team === 2 ||
    team === "2" ||
    team === "Team0"
  ) {
    return "amber";
  }
  if (
    team === "sapphire" ||
    team === 1 ||
    team === "1" ||
    team === 3 ||
    team === "3" ||
    team === "Team1"
  ) {
    return "sapphire";
  }
  return null;
}

function getElapsedSeconds(matchData) {
  if (Number.isFinite(Number(matchData?.duration)) && Number(matchData.duration) > 0) {
    return Math.max(0, Number(matchData.duration));
  }
  if (Number.isFinite(Number(matchData?.duration_s))) {
    return Math.max(0, Number(matchData.duration_s));
  }
  if (Number.isFinite(Number(matchData?.startTime)) && Number(matchData.startTime) > 1e9) {
    return Math.max(0, Math.floor(Date.now() / 1000 - Number(matchData.startTime)));
  }
  if (Number.isFinite(Number(matchData?.start_time)) && Number(matchData.start_time) > 1e9) {
    return Math.max(0, Math.floor(Date.now() / 1000 - Number(matchData.start_time)));
  }
  return 0;
}

function getPhase(elapsed) {
  if (elapsed < 300) return "early";
  if (elapsed < 900) return "mid";
  return "late";
}

function getPhaseWeights(phase) {
  if (phase === "early") {
    return {
      winRate: 0.28,
      composition: 0.1,
      counter: 0.32,
      balance: 0.12,
      scaling: 0.1,
      momentum: 0.08,
    };
  }
  if (phase === "mid") {
    return {
      winRate: 0.22,
      composition: 0.16,
      counter: 0.18,
      balance: 0.12,
      scaling: 0.18,
      momentum: 0.14,
    };
  }
  return {
    winRate: 0.12,
    composition: 0.1,
    counter: 0.1,
    balance: 0.12,
    scaling: 0.42,
    momentum: 0.14,
  };
}

/**
 * Calculate win chance prediction based on team compositions.
 * Uses hero win rates, synergy, counters, phase scaling and live momentum when available.
 */
export function predictWinChance(matchData, heroMap, counterStats, allHeroStats = null) {
  if (!matchData?.players || !heroMap) {
    return { ...DEFAULT_RESULT, factors: [] };
  }

  const players = asArray(matchData.players).filter(Boolean);
  if (players.length === 0) {
    return { ...DEFAULT_RESULT, factors: [] };
  }

  const winRateLookup = {};
  asArray(allHeroStats).forEach((stat) => {
    const matches = getMatchCount(stat);
    if (matches > 0 && stat?.hero_id != null) {
      winRateLookup[stat.hero_id] = ((Number(stat.wins) || 0) / matches) * 100;
    }
  });

  const amberTeam = players.filter((p) => normalizeTeam(p.team) === "amber");
  const sapphireTeam = players.filter((p) => normalizeTeam(p.team) === "sapphire");

  if (amberTeam.length === 0 || sapphireTeam.length === 0) {
    return { ...DEFAULT_RESULT, factors: [] };
  }

  const elapsed = getElapsedSeconds(matchData);
  const phase = getPhase(elapsed);
  const weights = getPhaseWeights(phase);

  const amberScaling = getTeamRoleScores(amberTeam, heroMap);
  const sapphireScaling = getTeamRoleScores(sapphireTeam, heroMap);

  const playerTeam = normalizeTeam(matchData.playerTeam) === "sapphire" ? "sapphire" : "amber";
  const isAmber = playerTeam === "amber";
  const teamScaling = {
    myScores: isAmber ? amberScaling : sapphireScaling,
    enemyScores: isAmber ? sapphireScaling : amberScaling,
  };

  const scalingDiff = (amberScaling[phase] - sapphireScaling[phase]) / 2;
  const scalingFactor = { amber: scalingDiff, sapphire: -scalingDiff };

  const factors = [];
  let amberScore = 50;
  let sapphireScore = 50;

  const heroWinRateFactor = calculateHeroWinRateFactor(
    amberTeam,
    sapphireTeam,
    heroMap,
    winRateLookup
  );
  amberScore += heroWinRateFactor.amber * weights.winRate;
  sapphireScore += heroWinRateFactor.sapphire * weights.winRate;
  pushRelativeFactor(factors, heroWinRateFactor, isAmber, weights.winRate, {
    advantage: "Win rates de héroes favorables",
    disadvantage: "Win rates de héroes desfavorables",
    threshold: 2,
  });

  const compFactor = calculateCompositionFactor(amberTeam, sapphireTeam, heroMap);
  amberScore += compFactor.amber * weights.composition;
  sapphireScore += compFactor.sapphire * weights.composition;
  pushRelativeFactor(factors, compFactor, isAmber, weights.composition, {
    advantage: "Composición superior",
    disadvantage: "Composición inferior",
    threshold: 3,
  });

  const counterResult = calculateCounterFactor(amberTeam, sapphireTeam, counterStats);
  amberScore += counterResult.amber * weights.counter;
  sapphireScore += counterResult.sapphire * weights.counter;
  pushRelativeFactor(factors, counterResult, isAmber, weights.counter, {
    advantage: "Counters favorables",
    disadvantage: "Counters desfavorables",
    threshold: 2,
  });

  const balFactor = calculateBalanceFactor(amberTeam, sapphireTeam, heroMap);
  amberScore += balFactor.amber * weights.balance;
  sapphireScore += balFactor.sapphire * weights.balance;
  pushRelativeFactor(factors, balFactor, isAmber, weights.balance, {
    advantage: "Balance de equipo mejor",
    disadvantage: "Balance de equipo peor",
    threshold: 2,
  });

  amberScore += scalingFactor.amber * weights.scaling;
  sapphireScore += scalingFactor.sapphire * weights.scaling;
  pushRelativeFactor(factors, scalingFactor, isAmber, weights.scaling, {
    advantage: `Escalado favorable en fase ${phaseLabel(phase)}`,
    disadvantage: `Escalado desfavorable en fase ${phaseLabel(phase)}`,
    threshold: 2,
  });

  const momentumFactor = calculateMomentumFactor(amberTeam, sapphireTeam);
  amberScore += momentumFactor.amber * weights.momentum;
  sapphireScore += momentumFactor.sapphire * weights.momentum;
  if (momentumFactor.hasData) {
    pushRelativeFactor(factors, momentumFactor, isAmber, weights.momentum, {
      advantage: "Momentum de partida a favor",
      disadvantage: "Momentum de partida en contra",
      threshold: 1.5,
    });
  }

  const totalScore = Math.max(amberScore + sapphireScore, 1);
  const amberWinChance = (amberScore / totalScore) * 100;
  const playerWinChanceRaw = isAmber ? amberWinChance : 100 - amberWinChance;
  // Soft clamp: avoid absurd 0/100 claims from partial data
  const playerWinChance = Math.min(88, Math.max(12, playerWinChanceRaw));

  const variance = Math.abs(amberScore - sapphireScore);
  const dataQuality = estimateDataQuality({
    amberTeam,
    sapphireTeam,
    winRateLookup,
    counterSampleSize: counterResult.sampleSize,
    hasMomentum: momentumFactor.hasData,
  });
  let confidence = "low";
  if (variance > 15 && dataQuality >= 0.65) confidence = "high";
  else if (variance > 8 && dataQuality >= 0.4) confidence = "medium";
  else if (variance > 12 && dataQuality >= 0.3) confidence = "medium";

  const toPlayerScore = (amberValue, scale = 1) => {
    const playerValue = isAmber ? amberValue : -amberValue;
    return Math.min(100, Math.max(0, Math.round(50 + playerValue * scale)));
  };

  return {
    winChance: Math.round(playerWinChance),
    confidence,
    factors: factors
      .sort((a, b) => (b.weight || 0) - (a.weight || 0))
      .slice(0, 4),
    enemyWinChance: Math.round(100 - playerWinChance),
    isFavored: playerWinChance > 50,
    phase,
    teamScaling,
    details: {
      winRateFactor: toPlayerScore(heroWinRateFactor.amber, 5),
      compositionFactor: toPlayerScore(compFactor.amber * 2, 2),
      counterFactor: Math.min(
        100,
        Math.max(0, Math.round(50 + (isAmber ? counterResult.amber : counterResult.sapphire) * 6))
      ),
      balanceFactor: toPlayerScore(balFactor.amber * 2, 3),
      scalingFactor: toPlayerScore(scalingDiff, 3),
      momentumFactor: momentumFactor.hasData
        ? toPlayerScore(momentumFactor.amber, 4)
        : 50,
    },
  };
}

function phaseLabel(phase) {
  if (phase === "early") return "early";
  if (phase === "late") return "late";
  return "mid";
}

function pushRelativeFactor(factors, scorePair, isAmber, weight, { advantage, disadvantage, threshold }) {
  const amberLead = scorePair.amber - scorePair.sapphire;
  if (Math.abs(amberLead) <= threshold) return;
  const amberFavored = amberLead > 0;
  const playerFavored = isAmber ? amberFavored : !amberFavored;
  factors.push({
    type: playerFavored ? "advantage" : "disadvantage",
    text: playerFavored ? advantage : disadvantage,
    weight,
  });
}

function getTeamRoleScores(players, heroMap) {
  const scores = { early: 50, mid: 50, late: 50 };
  let count = 0;
  players.forEach((p) => {
    const hero = heroMap[p.hero_id];
    if (!hero) return;
    count += 1;
    const role = getHeroRole(hero.name);
    if (role === "tanks") {
      scores.early += 5;
      scores.mid += 15;
      scores.late += 5;
    } else if (role === "carries") {
      scores.early -= 10;
      scores.mid += 5;
      scores.late += 25;
    } else if (role === "supports") {
      scores.early += 20;
      scores.mid += 10;
      scores.late -= 5;
    } else if (role === "assassins") {
      scores.early += 5;
      scores.mid += 20;
      scores.late += 10;
    }
  });

  if (count > 0) {
    scores.early = Math.min(100, Math.max(0, Math.round(scores.early)));
    scores.mid = Math.min(100, Math.max(0, Math.round(scores.mid)));
    scores.late = Math.min(100, Math.max(0, Math.round(scores.late)));
  }
  return scores;
}

function calculateHeroWinRateFactor(amberTeam, sapphireTeam, heroMap, winRateLookup = {}) {
  const getTeamAvgWinRate = (team) => {
    const rates = team
      .map((p) => {
        const hero = heroMap[p.hero_id];
        return winRateLookup[p.hero_id] ?? hero?.win_rate ?? 50;
      })
      .filter((r) => Number.isFinite(r) && r > 0);
    return rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : 50;
  };

  const amberAvg = getTeamAvgWinRate(amberTeam);
  const sapphireAvg = getTeamAvgWinRate(sapphireTeam);
  const diff = amberAvg - sapphireAvg;

  return { amber: diff, sapphire: -diff };
}

function calculateCompositionFactor(amberTeam, sapphireTeam, heroMap) {
  const analyzeTeamComp = (team) => {
    let tanks = 0;
    let damage = 0;
    let supports = 0;
    let assassins = 0;
    team.forEach((p) => {
      const hero = heroMap[p.hero_id];
      if (!hero) return;
      const role = getHeroRole(hero.name);
      if (role === "tanks") tanks += 1;
      else if (role === "carries") damage += 1;
      else if (role === "supports") supports += 1;
      else if (role === "assassins") assassins += 1;
    });
    const totalDamage = damage + assassins;

    let score = 50;
    if (tanks >= 1 && tanks <= 2) score += 10;
    if (totalDamage >= 2 && totalDamage <= 3) score += 10;
    if (supports >= 1 && supports <= 2) score += 10;
    if (assassins >= 1 && assassins <= 2) score += 4;
    if (tanks === 0 || totalDamage === 0) score -= 15;
    if (tanks >= 3) score -= 8;
    if (supports === 0 && team.length >= 4) score -= 6;

    return score;
  };

  const amberScore = analyzeTeamComp(amberTeam);
  const sapphireScore = analyzeTeamComp(sapphireTeam);
  const diff = (amberScore - sapphireScore) / 2;

  return { amber: diff, sapphire: -diff };
}

function calculateCounterFactor(amberTeam, sapphireTeam, counterStats) {
  const stats = asArray(counterStats);
  if (stats.length === 0) {
    return { amber: 0, sapphire: 0, sampleSize: 0 };
  }

  const calculateAdvantage = (team, enemyTeam) => {
    let weightedAdvantage = 0;
    let totalWeight = 0;

    team.forEach((player) => {
      const playerHeroId = player.hero_id;
      enemyTeam.forEach((enemy) => {
        const enemyHeroId = enemy.hero_id;
        const counterEntry = stats.find(
          (c) =>
            (c.hero_id === playerHeroId && c.enemy_hero_id === enemyHeroId) ||
            (c.hero_id === enemyHeroId && c.enemy_hero_id === playerHeroId)
        );

        if (!counterEntry) return;

        const matches = getMatchCount(counterEntry);
        if (matches <= 0) return;

        const rawWinRate = ((Number(counterEntry.wins) || 0) / matches) * 100;
        const winRate =
          counterEntry.hero_id === playerHeroId ? rawWinRate : 100 - rawWinRate;
        // Weight by log sample size so huge samples matter more, tiny ones less
        const weight = Math.log10(matches + 1);
        weightedAdvantage += (winRate - 50) * weight;
        totalWeight += weight;
      });
    });

    return {
      advantage: totalWeight > 0 ? weightedAdvantage / totalWeight : 0,
      weight: totalWeight,
    };
  };

  const amber = calculateAdvantage(amberTeam, sapphireTeam);
  const sapphire = calculateAdvantage(sapphireTeam, amberTeam);

  return {
    amber: amber.advantage,
    sapphire: sapphire.advantage,
    sampleSize: amber.weight + sapphire.weight,
  };
}

function calculateBalanceFactor(amberTeam, sapphireTeam, heroMap) {
  const getTeamDiversity = (team) => {
    const roles = new Set();
    team.forEach((p) => {
      const hero = heroMap[p.hero_id];
      if (hero) roles.add(getHeroRole(hero.name));
    });
    return roles.size;
  };

  const amberDiversity = getTeamDiversity(amberTeam);
  const sapphireDiversity = getTeamDiversity(sapphireTeam);

  const amberScore = Math.min(amberDiversity * 8, 25);
  const sapphireScore = Math.min(sapphireDiversity * 8, 25);
  const diff = amberScore - sapphireScore;

  return {
    amber: diff / 2,
    sapphire: -diff / 2,
  };
}

/**
 * Live scoreboard momentum (kills / net worth) when the match payload includes it.
 */
function calculateMomentumFactor(amberTeam, sapphireTeam) {
  const teamScore = (team) => {
    let kills = 0;
    let deaths = 0;
    let netWorth = 0;
    let hasCombat = false;
    let hasEconomy = false;

    team.forEach((p) => {
      const k = Number(p.kills ?? p.player_kills ?? p.Kills);
      const d = Number(p.deaths ?? p.player_deaths ?? p.Deaths);
      const nw = Number(p.net_worth ?? p.netWorth ?? p.gold ?? p.souls);

      if (Number.isFinite(k)) {
        kills += k;
        hasCombat = true;
      }
      if (Number.isFinite(d)) {
        deaths += d;
        hasCombat = true;
      }
      if (Number.isFinite(nw)) {
        netWorth += nw;
        hasEconomy = true;
      }
    });

    return { kills, deaths, netWorth, hasCombat, hasEconomy };
  };

  const amber = teamScore(amberTeam);
  const sapphire = teamScore(sapphireTeam);
  const hasData = amber.hasCombat || amber.hasEconomy || sapphire.hasCombat || sapphire.hasEconomy;
  if (!hasData) {
    return { amber: 0, sapphire: 0, hasData: false };
  }

  let amberLead = 0;
  if (amber.hasCombat || sapphire.hasCombat) {
    const amberKd = amber.kills - amber.deaths;
    const sapphireKd = sapphire.kills - sapphire.deaths;
    amberLead += (amberKd - sapphireKd) * 0.8;
  }
  if (amber.hasEconomy || sapphire.hasEconomy) {
    const totalNw = amber.netWorth + sapphire.netWorth;
    if (totalNw > 0) {
      const amberShare = (amber.netWorth / totalNw) * 100;
      amberLead += (amberShare - 50) * 0.15;
    }
  }

  // Keep momentum influence modest
  const clamped = Math.max(-12, Math.min(12, amberLead));
  return { amber: clamped, sapphire: -clamped, hasData: true };
}

function estimateDataQuality({
  amberTeam,
  sapphireTeam,
  winRateLookup,
  counterSampleSize,
  hasMomentum,
}) {
  const rosterSize = amberTeam.length + sapphireTeam.length;
  const knownRates =
    amberTeam.filter((p) => winRateLookup[p.hero_id] != null).length +
    sapphireTeam.filter((p) => winRateLookup[p.hero_id] != null).length;

  const rosterScore = Math.min(1, rosterSize / 12);
  const rateScore = rosterSize > 0 ? knownRates / rosterSize : 0;
  const counterScore = Math.min(1, counterSampleSize / 8);
  const momentumScore = hasMomentum ? 0.15 : 0;

  return rosterScore * 0.35 + rateScore * 0.3 + counterScore * 0.2 + momentumScore;
}
