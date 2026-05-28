/**
 * Calculate win chance prediction based on team compositions
 * Uses hero win rates, synergy, and counter data
 */

export function predictWinChance(matchData, heroMap, counterStats, allHeroStats = null) {
  if (!matchData?.players || !heroMap) {
    return { winChance: 50, confidence: 'low', factors: [] };
  }

  // Build a win rate lookup from heroStats if provided (production path).
  // Falls back to hero?.win_rate (test mock path).
  const winRateLookup = {};
  if (Array.isArray(allHeroStats)) {
    allHeroStats.forEach(s => {
      if (s.matches > 0) {
        winRateLookup[s.hero_id] = (s.wins / s.matches) * 100;
      }
    });
  }

  const amberTeam = matchData.players.filter(p => p.team === 'amber' || p.team === 2);
  const sapphireTeam = matchData.players.filter(p => p.team === 'sapphire' || p.team === 3);

  const factors = [];
  let amberScore = 50;
  let sapphireScore = 50;

  // 1. Hero Win Rate Factor (30% weight)
  const heroWinRateFactor = calculateHeroWinRateFactor(amberTeam, sapphireTeam, heroMap, winRateLookup);
  amberScore += heroWinRateFactor.amber * 0.3;
  sapphireScore += heroWinRateFactor.sapphire * 0.3;
  
  if (Math.abs(heroWinRateFactor.amber - heroWinRateFactor.sapphire) > 2) {
    factors.push({
      type: heroWinRateFactor.amber > heroWinRateFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Win rates de héroes ${heroWinRateFactor.amber > heroWinRateFactor.sapphire ? 'favorables' : 'desfavorables'}`,
      weight: 0.3
    });
  }

  // 2. Team Composition Balance Factor (25% weight)
  const compFactor = calculateCompositionFactor(amberTeam, sapphireTeam, heroMap);
  amberScore += compFactor.amber * 0.25;
  sapphireScore += compFactor.sapphire * 0.25;
  
  if (Math.abs(compFactor.amber - compFactor.sapphire) > 3) {
    factors.push({
      type: compFactor.amber > compFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Composición ${compFactor.amber > compFactor.sapphire ? 'superior' : 'inferior'}`,
      weight: 0.25
    });
  }

  // 3. Counter Matchups Factor (25% weight)
  const counterFactor = calculateCounterFactor(amberTeam, sapphireTeam, heroMap, counterStats);
  amberScore += counterFactor.amber * 0.25;
  sapphireScore += counterFactor.sapphire * 0.25;
  
  if (Math.abs(counterFactor.amber - counterFactor.sapphire) > 2) {
    factors.push({
      type: counterFactor.amber > counterFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Counters ${counterFactor.amber > counterFactor.sapphire ? 'favorables' : 'desfavorables'}`,
      weight: 0.25
    });
  }

  // 4. Team Balance Factor (20% weight)
  const balFactor = calculateBalanceFactor(amberTeam, sapphireTeam, heroMap);
  amberScore += balFactor.amber * 0.2;
  sapphireScore += balFactor.sapphire * 0.2;
  
  if (Math.abs(balFactor.amber - balFactor.sapphire) > 2) {
    factors.push({
      type: balFactor.amber > balFactor.sapphire ? 'advantage' : 'disadvantage',
      text: `Balance de equipo ${balFactor.amber > balFactor.sapphire ? 'mejor' : 'peor'}`,
      weight: 0.2
    });
  }

  // Calculate final prediction
  const totalScore = amberScore + sapphireScore;
  const amberWinChance = (amberScore / totalScore) * 100;
  const playerTeam = matchData.playerTeam === 'amber' ? 'amber' : 'sapphire';
  const playerWinChance = playerTeam === 'amber' ? amberWinChance : 100 - amberWinChance;

  // Determine confidence level
  const variance = Math.abs(amberScore - sapphireScore);
  let confidence = 'low';
  if (variance > 15) confidence = 'high';
  else if (variance > 8) confidence = 'medium';

  // Calculate detailed factor scores for UI display (0 to 100)
  const isAmber = playerTeam === 'amber';
  
  // 1. Win Rate Factor Details
  const wrDiff = calculateHeroWinRateFactor(amberTeam, sapphireTeam, heroMap).amber;
  const playerWrDiff = isAmber ? wrDiff : -wrDiff;
  const winRateFactor = Math.min(100, Math.max(0, Math.round(50 + playerWrDiff * 5)));

  // 2. Composition Factor Details
  const compDiff = calculateCompositionFactor(amberTeam, sapphireTeam, heroMap).amber * 2; // raw diff
  const playerCompDiff = isAmber ? compDiff : -compDiff;
  const compositionFactor = Math.min(100, Math.max(0, Math.round(50 + playerCompDiff * 2)));

  // 3. Counter Factor Details
  const playerCounterAdv = isAmber ? counterFactor.amber : counterFactor.sapphire;
  const counterFactorScore = Math.min(100, Math.max(0, Math.round(50 + playerCounterAdv * 6)));

  // 4. Balance/Diversity Factor Details
  const balDiff = calculateBalanceFactor(amberTeam, sapphireTeam, heroMap).amber * 2; // raw diff
  const playerBalDiff = isAmber ? balDiff : -balDiff;
  const balanceFactor = Math.min(100, Math.max(0, Math.round(50 + playerBalDiff * 3)));

  return {
    winChance: Math.round(playerWinChance),
    confidence,
    factors: factors.slice(0, 3),
    enemyWinChance: Math.round(100 - playerWinChance),
    isFavored: playerWinChance > 50,
    details: {
      winRateFactor,
      compositionFactor,
      counterFactor: counterFactorScore,
      balanceFactor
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
    const roles = { tank: 0, damage: 0, support: 0, unknown: 0 };
    team.forEach(p => {
      const hero = heroMap[p.hero_id];
      const role = hero?.role || 'unknown';
      roles[role] = (roles[role] || 0) + 1;
    });
    
    // Ideal composition: 1-2 tanks, 2-3 damage, 1-2 support
    let score = 50;
    if (roles.tank >= 1 && roles.tank <= 2) score += 10;
    if (roles.damage >= 2 && roles.damage <= 3) score += 10;
    if (roles.support >= 1 && roles.support <= 2) score += 10;
    if (roles.tank === 0 || roles.damage === 0) score -= 15;
    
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
      if (hero?.role) roles.add(hero.role);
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
