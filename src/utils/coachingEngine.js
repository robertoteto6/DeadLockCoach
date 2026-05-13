/**
 * DeadlockCoach — Coaching Engine
 * Generates contextual coaching tips based on hero/item/match data.
 */

// ── Hero Role Classification ──
const HERO_ROLES = {
  // Carries / DPS
  carries: ["Haze", "Wraith", "Grey Talon", "Vindicta", "Infernus", "Shiv", "Yamato"],
  // Tanks / Frontline
  tanks: ["Abrams", "Mo & Krill", "Dynamo", "Kelvin", "Viscous", "Warden"],
  // Support / Utility
  supports: ["Ivy", "McGinnis", "Seven", "Paradox", "Bebop"],
  // Assassins / Flankers
  assassins: ["Lash", "Pocket", "Lady Geist", "Mirage", "Vyper"],
};

export function getHeroRole(heroName) {
  for (const [role, heroes] of Object.entries(HERO_ROLES)) {
    if (heroes.includes(heroName)) return role;
  }
  return "unknown";
}

// ── Win Rate Analysis ──
export function analyzeWinRate(winRate) {
  if (winRate >= 55)
    return {
      tier: "S",
      label: "S-Tier",
      color: "var(--accent-amber)",
      description: "Héroe dominante en el meta actual",
    };
  if (winRate >= 52)
    return {
      tier: "A",
      label: "A-Tier",
      color: "var(--accent-green)",
      description: "Héroe fuerte y consistente",
    };
  if (winRate >= 50)
    return {
      tier: "B",
      label: "B-Tier",
      color: "var(--accent-cyan)",
      description: "Héroe equilibrado",
    };
  if (winRate >= 48)
    return {
      tier: "C",
      label: "C-Tier",
      color: "var(--text-secondary)",
      description: "Héroe por debajo del promedio",
    };
  return {
    tier: "D",
    label: "D-Tier",
    color: "var(--accent-red)",
    description: "Héroe débil en el meta actual",
  };
}

// ── Counter-Pick Tips ──
export function generateCounterTips(heroName, counterData, heroMap = {}) {
  const tips = [];

  if (!counterData || counterData.length === 0) return tips;

  const resolveName = (id) => heroMap[id]?.name || `Héroe #${id}`;

  // Sort by win rate against (ascending = hardest counters)
  const sorted = [...counterData].sort((a, b) => {
    const wrA = a.matches > 0 ? a.wins / a.matches : 0;
    const wrB = b.matches > 0 ? b.wins / b.matches : 0;
    return wrA - wrB;
  });

  // Hardest counters (lowest win rate against)
  const hardCounters = sorted.slice(0, 3);
  hardCounters.forEach((c) => {
    const wr = (c.matches > 0 ? (c.wins / c.matches) * 100 : 0).toFixed(1);
    const enemyId = c.enemy_hero_id || c.hero_id;
    tips.push({
      type: "danger",
      icon: "⚠️",
      text: `Cuidado contra ${resolveName(enemyId)}: solo ${wr}% win rate. Evita el 1v1 directo.`,
    });
  });

  // Best matchups (highest win rate)
  const easyMatchups = sorted.slice(-3).reverse();
  easyMatchups.forEach((c) => {
    const wr = (c.matches > 0 ? (c.wins / c.matches) * 100 : 0).toFixed(1);
    const enemyId = c.enemy_hero_id || c.hero_id;
    tips.push({
      type: "advantage",
      icon: "✅",
      text: `Ventaja contra ${resolveName(enemyId)}: ${wr}% win rate. Busca el enfrentamiento.`,
    });
  });

  return tips;
}

// ── Item Recommendation Tips ──
export function generateItemTips(heroName, itemStats) {
  const tips = [];

  if (!itemStats || itemStats.length === 0) return tips;

  // Top win rate items for this hero
  const sorted = [...itemStats]
    .filter((i) => i.matches >= 100)
    .sort((a, b) => {
      const wrA = a.matches > 0 ? a.wins / a.matches : 0;
      const wrB = b.matches > 0 ? b.wins / b.matches : 0;
      return wrB - wrA;
    });

  const topItems = sorted.slice(0, 5);
  if (topItems.length > 0) {
    tips.push({
      type: "info",
      icon: "🛒",
      text: `Los ítems con mayor win rate para este héroe son los que aparecen primero en la tabla de ítems.`,
    });
  }

  return tips;
}

// ── General Coaching Tips ──
export function getGeneralTips() {
  return [
    {
      icon: "🎯",
      title: "Farmea Almas Eficientemente",
      text: "Prioriza last-hits a los troopers. Cada orbe de alma que recojas cuenta. Intenta mantener al menos 70% de CS.",
    },
    {
      icon: "🗺️",
      title: "Rotaciones y Mapa",
      text: "Después de destruir tu Guardian, rota a ayudar a otra lane. La presión en múltiples lanes gana partidas.",
    },
    {
      icon: "🏪",
      title: "Compra Reactivamente",
      text: "Adapta tu build según la composición enemiga. Contra héroes de Spirit, compra Spirit Resistance. Contra healing, compra Healbane.",
    },
    {
      icon: "⚔️",
      title: "Objetivos > Kills",
      text: "Los kills sin tomar objetivos no ganan la partida. Usa las ventajas numéricas para destruir Walkers y Guardians.",
    },
    {
      icon: "🕐",
      title: "Timing de Campamentos",
      text: "Los campamentos neutrales reaparecen periódicamente. Aprovecha los tiempos muertos entre oleadas para farmearlos.",
    },
    {
      icon: "🛡️",
      title: "Parry y Movimiento",
      text: "Practica el parry contra las torres. Un buen parry puede salvarte la vida. Usa dash y slide para esquivar habilidades.",
    },
  ];
}

// ── Team Composition Analysis ──
export function analyzeTeamComposition(players, heroMap = {}, playerTeam = "amber") {
  const roleCounts = { carries: 0, tanks: 0, supports: 0, assassins: 0, unknown: 0 };
  const teamRoles = { amber: { ...roleCounts }, sapphire: { ...roleCounts } };

  players.forEach((player) => {
    const hero = heroMap[player.hero_id];
    const role = hero ? getHeroRole(hero.name) : "unknown";
    const team = player.team === "amber" || player.team === 2 ? "amber" : "sapphire";
    if (teamRoles[team]) teamRoles[team][role]++;
  });

  const insights = [];

  // Detect imbalances
  const totalAmber = Object.values(teamRoles.amber).reduce((a, b) => a + b, 0);
  const totalSapphire = Object.values(teamRoles.sapphire).reduce((a, b) => a + b, 0);

  if (totalAmber === 0 || totalSapphire === 0) return { teamRoles, insights };

  const myTeam = playerTeam === "sapphire" ? "sapphire" : "amber";
  const enemyTeam = myTeam === "amber" ? "sapphire" : "amber";
  const myTanks = teamRoles[myTeam].tanks;
  const enemyTanks = teamRoles[enemyTeam].tanks;

  if (enemyTanks >= 3) {
    insights.push({
      type: "warning",
      text: "El equipo enemigo tiene múltiples tanks. Considera items de penetración (Weapon/Spirit Damage).",
    });
  }

  if (teamRoles[enemyTeam].supports >= 3) {
    insights.push({
      type: "warning",
      text: "Mucho healing/support enemigo. Healbane o anti-heal pueden ser clave.",
    });
  }

  if (teamRoles[myTeam].carries >= 3) {
    insights.push({
      type: "info",
      text: "Tu equipo tiene mucho daño. Protege a tus carries y pelea en grupo.",
    });
  }

  if (myTanks < 1 && enemyTanks >= 2) {
    insights.push({
      type: "danger",
      text: "Tu equipo carece de frontline. Juega con cautela y no te expongas.",
    });
  }

  return { teamRoles, insights };
}

// ── Phase-based Counters ──
export function getPhaseCounterTips(heroName, enemyHeroes, gamePhase) {
  const tips = [];
  const myRole = getHeroRole(heroName);

  enemyHeroes.forEach((enemyName) => {
    const enemyRole = getHeroRole(enemyName);

    // Early game specific tips
    if (gamePhase === "early") {
      if (myRole === "carries" && enemyRole === "assassins") {
        tips.push({
          type: "danger",
          text: `Cuidado con ${enemyName} en early. No te expongas solo.`,
        });
      }
      if (myRole === "assassins" && enemyRole === "carries") {
        tips.push({
          type: "advantage",
          text: `${enemyName} es vulnerable en early. Aprovecha antes de que escale.`,
        });
      }
    }

    // Late game scaling warnings
    if (gamePhase === "late") {
      if (enemyRole === "carries") {
        tips.push({
          type: "danger",
          text: `${enemyName} escala fuerte en late. Prioriza eliminarlo en teamfights.`,
        });
      }
    }
  });

  return tips.slice(0, 4); // limit to avoid overflow
}

// ── Ability Order Analysis ──
export function analyzeBestAbilityOrder(abilityData) {
  if (!abilityData || abilityData.length === 0) return null;

  // Find the ability order with the highest win rate (min 50 matches)
  const best = [...abilityData]
    .filter((a) => a.matches >= 50)
    .sort((a, b) => {
      const wrA = a.matches > 0 ? a.wins / a.matches : 0;
      const wrB = b.matches > 0 ? b.wins / b.matches : 0;
      return wrB - wrA;
    })[0];

  if (!best) return null;

  return {
    order: best.abilities,
    winRate: ((best.wins / best.matches) * 100).toFixed(1),
    matches: best.matches,
  };
}
