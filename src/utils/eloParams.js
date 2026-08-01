export function getEloParams(eloFilter) {
  if (eloFilter === "high") return { min_average_badge: 81 };
  if (eloFilter === "medium") return { min_average_badge: 51, max_average_badge: 80 };
  if (eloFilter === "low") return { max_average_badge: 50 };
  return {};
}
