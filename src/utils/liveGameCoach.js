import {
  analyzeBestAbilityOrder,
  analyzeTeamComposition,
  getDuoSynergyTips,
  getHeroRole,
  getLaneMatchupTips,
  getPhaseCounterTips,
} from "./coachingEngine";
import { predictWinChance } from "./predictWinChance";
import { getGamePhaseFromElapsed, normalizeTeam as normalizeTeamShared } from "./shared";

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

const PHASE_TITLES = {
  early: "Gana la linea con almas",
  mid: "Convierte oleadas en objetivos",
  late: "Pelea junto al equipo",
};

const HEAL_THREATS = [
  "abrams",
  "kelvin",
  "ivy",
  "geist",
  "dynamo",
  "viscous",
  "warden",
  "billy",
  "victor",
];
const SPIRIT_THREATS = [
  "seven",
  "bebop",
  "geist",
  "infernus",
  "calico",
  "mina",
  "pocket",
  "celeste",
  "paradox",
  "sinclair",
];
const MOBILITY_THREATS = [
  "haze",
  "wraith",
  "pocket",
  "lash",
  "vyper",
  "holliday",
  "drifter",
  "calico",
  "yamato",
  "mirage",
];

// Unknown team values fall back to sapphire to keep roster splits deterministic.
const normalizeTeam = (team) => normalizeTeamShared(team) ?? TEAM_SAPPHIRE;

const toText = (value) => {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(" ");
  if (value && typeof value === "object") {
    return Object.values(value).map(toText).filter(Boolean).join(" ");
  }
  return "";
};

const idsEqual = (first, second) => String(first) === String(second);

const uniqueIds = (values) => {
  const seen = new Set();
  const result = [];
  (Array.isArray(values) ? values : []).forEach((value) => {
    if (value === null || value === undefined || value === "") return;
    const key = String(value);
    if (seen.has(key)) return;
    seen.add(key);
    result.push(value);
  });
  return result;
};

const firstFiniteNumber = (...values) => {
  for (const value of values) {
    if (value === null || value === undefined || value === "") continue;
    const numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;
  }
  return null;
};

const lookupHero = (heroMap, heroId) => {
  if (!heroMap || heroId === null || heroId === undefined) return null;
  return heroMap[heroId] || heroMap[String(heroId)] || heroMap[Number(heroId)] || null;
};

export function getMatchElapsedSeconds(matchData) {
  const startTime = Number(matchData?.startTime ?? matchData?.start_time);
  if (Number.isFinite(startTime) && startTime > 1e9) {
    return Math.max(0, Math.floor(Date.now() / 1000 - startTime));
  }
  return Math.max(
    0,
    Number(matchData?.duration ?? matchData?.duration_s ?? matchData?.duration_seconds) || 0
  );
}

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

const nameMatchesAny = (name, list) => list.some((entry) => name.includes(entry));

const getReactiveItemSignal = (item, threatNames = [], threatRoles = []) => {
  const names = (Array.isArray(threatNames) ? threatNames : []).map((name) =>
    toText(name).toLowerCase()
  );
  const roles = Array.isArray(threatRoles) ? threatRoles : [];
  const itemName = toText(item?.name).toLowerCase();
  const itemDescription = toText(item?.description).toLowerCase();

  const hasHealThreat =
    names.some((name) => nameMatchesAny(name, HEAL_THREATS)) || roles.includes("tanks");
  const hasSpiritThreat =
    names.some((name) => nameMatchesAny(name, SPIRIT_THREATS)) ||
    roles.includes("supports") ||
    roles.includes("assassins");
  const hasMobilityThreat =
    names.some((name) => nameMatchesAny(name, MOBILITY_THREATS)) || roles.includes("assassins");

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
      itemName.includes("silencer") ||
      itemName.includes("debuff reducer"))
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

export function extractItemIdsFromPlayer(player) {
  const sources = [
    player?.items,
    player?.inventory,
    player?.item_ids,
    player?.items_purchased,
    player?.purchased_items,
    player?.purchasedItemIds,
  ];
  const ids = [];
  sources.forEach((source) => {
    if (!source) return;
    if (Array.isArray(source)) {
      source.forEach((entry) => {
        if (entry === null || entry === undefined || entry === "") return;
        if (typeof entry === "number" || typeof entry === "string") {
          ids.push(entry);
          return;
        }
        if (typeof entry === "object") {
          const itemId = entry.item_id ?? entry.itemId ?? entry.id;
          if (itemId !== null && itemId !== undefined && itemId !== "") ids.push(itemId);
        }
      });
    }
  });
  return uniqueIds(ids);
}

export function extractPurchasedItemIds(players = [], playerHeroId) {
  const list = Array.isArray(players) ? players : [];
  const owner =
    list.find((player) => idsEqual(player.hero_id, playerHeroId)) ||
    list.find((player) => player.is_local) ||
    null;
  return owner ? extractItemIdsFromPlayer(owner) : [];
}

export function extractLivePlayerStats(player) {
  if (!player || typeof player !== "object") {
    return {
      kills: null,
      deaths: null,
      assists: null,
      netWorth: null,
      assignedLane: null,
      purchasedItemIds: [],
    };
  }

  return {
    kills: firstFiniteNumber(player.kills, player.player_kills, player.Kills),
    deaths: firstFiniteNumber(player.deaths, player.player_deaths, player.Deaths),
    assists: firstFiniteNumber(player.assists, player.player_assists, player.Assists),
    netWorth: firstFiniteNumber(
      player.netWorth,
      player.net_worth,
      player.networth,
      player.gold,
      player.souls
    ),
    assignedLane: firstFiniteNumber(
      player.assignedLane,
      player.assigned_lane,
      player.lane,
      player.lane_id
    ),
    purchasedItemIds: extractItemIdsFromPlayer(player),
  };
}

export function enrichLivePlayer(player) {
  if (!player || typeof player !== "object") return player;
  const stats = extractLivePlayerStats(player);
  return {
    ...player,
    ...stats,
    assigned_lane: stats.assignedLane ?? player.assigned_lane ?? player.assignedLane ?? null,
  };
}

export function mergeLivePlayers(...sources) {
  const lists = sources.filter((source) => Array.isArray(source) && source.length > 0);
  if (lists.length === 0) return [];

  const [primary, ...fallbacks] = lists;
  const fallbackIndex = new Map();
  fallbacks.flat().forEach((player) => {
    const key = String(player.account_id ?? player.steam_id ?? player.hero_id ?? player.player_slot);
    if (!fallbackIndex.has(key)) fallbackIndex.set(key, player);
  });

  return primary.map((player) => {
    const key = String(player.account_id ?? player.steam_id ?? player.hero_id ?? player.player_slot);
    const previous = fallbackIndex.get(key);
    if (!previous) return enrichLivePlayer(player);
    return enrichLivePlayer({
      ...previous,
      ...player,
      kills: player.kills ?? player.player_kills ?? previous.kills,
      deaths: player.deaths ?? player.player_deaths ?? previous.deaths,
      assists: player.assists ?? player.player_assists ?? previous.assists,
      net_worth: player.net_worth ?? player.netWorth ?? previous.net_worth ?? previous.netWorth,
      assigned_lane:
        player.assigned_lane ?? player.assignedLane ?? previous.assigned_lane ?? previous.assignedLane,
      items: player.items ?? previous.items,
    });
  });
}

export function inferLaneAssignments(players = [], playerHeroId) {
  const list = Array.isArray(players) ? players : [];
  const me =
    list.find((player) => idsEqual(player.hero_id, playerHeroId)) ||
    list.find((player) => player.is_local) ||
    null;
  if (!me) {
    return { opponentNames: [], partnerName: null, lane: null, source: "none" };
  }

  const getLaneId = (player) =>
    firstFiniteNumber(player.assignedLane, player.assigned_lane, player.lane, player.lane_id);

  const myLane = getLaneId(me);
  if (myLane !== null) {
    const sameLane = list.filter(
      (player) => getLaneId(player) === myLane && !idsEqual(player.hero_id, me.hero_id)
    );
    // If almost the whole roster shares the same lane, the API is treating it as unassigned.
    if (sameLane.length + 1 < list.length) {
      const opponents = sameLane.filter(
        (player) => player.isEnemy || player.team !== me.team
      );
      const partner = sameLane.find((player) => !player.isEnemy && player.team === me.team);
      if (opponents.length > 0 || partner) {
        return {
          opponentNames: opponents
            .map((player) => player.heroName)
            .filter(Boolean)
            .slice(0, 2),
          partnerName: partner?.heroName || null,
          lane: myLane,
          source: "lane",
        };
      }
    }
  }

  const mySlot = firstFiniteNumber(me.player_slot, me.playerSlot);
  if (mySlot !== null) {
    const myPair = Math.floor((mySlot % 6) / 2);
    const sameLane = list.filter((player) => {
      const slot = firstFiniteNumber(player.player_slot, player.playerSlot);
      return (
        slot !== null &&
        Math.floor((slot % 6) / 2) === myPair &&
        !idsEqual(player.hero_id, me.hero_id)
      );
    });
    const opponents = sameLane.filter((player) => player.isEnemy || player.team !== me.team);
    const partner = sameLane.find((player) => !player.isEnemy && player.team === me.team);
    if (opponents.length > 0 || partner) {
      return {
        opponentNames: opponents
          .map((player) => player.heroName)
          .filter(Boolean)
          .slice(0, 2),
        partnerName: partner?.heroName || null,
        lane: myPair,
        source: "slot",
      };
    }
  }

  return { opponentNames: [], partnerName: null, lane: null, source: "none" };
}

export function normalizeLivePlayers(players = [], heroMap = {}, playerTeam = TEAM_AMBER) {
  const normalizedPlayerTeam = normalizeTeam(playerTeam);
  return (Array.isArray(players) ? players : []).map((player) => {
    const hero = lookupHero(heroMap, player.hero_id);
    const team = normalizeTeam(player.team);
    const live = extractLivePlayerStats(player);
    return {
      ...player,
      ...live,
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
  threatRoles = [],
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
      const item = lookupHero(itemMap, entry.item_id) || itemMap[entry.item_id];
      if (!item) return null;

      const name = toText(item.name).toLowerCase();
      const description = toText(item.description).toLowerCase();
      const matchesPhase = keywords.some(
        (keyword) => name.includes(keyword) || description.includes(keyword)
      );
      const reactive = getReactiveItemSignal(item, laneOpponents, threatRoles);
      const category = getItemCategory(item);
      const winRate = getWinRate(entry);
      const isPurchased = normalizedPurchasedItems.some((id) => idsEqual(id, item.id));
      const why = reactive.tag
        ? `${reactive.tag} contra la linea o amenaza marcada.`
        : matchesPhase
          ? "Encaja con las prioridades de esta fase."
          : `${winRate.toFixed(1)}% WR en este heroe.`;

      return {
        item,
        category,
        winRate: winRate.toFixed(1),
        matches: Number(entry.matches) || 0,
        matchesPhase,
        reactiveTag: reactive.tag,
        why,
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
  const playerHero = lookupHero(heroMap, matchData.playerHeroId);

  return enemyPlayers.map((enemy) => {
    const enemyHero = lookupHero(heroMap, enemy.hero_id);
    const enemyName = enemyHero?.name || `Heroe #${enemy.hero_id}`;
    const enemyRole = enemyHero ? getHeroRole(enemyHero.name) : "unknown";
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

    const threat = winRate < 45 ? "danger" : winRate > 55 ? "advantage" : "neutral";
    const advice =
      threat === "danger"
        ? `Evita el 1v1 contra ${enemyName} y espera ayuda o tu item reactivo.`
        : threat === "advantage"
          ? `Puedes buscar a ${enemyName}: el matchup te favorece.`
          : playerHero
            ? getLaneMatchupTips(playerHero.name, enemyName)
            : `Matchup equilibrado contra ${enemyName}.`;

    return {
      enemyName,
      enemyHeroId: enemy.hero_id,
      enemyRole,
      winRate: winRate.toFixed(1),
      threat,
      advice,
    };
  });
}

export function buildScoreboard(players = [], playerTeam = TEAM_AMBER) {
  const list = Array.isArray(players) ? players : [];
  if (list.length === 0) return null;

  const mine = list.filter((player) => player.team === playerTeam);
  const enemy = list.filter((player) => player.team !== playerTeam);
  const sum = (group, key) =>
    group.reduce((total, player) => total + (Number(player[key]) || 0), 0);
  const hasCombat = list.some((player) => player.kills !== null && player.kills !== undefined);
  const hasEconomy = list.some(
    (player) => player.netWorth !== null && player.netWorth !== undefined
  );
  if (!hasCombat && !hasEconomy) return null;

  const myNetWorth = sum(mine, "netWorth");
  const enemyNetWorth = sum(enemy, "netWorth");
  const totalNetWorth = myNetWorth + enemyNetWorth;

  return {
    myKills: sum(mine, "kills"),
    myDeaths: sum(mine, "deaths"),
    myAssists: sum(mine, "assists"),
    enemyKills: sum(enemy, "kills"),
    enemyDeaths: sum(enemy, "deaths"),
    myNetWorth,
    enemyNetWorth,
    soulLead: myNetWorth - enemyNetWorth,
    soulLeadPct: totalNetWorth > 0 ? ((myNetWorth - enemyNetWorth) / totalNetWorth) * 100 : 0,
    hasCombat,
    hasEconomy,
  };
}

const ROLE_PHASE_GOALS = {
  carries: {
    early: [
      "Prioriza last-hits y deniega orbes. Evita duelos largos si el asesino enemigo esta cerca.",
      "Compra sustain o movilidad antes de forzar el 1v1.",
      "Llega al primer item de dano con el menor numero de muertes posible.",
    ],
    mid: [
      "Completa tu item de dano y agrupa tras limpiar la oleada.",
      "Pide vision y peel antes de entrar a un objetivo grande.",
      "No persigas kills si hay un Walker o Urna disponible.",
    ],
    late: [
      "Pelea detras del tanque. Una muerte tuya decide Patron.",
      "Guarda dash y ultimate para el carry o el iniciador enemigo.",
      "No farmees aislado: pide agrupacion antes de cada objetivo.",
    ],
  },
  tanks: {
    early: [
      "Presiona la linea y deniega farm, pero no persigas bajo el Guardian.",
      "Crea espacio para tu carry: inicia solo si tu duo puede seguir.",
      "Compra resistencias segun el dano que mas te duele.",
    ],
    mid: [
      "Inicia objetivos y cubre la retirada. Tu valor es el espacio, no el KDA.",
      "No gastes el engage sin vision de los flanqueadores.",
      "Acompana al carry a campamentos si va atrasado.",
    ],
    late: [
      "Abre la pelea sobre el carry enemigo o protege al tuyo, no ambos a la vez.",
      "Body-block escapes y guarda control para el reset rival.",
      "Si vais perdiendo, no inicies 5v6: espera pick o vision.",
    ],
  },
  supports: {
    early: [
      "Asegura oleadas y no robes las almas del carry.",
      "Compra utilidad reactiva: anti-heal, vision o peel.",
      "Cubre a tu duo cuando rote o empuje el Guardian.",
    ],
    mid: [
      "Llega antes a los objetivos y da vision en las entradas.",
      "Guarda el peel para el carry, no para el primer intercambio.",
      "Si el enemigo cura mucho, prioriza Healbane.",
    ],
    late: [
      "Tu trabajo es que el carry sobreviva al primer engage.",
      "No inicies tu mismo si no tienes follow-up claro.",
      "Posicionate fuera del combo rival y guarda el save.",
    ],
  },
  assassins: {
    early: [
      "Busca el 1v1 solo cuando el rival gaste escape o parry.",
      "No intentes bucear 1v2 cerca del Guardian enemigo.",
      "Compra control de movilidad si el carry rival es escurridizo.",
    ],
    mid: [
      "Rota a la linea mas debil y corta retiradas, no pelees de frente.",
      "Guarda el burst para el carry o el soporte aislado.",
      "Si fallas el engage, resetea. No alargues la pelea.",
    ],
    late: [
      "Elimina al carry o al soporte clave al empezar la pelea.",
      "No entres el primero si el tanque enemigo puede pelearte.",
      "Despues del pick, vuelve al equipo para el objetivo.",
    ],
  },
};

export function buildRolePhaseGoals(role, phase) {
  const roleGoals = ROLE_PHASE_GOALS[role] || PHASE_GOALS;
  return roleGoals[phase] || PHASE_GOALS[phase] || PHASE_GOALS.early;
}

export function buildNextObjective(elapsedSeconds = 0, phase = "early") {
  const elapsed = Number(elapsedSeconds) || 0;
  if (elapsed < 480) {
    return {
      id: "guardians",
      title: "Guardianes y almas",
      body: "Empuja la oleada, deniega orbes y toma el Guardian solo con ventaja.",
      eta: "0-8 min",
    };
  }
  if (elapsed < 720) {
    return {
      id: "urn",
      title: "Urna y rotaciones",
      body: "Limpia y rota. La Urna gana partidas; no la contestes 2v4.",
      eta: "8-12 min",
    };
  }
  if (elapsed < 1200) {
    return {
      id: "midboss",
      title: "Walkers y Mid-boss",
      body: "Tras una pelea ganada, toma Walker o Mid-boss. No reseteeis a base vacios.",
      eta: "12-20 min",
    };
  }
  return {
    id: "patron",
    title: phase === "late" ? "Patron y peleas de 6" : "Objetivos finales",
    body: "Agrupaos para Patron. Una muerte aislada entrega el cierre.",
    eta: "20+ min",
  };
}

export function buildFocusTargets({ players = [], counterAnalysis = [], phase = "early" } = {}) {
  const enemies = (Array.isArray(players) ? players : []).filter((player) => player.isEnemy);
  if (enemies.length === 0) return { hunt: null, respect: null };

  const withCounter = enemies.map((enemy) => ({
    player: enemy,
    counter: (Array.isArray(counterAnalysis) ? counterAnalysis : []).find((entry) =>
      idsEqual(entry.enemyHeroId, enemy.hero_id)
    ),
  }));

  const respectEntry = [...withCounter]
    .filter((entry) => entry.counter?.threat === "danger")
    .sort((a, b) => Number(a.counter.winRate) - Number(b.counter.winRate))[0]
    || withCounter.find((entry) => entry.player.heroRole === "assassins")
    || null;

  const huntPool = withCounter.filter((entry) => entry.player !== respectEntry?.player);
  const huntEntry =
    phase === "late"
      ? huntPool.find((entry) => entry.player.heroRole === "carries")
        || huntPool.find((entry) => entry.counter?.threat === "advantage")
        || huntPool[0]
      : huntPool.find((entry) => entry.counter?.threat === "advantage")
        || huntPool.find((entry) => entry.player.heroRole === "supports")
        || huntPool[0];

  const toFocus = (entry, kind) => {
    if (!entry?.player) return null;
    const name = entry.player.heroName;
    return {
      heroName: name,
      heroId: entry.player.hero_id,
      role: entry.player.heroRole,
      kind,
      advice:
        kind === "respect"
          ? `No 1v1 contra ${name}. Espera ayuda o tu item reactivo.`
          : phase === "late"
            ? `En peleas, prioriza a ${name} antes que al tanque.`
            : `Busca a ${name} cuando este aislado o sin escape.`,
    };
  };

  return {
    hunt: toFocus(huntEntry, "hunt"),
    respect: toFocus(respectEntry, "respect"),
  };
}

export function buildPlayerForm(players = []) {
  const local = (Array.isArray(players) ? players : []).find((player) => player.is_local);
  if (!local || local.kills == null && local.deaths == null) return null;

  const kills = Number(local.kills) || 0;
  const deaths = Number(local.deaths) || 0;
  const assists = Number(local.assists) || 0;
  if (deaths >= 4 && kills + assists < deaths) {
    return {
      tone: "warning",
      title: "Estas regalando muertes",
      body: `${kills}/${deaths}/${assists}. Juega mas corto, pide vision y no inicies el siguiente intercambio.`,
    };
  }
  if (kills >= 4 && kills > deaths + 1) {
    return {
      tone: "advantage",
      title: "Llevas el ritmo",
      body: `${kills}/${deaths}/${assists}. Convierte la ventaja en objetivos, no en persigue-muertes.`,
    };
  }
  return null;
}

export function buildWinCondition({
  phase,
  playerHero,
  prediction,
  teamCompAnalysis,
  scoreboard,
  topThreat,
  focusTargets,
} = {}) {
  const role = playerHero ? getHeroRole(playerHero.name) : "unknown";
  const favored = Number(prediction?.winChance) > 55;
  const behind = Number(prediction?.winChance) < 45;
  const insights = teamCompAnalysis?.insights || [];

  if (phase === "late" && behind) {
    return {
      tone: "warning",
      title: "Ganad por un pick, no por una pelea larga",
      body: "Estais cuesta arriba. No forceis Patron 5v6. Buscad una muerte aislada y Mid-boss o Walker.",
    };
  }
  if (phase === "late" && favored) {
    return {
      tone: "advantage",
      title: "Cerrad agrupados",
      body: "Teneis favor. Pelead de 6, tomad Patron y no deis un reset gratis al carry rival.",
    };
  }
  if (insights.some((insight) => /tanks|penetraci/i.test(insight.text))) {
    return {
      tone: "warning",
      title: "Romped el frontline",
      body: "El rival aguanta mucho. Completad penetracion o anti-heal antes de pelear de frente.",
    };
  }
  if (role === "carries" && phase === "early") {
    return {
      tone: "neutral",
      title: "Ganad llegando a items",
      body: "Vuestra condicion es farm seguro. Llegad al segundo item con pocas muertes y entonces peleais.",
    };
  }
  if (focusTargets?.hunt && phase !== "early") {
    return {
      tone: "advantage",
      title: `Ganad cazando a ${focusTargets.hunt.heroName}`,
      body: focusTargets.hunt.advice,
    };
  }
  if (topThreat?.threat === "danger") {
    return {
      tone: "warning",
      title: `No dejeis que ${topThreat.enemyName} decida`,
      body: "Jugad cerca, compra reactiva y evita el 1v1 hasta tener ventaja numerica.",
    };
  }
  if (scoreboard?.hasEconomy && scoreboard.soulLeadPct < -8) {
    return {
      tone: "warning",
      title: "Ganad recuperando almas",
      body: "La economia esta en contra. Oleadas y campamentos seguros antes que peleas.",
    };
  }

  return {
    tone: favored ? "advantage" : "neutral",
    title: PHASE_TITLES[phase] || PHASE_TITLES.early,
    body: (PHASE_GOALS[phase] || PHASE_GOALS.early)[0],
  };
}

export function buildCoachCallouts({
  priorityAction,
  nextObjective,
  focusTargets,
  playerForm,
} = {}) {
  const callouts = [];
  if (priorityAction?.title) {
    callouts.push({
      id: "now",
      tone: priorityAction.tone || "neutral",
      text: priorityAction.title,
    });
  }
  if (nextObjective?.title) {
    callouts.push({ id: "objective", tone: "neutral", text: nextObjective.title });
  }
  if (focusTargets?.hunt) {
    callouts.push({
      id: "hunt",
      tone: "advantage",
      text: `Caza a ${focusTargets.hunt.heroName}`,
    });
  }
  if (focusTargets?.respect) {
    callouts.push({
      id: "respect",
      tone: "danger",
      text: `Respeta a ${focusTargets.respect.heroName}`,
    });
  }
  if (playerForm) {
    callouts.push({ id: "form", tone: playerForm.tone, text: playerForm.title });
  }
  return callouts.slice(0, 4);
}

export function buildMatchRecap(model, matchData) {
  if (!model?.hasMatch) return null;
  const takeaways = [
    model.priorityAction?.body,
    model.winCondition?.body,
    model.focusTargets?.hunt?.advice,
    model.nextObjective?.body,
  ].filter(Boolean);

  return {
    matchId: matchData?.matchId ?? null,
    heroName: model.playerHero?.name || null,
    heroId: matchData?.playerHeroId ?? null,
    phase: model.phase,
    winChance: model.prediction?.winChance ?? null,
    topThreat: model.topThreat?.enemyName || null,
    nextItem: model.nextItem?.item?.name || null,
    scoreboard: model.scoreboard,
    winCondition: model.winCondition?.title || null,
    takeaways: [...new Set(takeaways)].slice(0, 3),
    updatedAt: Date.now(),
  };
}

function buildActionPlan({
  phase,
  playerHero,
  topThreat,
  nextItem,
  laneTips,
  prediction,
  teamCompAnalysis,
  scoreboard,
  bestAbilityOrder,
  playerForm,
  nextObjective,
  focusTargets,
  roleGoals,
}) {
  if (!playerHero) {
    return [
      {
        kind: "now",
        tone: "neutral",
        title: "Selecciona tu heroe objetivo",
        body: "Cuando se detecte tu heroe, el coach priorizara amenazas, compras y plan de fase.",
      },
    ];
  }

  const actions = [];
  const pushAction = (action) => {
    if (!action?.title || actions.some((entry) => entry.title === action.title)) return;
    actions.push(action);
  };

  if (topThreat?.threat === "danger") {
    pushAction({
      kind: "now",
      tone: "danger",
      title: `Respeta a ${topThreat.enemyName}`,
      body:
        laneTips[0]?.text ||
        topThreat.advice ||
        "Juega cerca de tu equipo y evita intercambios largos hasta tener tu item reactivo.",
    });
  }

  if (scoreboard?.hasEconomy && scoreboard.soulLeadPct < -8) {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "warning",
      title: "Recupera almas",
      body: "Vas por detras en economia. Limpia oleadas y campamentos seguros antes de pelear.",
    });
  }

  if (playerForm?.tone === "warning") {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "warning",
      title: playerForm.title,
      body: playerForm.body,
    });
  }

  if (scoreboard?.hasCombat && scoreboard.myDeaths - scoreboard.enemyDeaths >= 3) {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "warning",
      title: "Frena las muertes",
      body: "El marcador de muertes esta en contra. No inicies y espera vision o ventaja numerica.",
    });
  }

  if (focusTargets?.hunt && phase !== "early") {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "advantage",
      title: `Caza a ${focusTargets.hunt.heroName}`,
      body: focusTargets.hunt.advice,
    });
  }

  if (nextItem?.reactiveTag) {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "warning",
      title: `Compra reactiva: ${nextItem.item.name}`,
      body: `${nextItem.reactiveTag} contra la amenaza marcada. Priorizalo antes de forzar otra pelea.`,
    });
  } else if (nextItem && !nextItem.isPurchased) {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "neutral",
      title: `Siguiente compra: ${nextItem.item.name}`,
      body: nextItem.why || `${nextItem.winRate}% WR. Completala tras la siguiente oleada.`,
    });
  }

  if (prediction?.winChance < 45) {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "warning",
      title: "Partida cuesta arriba",
      body: "Reduce riesgos, juega oleadas seguras y espera ventaja numerica antes de pelear.",
    });
  } else if (prediction?.winChance > 58 && phase !== "early") {
    pushAction({
      kind: actions.length ? "next" : "now",
      tone: "advantage",
      title: "Convierte la ventaja",
      body: "Teneis favor. Agrupaos, tomad objetivos y no regaleis resetes al equipo rival.",
    });
  }

  const insight = teamCompAnalysis?.insights?.[0];
  if (insight?.text) {
    pushAction({
      kind: "later",
      tone: insight.type === "danger" ? "danger" : insight.type === "warning" ? "warning" : "neutral",
      title: "Ajuste de composicion",
      body: insight.text,
    });
  }

  if (bestAbilityOrder?.order?.length && phase === "early") {
    pushAction({
      kind: "later",
      tone: "neutral",
      title: "Orden de habilidades",
      body: `Prioriza ${bestAbilityOrder.order.join(" - ")} (${bestAbilityOrder.winRate}% WR).`,
    });
  }

  if (nextObjective) {
    pushAction({
      kind: "later",
      tone: "neutral",
      title: nextObjective.title,
      body: nextObjective.body,
    });
  }

  const phaseGoals = roleGoals || PHASE_GOALS[phase] || PHASE_GOALS.early;
  if (actions.length === 0) {
    pushAction({
      kind: "now",
      tone: prediction?.winChance > 55 ? "advantage" : "neutral",
      title: PHASE_TITLES[phase],
      body: phaseGoals[0],
    });
  }

  const fallbackKinds = ["now", "next", "later"];
  const fallbackTitles = ["Que hacer ahora", "Siguiente foco", "Mantén esto"];
  phaseGoals.forEach((goal, index) => {
    if (actions.length >= 3) return;
    pushAction({
      kind: fallbackKinds[Math.min(actions.length, 2)],
      tone: "neutral",
      title: fallbackTitles[Math.min(index + 1, fallbackTitles.length - 1)],
      body: goal,
    });
  });

  return actions.slice(0, 3).map((action, index) => ({
    ...action,
    kind: action.kind || fallbackKinds[index],
  }));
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
  preferInferredLane = false,
  elapsedSeconds: elapsedOverride,
}) {
  const hasMatch = Array.isArray(matchData?.players) && matchData.players.length > 0;
  const playerTeam = normalizeTeam(matchData?.playerTeam ?? TEAM_AMBER);
  const elapsedSeconds = Number.isFinite(Number(elapsedOverride))
    ? Math.max(0, Number(elapsedOverride))
    : getMatchElapsedSeconds(matchData);
  const currentPhase = ["early", "mid", "late"].includes(phase)
    ? phase
    : getGamePhaseFromElapsed(elapsedSeconds);
  const players = hasMatch ? normalizeLivePlayers(matchData.players, heroMap, playerTeam) : [];
  const playerHero =
    matchData?.playerHeroId !== null && matchData?.playerHeroId !== undefined
      ? lookupHero(heroMap, matchData.playerHeroId)
      : null;
  const teamCompositions = {
    amber: players.filter((player) => player.team === TEAM_AMBER),
    sapphire: players.filter((player) => player.team === TEAM_SAPPHIRE),
  };
  const enemyTeam = playerTeam === TEAM_AMBER ? TEAM_SAPPHIRE : TEAM_AMBER;
  const enemyHeroNames = teamCompositions[enemyTeam]?.map((player) => player.heroName) || [];
  const inferredLane = inferLaneAssignments(players, matchData?.playerHeroId);
  const manualOpponents = Array.isArray(laneOpponents) ? laneOpponents.filter(Boolean) : [];
  const hasManualLane = manualOpponents.length > 0 || Boolean(lanePartner);
  const useInferredLane = preferInferredLane && !hasManualLane;
  const resolvedLaneOpponents = useInferredLane ? inferredLane.opponentNames : manualOpponents;
  const resolvedLanePartner = useInferredLane ? inferredLane.partnerName : lanePartner;
  const laneSource = hasManualLane
    ? "manual"
    : useInferredLane && inferredLane.source !== "none"
      ? "auto"
      : "none";
  const detectedItems = extractPurchasedItemIds(players, matchData?.playerHeroId);
  const resolvedPurchasedItems = uniqueIds([
    ...(Array.isArray(purchasedItems) ? purchasedItems : []),
    ...detectedItems,
  ]);
  const threatNames = resolvedLaneOpponents.length > 0 ? resolvedLaneOpponents : enemyHeroNames;
  const threatRoles = players
    .filter((player) => player.isEnemy && threatNames.includes(player.heroName))
    .map((player) => player.heroRole);
  const counterAnalysis = buildCounterAnalysis({ matchData, heroMap, counterStats });
  const itemRecommendations = buildItemRecommendations({
    heroItemStats,
    itemMap,
    phase: currentPhase,
    laneOpponents: threatNames,
    threatRoles,
    purchasedItems: resolvedPurchasedItems,
    itemCategory,
  });
  const laneTips = resolvedLaneOpponents.map((opponentName) => ({
    opponentName,
    text: getLaneMatchupTips(playerHero?.name, opponentName),
    source: laneSource,
  }));
  const duoTip = resolvedLanePartner ? getDuoSynergyTips(playerHero?.name, resolvedLanePartner) : null;
  const prediction = hasMatch ? predictWinChance(matchData, heroMap, counterStats, heroStats) : null;
  const teamCompAnalysis = hasMatch
    ? analyzeTeamComposition(matchData.players, heroMap, playerTeam)
    : null;
  const phaseCounterTips = playerHero
    ? getPhaseCounterTips(playerHero.name, enemyHeroNames, currentPhase)
    : [];
  const bestAbilityOrder = analyzeBestAbilityOrder(abilityOrderStats);
  const topThreat =
    counterAnalysis.find((counter) => counter.threat === "danger") || counterAnalysis[0] || null;
  const nextItem =
    itemRecommendations.find((entry) => !entry.isPurchased) || itemRecommendations[0] || null;
  const scoreboard = buildScoreboard(players, playerTeam);
  const playerRole = playerHero ? getHeroRole(playerHero.name) : "unknown";
  const phaseGoals = buildRolePhaseGoals(playerRole, currentPhase);
  const nextObjective = hasMatch ? buildNextObjective(elapsedSeconds, currentPhase) : null;
  const focusTargets = buildFocusTargets({ players, counterAnalysis, phase: currentPhase });
  const playerForm = buildPlayerForm(players);
  const winCondition = hasMatch
    ? buildWinCondition({
        phase: currentPhase,
        playerHero,
        prediction,
        teamCompAnalysis,
        scoreboard,
        topThreat,
        focusTargets,
      })
    : null;
  const actionPlan = buildActionPlan({
    phase: currentPhase,
    playerHero,
    topThreat,
    nextItem,
    laneTips,
    prediction,
    teamCompAnalysis,
    scoreboard,
    bestAbilityOrder,
    playerForm,
    nextObjective,
    focusTargets,
    roleGoals: phaseGoals,
  });
  const priorityAction = actionPlan[0] || {
    tone: "neutral",
    title: "Selecciona tu heroe objetivo",
    body: "Cuando se detecte tu heroe, el coach priorizara amenazas, compras y plan de fase.",
  };
  const callouts = hasMatch
    ? buildCoachCallouts({ priorityAction, nextObjective, focusTargets, playerForm })
    : [];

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
    purchasedItems: resolvedPurchasedItems,
    autoDetectedItems: detectedItems,
    laneOpponents: resolvedLaneOpponents,
    lanePartner: resolvedLanePartner,
    laneSource,
    inferredLane,
    laneTips,
    duoTip,
    topThreat,
    nextItem,
    priorityAction,
    actionPlan,
    scoreboard,
    phaseGoals,
    playerRole,
    elapsedSeconds,
    nextObjective,
    focusTargets,
    playerForm,
    winCondition,
    callouts,
  };
}
