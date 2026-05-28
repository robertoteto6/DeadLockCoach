const normalize = (value) => String(value ?? '').toLowerCase().trim();

/**
 * Fuzzy search implementation using Levenshtein distance.
 * Returns a score between 0 and 1, where 1 is an exact match.
 */
export function fuzzyMatch(query, target) {
  const q = normalize(query);
  const t = normalize(target);

  if (!q || !t) return 0;
  if (q === t) return 1;
  if (t.startsWith(q)) return 0.9;
  if (t.includes(q)) return 0.8;

  const distance = levenshteinDistance(q, t);
  const maxLen = Math.max(q.length, t.length) || 1;
  const similarity = 1 - distance / maxLen;

  return similarity > 0.5 ? similarity * 0.7 : 0;
}

function levenshteinDistance(a, b) {
  const aLen = a.length;
  const bLen = b.length;
  let prev = new Uint8Array(aLen + 1);
  let curr = new Uint8Array(aLen + 1);

  for (let col = 0; col <= aLen; col++) prev[col] = col;

  for (let row = 1; row <= bLen; row++) {
    curr[0] = row;
    for (let col = 1; col <= aLen; col++) {
      const cost = b[row - 1] === a[col - 1] ? 0 : 1;
      curr[col] = Math.min(
        prev[col - 1] + cost,
        curr[col - 1] + 1,
        prev[col] + 1,
      );
    }
    [prev, curr] = [curr, prev];
  }

  return prev[aLen];
}

/**
 * Search with fuzzy matching and return sorted results with scores.
 */
export function fuzzySearch(query, items, getKey = (item) => item.name || item) {
  const q = normalize(query);
  if (!q) return [];

  return (Array.isArray(items) ? items : [])
    .map((item) => {
      const key = getKey(item);
      const score = fuzzyMatch(q, key);
      return { item, score, key };
    })
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((result) => ({ ...result.item, _matchScore: result.score }));
}

export function escapeHtml(str) {
  const value = String(str ?? '');
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Highlight matched parts in text — returns an array of React-safe fragments.
 */
export function highlightMatch(query, text) {
  const safeText = String(text ?? '');
  const q = normalize(query);

  if (!q || !safeText) return [{ text: escapeHtml(safeText), highlight: false }];

  const t = safeText.toLowerCase();
  const index = t.indexOf(q);

  if (index === -1) return [{ text: escapeHtml(safeText), highlight: false }];

  const before = safeText.slice(0, index);
  const match = safeText.slice(index, index + q.length);
  const after = safeText.slice(index + q.length);

  return [
    { text: escapeHtml(before), highlight: false },
    { text: escapeHtml(match), highlight: true },
    { text: escapeHtml(after), highlight: false },
  ].filter((fragment) => fragment.text);
}
