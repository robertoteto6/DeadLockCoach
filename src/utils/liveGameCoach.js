import {
  analyzeBestAbilityOrder,
  analyzeTeamComposition,
  getDuoSynergyTips,
  getHeroRole,
  getLaneMatchupTips,
  getPhaseCounterTips,
} from "./coachingEngine";
import { predictWinChance } from "./predictWinChance";

const TEAM_AMBER = "amber";
const TEAM_SAPPHIRE = "sapphire";

const PHASE_GOALS = {
  early: [
    "Asegura almas y deniega orbes antes de forzar intercambios largos.",
    "Compra sustain o movilidad si la linea esta igualada.",
    "Marca tu rival de linea para ajustar las recomendaciones reactivas.",
  ],
  mid: [
    "Agrupate tras limpiar la oleada y juega alrededor de objetivos.",
    "Completa el primer item reactivo contra la amenaza principal.",
    "Busca peleas con superioridad numerica, no duelos aislados.",
  ],
  late: [
    "No te separes del equipo: una muerte decide objetivos grandes.",
    "Prioriza supervivencia si la prediccion o los counters son desfavorables.",
    "Guarda control y movilidad para el carry enemigo o la iniciacion rival.",
  ],
};

const normalizeTeam = (team) => {
  if (
    team === TEAM_AMBER ||
    team === 0 ||
    team === "0" ||
    team === 2 ||
    team === "2" ||
    team === "Team0"
  ) {
    return TEAM_AMBER;
  }
  return TEAM_SAPPHIRE;
};

const toText = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(" ");
  if (value && typeof value === "object") {
    return Object.values(value).map(toText).filter(Boolean).join(" ");
  }
  return "";
};

const idsEqual = (first, second) => String(first) === String(second);

const getCurrentPhase = (matchData, explicitPhase) => {
  if (["early", "mid", "late"].includes(explicitPhase)) return explicitPhase;
  const elapsed =
    Number(matchData?.duration ?? matchData?.duration_s ?? matchData?.duration_seconds) ||
    (matchData?.startTime
      ? Math.max(0, Math.floor((Date.now() - matchData.startTime * 1000) / 1000))
      : 0);
  if (elapsed < 300) return "early";
  if (elapsed < 900) return "mid";
  return "late";
};

const getWinRate = (entry) => {
  const matches = Number(entry?.matches) || 0;
  if (!matches) return 50;
  return ((Number(entry.wins) || 0) / matches) * 100;
};

const getItemCategory = (item) => {
  const name = toText(item?.name).toLowerCase();
  const slot = item?.item_slot_type;
  if (slot === "weapon" || slot === 0 || slot === "0") return "weapon";
  if (slot === "vitality" || slot === 1 || slot === "1") return "vitality";
  if (slot === "spirit" || slot === 2 || slot === "2") return "spirit";

  const itemClass = toText(item?.class).toLowerCase();
  if (itemClass.includes("weapon") || itemClass.includes("orange") || itemClass.includes("damage")) {
    return "weapon";
  }
  if (
    itemClass.includes("vitality") ||
    itemClass.includes("green") ||
    itemClass.includes("armor") ||
    itemClass.includes("health") ||
    name.includes("armor") ||
    name.includes("health")
  ) {
    return "vitality";
  }
  if (
    itemClass.includes("spirit") ||
    itemClass.includes("purple") ||
    itemClass.includes("magic") ||
    itemClass.includes("ability") ||
    name.includes("spirit")
  ) {
    return "spirit";
  }
  return "weapon";
};

const getReactiveItemSignal = (item, laneOpponents) => {
  const opponentNames = (Array.isArray(laneOpponents) ? laneOpponents : []).map((name) =>
    toText(name).toLowerCase()
  );
  const itemName = toText(item?.name).toLowerCase();
  const itemDescription = toText(item?.description).toLowerCase();

  const hasHealThreat = opponentNames.some(
    (name) =>
      name.includes("abrams") ||
      name.includes("kelvin") ||
      name.includes("ivy") ||
      name.includes("geist")
  );
  const hasSpiritThreat = opponentNames.some(
    (name) =>
      name.includes("seven") ||
      name.includes("bebop") ||
      name.includes("geist") ||
      name.includes("infernus")
  );
  const hasMobilityThreat = opponentNames.some(
    (name) =>
      name.includes("haze") ||
      name.includes("wraith") ||
      name.includes("pocket") ||
      name.includes("lash")
  );

  if (
    hasHealThreat &&
    (itemName.includes("healbane") ||
      itemDescription.includes("healing reduction") ||
      itemDescription.includes("anti-heal"))
  ) {
    return { tag: "Anti-curacion", boost: 15 };
  }
  if (
    hasSpiritThreat &&
    (itemName.includes("spirit armor") ||
      itemName.includes("spirit resist") ||
      itemName.includes("silencer"))
  ) {
    return { tag: "Resistencia Spirit", boost: 12 };
  }
  if (
    hasMobilityThreat &&
    (itemName.includes("slowing hex") ||
      itemName.includes("knockdown") ||
      itemDescription.includes("slow"))
  ) {
    return { tag: "Control de movilidad", boost: 10 };
  }

  return { tag: null, boost: 0 };
};

export function normalizeLivePlayers(players = [], heroMap = {}, playerTeam = TEAM_AMBER) {
  const normalizedPlayerTeam = normalizeTeam(playerTeam);
  return (Array.isArray(players) ? players : []).map((player) => {
    const hero = heroMap[player.hero_id];
    const team = normalizeTeam(player.team);
    return {
      ...player,
      team,
      isEnemy: team !== normalizedPlayerTeam,
      heroName: hero?.name || `Heroe #${player.hero_id ?? "?"}`,
      heroRole: hero ? getHeroRole(hero.name) : "unknown",
    };
  });
}

export function buildItemRecommendations({
  heroItemStats,
  itemMap = {},
  phase = "early",
  laneOpponents = [],
  purchasedItems = [],
  itemCategory = "all",
  limit = 6,
}) {
  if (!Array.isArray(heroItemStats) || heroItemStats.length === 0) return [];
  const normalizedPurchasedItems = Array.isArray(purchasedItems) ? purchasedItems : [];
  const normalizedLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 6;

  const phaseKeywords = {
    early: ["sprint", "charge", "regen", "boots", "heal", "health", "extra"],
    mid: ["damage", "power", "armor", "points", "bullet", "spirit", "shield"],
    late: ["upgrade", "ultimate", "health", "resist", "leech", "unbreakable"],
  };
  const keywords = phaseKeywords[phase] || [];

  return [...heroItemStats]
    .filter((entry) => Number(entry.matches) >= 50)
    .map((entry) => {
      const item = itemMap[entry.item_id];
      if (!item) return null;

      const name = toText(item.name).toLowerCase();
      const description = toText(item.description).toLowerCase();
      const matchesPhase = keywords.some((keyword) => name.includes(keyword) || description.includes(keyword));
      const reactive = getReactiveItemSignal(item, laneOpponents);
      const category = getItemCategory(item);
      const winRate = getWinRate(entry);
      const isPurchased = normalizedPurchasedItems.some((id) => idsEqual(id, item.id));

      return {
        item,
        category,
        winRate: winRate.toFixed(1),
        matches: Number(entry.matches) || 0,
        matchesPhase,
        reactiveTag: reactive.tag,
        priority: winRate + (matchesPhase ? 5 : 0) + reactive.boost - (isPurchased ? 25 : 0),
        isPurchased,
      };
    })
    .filter(Boolean)
    .filter((entry) => itemCategory === "all" || entry.category === itemCategory)
    .sort((a, b) => b.priority - a.priority)
    .slice(0, normalizedLimit);
}

export function buildCounterAnalysis({ matchData, heroMap = {}, counterStats = [] }) {
  if (!Array.isArray(matchData?.players) || matchData.players.length === 0) return [];
  if (matchData.playerHeroId === null || matchData.playerHeroId === undefined) return [];

  const playerTeam = normalizeTeam(matchData.playerTeam ?? TEAM_AMBER);
  const normalizedCounterStats = Array.isArray(counterStats) ? counterStats : [];
  const enemyPlayers = matchData.players.filter((player) => normalizeTeam(player.team) !== playerTeam);

  return enemyPlayers.map((enemy) => {
    const enemyName = heroMap[enemy.hero_id]?.name || `Heroe #${enemy.hero_id}`;
    const counterEntry = normalizedCounterStats.find(
      (entry) =>
        (idsEqual(entry.hero_id, matchData.playerHeroId) &&
          idsEqual(entry.enemy_hero_id, enemy.hero_id)) ||
        (idsEqual(entry.hero_id, enemy.hero_id) &&
          idsEqual(entry.enemy_hero_id, matchData.playerHeroId))
    );
    let winRate = 50;
    if (counterEntry && Number(counterEntry.matches) > 0) {
      const rawWinRate = getWinRate(counterEntry);
      winRate = idsEqual(counterEntry.hero_id, matchData.playerHeroId)
        ? rawWinRate
        : 100 - rawWinRate;
    }

    return {
      enemyName,
      enemyHeroId: enemy.hero_id,
      winRate: winRate.toFixed(1),
      threat: winRate < 45 ? "danger" : winRate > 55 ? "advantage" : "neutral",
    };
  });
}

export function buildLiveGameCoachModel({
  matchData,
  heroMap = {},
  heroStats = null,
  itemMap = {},
  counterStats = [],
  abilityOrderStats = [],
  heroItemStats = [],
  purchasedItems = [],
  laneOpponents = [],
  lanePartner = null,
  itemCategory = "all",
  phase,
}) {
  const hasMatch = Array.isArray(matchData?.players) && matchData.players.length > 0;
  const playerTeam = normalizeTeam(matchData?.playerTeam ?? TEAM_AMBER);
  const currentPhase = getCurrentPhase(matchData, phase);
  const players = hasMatch ? normalizeLivePlayers(matchData.players, heroMap, playerTeam) : [];
  const playerHero =
    matchData?.playerHeroId !== null && matchData?.playerHeroId !== undefined
      ? heroMap[matchData.playerHeroId] || null
      : null;
  const teamCompositions = {
    amber: players.filter((player) => player.team === TEAM_AMBER),
    sapphire: players.filter((player) => player.team === TEAM_SAPPHIRE),
  };
  const enemyTeam = playerTeam === TEAM_AMBER ? TEAM_SAPPHIRE : TEAM_AMBER;
  const enemyHeroNames = teamCompositions[enemyTeam]?.map((player) => player.heroName) || [];
  const counterAnalysis = buildCounterAnalysis({ matchData, heroMap, counterStats });
  const itemRecommendations = buildItemRecommendations({
    heroItemStats,
    itemMap,
    phase: currentPhase,
    laneOpponents,
    purchasedItems,
    itemCategory,
  });
  const normalizedLaneOpponents = Array.isArray(laneOpponents) ? laneOpponents : [];
  const laneTips = normalizedLaneOpponents.map((opponentName) => ({
    opponentName,
    text: getLaneMatchupTips(playerHero?.name, opponentName),
  }));
  const duoTip = lanePartner ? getDuoSynergyTips(playerHero?.name, lanePartner) : null;
  const prediction = hasMatch ? predictWinChance(matchData, heroMap, counterStats, heroStats) : null;
  const teamCompAnalysis = hasMatch ? analyzeTeamComposition(matchData.players, heroMap, playerTeam) : null;
  const phaseCounterTips = playerHero
    ? getPhaseCounterTips(playerHero.name, enemyHeroNames, currentPhase)
    : [];
  const bestAbilityOrder = analyzeBestAbilityOrder(abilityOrderStats);
  const topThreat = counterAnalysis.find((counter) => counter.threat === "danger") || counterAnalysis[0] || null;
  const nextItem = itemRecommendations.find((entry) => !entry.isPurchased) || itemRecommendations[0] || null;
  const priorityAction = buildPriorityAction({
    phase: currentPhase,
    playerHero,
    topThreat,
    nextItem,
    laneTips,
    prediction,
  });

  return {
    hasMatch,
    phase: currentPhase,
    playerTeam,
    enemyTeam,
    players,
    playerHero,
    teamCompositions,
    prediction,
    teamCompAnalysis,
    counterAnalysis,
    phaseCounterTips,
    bestAbilityOrder,
    itemRecommendations,
    purchasedItems: Array.isArray(purchasedItems) ? purchasedItems : [],
    laneOpponents: normalizedLaneOpponents,
    lanePartner,
    laneTips,
    duoTip,
    topThreat,
    nextItem,
    priorityAction,
    phaseGoals: PHASE_GOALS[currentPhase],
  };
}

function buildPriorityAction({ phase, playerHero, topThreat, nextItem, laneTips, prediction }) {
  if (!playerHero) {
    return {
      tone: "neutral",
      title: "Selecciona tu heroe objetivo",
      body: "Cuando se detecte tu heroe, el coach priorizara amenazas, compras y plan de fase.",
    };
  }

  if (topThreat?.threat === "danger") {
    return {
      tone: "danger",
      title: `Respeta a ${topThreat.enemyName}`,
      body: laneTips[0]?.text || "Juega cerca de tu equipo y evita intercambios largos hasta tener tu item reactivo.",
    };
  }

  if (nextItem?.reactiveTag) {
    return {
      tone: "warning",
      title: `Compra reactiva: ${nextItem.item.name}`,
      body: `${nextItem.reactiveTag} contra la amenaza marcada. Priorizalo antes de forzar otra pelea.`,
    };
  }

  if (prediction?.winChance < 45) {
    return {
      tone: "warning",
      title: "Partida cuesta arriba",
      body: "Reduce riesgos, juega oleadas seguras y espera ventaja numerica antes de pelear.",
    };
  }

  const phaseTitles = {
    early: "Gana la linea con almas",
    mid: "Convierte oleadas en objetivos",
    late: "Pelea junto al equipo",
  };

  return {
    tone: prediction?.winChance > 55 ? "advantage" : "neutral",
    title: phaseTitles[phase],
    body: PHASE_GOALS[phase][0],
  };
}
