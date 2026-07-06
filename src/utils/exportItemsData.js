import { downloadBlob, downloadJSON } from "./shared";

const quoteCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
const getWinRate = (stats) =>
  stats && Number(stats.matches) > 0
    ? ((Number(stats.wins || 0) / Number(stats.matches)) * 100).toFixed(2)
    : null;

export function exportItems(items, statsMap) {
  if (!items || !statsMap) return;

  const headers = ["ID", "Nombre", "Categoría", "Coste", "Win Rate", "Partidas", "Wins"];
  const rows = Object.values(items).map((item) => {
    const stats = statsMap[item.id];
    const wr = getWinRate(stats);
    const wrText = wr !== null ? `${wr}%` : "N/A";
    const category =
      item.item_slot_type === 0 ? "Arma" : item.item_slot_type === 1 ? "Vitalidad" : "Espíritu";

    return [
      item.id,
      item.name,
      category,
      item.cost || "N/A",
      wrText,
      stats?.matches || "N/A",
      stats?.wins || "N/A",
    ];
  });

  const csvContent = [headers, ...rows].map((row) => row.map(quoteCsv).join(",")).join("\n");

  downloadBlob(csvContent, `deadlock-items-${new Date().toISOString().split("T")[0]}.csv`);
}

export function exportItemsJSON(items, statsMap) {
  if (!items || !statsMap) return;

  const data = Object.values(items).map((item) => {
    const stats = statsMap[item.id];
    return {
      id: item.id,
      name: item.name,
      category:
        item.item_slot_type === 0 ? "Arma" : item.item_slot_type === 1 ? "Vitalidad" : "Espíritu",
      cost: item.cost || null,
      stats: stats
        ? {
            winRate: getWinRate(stats),
            matches: stats.matches,
            wins: stats.wins,
          }
        : null,
    };
  });

  downloadJSON(data, `deadlock-items-${new Date().toISOString().split("T")[0]}.json`);
}
