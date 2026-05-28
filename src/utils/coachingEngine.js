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
    "abrams": "Abrams",
    "bebop": "Bebop",
    "dynamo": "Dynamo",
    "grey talon": "Grey Talon",
    "grey_talon": "Grey Talon",
    "haze": "Haze",
    "infernus": "Infernus",
    "ivy": "Ivy",
    "kelvin": "Kelvin",
    "lady geist": "Lady Geist",
    "lady_geist": "Lady Geist",
    "lash": "Lash",
    "mcginnis": "McGinnis",
    "mirage": "Mirage",
    "mo & krill": "Mo & Krill",
    "mo and krill": "Mo & Krill",
    "mo_and_krill": "Mo & Krill",
    "paradox": "Paradox",
    "pocket": "Pocket",
    "seven": "Seven",
    "shiv": "Shiv",
    "vindicta": "Vindicta",
    "viscous": "Viscous",
    "warden": "Warden",
    "wraith": "Wraith",
    "yamato": "Yamato",
    "vyper": "Vyper"
  };
  
  return mapping[lower] || clean;
}

const SPECIFIC_MATCHUPS = {
  "Abrams_Haze": "Abrams tiene excelente regeneración y aguante. Fuerza intercambios cortos cuerpo a cuerpo y usa el Parry (defensa) si intenta golpearte físicamente. Ten cuidado con su Daga Dormilona.",
  "Haze_Abrams": "Como Haze, mantén la distancia. Usa tu movilidad para hostigarlo desde lejos. Guarda tu Daga Dormilona para cuando Abrams intente iniciar con su carga pesada.",
  "Seven_Kelvin": "Kelvin puede ralentizarte y atraparte en su domo. Evita activar tu Ultimate si Kelvin tiene listo su Domo Glacial, ya que bloqueará tus disparos. Compra resistencia Spirit.",
  "Infernus_Kelvin": "Infernus destaca por su daño sostenido por quemaduras. Kelvin puede mitigar parte del daño con su curación. Cómprale Healbane temprano para reducir su sustain.",
  "Bebop_Ivy": "Cuidado con el gancho de Bebop cerca de su guardián. Usa el escudo de Ivy o tu movilidad en el aire para esquivar su agarre. Ivy puede limpiar la bomba de Bebop si usa su forma de gárgola.",
  "Ivy_Bebop": "Ivy puede evitar ser hostigada volando y curándose. Mantente atenta para esquivar su gancho y aprovecha para lanzarle gárgolas si Bebop se expone demasiado.",
  "Wraith_GreyTalon": "Wraith puede teletransportarse para acortar distancia y usar cartas para desgastar. Grey Talon debe abusar de su rango y mantenerse en el aire. Compra ítems de movilidad.",
  "GreyTalon_Wraith": "Como Grey Talon, tu rango es superior. Desgástala con flechas cargadas desde lejos. Si intenta acercarse con su TP, usa tu trampa aérea para inmovilizarla.",
  "Lash_Bebop": "Lash destaca por su movilidad vertical. Bebop es un blanco fácil para tus agarres, pero ten cuidado de no comer un gancho bajo su guardián. Mantén presión constante.",
  "Bebop_Lash": "Como Bebop, tu gancho puede interrumpir las subidas y saltos de Lash. Intenta engancharlo cuando esté en el aire o use su carga terrestre.",
  "Mo & Krill_Haze": "Tienes mucho más aguante que Haze. Cómprale Healbane para cuando intente curarse y aprovecha tu excavación para esquivar su daga e iniciar con ventaja.",
  "Paradox_Seven": "Usa tu intercambio temporal para sacar a Seven de posiciones cómodas. Si Seven lanza su Ultimate, puedes intercambiarlo para meterlo detrás de una pared y anular su efecto.",
  "Dynamo_Wraith": "Dynamo es excelente aportando utilidad. No intentes ganarle en daño directo a Wraith; concéntrate en limpiar la línea con tu singularidad y curarte ante su pokeo.",
  
  // Nuevos meta matchups
  "Lady Geist_Infernus": "Lady Geist puede drenar la vida de Infernus y castigar su agresión. Conserva tu Intercambio de Vida (Ultimate) para cuando Infernus te intente burstear con su Conflagración. Compra Healbane para mitigar cualquier robo de vida.",
  "Infernus_Lady Geist": "Infernus causa daño constante por fuego. Mantén la distancia y desgasta a Lady Geist. Cuidado con su Ultimate de intercambio de vida: si está baja de salud, no te acerques demasiado y remátala desde lejos.",
  "Kelvin_Warden": "Ralentiza a Warden con tu rayo de hielo para evitar que cargue su habilidad de prisión. Si Warden activa su Ultimate de curación y daño en área, usa tu Domo Glacial para aislarte a ti o a tus aliados y denegar su curación.",
  "Warden_Kelvin": "El domo de Kelvin bloquea tus disparos. Si Kelvin se encierra en su domo, mantente fuera y prepárate para lanzar tu frasco de prisión en cuanto salga, o usa tu Ultimate para ganar escudo y curación.",
  "Mirage_Haze": "Usa tus escarabajos para desgastar a Haze y reducir su armadura. Si Haze activa su Daga Dormilona o su Danza de Balas, usa tu teletransporte o el tornado para interrumpir su posición y alejarte de su rango de disparo.",
  "Haze_Mirage": "Mirage tiene excelente pokeo y control. Espera a que use su tornado antes de entrar con tu Ultimate. Compra Silencer para evitar que Mirage use sus habilidades de escape en duelos directos.",
  "Vyper_Pocket": "Pocket tiene alta movilidad y daño en área con su capa y maletín. Usa tu velocidad y habilidades de Spirit para hostigarlo a rango. No agotes tus dash antes de que Pocket use su teletransporte.",
  "Pocket_Vyper": "Vyper es muy escurridizo. Intenta acorralarlo usando tu maletín y ralentizándolo. Guarda tu capa para esquivar su principal habilidad de daño explosivo.",
  "Bebop_Dynamo": "Dynamo puede curarse y teletransportar a sus aliados para esquivar tus ganchos. Intenta enganchar a Dynamo cuando su teletransporte esté en cooldown. Si usa su Singularidad, intenta alejarte con tu gancho a una pared.",
  "Dynamo_Bebop": "Si Bebop intenta engancharte a ti o a un aliado, usa tu TP de grupo inmediatamente para reposicionarte. Puedes usar tu Singularidad para atrapar a Bebop y evitar que use su gancho u Ultimate devastador.",
  "Pocket_Abrams": "Abrams es extremadamente duro cuerpo a cuerpo. Usa tu maletín para volverte invulnerable y esquivar su carga sísmica. Mantén la distancia teletransportándote con tu capa y desgástalo con daño constante.",
  "Abrams_Pocket": "Pocket se teletransporta constantemente y se vuelve invulnerable. No desperdicies tu carga sísmica; espera a que Pocket use su maletín de invulnerabilidad, y embístelo inmediatamente cuando este termine.",
  "Yamato_Lash": "Lash tiene gran movilidad vertical. Usa tu Espada de Spirit para golpearlo cuando intente descender sobre ti. Si Yamato activa su Transformación de Sombra para volverte inmune al control y curarte.",
  "Lash_Yamato": "Yamato es muy peligrosa en combate cercano debido a su curación y robo de vida. Intenta hostigarla desde el aire. Si Yamato activa su Ultimate de inmortalidad, retírate temporalmente usando tu movilidad vertical hasta que expire.",
  "Shiv_Haze": "Shiv tiene gran aguante pasivo gracias a su daño diferido. Aplica presión constante sobre Haze. Usa tu dash para cerrar la distancia rápido cuando Haze intente huir en sigilo, y ejecuta con tu Ultimate cuando esté baja.",
  "Haze_Shiv": "Shiv mitiga el daño instantáneo convirtiéndolo en diferido, lo que reduce el impacto de tu burst inicial. Evita duelos largos cara a cara. Compra Healbane para reducir su curación y desgástalo poco a poco antes de ir por el kill.",
  "Seven_Warden": "Warden intentará atrapar contra su prisión. Usa tu rayo o la nube eléctrica para mantenerlo alejado. Si te atrapa y activa su curación, puedes activar tu Ultimate si tienes buena altura para fulminarlo desde arriba.",
  "Warden_Seven": "Cuando Seven active su Ultimate flotante, no te quedes en su línea de visión directa. Cúbrete detrás de una estructura sólida y usa tu frasco de prisión para castigarlo en cuanto intente descender.",
  "McGinnis_Ivy": "Tus torretas limitan el movimiento terrestre de Ivy. Si Ivy intenta volar y soltar bombas sobre ti, colócate debajo de tu muro de piedra para bloquear su línea de visión y dispararles con tus torretas aéreas.",
  "Ivy_McGinnis": "Las torretas de McGinnis pueden desgastarte rápido. Usa tu forma de piedra (Gárgola) para caer sobre sus torretas y destruirlas en área, o vuela por encima de su muro para flanquearla directamente.",
};

export function getLaneMatchupTips(myHero, enemyHero) {
  if (!myHero || !enemyHero) return "Concéntrate en asegurar las almas de los troopers y denegar los orbes del oponente. El early game se gana con farm.";

  const myName = sanitizeHeroName(myHero);
  const enemyName = sanitizeHeroName(enemyHero);

  // Try to find specific matchup tip
  const key = `${myName}_${enemyName}`;
  if (SPECIFIC_MATCHUPS[key]) {
    return SPECIFIC_MATCHUPS[key];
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
