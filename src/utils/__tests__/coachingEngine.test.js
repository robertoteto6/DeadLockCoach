import { describe, it, expect } from 'vitest';
import {
  getHeroRole,
  getHeroRoleLabel,
  analyzeWinRate,
  generateCounterTips,
  generateItemTips,
  getGeneralTips,
  analyzeTeamComposition,
  getPhaseCounterTips,
  analyzeBestAbilityOrder,
  getLaneMatchupTips,
  getDuoSynergyTips,
} from '../coachingEngine';

describe('getHeroRole', () => {
  it('should return correct roles for known heroes', () => {
    expect(getHeroRole('Haze')).toBe('carries');
    expect(getHeroRole('Abrams')).toBe('tanks');
    expect(getHeroRole('Ivy')).toBe('supports');
    expect(getHeroRole('Lash')).toBe('assassins');
  });

  it('should classify newer roster heroes', () => {
    expect(getHeroRole('Calico')).toBe('assassins');
    expect(getHeroRole('Mina')).toBe('assassins');
    expect(getHeroRole('Holliday')).toBe('carries');
    expect(getHeroRole('Billy')).toBe('tanks');
    expect(getHeroRole('The Doorman')).toBe('supports');
    expect(getHeroRole('Paige')).toBe('supports');
    expect(getHeroRole('Sinclair')).toBe('supports');
  });

  it('should return unknown for unrecognized heroes', () => {
    expect(getHeroRole('Batman')).toBe('unknown');
  });

  it('matches hero names case-insensitively and ignores extra spaces', () => {
    expect(getHeroRole('haze')).toBe('carries');
    expect(getHeroRole('  LASH  ')).toBe('assassins');
    expect(getHeroRole('mo & krill')).toBe('tanks');
  });
});

describe('getHeroRoleLabel', () => {
  it('maps role keys and hero names to Spanish labels', () => {
    expect(getHeroRoleLabel('carries')).toBe('Carry');
    expect(getHeroRoleLabel('tanks')).toBe('Tanque');
    expect(getHeroRoleLabel('supports')).toBe('Soporte');
    expect(getHeroRoleLabel('assassins')).toBe('Asesino');
    expect(getHeroRoleLabel('Haze')).toBe('Carry');
    expect(getHeroRoleLabel('Lash')).toBe('Asesino');
    expect(getHeroRoleLabel(null)).toBe('Flexible');
  });
});

describe('analyzeWinRate', () => {
  it('should tier win rates correctly', () => {
    expect(analyzeWinRate(56).tier).toBe('S');
    expect(analyzeWinRate(53).tier).toBe('A');
    expect(analyzeWinRate(51).tier).toBe('B');
    expect(analyzeWinRate(49).tier).toBe('C');
    expect(analyzeWinRate(45).tier).toBe('D');
  });
});

describe('generateCounterTips', () => {
  it('should return correct danger and advantage tips', () => {
    const counterData = [
      { enemy_hero_id: 2, wins: 10, matches: 100 }, // 10% wr against - hard counter
      { enemy_hero_id: 4, wins: 20, matches: 100 }, // 20% wr against - hard counter
      { enemy_hero_id: 5, wins: 30, matches: 100 }, // 30% wr against - hard counter
      { enemy_hero_id: 6, wins: 70, matches: 100 }, // 70% wr against - easy matchup
      { enemy_hero_id: 7, wins: 80, matches: 100 }, // 80% wr against - easy matchup
      { enemy_hero_id: 3, wins: 90, matches: 100 }, // 90% wr against - easy matchup
    ];
    const heroMap = {
      2: { name: 'Bebop' },
      3: { name: 'Dynamo' },
      4: { name: 'Ivy' },
      5: { name: 'Lash' },
      6: { name: 'Seven' },
      7: { name: 'Abrams' },
    };

    const tips = generateCounterTips('Haze', counterData, heroMap);
    expect(tips.length).toBeGreaterThanOrEqual(2);
    expect(tips[0].type).toBe('danger');
    expect(tips[0].text).toContain('Bebop');
    const advantageTip = tips.find(t => t.type === 'advantage');
    expect(advantageTip).toBeDefined();
    expect(advantageTip.text).toContain('Dynamo');
  });
});

describe('generateItemTips', () => {
  it('should recommend items based on high win rate and matches threshold', () => {
    const itemStats = [
      { item_id: 'item_1', wins: 60, matches: 100 },
      { item_id: 'item_2', wins: 30, matches: 50 }, // below 100 matches
    ];
    const tips = generateItemTips('Haze', itemStats);
    expect(tips.length).toBeGreaterThan(0);
    expect(tips[0].text).toContain('tabla de ítems');
  });
});

describe('getGeneralTips', () => {
  it('should return an array of general tips in Spanish', () => {
    const tips = getGeneralTips();
    expect(tips).toBeInstanceOf(Array);
    expect(tips.length).toBeGreaterThan(0);
    expect(tips[0].title).toBeDefined();
  });
});

describe('analyzeTeamComposition', () => {
  it('should detect composition imbalances correctly', () => {
    const players = [
      { hero_id: 1, team: 'amber' }, // Haze (carry)
      { hero_id: 2, team: 'amber' }, // Wraith (carry)
      { hero_id: 3, team: 'amber' }, // Grey Talon (carry)
      { hero_id: 4, team: 'sapphire' }, // Abrams (tank)
      { hero_id: 5, team: 'sapphire' }, // Mo & Krill (tank)
      { hero_id: 6, team: 'sapphire' }, // Dynamo (support, but classified as tank in HEROROLES actually?) Wait! Let's check HERO_ROLES: Mo & Krill, Dynamo, Kelvin, Viscous, Warden are tanks. Yes, Dynamo is tank!
    ];
    const heroMap = {
      1: { name: 'Haze' },
      2: { name: 'Wraith' },
      3: { name: 'Grey Talon' },
      4: { name: 'Abrams' },
      5: { name: 'Mo & Krill' },
      6: { name: 'Dynamo' },
    };

    const result = analyzeTeamComposition(players, heroMap, 'amber');
    expect(result.insights).toBeInstanceOf(Array);
    expect(result.insights.some((ins) => ins.code === "tanks" && ins.text.includes("penetraci"))).toBe(true);
  });

  it('counts numeric live-api teams (0 amber, 1 sapphire)', () => {
    const players = [
      { hero_id: 1, team: 0 },
      { hero_id: 2, team: "0" },
      { hero_id: 3, team: 1 },
      { hero_id: 4, team: "1" },
    ];
    const heroMap = {
      1: { name: "Haze" },
      2: { name: "Wraith" },
      3: { name: "Abrams" },
      4: { name: "Dynamo" },
    };

    const result = analyzeTeamComposition(players, heroMap, "amber");
    expect(result.teamRoles.amber.carries).toBe(2);
    expect(result.teamRoles.sapphire.tanks).toBe(2);
    expect(result.insights.length).toBeGreaterThan(0);
  });
});

describe('getPhaseCounterTips', () => {
  it('should yield correct early and late phase advice', () => {
    const tips = getPhaseCounterTips('Haze', ['Lash'], 'early');
    expect(tips).toHaveLength(1);
    expect(tips[0].type).toBe('danger');
    expect(tips[0].text).toContain('Lash');
  });

  it('gives mid-game advice against tanks and supports', () => {
    const tips = getPhaseCounterTips('Haze', ['Abrams', 'Ivy'], 'mid');
    const text = tips.map((tip) => tip.text).join(' ');
    expect(text).toContain('Abrams');
    expect(text).toContain('Ivy');
  });
});

describe('analyzeBestAbilityOrder', () => {
  it('should select order with highest win rate', () => {
    const abilityData = [
      { abilities: ['1', '2', '3'], wins: 40, matches: 60 }, // 66.7% WR
      { abilities: ['3', '2', '1'], wins: 10, matches: 50 }, // 20% WR
    ];
    const result = analyzeBestAbilityOrder(abilityData);
    expect(result).not.toBeNull();
    expect(result.order).toEqual(['1', '2', '3']);
    expect(result.winRate).toBe('66.7');
  });
});

describe('getLaneMatchupTips', () => {
  it('should return specific tips for Abrams vs Haze', () => {
    const tip = getLaneMatchupTips('Abrams', 'Haze');
    expect(tip).toContain('regeneración');
    expect(tip).toContain('Parry');
  });

  it('should support robust input sanitization and normalize space/casing', () => {
    const tip1 = getLaneMatchupTips('  abrams  ', '  HAZE ');
    expect(tip1).toContain('regeneración');
    
    const tip2 = getLaneMatchupTips('lady_geist', 'infernus');
    expect(tip2).toContain('drenar la vida');
  });

  it('should match Grey Talon keys regardless of spacing', () => {
    const tip = getLaneMatchupTips('Wraith', 'Grey Talon');
    expect(tip).toContain('teletransporte');
    expect(tip).toContain('Grey Talon');
  });

  it('should return tips for newer roster heroes', () => {
    expect(getLaneMatchupTips('Calico', 'Haze')).toContain('Spirit');
    expect(getLaneMatchupTips('Mina', 'Abrams')).toContain('Mina');
    expect(getLaneMatchupTips('Billy', 'Haze')).toContain('anti-heal');
    expect(getLaneMatchupTips('Haze', 'Billy')).toContain('frontline');
    expect(getLaneMatchupTips('Holliday', 'Lash')).toContain('verticalidad');
  });

  it('should return new specific meta matchups like Lady Geist vs Infernus', () => {
    const tip = getLaneMatchupTips('Lady Geist', 'Infernus');
    expect(tip).toContain('drenar la vida');
    expect(tip).toContain('Conflagración');
  });

  it('should fallback to role-based warnings when specific matchup is missing', () => {
    const tip = getLaneMatchupTips('Haze', 'Lash'); // Haze (carry) vs Lash (assassin)
    expect(tip).toContain('Asesino');
    expect(tip).toContain('burst');
  });

  it('should return generic early tip if heroes are not provided', () => {
    const tip = getLaneMatchupTips(null, null);
    expect(tip).toContain('troopers');
  });
});

describe('getDuoSynergyTips', () => {
  it('should return specific combo tips for known duos', () => {
    const tip = getDuoSynergyTips('Seven', 'Dynamo');
    expect(tip).toContain('Singularidad');
    expect(tip).toContain('Tormenta Eléctrica');
  });

  it('should return specific combo tips for newer roster duos', () => {
    const tip = getDuoSynergyTips('Mina', 'Dynamo');
    expect(tip).toContain('Mina');
    expect(tip).toContain('Dynamo');
  });

  it('should return specific combo tips for Kelvin + Warden', () => {
    const tip = getDuoSynergyTips('Kelvin', 'Warden');
    expect(tip).toContain('ralentiza');
    expect(tip).toContain('Prisión');
  });

  it('should return specific combo tips for Ivy + Seven', () => {
    const tip = getDuoSynergyTips('Ivy', 'Seven');
    expect(tip).toContain('bombardeo aéreo');
    expect(tip).toContain('volar');
  });

  it('should return specific combo tips for Bebop + Ivy', () => {
    const tip = getDuoSynergyTips('Bebop', 'Ivy');
    expect(tip).toContain('bombas');
    expect(tip).toContain('explotar');
  });

  it('should return role-based fallback for carry + support', () => {
    const tip = getDuoSynergyTips('Haze', 'Ivy');
    expect(tip).toContain('Carry y Soporte');
    expect(tip).toContain('protegerte');
  });

  it('should return role-based fallback for tank + carry', () => {
    const tip = getDuoSynergyTips('Abrams', 'Haze');
    expect(tip).toContain('Vanguardia y Daño');
    expect(tip).toContain('iniciar');
  });

  it('should return role-based fallback for tank + support', () => {
    const tip = getDuoSynergyTips('Abrams', 'Ivy');
    expect(tip).toContain('alta resistencia');
    expect(tip).toContain('sustain');
  });

  it('should return role-based fallback for assassin + assassin', () => {
    const tip = getDuoSynergyTips('Lash', 'Pocket');
    expect(tip).toContain('doble asesino');
    expect(tip).toContain('burstear');
  });

  it('should return generic fallback for unknown combo', () => {
    const tip = getDuoSynergyTips('UnknownHero', 'AnotherHero');
    expect(tip).toContain('Coordinad');
    expect(tip).toContain('control');
  });

  it('should return helpful message when heroes not provided', () => {
    const tip = getDuoSynergyTips(null, null);
    expect(tip).toContain('compañero de equipo');
    expect(tip).toContain('compañero de línea');
  });
});
