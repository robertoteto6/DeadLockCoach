import { asArray, downloadBlob, downloadJSON } from "./shared";

const safeRate = (wins, matches) => {
  const matchCount = Number(matches || 0);
  return matchCount > 0 ? (Number(wins || 0) / matchCount) * 100 : null;
};

const safeAverage = (value, matches) => {
  const matchCount = Number(matches || 0);
  return matchCount > 0 ? Number(value || 0) / matchCount : null;
};

const statValue = (stat, primary, fallback) => stat?.[primary] ?? stat?.[fallback] ?? 0;

const csvCell = (value) => {
  const stringValue = String(value ?? "");
  // Prefix with ' to prevent spreadsheet formula injection (=, +, -, @)
  const sanitized = /^[=+\-@]/.test(stringValue) ? `'${stringValue}` : stringValue;
  return `"${sanitized.replace(/"/g, '""')}"`;
};

function toHeroList(heroes) {
  return asArray(heroes).filter((hero) => hero && hero.id != null);
}

export function exportToCSV(data, filename, headers) {
  if (!data || data.length === 0) {
    console.warn("No hay datos para exportar");
    return;
  }

  const headerRow = headers ? headers : Object.keys(data[0]);
  const csvRows = [headerRow.map(csvCell).join(",")];

  for (const row of data) {
    const values = headerRow.map((header) => csvCell(row[header]));
    csvRows.push(values.join(","));
  }

  downloadBlob(csvRows.join("\n"), `${filename}.csv`);
}

export function exportHeroes(heroes, statsMap) {
  const data = toHeroList(heroes).map((hero) => {
    const stats = statsMap?.[hero.id];
    return {
      name: hero.name,
      id: hero.id,
      win_rate: safeRate(stats?.wins, stats?.matches)?.toFixed(2) ?? "N/A",
      matches: stats ? stats.matches : "N/A",
      avg_kills: safeAverage(stats?.total_kills, stats?.matches)?.toFixed(2) ?? "N/A",
      avg_deaths: safeAverage(stats?.total_deaths, stats?.matches)?.toFixed(2) ?? "N/A",
      avg_assists: safeAverage(stats?.total_assists, stats?.matches)?.toFixed(2) ?? "N/A",
      kda: stats
        ? (
            ((stats.total_kills || 0) + (stats.total_assists || 0)) /
            Math.max(stats.total_deaths || 0, 1)
          ).toFixed(2)
        : "N/A",
    };
  });

  const headers = [
    "name",
    "id",
    "win_rate",
    "matches",
    "avg_kills",
    "avg_deaths",
    "avg_assists",
    "kda",
  ];
  exportToCSV(data, "deadlock_heroes_stats", headers);
}

export function exportHeroesJSON(heroes, statsMap) {
  const data = toHeroList(heroes).map((hero) => {
    const stats = statsMap?.[hero.id];
    const winRate = safeRate(stats?.wins, stats?.matches);
    const avgKills = safeAverage(stats?.total_kills, stats?.matches);
    const avgDeaths = safeAverage(stats?.total_deaths, stats?.matches);
    const avgAssists = safeAverage(stats?.total_assists, stats?.matches);
    return {
      name: hero.name,
      id: hero.id,
      win_rate: winRate !== null ? parseFloat(winRate.toFixed(2)) : null,
      matches: stats ? stats.matches : null,
      avg_kills: avgKills !== null ? parseFloat(avgKills.toFixed(2)) : null,
      avg_deaths: avgDeaths !== null ? parseFloat(avgDeaths.toFixed(2)) : null,
      avg_assists: avgAssists !== null ? parseFloat(avgAssists.toFixed(2)) : null,
      kda: stats
        ? parseFloat(
            (
              ((stats.total_kills || 0) + (stats.total_assists || 0)) /
              Math.max(stats.total_deaths || 0, 1)
            ).toFixed(2)
          )
        : null,
      total_damage: stats ? stats.total_player_damage : null,
      total_last_hits: stats ? stats.total_last_hits : null,
    };
  });

  downloadJSON(data, "deadlock_heroes_stats.json");
}

export function exportLeaderboard(leaderboard, region) {
  const data = asArray(leaderboard).map((entry, index) => ({
    rank: index + 1,
    name: entry.steam_name || entry.name || `Jugador #${entry.account_id}`,
    account_id: entry.account_id,
    mmr: entry.mmr || entry.rating || "N/A",
    rank_tier: entry.rank_tier || "N/A",
    win_rate: entry.matches > 0 ? ((entry.wins / entry.matches) * 100).toFixed(2) : "N/A",
    matches: entry.matches || "N/A",
    region: region,
  }));

  const headers = [
    "rank",
    "name",
    "account_id",
    "mmr",
    "rank_tier",
    "win_rate",
    "matches",
    "region",
  ];
  exportToCSV(data, `deadlock_leaderboard_${region}`, headers);
}

export function exportPlayerStats(playerStats, playerName) {
  if (!playerStats || playerStats.length === 0) return;

  const data = playerStats.map((stat) => {
    const matches = stat.matches ?? stat.matches_played ?? 0;
    const kills = statValue(stat, "total_kills", "kills");
    const deaths = statValue(stat, "total_deaths", "deaths");
    const assists = statValue(stat, "total_assists", "assists");

    return {
      hero_id: stat.hero_id,
      matches,
      wins: stat.wins,
      win_rate: safeRate(stat.wins, matches)?.toFixed(2) ?? "N/A",
      avg_kills: safeAverage(kills, matches)?.toFixed(2) ?? "N/A",
      avg_deaths: safeAverage(deaths, matches)?.toFixed(2) ?? "N/A",
      avg_assists: safeAverage(assists, matches)?.toFixed(2) ?? "N/A",
      kda: (((kills || 0) + (assists || 0)) / Math.max(deaths || 0, 1)).toFixed(2),
    };
  });

  const headers = [
    "hero_id",
    "matches",
    "wins",
    "win_rate",
    "avg_kills",
    "avg_deaths",
    "avg_assists",
    "kda",
  ];
  const sanitizedName = String(playerName || "unknown")
    .replace(/[^a-z0-9]/gi, "_")
    .toLowerCase();
  exportToCSV(data, `deadlock_player_${sanitizedName}`, headers);
}
