/**
 * Utility functions for exporting data to CSV format
 */

export function exportToCSV(data, filename, headers) {
  if (!data || data.length === 0) {
    console.warn('No data to export');
    return;
  }

  const csvContent = convertToCSV(data, headers);
  downloadCSV(csvContent, filename);
}

function convertToCSV(data, headers) {
  const headerRow = headers ? headers : Object.keys(data[0]);
  const csvRows = [headerRow.join(',')];

  for (const row of data) {
    const values = headerRow.map(header => {
      const value = row[header];
      const escaped = ('' + (value ?? '')).replace(/"/g, '""');
      return `"${escaped}"`;
    });
    csvRows.push(values.join(','));
  }

  return csvRows.join('\n');
}

function downloadCSV(csvContent, filename) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  
  link.setAttribute('href', url);
  link.setAttribute('download', `${filename}.csv`);
  link.style.visibility = 'hidden';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  URL.revokeObjectURL(url);
}

export function exportHeroes(heroes, statsMap) {
  const data = Object.values(heroes).map(hero => {
    const stats = statsMap[hero.id];
    return {
      name: hero.name,
      id: hero.id,
      win_rate: stats ? ((stats.wins / stats.matches) * 100).toFixed(2) : 'N/A',
      matches: stats ? stats.matches : 'N/A',
      avg_kills: stats ? (stats.total_kills / stats.matches).toFixed(2) : 'N/A',
      avg_deaths: stats ? (stats.total_deaths / stats.matches).toFixed(2) : 'N/A',
      avg_assists: stats ? (stats.total_assists / stats.matches).toFixed(2) : 'N/A',
      kda: stats ? ((stats.total_kills + stats.total_assists) / Math.max(stats.total_deaths, 1)).toFixed(2) : 'N/A',
    };
  });

  const headers = ['name', 'id', 'win_rate', 'matches', 'avg_kills', 'avg_deaths', 'avg_assists', 'kda'];
  exportToCSV(data, 'deadlock_heroes_stats', headers);
}

export function exportHeroesJSON(heroes, statsMap) {
  const data = Object.values(heroes).map(hero => {
    const stats = statsMap[hero.id];
    return {
      name: hero.name,
      id: hero.id,
      win_rate: stats ? parseFloat(((stats.wins / stats.matches) * 100).toFixed(2)) : null,
      matches: stats ? stats.matches : null,
      avg_kills: stats ? parseFloat((stats.total_kills / stats.matches).toFixed(2)) : null,
      avg_deaths: stats ? parseFloat((stats.total_deaths / stats.matches).toFixed(2)) : null,
      avg_assists: stats ? parseFloat((stats.total_assists / stats.matches).toFixed(2)) : null,
      kda: stats ? parseFloat(((stats.total_kills + stats.total_assists) / Math.max(stats.total_deaths, 1)).toFixed(2)) : null,
      total_damage: stats ? stats.total_player_damage : null,
      total_last_hits: stats ? stats.total_last_hits : null,
    };
  });

  const jsonContent = JSON.stringify(data, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', 'deadlock_heroes_stats.json');
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

export function exportLeaderboard(leaderboard, region) {
  const data = leaderboard.map(entry => ({
    rank: leaderboard.indexOf(entry) + 1,
    name: entry.steam_name || entry.name || `Player #${entry.account_id}`,
    account_id: entry.account_id,
    mmr: entry.mmr || entry.rating || 'N/A',
    rank_tier: entry.rank_tier || 'N/A',
    win_rate: entry.matches > 0 ? ((entry.wins / entry.matches) * 100).toFixed(2) : 'N/A',
    matches: entry.matches || 'N/A',
    region: region,
  }));

  const headers = ['rank', 'name', 'account_id', 'mmr', 'rank_tier', 'win_rate', 'matches', 'region'];
  exportToCSV(data, `deadlock_leaderboard_${region}`, headers);
}

export function exportPlayerStats(playerStats, playerName) {
  if (!playerStats || playerStats.length === 0) return;

  const data = playerStats.map(stat => ({
    hero_id: stat.hero_id,
    matches: stat.matches,
    wins: stat.wins,
    win_rate: ((stat.wins / stat.matches) * 100).toFixed(2),
    avg_kills: (stat.total_kills / stat.matches).toFixed(2),
    avg_deaths: (stat.total_deaths / stat.matches).toFixed(2),
    avg_assists: (stat.total_assists / stat.matches).toFixed(2),
    kda: ((stat.total_kills + stat.total_assists) / Math.max(stat.total_deaths, 1)).toFixed(2),
  }));

  const headers = ['hero_id', 'matches', 'wins', 'win_rate', 'avg_kills', 'avg_deaths', 'avg_assists', 'kda'];
  const sanitizedName = playerName.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  exportToCSV(data, `deadlock_player_${sanitizedName}`, headers);
}
