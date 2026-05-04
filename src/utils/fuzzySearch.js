/**
 * Fuzzy search implementation using Levenshtein distance
 * Returns a score between 0 and 1, where 1 is exact match
 */
export function fuzzyMatch(query, target) {
  if (!query || !target) return 0;
  
  const q = query.toLowerCase();
  const t = target.toLowerCase();
  
  // Exact match
  if (q === t) return 1;
  
  // Starts with query
  if (t.startsWith(q)) return 0.9;
  
  // Contains query
  if (t.includes(q)) return 0.8;
  
  // Levenshtein distance for fuzzy matching
  const distance = levenshteinDistance(q, t);
  const maxLen = Math.max(q.length, t.length);
  const similarity = 1 - (distance / maxLen);
  
  // Only return if similarity is high enough
  return similarity > 0.5 ? similarity * 0.7 : 0;
}

/**
 * Calculate Levenshtein distance between two strings
 */
function levenshteinDistance(a, b) {
  const matrix = [];
  
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[b.length][a.length];
}

/**
 * Search with fuzzy matching and return sorted results with scores
 */
export function fuzzySearch(query, items, getKey = (item) => item.name || item) {
  if (!query.trim()) return [];
  
  const q = query.toLowerCase().trim();
  const results = items.map(item => {
    const key = getKey(item);
    const score = fuzzyMatch(q, key);
    return { item, score, key };
  });
  
  // Filter out low scores and sort by score descending
  return results
    .filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map(r => ({ ...r.item, _matchScore: r.score }));
}

/**
 * Escape HTML special characters to prevent XSS
 */
function escapeHtml(str) {
  if (!str) return str;
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Highlight matched parts in text — returns an array of React-safe fragments
 * Use with: {highlightMatch(query, text).map((f, i) => f.highlight ? <mark key={i}>{f.text}</mark> : <span key={i}>{f.text}</span>)}
 */
export function highlightMatch(query, text) {
  if (!query || !text) return [{ text: escapeHtml(text), highlight: false }];

  const q = query.toLowerCase();
  const t = text.toLowerCase();
  const index = t.indexOf(q);

  if (index === -1) return [{ text: escapeHtml(text), highlight: false }];

  const before = text.slice(0, index);
  const match = text.slice(index, index + q.length);
  const after = text.slice(index + q.length);

  return [
    { text: escapeHtml(before), highlight: false },
    { text: escapeHtml(match), highlight: true },
    { text: escapeHtml(after), highlight: false },
  ].filter(f => f.text);
}
