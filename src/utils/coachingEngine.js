/**
 * DeadlockCoach — Coaching Engine
 * Generates contextual coaching tips based on hero/item/match data.
 */

import { getLocale, t } from "../i18n";
import { normalizeTeam } from "./shared";

// ── Hero Role Classification ──
// Roles are approximate meta archetypes for coaching UI (filters, tips, composition).
const HERO_ROLES = {
  // Carries / DPS
  carries: [
    "Haze",
    "Wraith",
    "Grey Talon",
    "Vindicta",
    "Infernus",
    "Shiv",
    "Yamato",
    "Holliday",
    "Drifter",
    "Graves",
    "Venator",
    "Apollo",
  ],
  // Tanks / Frontline
  tanks: [
    "Abrams",
    "Mo & Krill",
    "Dynamo",
    "Kelvin",
    "Viscous",
    "Warden",
    "Billy",
    "Victor",
  ],
  // Support / Utility
  supports: [
    "Ivy",
    "McGinnis",
    "Seven",
    "Paradox",
    "Bebop",
    "The Doorman",
    "Paige",
    "Sinclair",
    "Celeste",
  ],
  // Assassins / Flankers
  assassins: [
    "Lash",
    "Pocket",
    "Lady Geist",
    "Mirage",
    "Vyper",
    "Calico",
    "Mina",
  ],
};

const HERO_ROLE_BY_NAME = (() => {
  const map = new Map();
  for (const [role, heroes] of Object.entries(HERO_ROLES)) {
    for (const name of heroes) {
      map.set(name, role);
      map.set(name.toLowerCase(), role);
    }
  }
  return map;
})();

export function getHeroRole(heroName) {
  if (heroName == null || heroName === "") return "unknown";
  const key = String(heroName).trim();
  if (!key) return "unknown";
  return HERO_ROLE_BY_NAME.get(key) || HERO_ROLE_BY_NAME.get(key.toLowerCase()) || "unknown";
}

/** Localized UI labels for coaching roles */
export const HERO_ROLE_LABELS = {
  get carries() {
    return t("roles.carries");
  },
  get tanks() {
    return t("roles.tanks");
  },
  get supports() {
    return t("roles.supports");
  },
  get assassins() {
    return t("roles.assassins");
  },
  get unknown() {
    return t("roles.unknown");
  },
};

/**
 * @param {string|null|undefined} roleOrHeroName - role key or hero name
 * @returns {string}
 */
export function getHeroRoleLabel(roleOrHeroName) {
  if (!roleOrHeroName) return HERO_ROLE_LABELS.unknown;
  if (Object.hasOwn(HERO_ROLE_LABELS, roleOrHeroName)) {
    return HERO_ROLE_LABELS[roleOrHeroName];
  }
  return HERO_ROLE_LABELS[getHeroRole(roleOrHeroName)] || HERO_ROLE_LABELS.unknown;
}

// ── Win Rate Analysis ──
export function analyzeWinRate(winRate) {
  if (winRate >= 55)
    return {
      tier: "S",
      label: "S-Tier",
      color: "var(--accent-amber)",
      description: t("winrate.s.description"),
    };
  if (winRate >= 52)
    return {
      tier: "A",
      label: t("winrate.a.label"),
      color: "var(--accent-green)",
      description: t("winrate.a.description"),
    };
  if (winRate >= 50)
    return {
      tier: "B",
      label: t("winrate.b.label"),
      color: "var(--accent-cyan)",
      description: t("winrate.b.description"),
    };
  if (winRate >= 48)
    return {
      tier: "C",
      label: t("winrate.c.label"),
      color: "var(--text-secondary)",
      description: t("winrate.c.description"),
    };
  return {
    tier: "D",
    label: t("winrate.d.label"),
    color: "var(--accent-red)",
    description: t("winrate.d.description"),
  };
}

// ── Counter-Pick Tips ──
export function generateCounterTips(heroName, counterData, heroMap = {}) {
  const tips = [];

  if (!counterData || counterData.length === 0) return tips;

  const resolveName = (id) => heroMap[id]?.name || t("common.unknownHero", { id });
  const getMatches = (entry) => Number(entry.matches ?? entry.matches_played) || 0;
  const getWinRate = (entry) => {
    const matches = getMatches(entry);
    return matches > 0 ? (Number(entry.wins) || 0) / matches : 0;
  };

  // Sort by win rate against (ascending = hardest counters)
  const sorted = [...counterData].sort((a, b) => {
    return getWinRate(a) - getWinRate(b);
  });

  // Hardest counters (lowest win rate against)
  const hardCounters = sorted.slice(0, 3);
  hardCounters.forEach((c) => {
    const wr = (getWinRate(c) * 100).toFixed(1);
    const enemyId = c.enemy_hero_id || c.hero_id;
    tips.push({
      type: "danger",
      icon: "⚠️",
      text: t("coaching.counterDanger", { name: resolveName(enemyId), wr }),
    });
  });

  // Best matchups (highest win rate)
  const easyMatchups = sorted.slice(-3).reverse();
  easyMatchups.forEach((c) => {
    const wr = (getWinRate(c) * 100).toFixed(1);
    const enemyId = c.enemy_hero_id || c.hero_id;
    tips.push({
      type: "advantage",
      icon: "✅",
      text: t("coaching.counterAdvantage", { name: resolveName(enemyId), wr }),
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
      text: t("coaching.itemTable"),
    });
  }

  return tips;
}

// ── General Coaching Tips ──
export function getGeneralTips() {
  return t("coaching.general") || [];
}

// ── Team Composition Analysis ──
export function analyzeTeamComposition(players, heroMap = {}, playerTeam = "amber") {
  const roleCounts = { carries: 0, tanks: 0, supports: 0, assassins: 0, unknown: 0 };
  const teamRoles = { amber: { ...roleCounts }, sapphire: { ...roleCounts } };

  players.forEach((player) => {
    const hero = heroMap[player.hero_id];
    const role = hero ? getHeroRole(hero.name) : "unknown";
    const team = normalizeTeam(player.team);
    if (team && teamRoles[team]) teamRoles[team][role]++;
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
      code: "tanks",
      type: "warning",
      text: t("coaching.compTanks"),
    });
  }

  if (teamRoles[enemyTeam].supports >= 3) {
    insights.push({
      code: "supports",
      type: "warning",
      text: t("coaching.compSupports"),
    });
  }

  if (teamRoles[myTeam].carries >= 3) {
    insights.push({
      code: "carries",
      type: "info",
      text: t("coaching.compCarries"),
    });
  }

  if (myTanks < 1 && enemyTanks >= 2) {
    insights.push({
      code: "noFrontline",
      type: "danger",
      text: t("coaching.compNoFrontline"),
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
          text: t("coaching.phaseEarlyAssassin", { name: enemyName }),
        });
      }
      if (myRole === "assassins" && enemyRole === "carries") {
        tips.push({
          type: "advantage",
          text: t("coaching.phaseEarlyCarry", { name: enemyName }),
        });
      }
    }

    if (gamePhase === "mid") {
      if (myRole === "carries" && enemyRole === "assassins") {
        tips.push({
          type: "danger",
          text: t("coaching.phaseMidAssassin", { name: enemyName }),
        });
      }
      if ((myRole === "carries" || myRole === "assassins") && enemyRole === "tanks") {
        tips.push({
          type: "warning",
          text: t("coaching.phaseMidTank", { name: enemyName }),
        });
      }
      if (enemyRole === "supports") {
        tips.push({
          type: "warning",
          text: t("coaching.phaseMidSupport", { name: enemyName }),
        });
      }
      if (enemyRole === "carries" && myRole !== "carries") {
        tips.push({
          type: "danger",
          text: t("coaching.phaseMidCarry", { name: enemyName }),
        });
      }
    }

    // Late game scaling warnings
    if (gamePhase === "late") {
      if (enemyRole === "carries") {
        tips.push({
          type: "danger",
          text: t("coaching.phaseLateCarry", { name: enemyName }),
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

  const order = Array.isArray(best.abilities)
    ? best.abilities
    : String(best.abilities ?? "").split("");

  return {
    order,
    winRate: ((best.wins / best.matches) * 100).toFixed(1),
    matches: best.matches,
  };
}

// ── Lane Matchup Coach ──
function sanitizeHeroName(name) {
  if (!name) return "";
  const clean = name.trim().replace(/\s+/g, " ");
  const lower = clean.toLowerCase();

  const mapping = {
    abrams: "Abrams",
    apollo: "Apollo",
    bebop: "Bebop",
    billy: "Billy",
    calico: "Calico",
    celeste: "Celeste",
    doorman: "The Doorman",
    "the doorman": "The Doorman",
    the_doorman: "The Doorman",
    drifter: "Drifter",
    dynamo: "Dynamo",
    graves: "Graves",
    "grey talon": "Grey Talon",
    grey_talon: "Grey Talon",
    haze: "Haze",
    holliday: "Holliday",
    holiday: "Holliday",
    infernus: "Infernus",
    ivy: "Ivy",
    kelvin: "Kelvin",
    "lady geist": "Lady Geist",
    lady_geist: "Lady Geist",
    lash: "Lash",
    mcginnis: "McGinnis",
    mina: "Mina",
    mirage: "Mirage",
    "mo & krill": "Mo & Krill",
    "mo and krill": "Mo & Krill",
    mo_and_krill: "Mo & Krill",
    paige: "Paige",
    paradox: "Paradox",
    pocket: "Pocket",
    seven: "Seven",
    shiv: "Shiv",
    sinclair: "Sinclair",
    venator: "Venator",
    victor: "Victor",
    vindicta: "Vindicta",
    viscous: "Viscous",
    warden: "Warden",
    wraith: "Wraith",
    yamato: "Yamato",
    vyper: "Vyper",
  };

  return mapping[lower] || clean;
}

/** Normalize hero names so "Grey Talon" and "GreyTalon" resolve to the same matchup key. */
function matchupToken(name) {
  return sanitizeHeroName(name)
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");
}

function matchupLookupKey(a, b) {
  return `${matchupToken(a)}__${matchupToken(b)}`;
}

function indexMatchupTips(entries) {
  const map = Object.create(null);
  for (const [rawKey, tip] of Object.entries(entries)) {
    const separator = rawKey.includes("__") ? "__" : "_";
    const idx = rawKey.indexOf(separator);
    if (idx <= 0) continue;
    const left = rawKey.slice(0, idx);
    const right = rawKey.slice(idx + separator.length);
    map[matchupLookupKey(left, right)] = tip;
  }
  return map;
}

const matchupCache = { locale: null, matchups: null, duos: null };

function localizedMatchupMap(kind) {
  const locale = getLocale();
  if (matchupCache.locale !== locale) {
    matchupCache.locale = locale;
    matchupCache.matchups = indexMatchupTips(t("coaching.matchups") || {});
    matchupCache.duos = indexMatchupTips(t("coaching.duos") || {});
  }
  return matchupCache[kind];
}

export function getLaneMatchupTips(myHero, enemyHero) {
  if (!myHero || !enemyHero)
    return t("coaching.laneDefault");

  const myName = sanitizeHeroName(myHero);
  const enemyName = sanitizeHeroName(enemyHero);

  // Try to find specific matchup tip (space-insensitive keys)
  const specific = localizedMatchupMap("matchups")[matchupLookupKey(myName, enemyName)];
  if (specific) {
    return specific;
  }

  // Fallback to role-based coaching tips
  const myRole = getHeroRole(myName);
  const enemyRole = getHeroRole(enemyName);

  if (myRole === "carries" && enemyRole === "assassins") {
    return t("coaching.laneCarryAssassin", { name: enemyName });
  }
  if (myRole === "tanks" && enemyRole === "carries") {
    return t("coaching.laneTankCarry", { name: enemyName });
  }
  if (myRole === "supports" && enemyRole === "tanks") {
    return t("coaching.laneSupportTank", { name: enemyName });
  }
  if (myRole === "assassins" && enemyRole === "supports") {
    return t("coaching.laneAssassinSupport", { name: enemyName });
  }
  if (myRole === "carries" && enemyRole === "supports") {
    return t("coaching.laneCarrySupport", { name: enemyName });
  }
  if (myRole === "tanks" && enemyRole === "assassins") {
    return t("coaching.laneTankAssassin", { name: enemyName });
  }

  return t("coaching.laneGeneric", { name: enemyName });
}

// ── Duo Synergy Coach ──

export function getDuoSynergyTips(myHero, partnerHero) {
  if (!myHero || !partnerHero)
    return t("coaching.duoEmpty");

  const myName = sanitizeHeroName(myHero);
  const partnerName = sanitizeHeroName(partnerHero);

  const specific = localizedMatchupMap("duos")[matchupLookupKey(myName, partnerName)];
  if (specific) {
    return specific;
  }

  // Fallback to role-based duo synergies
  const myRole = getHeroRole(myName);
  const partnerRole = getHeroRole(partnerName);

  if (myRole === "carries" && partnerRole === "supports") {
    return t("coaching.duoCarrySupport", { partner: partnerName, me: myName });
  }
  if (myRole === "supports" && partnerRole === "carries") {
    return t("coaching.duoSupportCarry", { partner: partnerName, me: myName });
  }
  if (myRole === "tanks" && partnerRole === "carries") {
    return t("coaching.duoTankCarry", { partner: partnerName, me: myName });
  }
  if (myRole === "carries" && partnerRole === "tanks") {
    return t("coaching.duoCarryTank", { partner: partnerName, me: myName });
  }
  if (myRole === "tanks" && partnerRole === "supports") {
    return t("coaching.duoTankSupport", { partner: partnerName, me: myName });
  }
  if (myRole === "assassins" && partnerRole === "assassins") {
    return t("coaching.duoAssassinAssassin", { partner: partnerName, me: myName });
  }

  return t("coaching.duoGeneric", { partner: partnerName, me: myName });
}
