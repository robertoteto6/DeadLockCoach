/**
 * DeadlockCoach — Coaching Engine
 * Generates contextual coaching tips based on hero/item/match data.
 */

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

export function getHeroRole(heroName) {
  for (const [role, heroes] of Object.entries(HERO_ROLES)) {
    if (heroes.includes(heroName)) return role;
  }
  return "unknown";
}

/** Spanish UI labels for coaching roles */
export const HERO_ROLE_LABELS = {
  carries: "Carry",
  tanks: "Tanque",
  supports: "Soporte",
  assassins: "Asesino",
  unknown: "Flexible",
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
      text: `Cuidado contra ${resolveName(enemyId)}: solo ${wr}% win rate. Evita el 1v1 directo.`,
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
      text: "El equipo enemigo tiene múltiples tanks. Considera ítems de penetración (daño de arma/espíritu).",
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

const SPECIFIC_MATCHUPS_RAW = {
  Abrams_Haze:
    "Abrams tiene excelente regeneración y aguante. Fuerza intercambios cortos cuerpo a cuerpo y usa el Parry (defensa) si intenta golpearte físicamente. Ten cuidado con su Daga Dormilona.",
  Haze_Abrams:
    "Como Haze, mantén la distancia. Usa tu movilidad para hostigarlo desde lejos. Guarda tu Daga Dormilona para cuando Abrams intente iniciar con su carga pesada.",
  Seven_Kelvin:
    "Kelvin puede ralentizarte y atraparte en su domo. Evita activar tu Ultimate si Kelvin tiene listo su Domo Glacial, ya que bloqueará tus disparos. Compra resistencia Spirit.",
  Infernus_Kelvin:
    "Infernus destaca por su daño sostenido por quemaduras. Kelvin puede mitigar parte del daño con su curación. Cómprale Healbane temprano para reducir su sustain.",
  Bebop_Ivy:
    "Como Bebop, intenta enganchar a Ivy cuando no tenga su forma de piedra o esté volando baja. Ten cuidado si usa su escudo de gárgola, ya que puede mitigar tus bombas.",
  Ivy_Bebop:
    "Ivy puede evitar ser hostigada volando y curándose. Mantente atenta para esquivar su gancho y aprovecha para lanzarle gárgolas si Bebop se expone demasiado.",
  "Wraith_Grey Talon":
    "Como Wraith, usa tu teletransporte para acortar la distancia contra Grey Talon y evitar sus flechas de largo alcance. Activa tu fuego rápido cuando esté acorralada.",
  "Grey Talon_Wraith":
    "Como Grey Talon, tu rango es superior. Desgástala con flechas cargadas desde lejos. Si intenta acercarse con su TP, usa tu trampa aérea para inmovilizarla.",
  Lash_Bebop:
    "Lash destaca por su movilidad vertical. Bebop es un blanco fácil para tus agarres, pero ten cuidado de no comer un gancho bajo su guardián. Mantén presión constante.",
  Bebop_Lash:
    "Como Bebop, tu gancho puede interrumpir las subidas y saltos de Lash. Intenta engancharlo cuando esté en el aire o use su carga terrestre.",
  "Mo & Krill_Haze":
    "Tienes mucho más aguante que Haze. Cómprale Healbane para cuando intente curarse y aprovecha tu excavación para esquivar su daga e iniciar con ventaja.",
  Paradox_Seven:
    "Usa tu intercambio temporal para sacar a Seven de posiciones cómodas. Si Seven lanza su Ultimate, puedes intercambiarlo para meterlo detrás de una pared y anular su efecto.",
  Dynamo_Wraith:
    "Dynamo es excelente aportando utilidad. No intentes ganarle en daño directo a Wraith; concéntrate en limpiar la línea con tu singularidad y curarte ante su pokeo.",

  // Meta matchups establecidos
  "Lady Geist_Infernus":
    "Lady Geist puede drenar la vida de Infernus y castigar su agresión. Conserva tu Intercambio de Vida (Ultimate) para cuando Infernus te intente burstear con su Conflagración. Compra Healbane para mitigar cualquier robo de vida.",
  "Infernus_Lady Geist":
    "Infernus causa daño constante por fuego. Mantén la distancia y desgasta a Lady Geist. Cuidado con su Ultimate de intercambio de vida: si está baja de salud, no te acerques demasiado y remátala desde lejos.",
  Kelvin_Warden:
    "Ralentiza a Warden con tu rayo de hielo para evitar que cargue su habilidad de prisión. Si Warden activa su Ultimate de curación y daño en área, usa tu Domo Glacial para aislarte a ti o a tus aliados y denegar su curación.",
  Warden_Kelvin:
    "El domo de Kelvin bloquea tus disparos. Si Kelvin se encierra en su domo, mantente fuera y prepárate para lanzar tu frasco de prisión en cuanto salga, o usa tu Ultimate para ganar escudo y curación.",
  Mirage_Haze:
    "Usa tus escarabajos para desgastar a Haze y reducir su armadura. Si Haze activa su Daga Dormilona o su Danza de Balas, usa tu teletransporte o el tornado para interrumpir su posición y alejarte de su rango de disparo.",
  Haze_Mirage:
    "Mirage tiene excelente pokeo y control. Espera a que use su tornado antes de entrar con tu Ultimate. Compra Silencer para evitar que Mirage use sus habilidades de escape en duelos directos.",
  Vyper_Pocket:
    "Pocket tiene alta movilidad y daño en área con su capa y maletín. Usa tu velocidad y habilidades de Spirit para hostigarlo a rango. No agotes tus dash antes de que Pocket use su teletransporte.",
  Pocket_Vyper:
    "Vyper es muy escurridizo. Intenta acorralarlo usando tu maletín y ralentizándolo. Guarda tu capa para esquivar su principal habilidad de daño explosivo.",
  Bebop_Dynamo:
    "Dynamo puede curarse y teletransportar a sus aliados para esquivar tus ganchos. Intenta enganchar a Dynamo cuando su teletransporte esté en cooldown. Si usa su Singularidad, intenta alejarte con tu gancho a una pared.",
  Dynamo_Bebop:
    "Si Bebop intenta engancharte a ti o a un aliado, usa tu TP de grupo inmediatamente para reposicionarte. Puedes usar tu Singularidad para atrapar a Bebop y evitar que use su gancho u Ultimate devastador.",
  Pocket_Abrams:
    "Abrams es extremadamente duro cuerpo a cuerpo. Usa tu maletín para volverte invulnerable y esquivar su carga sísmica. Mantén la distancia teletransportándote con tu capa y desgástalo con daño constante.",
  Abrams_Pocket:
    "Pocket se teletransporta constantemente y se vuelve invulnerable. No desperdicies tu carga sísmica; espera a que Pocket use su maletín de invulnerabilidad, y embístelo inmediatamente cuando este termine.",
  Yamato_Lash:
    "Lash tiene gran movilidad vertical. Usa tu Espada de Spirit para golpearlo cuando intente descender sobre ti. Activa tu Transformación de Sombra para volverte inmune al control y curarte.",
  Lash_Yamato:
    "Yamato es muy peligrosa en combate cercano debido a su curación y robo de vida. Intenta hostigarla desde el aire. Si Yamato activa su Ultimate de inmortalidad, retírate temporalmente usando tu movilidad vertical hasta que expire.",
  Shiv_Haze:
    "Shiv tiene gran aguante pasivo gracias a su daño diferido. Aplica presión constante sobre Haze. Usa tu dash para cerrar la distancia rápido cuando Haze intente huir en sigilo, y ejecuta con tu Ultimate cuando esté baja.",
  Haze_Shiv:
    "Shiv mitiga el daño instantáneo convirtiéndolo en diferido, lo que reduce el impacto de tu burst inicial. Evita duelos largos cara a cara. Compra Healbane para reducir su curación y desgástalo poco a poco antes de ir por el kill.",
  Seven_Warden:
    "Warden intentará atrapar contra su prisión. Usa tu rayo o la nube eléctrica para mantenerlo alejado. Si te atrapa y activa su curación, puedes activar tu Ultimate si tienes buena altura para fulminarlo desde arriba.",
  Warden_Seven:
    "Cuando Seven active su Ultimate flotante, no te quedes en su línea de visión directa. Cúbrete detrás de una estructura sólida y usa tu frasco de prisión para castigarlo en cuanto intente descender.",
  McGinnis_Ivy:
    "Tus torretas limitan el movimiento terrestre de Ivy. Si Ivy intenta volar y soltar bombas sobre ti, colócate debajo de tu muro de piedra para bloquear su línea de visión y dispararles con tus torretas aéreas.",
  Ivy_McGinnis:
    "Las torretas de McGinnis pueden desgastarte rápido. Usa tu forma de piedra (Gárgola) para caer sobre sus torretas y destruirlas en área, o vuela por encima de su muro para flanquearla directamente.",

  // Roster reciente
  Calico_Haze:
    "Calico es un asesino de Spirit con alta movilidad. No dejes que te aísle fuera de visión: pelea cerca del guardián y compra Debuff Reducer / Silence Wave si te castiga con combos largos.",
  Haze_Calico:
    "Calico recompensa el burst corto. Usa tu movilidad para forzar el 1v1 solo cuando sus escapes estén en cooldown, y no pelees dentro de su zona de control.",
  Mina_Abrams:
    "Mina es frágil en pelea prolongada. Hostiga a Abrams desde el flanco y no te quedes a melee cuando active su sustain; compra Resistencia Spirit si te castiga su daño mágico.",
  Abrams_Mina:
    "Mina busca el kill limpio y salir. Usa tu carga para forzar contacto y deniega su escape con body-block cerca de paredes. Healbane reduce su capacidad de resetear peleas.",
  Holliday_Lash:
    "Lash gana en verticalidad. Mantén distancia y castiga sus aterrizajes; no te quedes en corredores estrechos donde su grab es letal.",
  Lash_Holliday:
    "Holliday es un carry de presión a medio rango. Usa tu movilidad aérea para entrar después de que gaste dash, y no pelees en línea recta ante su poke.",
  Billy_Haze:
    "Billy aguanta mucho el intercambio físico. Fuerza peleas cortas, compra anti-heal si tiene sustain y no dejes que te arrastre lejos del guardián.",
  Haze_Billy:
    "Billy es un frontline pesado. Desgástalo desde distancia y guarda tu ultimate para cuando esté sin escapes; evita duelos largos cuerpo a cuerpo.",
  "The Doorman_Seven":
    "El Doorman aporta utilidad y control. No dejes que te aísle de tu equipo: pelea con visión y prioriza romper su setup antes de soltar la Tormenta Eléctrica.",
  Seven_TheDoorman:
    "Seven gana si puede canalizar sin interrupciones. Usa tu utilidad para cortar su ultimate o forzarlo a pelear en espacios cerrados donde su altura no domina.",
  Paige_Infernus:
    "Paige brilla con utilidad y control de zona. Contra Infernus, no pelees dentro de su fuego sostenido: limpia troopers, rota y compra Healbane para cortar su sustain.",
  Infernus_Paige:
    "Paige intentará denegar tu zona con control. Mantén presión de quemadura a distancia y no sobreextiendas cuando tenga sus herramientas de pelea de grupo.",
  Drifter_Wraith:
    "Drifter busca pelear en caos y flancos. No pelees en visión baja: Wraith gana si te atrapa con teletransporte y ráfaga en espacios abiertos.",
  Wraith_Drifter:
    "Drifter es resbaladizo. Guarda tu TP para perseguir o escapar de su engage y no gastes ráfaga completa hasta que haya usado su principal herramienta de escape.",
  Sinclair_Haze:
    "Sinclair aporta control y utilidad de soporte. Mantén a Haze lejos de combos: pelea con peels y no dejes que te atrape en sigilo cerca de objetivos.",
  Haze_Sinclair:
    "Sinclair es más débil en duelo puro. Castiga su posición avanzada y compra anti-utilidad si te niega con control; no pelees 1v2 cerca de su guardián.",
  Victor_Pocket:
    "Victor es un frontline que castiga a squishies. Contra Pocket, no persigas en su maletín de invulnerabilidad: espera el fin del i-frame y embiste con ventaja de visión.",
  Pocket_Victor:
    "Victor quiere pelea prolongada cuerpo a cuerpo. Usa maletín y capa para resetear, desgástalo y nunca pelees sin espacio de escape.",
  Celeste_Abrams:
    "Celeste prefiere pelear a distancia con Spirit. No dejes que Abrams te arrastre a melee: kitea, usa control y compra armadura física si te carga con frecuencia.",
  Abrams_Celeste:
    "Celeste es frágil si cierras la distancia. Usa carga + parry para anular su poke y no pelees a rango largo donde gana el trade.",
};

const SPECIFIC_MATCHUPS = indexMatchupTips(SPECIFIC_MATCHUPS_RAW);

export function getLaneMatchupTips(myHero, enemyHero) {
  if (!myHero || !enemyHero)
    return "Concéntrate en asegurar las almas de los troopers y denegar los orbes del oponente. El early game se gana con farm.";

  const myName = sanitizeHeroName(myHero);
  const enemyName = sanitizeHeroName(enemyHero);

  // Try to find specific matchup tip (space-insensitive keys)
  const specific = SPECIFIC_MATCHUPS[matchupLookupKey(myName, enemyName)];
  if (specific) {
    return specific;
  }

  // Fallback to role-based coaching tips
  const myRole = getHeroRole(myName);
  const enemyRole = getHeroRole(enemyName);

  if (myRole === "carries" && enemyRole === "assassins") {
    return `Enfrentas a ${enemyName} (Asesino). Tiene alto daño de ráfaga (burst). No intentes peleas largas en zonas cerradas y mantén la línea cerca de tu guardián.`;
  }
  if (myRole === "tanks" && enemyRole === "carries") {
    return `Enfrentas a ${enemyName} (Carry). Tienes mayor vida y resistencia en early. Presiónalo constantemente para denegarle last-hits de almas y retrasar su escalado.`;
  }
  if (myRole === "supports" && enemyRole === "tanks") {
    return `Enfrentas a ${enemyName} (Tanque). Es muy resistente. Evita duelos 1v1 prolongados. Concéntrate en limpiar rápido los troopers y busca desgastarlo con habilidades a rango.`;
  }
  if (myRole === "assassins" && enemyRole === "supports") {
    return `Enfrentas a ${enemyName} (Soporte). Es vulnerable a tu daño explosivo si lo tomas por sorpresa. Espera a que gaste su principal habilidad defensiva antes de saltar sobre él.`;
  }
  if (myRole === "carries" && enemyRole === "supports") {
    return `Enfrentas a ${enemyName} (Soporte). Ten cuidado con su capacidad de curación o escudos. Prioriza comprar Healbane o daño plano para superar su utilidad.`;
  }
  if (myRole === "tanks" && enemyRole === "assassins") {
    return `Enfrentas a ${enemyName} (Asesino). Intenta bloquear su burst con tus habilidades defensivas. Eres el counter natural de su fragilidad si logras mantener el contacto físico.`;
  }

  return `Enfrentas a ${enemyName}. Recuerda comprar ítems reactivos: si tiene mucho daño mágico compra Spirit Armor, si tiene curación compra Healbane, y si tiene movilidad compra Slowing Hex.`;
}

// ── Duo Synergy Coach ──
const DUO_COMBOS_RAW = {
  Seven_Dynamo:
    "Dúo devastador. La Singularidad de Dynamo agrupa a los enemigos, permitiendo que la Tormenta Eléctrica de Seven golpee a todo el equipo contrario. Comunicaos para lanzar las dos ultimates a la vez.",
  Dynamo_Seven:
    "Dúo devastador. Tu Singularidad agrupa a los enemigos perfectamente para la Tormenta Eléctrica de Seven. Asegúrate de iniciar la pelea cuando Seven tenga su ultimate lista.",
  Kelvin_Warden:
    "Excelente control y asfixia. Kelvin ralentiza y encierra con su Domo Glacial, atrapando a los enemigos para que Warden cargue su Prisión fácilmente. Nadie escapará de vosotros.",
  Warden_Kelvin:
    "Excelente control y asfixia. Kelvin puede encerrar a los rivales con su domo, lo que te garantiza encarcelarlos al instante con tu Frasco de Prisión. Coordinad vuestro control de masas.",
  Ivy_Seven:
    "Sinergia de bombardeo aéreo. Ivy puede usar su ultimate para volar llevando a Seven mientras este activa su Tormenta Eléctrica. Esto permite mover la tormenta libremente sobre los enemigos desde el aire.",
  Seven_Ivy:
    "Sinergia de bombardeo aéreo. Ivy puede levantarte en vuelo mientras usas tu Tormenta Eléctrica, convirtiéndote en una fortaleza móvil y aérea muy difícil de esquivar.",
  Bebop_Ivy:
    "Bebop puede adherir bombas de tiempo a Ivy, y esta puede volar rápidamente hacia los enemigos para hacerlas explotar de forma segura o usar su forma de piedra para mitigar el contraataque.",
  Ivy_Bebop:
    "Bebop puede pegarte sus bombas adherentes. Vuela sobre los enemigos o tírate en forma de piedra (Gárgola) para detonar las bombas en mitad del equipo contrario de forma espectacular.",
  Abrams_Kelvin:
    "Kelvin proporciona la ralentización y curación constante en área que Abrams necesita para entrar a golpear cuerpo a cuerpo sin miedo. Un dúo de asedio imparable.",
  Haze_Dynamo:
    "La Singularidad de Dynamo inmoviliza y expone a los enemigos, permitiendo que Haze los destruya en segundos con su Danza de Balas a corta distancia.",

  // Nuevos dúos
  Calico_Ivy:
    "Calico aporta burst de Spirit e Ivy movilidad aérea. Coordinad engages desde flancos: Ivy puede reposicionar o pelear con forma de piedra mientras Calico limpia el objetivo aislado.",
  Ivy_Calico:
    "Lleva a Calico a buenos ángulos de engage. Usa gárgola/vuelo para crear caos mientras Calico ejecuta combos de Spirit sobre el carry enemigo.",
  Billy_Paige:
    "Billy inicia y absorbe focus; Paige aporta utilidad y control detrás. Deja que Billy abra la pelea y Paige asegure el follow-up sin sobreextenderse.",
  Paige_Billy:
    "Soporta el engage de Billy con control y peels. No robes farm de la línea: tu valor está en pelear juntos y convertir las iniciaciones en objetivos.",
  Holliday_TheDoorman:
    "Holliday escala como carry mientras The Doorman protege la línea con utilidad. Priorizad farm seguro early y peleas 2v2 solo con ventaja de visión.",
  "The Doorman_Holliday":
    "Protege a Holliday de ganks y ganchos. Tu trabajo es crear espacio y denegar engages enemigos para que Holliday farmee y gane el mid-late.",
  Mina_Dynamo:
    "Dynamo agrupa; Mina ejecuta. Coordinad ultimate/setup: cuando Dynamo fije a un grupo, Mina entra para limpiar squishies expuestos.",
  Dynamo_Mina:
    "Tu Singularidad o setup es el disparador de Mina. Comunica cooldowns y no inicies si Mina está lejos o sin herramientas de kill.",
  Drifter_Warden:
    "Warden controla con prisión y Drifter castiga a quien quede atrapado. Encadenad CC y no pelees en espacios abiertos sin visión.",
  Warden_Drifter:
    "Usa prisión/ultimates para fijar objetivos y deja que Drifter complete el kill. Evitad pelear separados: vuestra fuerza es el control + follow-up.",
  Sinclair_Abrams:
    "Abrams inicia y Sinclair sostiene la pelea con utilidad. Perfecto para forzar trades largos en línea y convertir ventajas en Walkers.",
  Abrams_Sinclair:
    "Inicia cuando Sinclair pueda seguir con peels o control. No cargues solo: necesitáis pelear juntos para maximizar el sustain del dúo.",
};

const DUO_COMBOS = indexMatchupTips(DUO_COMBOS_RAW);

export function getDuoSynergyTips(myHero, partnerHero) {
  if (!myHero || !partnerHero)
    return "Marca a un compañero de equipo como tu compañero de línea haciendo clic en su retrato para recibir consejos específicos de sinergia 2v2.";

  const myName = sanitizeHeroName(myHero);
  const partnerName = sanitizeHeroName(partnerHero);

  const specific = DUO_COMBOS[matchupLookupKey(myName, partnerName)];
  if (specific) {
    return specific;
  }

  // Fallback to role-based duo synergies
  const myRole = getHeroRole(myName);
  const partnerRole = getHeroRole(partnerName);

  if (myRole === "carries" && partnerRole === "supports") {
    return `Sinergia de Carry y Soporte clásica. ${partnerName} debe concentrarse en protegerte con curación o control, mientras tú (${myName}) te enfocas en asegurar las almas de troopers y escalar para ganar el late game.`;
  }
  if (myRole === "supports" && partnerRole === "carries") {
    return `Sinergia de Soporte y Carry clásica. Prioriza curar, escudar o desgastar a los rivales para facilitarle el farm y los kills a ${partnerName}. No le robes las almas y asegura su línea.`;
  }
  if (myRole === "tanks" && partnerRole === "carries") {
    return `Sinergia de Vanguardia y Daño. Tú (${myName}) debes iniciar los intercambios y absorber el focus enemigo en la línea, creando espacio seguro para que ${partnerName} aplique su DPS libremente.`;
  }
  if (myRole === "carries" && partnerRole === "tanks") {
    return `Sinergia de Daño y Vanguardia. Deja que ${partnerName} inicie las hostilidades y absorba las habilidades enemigas. Espera el momento idóneo para entrar y liquidar a los objetivos vulnerables.`;
  }
  if (myRole === "tanks" && partnerRole === "supports") {
    return `Dúo de alta resistencia y sustain. Tenéis un aguante formidable. Podéis forzar intercambios de daño prolongados en la línea, ya que desgastaréis a los rivales gracias a la curación y vuestro escudo pasivo.`;
  }
  if (myRole === "assassins" && partnerRole === "assassins") {
    return `Dúo de doble asesino. Mucha movilidad y daño explosivo. Evitad peleas largas. Coordinad vuestras habilidades para burstear a un solo rival rápidamente y forzar ventajas numéricas.`;
  }

  return `Haces línea con ${partnerName}. Coordinad vuestros aturdimientos y habilidades de control para encadenarlos sobre el mismo objetivo, lo que asegura intercambios de almas siempre favorables.`;
}
