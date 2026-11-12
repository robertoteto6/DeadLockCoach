export default {
  general: [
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
  ],
  counterDanger: "Cuidado contra {name}: solo {wr}% win rate. Evita el 1v1 directo.",
  counterAdvantage: "Ventaja contra {name}: {wr}% win rate. Busca el enfrentamiento.",
  itemTable: "Los ítems con mayor win rate para este héroe son los que aparecen primero en la tabla de ítems.",
  compTanks: "El equipo enemigo tiene múltiples tanks. Considera ítems de penetración (daño de arma/espíritu).",
  compSupports: "Mucho healing/support enemigo. Healbane o anti-heal pueden ser clave.",
  compCarries: "Tu equipo tiene mucho daño. Protege a tus carries y pelea en grupo.",
  compNoFrontline: "Tu equipo carece de frontline. Juega con cautela y no te expongas.",
  phaseEarlyAssassin: "Cuidado con {name} en early. No te expongas solo.",
  phaseEarlyCarry: "{name} es vulnerable en early. Aprovecha antes de que escale.",
  phaseLateCarry: "{name} escala fuerte en late. Prioriza eliminarlo en teamfights.",
  phaseMidAssassin: "En mid, {name} sigue cazando farm aislado. Quédate cerca de tu dúo.",
  phaseMidTank: "{name} ya aguanta las peleas de mid. Compra penetración antes de los objetivos.",
  phaseMidSupport: "{name} sostiene a su equipo. Prioriza anti-heal antes de pelear objetivos.",
  phaseMidCarry: "{name} ya tiene ítems. No le regales farm en mid.",
  laneDefault:
    "Concéntrate en asegurar las almas de los troopers y denegar los orbes del oponente. El early game se gana con farm.",
  laneCarryAssassin:
    "Enfrentas a {name} (Asesino). Tiene alto daño de ráfaga (burst). No intentes peleas largas en zonas cerradas y mantén la línea cerca de tu guardián.",
  laneTankCarry:
    "Enfrentas a {name} (Carry). Tienes mayor vida y resistencia en early. Presiónalo constantemente para denegarle last-hits de almas y retrasar su escalado.",
  laneSupportTank:
    "Enfrentas a {name} (Tanque). Es muy resistente. Evita duelos 1v1 prolongados. Concéntrate en limpiar rápido los troopers y busca desgastarlo con habilidades a rango.",
  laneAssassinSupport:
    "Enfrentas a {name} (Soporte). Es vulnerable a tu daño explosivo si lo tomas por sorpresa. Espera a que gaste su principal habilidad defensiva antes de saltar sobre él.",
  laneCarrySupport:
    "Enfrentas a {name} (Soporte). Ten cuidado con su capacidad de curación o escudos. Prioriza comprar Healbane o daño plano para superar su utilidad.",
  laneTankAssassin:
    "Enfrentas a {name} (Asesino). Intenta bloquear su burst con tus habilidades defensivas. Eres el counter natural de su fragilidad si logras mantener el contacto físico.",
  laneGeneric:
    "Enfrentas a {name}. Recuerda comprar ítems reactivos: si tiene mucho daño mágico compra Spirit Armor, si tiene curación compra Healbane, y si tiene movilidad compra Slowing Hex.",
  duoEmpty:
    "Marca a un compañero de equipo como tu compañero de línea haciendo clic en su retrato para recibir consejos específicos de sinergia 2v2.",
  duoCarrySupport:
    "Sinergia de Carry y Soporte clásica. {partner} debe concentrarse en protegerte con curación o control, mientras tú ({me}) te enfocas en asegurar las almas de troopers y escalar para ganar el late game.",
  duoSupportCarry:
    "Sinergia de Soporte y Carry clásica. Prioriza curar, escudar o desgastar a los rivales para facilitarle el farm y los kills a {partner}. No le robes las almas y asegura su línea.",
  duoTankCarry:
    "Sinergia de Vanguardia y Daño. Tú ({me}) debes iniciar los intercambios y absorber el focus enemigo en la línea, creando espacio seguro para que {partner} aplique su DPS libremente.",
  duoCarryTank:
    "Sinergia de Daño y Vanguardia. Deja que {partner} inicie las hostilidades y absorba las habilidades enemigas. Espera el momento idóneo para entrar y liquidar a los objetivos vulnerables.",
  duoTankSupport:
    "Dúo de alta resistencia y sustain. Tenéis un aguante formidable. Podéis forzar intercambios de daño prolongados en la línea, ya que desgastaréis a los rivales gracias a la curación y vuestro escudo pasivo.",
  duoAssassinAssassin:
    "Dúo de doble asesino. Mucha movilidad y daño explosivo. Evitad peleas largas. Coordinad vuestras habilidades para burstear a un solo rival rápidamente y forzar ventajas numéricas.",
  duoGeneric:
    "Haces línea con {partner}. Coordinad vuestros aturdimientos y habilidades de control para encadenarlos sobre el mismo objetivo, lo que asegura intercambios de almas siempre favorables.",
  predict: {
    wrAdv: "Win rates de héroes favorables",
    wrDis: "Win rates de héroes desfavorables",
    compAdv: "Composición superior",
    compDis: "Composición inferior",
    counterAdv: "Counters favorables",
    counterDis: "Counters desfavorables",
    balanceAdv: "Balance de equipo mejor",
    balanceDis: "Balance de equipo peor",
    scalingAdv: "Escalado favorable en fase {phase}",
    scalingDis: "Escalado desfavorable en fase {phase}",
    momentumAdv: "Momentum de partida a favor",
    momentumDis: "Momentum de partida en contra",
  },
  live: {
    phaseGoals: {
      early: [
        "Asegura almas y deniega orbes antes de forzar intercambios largos.",
        "Compra sustain o movilidad si la línea está igualada.",
        "Marca tu rival de línea para ajustar las recomendaciones reactivas.",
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
    },
    phaseTitles: {
      early: "Gana la línea con almas",
      mid: "Convierte oleadas en objetivos",
      late: "Pelea junto al equipo",
    },
    tags: {
      antiHeal: "Anti-curacion",
      spiritResist: "Resistencia Spirit",
      mobility: "Control de movilidad",
    },
    whyReactive: "{tag} contra la línea o amenaza marcada.",
    whyPhase: "Encaja con las prioridades de esta fase.",
    whyWr: "{wr}% WR en este héroe.",
    avoid1v1: "Evita el 1v1 contra {name} y espera ayuda o tu item reactivo.",
    seekMatchup: "Puedes buscar a {name}: el matchup te favorece.",
    evenMatchup: "Matchup equilibrado contra {name}.",
    respectFocus: "No 1v1 contra {name}. Espera ayuda o tu item reactivo.",
    huntLate: "En peleas, prioriza a {name} antes que al tanque.",
    huntMid: "Busca a {name} cuando este aislado o sin escape.",
    feedingTitle: "Estas regalando muertes",
    feedingBody: "{kda}. Juega mas corto, pide vision y no inicies el siguiente intercambio.",
    rollingTitle: "Llevas el ritmo",
    rollingBody: "{kda}. Convierte la ventaja en objetivos, no en persigue-muertes.",
    pickNotFightTitle: "Gana por un pick, no por una pelea larga",
    pickNotFightBody:
      "Estás cuesta arriba. No fuerces Patron 5v6. Busca una muerte aislada y Mid-boss o Walker.",
    closeGroupedTitle: "Cierra agrupado",
    closeGroupedBody: "Tienes ventaja. Pelea de 6, toma Patron y no des un reset gratis al carry rival.",
    breakFrontlineTitle: "Rompe el frontline",
    breakFrontlineBody: "El rival aguanta mucho. Completa penetración o anti-heal antes de pelear de frente.",
    reachItemsTitle: "Gana llegando a ítems",
    reachItemsBody: "Tu condición es farm seguro. Llega al segundo ítem con pocas muertes y entonces pelea.",
    huntWinTitle: "Gana cazando a {name}",
    denyCarryTitle: "No dejes que {name} decida",
    denyCarryBody: "Juega cerca, compra reactiva y evita el 1v1 hasta tener ventaja numérica.",
    recoverSoulsTitle: "Gana recuperando almas",
    recoverSoulsBody: "La economía está en contra. Oleadas y campamentos seguros antes que peleas.",
    huntCallout: "Caza a {name}",
    respectCallout: "Respeta a {name}",
    selectHeroTitle: "Selecciona tu heroe objetivo",
    selectHeroBody: "Cuando se detecte tu heroe, el coach priorizara amenazas, compras y plan de fase.",
    respectThreatBody: "Juega cerca de tu equipo y evita intercambios largos hasta tener tu item reactivo.",
    recoverSoulsNow: "Recupera almas",
    recoverSoulsNowBody: "Vas por detrás en economía. Limpia oleadas y campamentos seguros antes de pelear.",
    stopDeathsTitle: "Frena las muertes",
    stopDeathsBody: "El marcador de muertes está en contra. No inicies y espera visión o ventaja numérica.",
    buyReactive: "Compra reactiva: {item}",
    buyReactiveBody: "{tag} contra la amenaza marcada. Priorízalo antes de forzar otra pelea.",
    behindTitle: "Partida cuesta arriba",
    behindBody: "Reduce riesgos, juega oleadas seguras y espera ventaja numérica antes de pelear.",
    convertLeadTitle: "Convierte la ventaja",
    convertLeadBody: "Tienes ventaja. Agrupa, toma objetivos y no regales resets al equipo rival.",
    compositionTitle: "Ajuste de composicion",
    abilityOrderTitle: "Orden de habilidades",
    fallbackNow: "Qué hacer ahora",
    fallbackNext: "Siguiente foco",
    fallbackLater: "Mantén esto",
    nextBuy: "Siguiente compra: {item}",
    nextBuyBody: "{wr}% WR. Completa tras la siguiente oleada.",
    abilityOrderBody: "Prioriza {order} ({wr}% WR).",
    objectives: {
      guardians: {
        title: "Guardianes y almas",
        body: "Empuja la oleada, deniega orbes y toma el Guardian solo con ventaja.",
        eta: "0-8 min",
      },
      urn: {
        title: "Urna y rotaciones",
        body: "Limpia y rota. La Urna gana partidas; no la contestes 2v4.",
        eta: "8-12 min",
      },
      midboss: {
        title: "Walkers y Mid-boss",
        body: "Tras una pelea ganada, toma Walker o Mid-boss. No reseteeis a base vacios.",
        eta: "12-20 min",
      },
      patronLate: {
        title: "Patron y peleas de 6",
        body: "Agrupaos para Patron. Una muerte aislada entrega el cierre.",
        eta: "20+ min",
      },
      patron: {
        title: "Objetivos finales",
        body: "Agrupaos para Patron. Una muerte aislada entrega el cierre.",
        eta: "20+ min",
      },
    },
    roleGoals: {
      carries: {
        early: [
          "Prioriza last-hits y deniega orbes. Evita duelos largos si el asesino enemigo está cerca.",
          "Compra sustain o movilidad antes de forzar el 1v1.",
          "Llega al primer ítem de daño con el menor número de muertes posible.",
        ],
        mid: [
          "Completa tu ítem de daño y agrupa tras limpiar la oleada.",
          "Pide visión y peel antes de entrar a un objetivo grande.",
          "No persigas kills si hay un Walker o Urna disponible.",
        ],
        late: [
          "Pelea detrás del tanque. Una muerte tuya decide Patron.",
          "Guarda dash y ultimate para el carry o el iniciador enemigo.",
          "No farmees aislado: pide agrupación antes de cada objetivo.",
        ],
      },
      tanks: {
        early: [
          "Presiona la línea y deniega farm, pero no persigas bajo el Guardian.",
          "Crea espacio para tu carry: inicia solo si tu dúo puede seguir.",
          "Compra resistencias según el daño que más te duele.",
        ],
        mid: [
          "Inicia objetivos y cubre la retirada. Tu valor es el espacio, no el KDA.",
          "No gastes el engage sin visión de los flanqueadores.",
          "Acompaña al carry a campamentos si va atrasado.",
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
          "Rota a la línea más débil y corta retiradas, no pelees de frente.",
          "Guarda el burst para el carry o el soporte aislado.",
          "Si fallas el engage, resetea. No alargues la pelea.",
        ],
        late: [
          "Elimina al carry o al soporte clave al empezar la pelea.",
          "No entres el primero si el tanque enemigo puede pelearte.",
          "Despues del pick, vuelve al equipo para el objetivo.",
        ],
      },
    },
  },
  matchups: {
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
      "Warden intentará atraparte contra su prisión. Usa tu rayo o la nube eléctrica para mantenerlo alejado. Si te atrapa y activa su curación, puedes activar tu Ultimate si tienes buena altura para fulminarlo desde arriba.",
    Warden_Seven:
      "Cuando Seven active su Ultimate flotante, no te quedes en su línea de visión directa. Cúbrete detrás de una estructura sólida y usa tu frasco de prisión para castigarlo en cuanto intente descender.",
    McGinnis_Ivy:
      "Tus torretas limitan el movimiento terrestre de Ivy. Si Ivy intenta volar y soltar bombas sobre ti, colócate debajo de tu muro de piedra para bloquear su línea de visión y dispararles con tus torretas aéreas.",
    Ivy_McGinnis:
      "Las torretas de McGinnis pueden desgastarte rápido. Usa tu forma de piedra (Gárgola) para caer sobre sus torretas y destruirlas en área, o vuela por encima de su muro para flanquearla directamente.",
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
  },
  duos: {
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
  },
};
