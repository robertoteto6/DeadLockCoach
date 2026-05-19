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
});
