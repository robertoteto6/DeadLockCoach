export default {
  general: [
    {
      icon: "🎯",
      title: "Farm Souls Efficiently",
      text: "Prioritize last-hits on troopers. Every soul orb you collect counts. Try to keep at least 70% CS.",
    },
    {
      icon: "🗺️",
      title: "Rotations and Map",
      text: "After you destroy your Guardian, rotate to help another lane. Pressure on multiple lanes wins games.",
    },
    {
      icon: "🏪",
      title: "Buy Reactively",
      text: "Adapt your build to the enemy composition. Against Spirit heroes, buy Spirit Resistance. Against healing, buy Healbane.",
    },
    {
      icon: "⚔️",
      title: "Objectives > Kills",
      text: "Kills without objectives do not win the game. Use number advantages to take Walkers and Guardians.",
    },
    {
      icon: "🕐",
      title: "Camp Timing",
      text: "Neutral camps respawn on a timer. Use downtime between waves to farm them.",
    },
    {
      icon: "🛡️",
      title: "Parry and Movement",
      text: "Practice parrying towers. A good parry can save your life. Use dash and slide to dodge abilities.",
    },
  ],
  counterDanger: "Watch out versus {name}: only {wr}% win rate. Avoid the direct 1v1.",
  counterAdvantage: "Advantage versus {name}: {wr}% win rate. Look for the fight.",
  itemTable: "The highest win-rate items for this hero are the ones listed first in the item table.",
  compTanks: "The enemy team has multiple tanks. Consider penetration items (weapon/spirit damage).",
  compSupports: "Lots of enemy healing/support. Healbane or anti-heal can be key.",
  compCarries: "Your team has a lot of damage. Protect your carries and fight as a group.",
  compNoFrontline: "Your team lacks a frontline. Play carefully and do not overexpose.",
  phaseEarlyAssassin: "Watch {name} in the early game. Do not stand alone.",
  phaseEarlyCarry: "{name} is vulnerable early. Punish them before they scale.",
  phaseLateCarry: "{name} scales hard late. Prioritize deleting them in teamfights.",
  phaseMidAssassin: "In mid, {name} still hunts isolated farm. Stay near your lane partner.",
  phaseMidTank: "{name} can soak mid fights now. Buy penetration before taking objectives.",
  phaseMidSupport: "{name} is keeping their team up. Prioritize anti-heal before objective fights.",
  phaseMidCarry: "{name} already has items. Do not give them free farm in mid.",
  laneDefault:
    "Focus on securing trooper souls and denying the opponent's orbs. The early game is won with farm.",
  laneCarryAssassin:
    "You are facing {name} (Assassin). They have high burst damage. Do not take long fights in tight spaces and keep the lane close to your Guardian.",
  laneTankCarry:
    "You are facing {name} (Carry). You have more health and durability early. Constantly pressure them to deny soul last-hits and delay their scaling.",
  laneSupportTank:
    "You are facing {name} (Tank). They are very tanky. Avoid long 1v1s. Clear troopers quickly and poke them down from range.",
  laneAssassinSupport:
    "You are facing {name} (Support). They are vulnerable to your burst if you catch them off guard. Wait until they spend their main defensive ability before jumping in.",
  laneCarrySupport:
    "You are facing {name} (Support). Watch their healing or shields. Prioritize Healbane or flat damage to punch through their utility.",
  laneTankAssassin:
    "You are facing {name} (Assassin). Try to block their burst with your defensive tools. You are the natural counter to their fragility if you keep physical contact.",
  laneGeneric:
    "You are facing {name}. Buy reactively: Spirit Armor vs magic damage, Healbane vs healing, and Slowing Hex vs mobility.",
  duoEmpty:
    "Mark a teammate as your lane partner by clicking their portrait to get specific 2v2 synergy advice.",
  duoCarrySupport:
    "Classic Carry and Support synergy. {partner} should protect you with heals or control while you ({me}) focus on securing trooper souls and scaling for late game.",
  duoSupportCarry:
    "Classic Support and Carry synergy. Prioritize healing, shielding or poking so {partner} can farm and get kills. Do not steal their souls and hold the lane.",
  duoTankCarry:
    "Frontline and Damage synergy. You ({me}) should start trades and absorb enemy focus, creating safe space for {partner} to deal DPS freely.",
  duoCarryTank:
    "Damage and Frontline synergy. Let {partner} start the fight and soak enemy abilities. Wait for the right moment to collapse and finish vulnerable targets.",
  duoTankSupport:
    "High-sustain duo. You have formidable staying power. You can force long lane trades because healing and passive shielding will grind the opponents down.",
  duoAssassinAssassin:
    "Double assassin duo. High mobility and burst. Avoid long fights. Chain your abilities to burst one target quickly and force number advantages.",
  duoGeneric:
    "You are laning with {partner}. Chain stuns and control abilities onto the same target so soul trades stay in your favor.",
  predict: {
    wrAdv: "Favorable hero win rates",
    wrDis: "Unfavorable hero win rates",
    compAdv: "Superior composition",
    compDis: "Inferior composition",
    counterAdv: "Favorable counters",
    counterDis: "Unfavorable counters",
    balanceAdv: "Better team balance",
    balanceDis: "Worse team balance",
    scalingAdv: "Favorable scaling in the {phase} phase",
    scalingDis: "Unfavorable scaling in the {phase} phase",
    momentumAdv: "Match momentum on your side",
    momentumDis: "Match momentum against you",
  },
  live: {
    phaseGoals: {
      early: [
        "Secure souls and deny orbs before forcing long trades.",
        "Buy sustain or mobility if the lane is even.",
        "Mark your lane opponent to tune reactive recommendations.",
      ],
      mid: [
        "Group after clearing the wave and play around objectives.",
        "Finish the first reactive item against the main threat.",
        "Take fights with a numbers advantage, not isolated duels.",
      ],
      late: [
        "Do not split from the team: one death decides big objectives.",
        "Prioritize survival if the prediction or counters look bad.",
        "Save control and mobility for the enemy carry or their initiate.",
      ],
    },
    phaseTitles: {
      early: "Win the lane with souls",
      mid: "Turn waves into objectives",
      late: "Fight with the team",
    },
    tags: {
      antiHeal: "Anti-heal",
      spiritResist: "Spirit resist",
      mobility: "Mobility control",
    },
    whyReactive: "{tag} versus the marked lane or threat.",
    whyPhase: "Fits this phase's priorities.",
    whyWr: "{wr}% WR on this hero.",
    avoid1v1: "Avoid the 1v1 versus {name} and wait for help or your reactive item.",
    seekMatchup: "You can look for {name}: the matchup favors you.",
    evenMatchup: "Even matchup versus {name}.",
    respectFocus: "No 1v1 versus {name}. Wait for help or your reactive item.",
    huntLate: "In fights, prioritize {name} before the tank.",
    huntMid: "Look for {name} when they are isolated or without escape.",
    feedingTitle: "You are throwing deaths",
    feedingBody: "{kda}. Play shorter, ask for vision and do not start the next trade.",
    rollingTitle: "You are setting the pace",
    rollingBody: "{kda}. Convert the lead into objectives, not chase-kills.",
    pickNotFightTitle: "Win with a pick, not a long fight",
    pickNotFightBody: "You are behind. Do not force Patron 5v6. Find an isolated kill and Mid-boss or a Walker.",
    closeGroupedTitle: "Close as a group",
    closeGroupedBody: "You are ahead. Fight 6, take Patron and do not give the enemy carry a free reset.",
    breakFrontlineTitle: "Break the frontline",
    breakFrontlineBody: "The enemy holds a lot. Finish penetration or anti-heal before fighting head-on.",
    reachItemsTitle: "Win by reaching items",
    reachItemsBody: "Your win condition is safe farm. Hit the second item with few deaths, then fight.",
    huntWinTitle: "Win by hunting {name}",
    denyCarryTitle: "Do not let {name} decide it",
    denyCarryBody: "Play close, buy reactively and avoid the 1v1 until you have a numbers advantage.",
    recoverSoulsTitle: "Win by recovering souls",
    recoverSoulsBody: "The economy is against you. Take safe waves and camps before fights.",
    huntCallout: "Hunt {name}",
    respectCallout: "Respect {name}",
    selectHeroTitle: "Select your target hero",
    selectHeroBody: "When your hero is detected, the coach will prioritize threats, buys and the phase plan.",
    respectThreatBody: "Play near your team and avoid long trades until you have your reactive item.",
    recoverSoulsNow: "Recover souls",
    recoverSoulsNowBody: "You are behind economically. Clear safe waves and camps before fighting.",
    stopDeathsTitle: "Stop the deaths",
    stopDeathsBody: "The death score is against you. Do not start fights and wait for vision or a numbers lead.",
    buyReactive: "Reactive buy: {item}",
    buyReactiveBody: "{tag} versus the marked threat. Prioritize it before forcing another fight.",
    behindTitle: "You are behind",
    behindBody: "Cut risk, play safe waves and wait for a numbers advantage before fighting.",
    convertLeadTitle: "Convert the lead",
    convertLeadBody: "You are ahead. Group, take objectives and do not gift resets to the enemy team.",
    compositionTitle: "Composition adjustment",
    abilityOrderTitle: "Ability order",
    fallbackNow: "What to do now",
    fallbackNext: "Next focus",
    fallbackLater: "Keep this up",
    nextBuy: "Next buy: {item}",
    nextBuyBody: "{wr}% WR. Finish it after the next wave.",
    abilityOrderBody: "Prioritize {order} ({wr}% WR).",
    objectives: {
      guardians: {
        title: "Guardians and souls",
        body: "Push the wave, deny orbs and take the Guardian only with an advantage.",
        eta: "0-8 min",
      },
      urn: {
        title: "Urn and rotations",
        body: "Clear and rotate. The Urn wins games; do not contest it 2v4.",
        eta: "8-12 min",
      },
      midboss: {
        title: "Walkers and Mid-boss",
        body: "After a won fight, take a Walker or Mid-boss. Do not reset to an empty base.",
        eta: "12-20 min",
      },
      patronLate: {
        title: "Patron and 6-man fights",
        body: "Group for Patron. One isolated death hands them the close.",
        eta: "20+ min",
      },
      patron: {
        title: "Final objectives",
        body: "Group for Patron. One isolated death hands them the close.",
        eta: "20+ min",
      },
    },
    roleGoals: {
      carries: {
        early: [
          "Prioritize last-hits and deny orbs. Avoid long duels if the enemy assassin is nearby.",
          "Buy sustain or mobility before forcing the 1v1.",
          "Reach your first damage item with as few deaths as possible.",
        ],
        mid: [
          "Finish your damage item and group after clearing the wave.",
          "Ask for vision and peel before walking into a big objective.",
          "Do not chase kills if a Walker or Urn is available.",
        ],
        late: [
          "Fight behind the tank. One death from you decides Patron.",
          "Save dash and ultimate for the enemy carry or initiator.",
          "Do not farm isolated: ask the team to group before every objective.",
        ],
      },
      tanks: {
        early: [
          "Pressure the lane and deny farm, but do not chase under the Guardian.",
          "Create space for your carry: start only if your duo can follow.",
          "Buy resists based on the damage that hurts you most.",
        ],
        mid: [
          "Start objectives and cover the retreat. Your value is space, not KDA.",
          "Do not spend the engage without vision of the flankers.",
          "Escort the carry to camps if they are behind.",
        ],
        late: [
          "Open the fight on the enemy carry or protect yours, not both at once.",
          "Body-block escapes and save control for their reset.",
          "If you are losing, do not start 5v6: wait for a pick or vision.",
        ],
      },
      supports: {
        early: [
          "Secure waves and do not steal the carry's souls.",
          "Buy reactive utility: anti-heal, vision or peel.",
          "Cover your duo when they rotate or push the Guardian.",
        ],
        mid: [
          "Arrive at objectives first and give vision on the entries.",
          "Save peel for the carry, not the first trade.",
          "If the enemy heals a lot, prioritize Healbane.",
        ],
        late: [
          "Your job is to keep the carry alive through the first engage.",
          "Do not start the fight yourself unless you have clear follow-up.",
          "Stand outside the enemy combo and save the save.",
        ],
      },
      assassins: {
        early: [
          "Take the 1v1 only after they spend escape or parry.",
          "Do not dive 1v2 near the enemy Guardian.",
          "Buy mobility control if the enemy carry is slippery.",
        ],
        mid: [
          "Rotate to the weakest lane and cut retreats, do not fight head-on.",
          "Save burst for the carry or an isolated support.",
          "If the engage fails, reset. Do not extend the fight.",
        ],
        late: [
          "Delete the carry or key support as the fight starts.",
          "Do not enter first if the enemy tank can fight you.",
          "After the pick, return to the team for the objective.",
        ],
      },
    },
  },
  matchups: {
    Abrams_Haze:
      "Abrams has excellent regeneration and staying power. Force short melee trades and use Parry if they try to hit you physically. Watch their Sleeping Dagger.",
    Haze_Abrams:
      "As Haze, keep your distance. Use mobility to poke from far away. Save Sleeping Dagger for when Abrams tries to start with the heavy charge.",
    Seven_Kelvin:
      "Kelvin can slow you and trap you in the dome. Avoid ulting if Kelvin has Frozen Dome ready, because it will block your shots. Buy Spirit resist.",
    Infernus_Kelvin:
      "Infernus excels at sustained burn damage. Kelvin can mitigate part of it with healing. Buy Healbane early to cut that sustain.",
    Bebop_Ivy:
      "As Bebop, hook Ivy when she is not in stone form or flying low. Watch Gargoyle if she uses it, because it can soak your bombs.",
    Ivy_Bebop:
      "Ivy can avoid harassment by flying and healing. Stay ready to dodge the hook and throw gargoyles if Bebop overextends.",
    "Wraith_Grey Talon":
      "As Wraith, use your teleport to close the gap on Grey Talon and avoid long-range arrows. Activate rapid fire when they are cornered.",
    "Grey Talon_Wraith":
      "As Grey Talon, your range is better. Wear her down with charged arrows from far away. If she TPs in, use the air trap to lock her down.",
    Lash_Bebop:
      "Lash shines with vertical mobility. Bebop is an easy grab target, but do not eat a hook under their Guardian. Keep constant pressure.",
    Bebop_Lash:
      "As Bebop, your hook can interrupt Lash's lifts and jumps. Try to hook them in the air or when they use the ground slam.",
    "Mo & Krill_Haze":
      "You outlast Haze. Buy Healbane for when they try to heal and use your burrow to dodge the dagger and start with an advantage.",
    Paradox_Seven:
      "Use your time swap to pull Seven out of comfortable spots. If Seven ults, swap them behind a wall to cancel the effect.",
    Dynamo_Wraith:
      "Dynamo is excellent utility. Do not try to outdamage Wraith; clear the lane with Singularity and heal through the poke.",
    "Lady Geist_Infernus":
      "Lady Geist can drain Infernus and punish aggression. Save Life Exchange (ultimate) for when Infernus tries to burst you with Conflagration. Buy Healbane to cut lifesteal.",
    "Infernus_Lady Geist":
      "Infernus deals constant fire damage. Keep distance and wear Lady Geist down. Watch her life-swap ultimate: if she is low, do not get close and finish from range.",
    Kelvin_Warden:
      "Slow Warden with your ice beam so they cannot charge prison. If Warden ults for area heal and damage, use Frozen Dome to isolate yourself or allies and deny the heal.",
    Warden_Kelvin:
      "Kelvin's dome blocks your shots. If Kelvin seals inside the dome, stay outside and be ready to throw prison as they exit, or ult for shield and healing.",
    Mirage_Haze:
      "Use beetles to wear Haze down and shred armor. If Haze uses Sleeping Dagger or Bullet Dance, teleport or tornado to break their position and leave their fire range.",
    Haze_Mirage:
      "Mirage has excellent poke and control. Wait for the tornado before you ult. Buy Silencer so Mirage cannot escape in a direct duel.",
    Vyper_Pocket:
      "Pocket has high mobility and area damage with cloak and suitcase. Use your speed and Spirit tools to poke from range. Do not dump dashes before Pocket teleports.",
    Pocket_Vyper:
      "Vyper is very slippery. Corner them with the suitcase and slows. Save cloak to dodge their main burst ability.",
    Bebop_Dynamo:
      "Dynamo can heal and teleport allies to dodge hooks. Hook Dynamo when teleport is down. If they use Singularity, hook a wall to get out.",
    Dynamo_Bebop:
      "If Bebop tries to hook you or an ally, immediately group-TP. You can Singularity Bebop to stop the hook or a devastating ultimate.",
    Pocket_Abrams:
      "Abrams is extremely hard in melee. Use the suitcase to go invulnerable and dodge the seismic charge. Keep distance with cloak teleports and chip them down.",
    Abrams_Pocket:
      "Pocket constantly teleports and goes invulnerable. Do not waste the seismic charge; wait for the suitcase i-frame to end, then immediately slam them.",
    Yamato_Lash:
      "Lash has huge vertical mobility. Use your Spirit sword when they try to drop on you. Activate Shadow Transformation to become CC immune and heal.",
    Lash_Yamato:
      "Yamato is dangerous up close because of healing and lifesteal. Poke from the air. If Yamato ults for immortality, temporarily retreat with vertical mobility until it expires.",
    Shiv_Haze:
      "Shiv has strong passive sustain from delayed damage. Keep constant pressure on Haze. Dash in when Haze tries to stealth away, and execute with your ultimate when they are low.",
    Haze_Shiv:
      "Shiv turns burst into delayed damage, which reduces your opener. Avoid long face-to-face duels. Buy Healbane to cut healing and chip them down before going for the kill.",
    Seven_Warden:
      "Warden will try to prison you. Use your beam or electric cloud to keep them away. If they catch you and start healing, you can ult from height to cook them from above.",
    Warden_Seven:
      "When Seven activates the floating ultimate, do not stay in their line of sight. Hide behind a solid structure and throw prison as they try to land.",
    McGinnis_Ivy:
      "Your turrets limit Ivy's ground movement. If Ivy flies and bombs you, stand under your stone wall to break line of sight and shoot them with aerial turrets.",
    Ivy_McGinnis:
      "McGinnis turrets can melt you quickly. Use stone form (Gargoyle) to drop on the turrets and clear them, or fly over the wall to flank her.",
    Calico_Haze:
      "Calico is a high-mobility Spirit assassin. Do not get isolated off vision: fight near the Guardian and buy Debuff Reducer / Silence Wave if long combos punish you.",
    Haze_Calico:
      "Calico rewards short burst. Use mobility to force the 1v1 only when their escapes are down, and do not fight inside their control zone.",
    Mina_Abrams:
      "Mina is fragile in a long fight. Harass Abrams from the flank and do not stay in melee when they turn on sustain; buy Spirit resist if the magic damage hurts.",
    Abrams_Mina:
      "Mina wants a clean kill and out. Use charge to force contact and deny the escape with body-blocks near walls. Healbane reduces their ability to reset fights.",
    Holliday_Lash:
      "Lash wins on verticality. Keep distance and punish landings; do not stand in tight corridors where the grab is lethal.",
    Lash_Holliday:
      "Holliday is a mid-range pressure carry. Use aerial mobility to enter after they spend dash, and do not fight in a straight line into their poke.",
    Billy_Haze:
      "Billy wins long physical trades. Force short fights, buy anti-heal if they have sustain and do not let them drag you away from the Guardian.",
    Haze_Billy:
      "Billy is a heavy frontline. Wear them down from range and save ultimate for when they have no escapes; avoid long melee duels.",
    "The Doorman_Seven":
      "The Doorman brings utility and control. Do not get isolated from your team: fight with vision and break the setup before you drop Electric Storm.",
    Seven_TheDoorman:
      "Seven wins if they can channel uninterrupted. Use your utility to cut the ultimate or force them into closed spaces where height does not dominate.",
    Paige_Infernus:
      "Paige shines with utility and zone control. Versus Infernus, do not fight inside sustained fire: clear troopers, rotate and buy Healbane to cut sustain.",
    Infernus_Paige:
      "Paige will try to deny your zone with control. Keep burn pressure from range and do not overextend when they have teamfight tools.",
    Drifter_Wraith:
      "Drifter wants chaos and flanks. Do not fight in low vision: Wraith wins if they catch you with teleport and burst in open space.",
    Wraith_Drifter:
      "Drifter is slippery. Save TP to chase or escape their engage and do not dump the full burst until they have used their main escape.",
    Sinclair_Haze:
      "Sinclair brings control and support utility. Keep Haze off combos: fight with peels and do not get caught in stealth near objectives.",
    Haze_Sinclair:
      "Sinclair is weaker in a pure duel. Punish the forward position and buy anti-utility if they deny you with control; do not fight 1v2 near their Guardian.",
    Victor_Pocket:
      "Victor is a frontline that punishes squishies. Versus Pocket, do not chase into the invulnerability suitcase: wait for the i-frame to end and slam with vision.",
    Pocket_Victor:
      "Victor wants a long melee fight. Use suitcase and cloak to reset, chip them down and never fight without escape space.",
    Celeste_Abrams:
      "Celeste prefers fighting at Spirit range. Do not let Abrams drag you into melee: kite, use control and buy physical armor if they charge often.",
    Abrams_Celeste:
      "Celeste is fragile if you close the gap. Use charge + parry to shut down poke and do not take long-range trades they win.",
  },
  duos: {
    Seven_Dynamo:
      "Devastating duo. Dynamo's Singularity clumps enemies so Seven's Electric Storm hits the whole enemy team. Call both ultimates together.",
    Dynamo_Seven:
      "Devastating duo. Your Singularity clumps enemies perfectly for Seven's Electric Storm. Start the fight when Seven has ultimate ready.",
    Kelvin_Warden:
      "Excellent control and choke. Kelvin slows and seals with Frozen Dome, trapping enemies so Warden can charge Prison easily. Nobody escapes you.",
    Warden_Kelvin:
      "Excellent control and choke. Kelvin can seal rivals in the dome, which guarantees an instant prison with your flask. Coordinate your CC.",
    Ivy_Seven:
      "Aerial bombardment synergy. Ivy can ult and fly while carrying Seven as they activate Electric Storm, moving the storm freely over enemies from the air.",
    Seven_Ivy:
      "Aerial bombardment synergy. Ivy can lift you while you use Electric Storm, turning you into a flying fortress that is very hard to dodge.",
    Bebop_Ivy:
      "Bebop can stick time bombs to Ivy, and she can fly into enemies to detonate them safely or use stone form to soak the counterattack.",
    Ivy_Bebop:
      "Bebop can stick bombs to you. Fly over enemies or drop in stone form (Gargoyle) to detonate them in the middle of the enemy team.",
    Abrams_Kelvin:
      "Kelvin provides the constant area slow and healing Abrams needs to walk in and melee without fear. An unstoppable siege duo.",
    Haze_Dynamo:
      "Dynamo's Singularity locks enemies in place so Haze can delete them in seconds with close-range Bullet Dance.",
    Calico_Ivy:
      "Calico brings Spirit burst and Ivy brings aerial mobility. Coordinate flank engages: Ivy can reposition or stone-form while Calico cleans up the isolated target.",
    Ivy_Calico:
      "Bring Calico to good engage angles. Use gargoyle/flight to create chaos while Calico dumps Spirit combos on the enemy carry.",
    Billy_Paige:
      "Billy starts and soaks focus; Paige provides utility and control behind. Let Billy open and Paige follow up without overextending.",
    Paige_Billy:
      "Support Billy's engage with control and peels. Do not steal lane farm: your value is fighting together and turning initiates into objectives.",
    Holliday_TheDoorman:
      "Holliday scales as a carry while The Doorman protects the lane with utility. Prioritize safe early farm and take 2v2s only with a vision lead.",
    "The Doorman_Holliday":
      "Protect Holliday from ganks and hooks. Your job is to create space and deny enemy engages so Holliday can farm and win mid-late.",
    Mina_Dynamo:
      "Dynamo clumps; Mina executes. Coordinate ultimate/setup: when Dynamo locks a group, Mina enters to clean exposed squishies.",
    Dynamo_Mina:
      "Your Singularity or setup is Mina's trigger. Call cooldowns and do not start if Mina is far or missing kill tools.",
    Drifter_Warden:
      "Warden controls with prison and Drifter punishes whoever gets caught. Chain CC and do not fight in open spaces without vision.",
    Warden_Drifter:
      "Use prison/ultimates to pin targets and let Drifter finish. Avoid fighting split: your strength is control + follow-up.",
    Sinclair_Abrams:
      "Abrams starts and Sinclair holds the fight with utility. Perfect for forcing long lane trades and turning leads into Walkers.",
    Abrams_Sinclair:
      "Start when Sinclair can follow with peels or control. Do not charge alone: you need to fight together to maximize the duo's sustain.",
  },
};
