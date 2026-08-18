import { describe, it, expect } from 'vitest';
import { predictWinChance } from '../predictWinChance';

describe('predictWinChance', () => {
  const heroMap = {
    1: { id: 1, name: 'Haze', win_rate: 55, role: 'damage' },
    2: { id: 2, name: 'Abrams', win_rate: 52, role: 'tank' },
    3: { id: 3, name: 'Ivy', win_rate: 48, role: 'support' },
    4: { id: 4, name: 'Seven', win_rate: 51, role: 'support' },
    5: { id: 5, name: 'Bebop', win_rate: 47, role: 'support' },
    6: { id: 6, name: 'Lash', win_rate: 49, role: 'damage' },
  };

  const counterStats = [
    { hero_id: 1, enemy_hero_id: 2, wins: 45, matches: 100 }, // Haze vs Abrams: 45% (Abrams favored)
  ];

  it('should return default state if arguments are missing', () => {
    const result = predictWinChance(null, null, null);
    expect(result.winChance).toBe(50);
    expect(result.confidence).toBe('low');
    expect(result.factors).toEqual([]);
  });

  it('should compute win chance and details properly', () => {
    const matchData = {
      playerTeam: 'amber',
      players: [
        { hero_id: 1, team: 'amber' }, // Haze (Amber team, 55% WR)
        { hero_id: 3, team: 'amber' }, // Ivy (Amber team, 48% WR)
        { hero_id: 2, team: 'sapphire' }, // Abrams (Sapphire team, 52% WR)
        { hero_id: 5, team: 'sapphire' }, // Bebop (Sapphire team, 47% WR)
      ],
    };

    const result = predictWinChance(matchData, heroMap, counterStats);

    expect(result.winChance).toBeDefined();
    expect(result.confidence).toBeDefined();
    expect(result.isFavored).toBeDefined();
    expect(result.enemyWinChance).toBe(100 - result.winChance);
    expect(result.details).toBeDefined();
    expect(result.details.winRateFactor).toBeGreaterThanOrEqual(0);
    expect(result.details.compositionFactor).toBeGreaterThanOrEqual(0);
    expect(result.details.counterFactor).toBeGreaterThanOrEqual(0);
    expect(result.details.balanceFactor).toBeGreaterThanOrEqual(0);
  });

  it('should use heroStats lookup when hero objects lack win_rate (production path)', () => {
    // Simulate production: hero objects from API lack win_rate, data comes from heroStats
    const prodHeroMap = {
      1: { id: 1, name: 'Haze', role: 'damage' },
      2: { id: 2, name: 'Abrams', role: 'tank' },
      3: { id: 3, name: 'Ivy', role: 'support' },
      4: { id: 4, name: 'Seven', role: 'support' },
    };

    const heroStats = [
      { hero_id: 1, wins: 550, matches: 1000 }, // 55%
      { hero_id: 2, wins: 520, matches: 1000 }, // 52%
      { hero_id: 3, wins: 480, matches: 1000 }, // 48%
      { hero_id: 4, wins: 510, matches: 1000 }, // 51%
    ];

    const matchData = {
      playerTeam: 'amber',
      players: [
        { hero_id: 1, team: 'amber' },
        { hero_id: 3, team: 'amber' },
        { hero_id: 2, team: 'sapphire' },
        { hero_id: 4, team: 'sapphire' },
      ],
    };

    const result = predictWinChance(matchData, prodHeroMap, counterStats, heroStats);

    expect(result.winChance).toBeDefined();
    expect(result.confidence).toBeDefined();
    expect(result.details.winRateFactor).toBeDefined();
    // With Haze (55%) and Ivy (48%) vs Abrams (52%) and Seven (51%),
    // Amber avg = 51.5, Sapphire avg = 51.5, so win rate factor should be near 50
    expect(result.details.winRateFactor).toBeGreaterThanOrEqual(45);
    expect(result.details.winRateFactor).toBeLessThanOrEqual(55);
  });

  it("uses startTime for phase instead of a stale duration snapshot", () => {
    const now = Math.floor(Date.now() / 1000);
    const matchData = {
      playerTeam: "amber",
      startTime: now - 1000,
      duration: 20,
      players: [
        { hero_id: 1, team: "amber" },
        { hero_id: 2, team: "sapphire" },
      ],
    };

    const result = predictWinChance(matchData, heroMap, counterStats);
    expect(result.phase).toBe("late");
  });

  it('should not crash when no win rate data is available', () => {
    const noWinRateHeroMap = {
      1: { id: 1, name: 'Haze', role: 'damage' },
      2: { id: 2, name: 'Abrams', role: 'tank' },
    };

    const matchData = {
      playerTeam: 'amber',
      players: [
        { hero_id: 1, team: 'amber' },
        { hero_id: 2, team: 'sapphire' },
      ],
    };

    const result = predictWinChance(matchData, noWinRateHeroMap, []);

    expect(result.winChance).toBeDefined();
    expect(result.confidence).toBe('low');
  });

  it('should compute counter factor correctly when counterStats entry is in reversed direction (enemy vs player)', () => {
    const testHeroMap = {
      1: { id: 1, name: 'Haze', win_rate: 50, role: 'damage' },
      2: { id: 2, name: 'Abrams', win_rate: 50, role: 'tank' },
    };

    const matchData = {
      playerTeam: 'amber',
      players: [
        { hero_id: 1, team: 'amber' }, // Haze
        { hero_id: 2, team: 'sapphire' }, // Abrams
      ],
    };

    // Case A: Direct direction (Haze vs Abrams, Haze has 40% win rate = disadvantaged)
    const counterStatsDirect = [
      { hero_id: 1, enemy_hero_id: 2, wins: 40, matches: 100 },
    ];
    const resultDirect = predictWinChance(matchData, testHeroMap, counterStatsDirect);

    // Case B: Reversed direction (Abrams vs Haze, Abrams has 60% win rate = Haze has 40% win rate)
    const counterStatsReversed = [
      { hero_id: 2, enemy_hero_id: 1, wins: 60, matches: 100 },
    ];
    const resultReversed = predictWinChance(matchData, testHeroMap, counterStatsReversed);

    // Both should yield the exact same disadvantaged win rate (winChance < 50)
    expect(resultDirect.details.counterFactor).toBeLessThan(50);
    expect(resultReversed.details.counterFactor).toBeLessThan(50);
    expect(resultDirect.details.counterFactor).toBe(resultReversed.details.counterFactor);
  });

  it('should shift win rates dynamically based on match clock duration', () => {
    const testHeroMap = {
      1: { id: 1, name: 'Haze', win_rate: 50, role: 'carries' }, // Haze is carry -> scales very well late (+25 late, -10 early)
      2: { id: 2, name: 'Ivy', win_rate: 50, role: 'supports' }, // Ivy is support -> strong early (+20 early, -5 late)
    };

    const earlyMatchData = {
      playerTeam: 'amber',
      duration: 120, // 2 minutes (Early Game)
      players: [
        { hero_id: 1, team: 'amber' }, // Haze (carry)
        { hero_id: 2, team: 'sapphire' }, // Ivy (support)
      ],
    };

    const lateMatchData = {
      playerTeam: 'amber',
      duration: 1200, // 20 minutes (Late Game)
      players: [
        { hero_id: 1, team: 'amber' }, // Haze (carry)
        { hero_id: 2, team: 'sapphire' }, // Ivy (support)
      ],
    };

    const earlyResult = predictWinChance(earlyMatchData, testHeroMap, []);
    const lateResult = predictWinChance(lateMatchData, testHeroMap, []);

    // Haze (carry) has dynamic power disadvantage in early game, but huge dynamic scaling advantage in late game!
    expect(earlyResult.details.scalingFactor).toBeLessThan(50); // support (Ivy) dominates early game
    expect(lateResult.details.scalingFactor).toBeGreaterThan(50); // carry (Haze) dominates late game
    expect(earlyResult.phase).toBe('early');
    expect(lateResult.phase).toBe('late');
  });

  it('should factor live momentum when kills/net worth are present', () => {
    const testHeroMap = {
      1: { id: 1, name: 'Haze', win_rate: 50 },
      2: { id: 2, name: 'Abrams', win_rate: 50 },
      3: { id: 3, name: 'Ivy', win_rate: 50 },
      4: { id: 4, name: 'Seven', win_rate: 50 },
    };

    const balanced = {
      playerTeam: 'amber',
      duration: 600,
      players: [
        { hero_id: 1, team: 'amber', kills: 0, deaths: 0, net_worth: 10000 },
        { hero_id: 3, team: 'amber', kills: 0, deaths: 0, net_worth: 10000 },
        { hero_id: 2, team: 'sapphire', kills: 0, deaths: 0, net_worth: 10000 },
        { hero_id: 4, team: 'sapphire', kills: 0, deaths: 0, net_worth: 10000 },
      ],
    };

    const stomping = {
      ...balanced,
      players: [
        { hero_id: 1, team: 'amber', kills: 20, deaths: 1, net_worth: 30000 },
        { hero_id: 3, team: 'amber', kills: 10, deaths: 2, net_worth: 25000 },
        { hero_id: 2, team: 'sapphire', kills: 1, deaths: 15, net_worth: 8000 },
        { hero_id: 4, team: 'sapphire', kills: 0, deaths: 12, net_worth: 7000 },
      ],
    };

    const even = predictWinChance(balanced, testHeroMap, []);
    const lead = predictWinChance(stomping, testHeroMap, []);
    expect(lead.details.momentumFactor).toBeGreaterThan(even.details.momentumFactor);
    expect(lead.winChance).toBeGreaterThan(even.winChance);
  });

  it('should keep factors relative to the player team for sapphire', () => {
    const testHeroMap = {
      1: { id: 1, name: 'Haze', win_rate: 60 },
      2: { id: 2, name: 'Abrams', win_rate: 40 },
    };

    const matchData = {
      playerTeam: 'sapphire',
      duration: 400,
      players: [
        { hero_id: 1, team: 'amber' },
        { hero_id: 2, team: 'sapphire' },
      ],
    };

    const result = predictWinChance(matchData, testHeroMap, []);
    // Sapphire has lower hero WR, so overall should not be strongly favored
    expect(result.details.winRateFactor).toBeLessThan(50);
  });
});
