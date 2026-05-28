import { downloadBlob, downloadJSON } from "./shared";

export function exportItems(items, statsMap) {
  if (!items || !statsMap) return;

  const headers = ['ID', 'Nombre', 'Categoría', 'Coste', 'Win Rate', 'Partidas', 'Wins'];
  const rows = Object.values(items).map(item => {
    const stats = statsMap[item.id];
    const wr = stats ? ((stats.wins / stats.matches) * 100).toFixed(2) : 'N/A';
    const category = item.item_slot_type === 0 ? 'Weapon' : item.item_slot_type === 1 ? 'Vitality' : 'Spirit';
    
    return [
      item.id,
      item.name,
      category,
      item.cost || 'N/A',
      `${wr}%`,
      stats?.matches || 'N/A',
      stats?.wins || 'N/A'
    ];
  });

  const csvContent = [headers, ...rows]
    .map(row => row.map(cell => `"${cell}"`).join(','))
    .join('\n');

  downloadBlob(csvContent, `deadlock-items-${new Date().toISOString().split('T')[0]}.csv`);
}

export function exportItemsJSON(items, statsMap) {
  if (!items || !statsMap) return;

  const data = Object.values(items).map(item => {
    const stats = statsMap[item.id];
    return {
      id: item.id,
      name: item.name,
      category: item.item_slot_type === 0 ? 'Weapon' : item.item_slot_type === 1 ? 'Vitality' : 'Spirit',
      cost: item.cost || null,
      stats: stats ? {
        winRate: ((stats.wins / stats.matches) * 100).toFixed(2),
        matches: stats.matches,
        wins: stats.wins
      } : null
    };
  });

  downloadJSON(data, `deadlock-items-${new Date().toISOString().split('T')[0]}.json`);
}
