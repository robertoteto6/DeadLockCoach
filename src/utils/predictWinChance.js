import { getHeroRole } from "./coachingEngine";

/**
 * Calculate win chance prediction based on team compositions
 * Uses hero win rates, synergy, and counter data, dynamically weighted by match phase
 */
export function predictWinChance(matchData, heroMap, counterStats, allHeroStats = null) {
  if (!matchData?.players || !heroMap) {
    return { winChance: 50, confidence: 'low', factors: [] };
  }

  // 1. Build a win rate lookup from heroStats if provided
  const winRateLookup = {};
  if (Array.isArray(allHeroStats)) {
    allHeroStats.forEach(s => {
      if (s.matches > 0) {
        winRateLookup[s.hero_id] = (s.wins / s.matches) * 100;
      }
    });
  }

  const amberTeam = matchData.players.filter(p => p.team === 'amber' || p.team === 2 || p.team === '2');
  const sapphireTeam = matchData.players.filter(p => p.team === 'sapphire' || p.team === 3 || p.team === '3');

  // 2. Dynamic Match Clock & Phase Calculation
  const elapsed = matchData.duration || (matchData.startTime ? Math.max(0, Math.floor((Date.now() - matchData.startTime * 1000) / 1000)) : 0);
  const phase = elapsed < 300 ? 'early' : elapsed < 900 ? 'mid' : 'late';

  // 3. Team Scaling Curves Calculation (Centralized from UI component)
  const getTeamRoleScores = (players) => {
    const scores = { early: 50, mid: 50, late: 50 };
    let count = 0;
    players.forEach(p => {
      const hero = heroMap[p.hero_id];
      if (!hero) return;
      count++;
      const role = getHeroRole(hero.name);
      if (role === 'tanks') {
        scores.early += 5;
        scores.mid += 15;
        scores.late += 5;
      } else if (role === 'carries') {
        scores.early -= 10;
        scores.mid += 5;
        scores.late += 25;
      } else if (role === 'supports') {
        scores.early += 20;
        scores.mid += 10;
        scores.late -= 5;
      } else if (role === 'assassins') {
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
  };

  const amberScaling = getTeamRoleScores(amberTeam);
  const sapphireScaling = getTeamRoleScores(sapphireTeam);

  const playerTeam = matchData.playerTeam === 'amber' ? 'amber' : 'sapphire';
  const isAmber = playerTeam === 'amber';

  const myScores = isAmber ? amberScaling : sapphireScaling;
  const enemyScores = isAmber ? sapphireScaling : amberScaling;
  const teamScaling = { myScores, enemyScores };

  // Calculate relative scaling score advantage for current phase
  const amberScalingVal = amberScaling[phase];
  const sapphireScalingVal = sapphireScaling[phase];
  const scalingDiff = (amberScalingVal - sapphireScalingVal) / 2;
  const scalingFactor = {
    amber: scalingDiff,
    sapphire: -scalingDiff
  };

  // 4. Dynamic Weights Assignment by Game Phase
  let weights;
  if (phase === 'early') {
    weights = {
      winRate: 0.30,
      composition: 0.10,
      counter: 0.35,      // early counters / laning are key
      balance: 0.15,
      scaling: 0.10      // early scaling power
    };
  } else if (phase === 'mid') {
    weights = {
      winRate: 0.25,
      composition: 0.20,
      counter: 0.20,
      balance: 0.15,
      scaling: 0.20      // mid-game skirmish power
    };
  } else { // late
    weights = {
      winRate: 0.15,
      composition: 0.10,
      counter: 0.10,
      balance: 0.15,
      scaling: 0.50      // late-game scaling is heavily dominant (50%)
    };
  }

  const factors = [];
  let amberScore = 50;
  let sapphireScore = 50;

  // -- Factor 1: Hero Win Rate Factor
  const heroWinRateFactor = calculateHeroWinRateFactor(amberTeam, sapphireTeam, heroMap, winRateLookup);
  amberScore += heroWinRateFactor.amber * weights.winRate;
  sapphireScore += heroWinRateFactor.sapphire * weights.winRate;
  
  if (Math.abs(heroWinRateFactor.amber - heroWinRateFactor.sapphire) > 2) {
    factors.push({
      type: heroWinRateFactor.amber > heroWinRateFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Win rates de héroes ${heroWinRateFactor.amber > heroWinRateFactor.sapphire ? 'favorables' : 'desfavorables'}`,
      weight: weights.winRate
    });
  }

  // -- Factor 2: Team Composition Balance Factor
  const compFactor = calculateCompositionFactor(amberTeam, sapphireTeam, heroMap);
  amberScore += compFactor.amber * weights.composition;
  sapphireScore += compFactor.sapphire * weights.composition;
  
  if (Math.abs(compFactor.amber - compFactor.sapphire) > 3) {
    factors.push({
      type: compFactor.amber > compFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Composición ${compFactor.amber > compFactor.sapphire ? 'superior' : 'inferior'}`,
      weight: weights.composition
    });
  }

  // -- Factor 3: Counter Matchups Factor
  const counterFactor = calculateCounterFactor(amberTeam, sapphireTeam, heroMap, counterStats);
  amberScore += counterFactor.amber * weights.counter;
  sapphireScore += counterFactor.sapphire * weights.counter;
  
  if (Math.abs(counterFactor.amber - counterFactor.sapphire) > 2) {
    factors.push({
      type: counterFactor.amber > counterFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Counters ${counterFactor.amber > counterFactor.sapphire ? 'favorables' : 'desfavorables'}`,
      weight: weights.counter
    });
  }

  // -- Factor 4: Team Balance/Diversity Factor
  const balFactor = calculateBalanceFactor(amberTeam, sapphireTeam, heroMap);
  amberScore += balFactor.amber * weights.balance;
  sapphireScore += balFactor.sapphire * weights.balance;
  
  if (Math.abs(balFactor.amber - balFactor.sapphire) > 2) {
    factors.push({
      type: balFactor.amber > balFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Balance de equipo ${balFactor.amber > balFactor.sapphire ? 'mejor' : 'peor'}`,
      weight: weights.balance
    });
  }

  // -- Factor 5: Team Scaling Factor
  amberScore += scalingFactor.amber * weights.scaling;
  sapphireScore += scalingFactor.sapphire * weights.scaling;

  if (Math.abs(scalingFactor.amber - scalingFactor.sapphire) > 2) {
    const isAmberScalingFavored = scalingFactor.amber > scalingFactor.sapphire;
    const isPlayerScalingFavored = isAmber ? isAmberScalingFavored : !isAmberScalingFavored;
    factors.push({
      type: isPlayerScalingFavored ? 'advantage' : 'disadvantage',
      text: `Escalado de poder ${isPlayerScalingFavored ? 'favorable' : 'desfavorable'} en esta fase`,
      weight: weights.scaling
    });
  }

  // Calculate final prediction
  const totalScore = amberScore + sapphireScore;
  const amberWinChance = (amberScore / totalScore) * 100;
  const playerWinChance = isAmber ? amberWinChance : 100 - amberWinChance;

  // Determine confidence level
  const variance = Math.abs(amberScore - sapphireScore);
  let confidence = 'low';
  if (variance > 15) confidence = 'high';
  else if (variance > 8) confidence = 'medium';

  // Calculate detailed factor scores for UI display (0 to 100)
  const wrDiff = heroWinRateFactor.amber;
  const playerWrDiff = isAmber ? wrDiff : -wrDiff;
  const winRateFactor = Math.min(100, Math.max(0, Math.round(50 + playerWrDiff * 5)));

  const compDiff = compFactor.amber * 2;
  const playerCompDiff = isAmber ? compDiff : -compDiff;
  const compositionFactor = Math.min(100, Math.max(0, Math.round(50 + playerCompDiff * 2)));

  const playerCounterAdv = isAmber ? counterFactor.amber : counterFactor.sapphire;
  const counterFactorScore = Math.min(100, Math.max(0, Math.round(50 + playerCounterAdv * 6)));

  const balDiff = balFactor.amber * 2;
  const playerBalDiff = isAmber ? balDiff : -balDiff;
  const balanceFactor = Math.min(100, Math.max(0, Math.round(50 + playerBalDiff * 3)));

  const playerScalingDiff = isAmber ? scalingDiff : -scalingDiff;
  const scalingFactorScore = Math.min(100, Math.max(0, Math.round(50 + playerScalingDiff * 3)));

  return {
    winChance: Math.round(playerWinChance),
    confidence,
    factors: factors.slice(0, 3),
    enemyWinChance: Math.round(100 - playerWinChance),
    isFavored: playerWinChance > 50,
    teamScaling,
    details: {
      winRateFactor,
      compositionFactor,
      counterFactor: counterFactorScore,
      balanceFactor,
      scalingFactor: scalingFactorScore
    }
  };
}

function calculateHeroWinRateFactor(amberTeam, sapphireTeam, heroMap, winRateLookup = {}) {
  const getTeamAvgWinRate = (team) => {
    const rates = team.map(p => {
      const hero = heroMap[p.hero_id];
      const rate = winRateLookup[p.hero_id] ?? hero?.win_rate ?? 50;
      return rate;
    }).filter(r => r > 0);
    return rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : 50;
  };

  const amberAvg = getTeamAvgWinRate(amberTeam);
  const sapphireAvg = getTeamAvgWinRate(sapphireTeam);
  const diff = amberAvg - sapphireAvg;

  return {
    amber: diff,
    sapphire: -diff
  };
}

function calculateCompositionFactor(amberTeam, sapphireTeam, heroMap) {
  const analyzeTeamComp = (team) => {
    let tanks = 0, damage = 0, supports = 0, assassins = 0;
    team.forEach(p => {
      const hero = heroMap[p.hero_id];
      if (!hero) return;
      const role = getHeroRole(hero.name);
      if (role === 'tanks') tanks++;
      else if (role === 'carries') damage++;
      else if (role === 'supports') supports++;
      else if (role === 'assassins') assassins++;
    });
    // assassins count as damage dealers for composition scoring
    const totalDamage = damage + assassins;
    
    // Ideal composition: 1-2 tanks, 2-3 damage, 1-2 support
    let score = 50;
    if (tanks >= 1 && tanks <= 2) score += 10;
    if (totalDamage >= 2 && totalDamage <= 3) score += 10;
    if (supports >= 1 && supports <= 2) score += 10;
    if (tanks === 0 || totalDamage === 0) score -= 15;
    
    return score;
  };

  const amberScore = analyzeTeamComp(amberTeam);
  const sapphireScore = analyzeTeamComp(sapphireTeam);
  const diff = (amberScore - sapphireScore) / 2;

  return {
    amber: diff,
    sapphire: -diff
  };
}

function calculateCounterFactor(amberTeam, sapphireTeam, heroMap, counterStats) {
  if (!counterStats || counterStats.length === 0) {
    return { amber: 0, sapphire: 0 };
  }

  const calculateAdvantage = (team, enemyTeam) => {
    let totalAdvantage = 0;
    let matchups = 0;

    team.forEach(player => {
      const playerHeroId = player.hero_id;
      enemyTeam.forEach(enemy => {
        const enemyHeroId = enemy.hero_id;
        
        // Find counter stats for this matchup
        const counterEntry = counterStats.find(
          c => (c.hero_id === playerHeroId && c.enemy_hero_id === enemyHeroId) ||
               (c.hero_id === enemyHeroId && c.enemy_hero_id === playerHeroId)
        );

        if (counterEntry) {
          const rawWinRate = counterEntry.matches > 0 ? (counterEntry.wins / counterEntry.matches) * 100 : 50;
          const winRate = counterEntry.hero_id === playerHeroId ? rawWinRate : 100 - rawWinRate;
          // If winRate > 50, it's favorable for playerHeroId
          const advantage = winRate - 50;
          totalAdvantage += advantage;
          matchups++;
        }
      });
    });

    return matchups > 0 ? totalAdvantage / matchups : 0;
  };

  const amberAdvantage = calculateAdvantage(amberTeam, sapphireTeam);
  const sapphireAdvantage = calculateAdvantage(sapphireTeam, amberTeam);

  return {
    amber: amberAdvantage,
    sapphire: sapphireAdvantage
  };
}

function calculateBalanceFactor(amberTeam, sapphireTeam, heroMap) {
  const getTeamDiversity = (team) => {
    const roles = new Set();
    team.forEach(p => {
      const hero = heroMap[p.hero_id];
      if (hero) roles.add(getHeroRole(hero.name));
    });
    return roles.size;
  };

  const amberDiversity = getTeamDiversity(amberTeam);
  const sapphireDiversity = getTeamDiversity(sapphireTeam);

  // More diverse is generally better (up to a point)
  const amberScore = Math.min(amberDiversity * 8, 25);
  const sapphireScore = Math.min(sapphireDiversity * 8, 25);

  const diff = amberScore - sapphireScore;

  return {
    amber: diff / 2,
    sapphire: -diff / 2
  };
}
