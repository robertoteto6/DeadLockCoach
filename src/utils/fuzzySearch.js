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

/**
 * Calculate Levenshtein distance between two strings.
 */
function levenshteinDistance(a, b) {
  const rows = b.length + 1;
  const cols = a.length + 1;
  const matrix = Array.from({ length: rows }, (_, row) => [row]);

  for (let col = 0; col < cols; col += 1) {
    matrix[0][col] = col;
  }

  for (let row = 1; row < rows; row += 1) {
    for (let col = 1; col < cols; col += 1) {
      if (b.charAt(row - 1) === a.charAt(col - 1)) {
        matrix[row][col] = matrix[row - 1][col - 1];
      } else {
        matrix[row][col] = Math.min(
          matrix[row - 1][col - 1] + 1,
          matrix[row][col - 1] + 1,
          matrix[row - 1][col] + 1,
        );
      }
    }
  }

  return matrix[b.length][a.length];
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

/**
 * Escape HTML special characters to prevent XSS.
 */
function escapeHtml(str) {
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
