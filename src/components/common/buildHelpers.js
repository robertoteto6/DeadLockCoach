const addItemId = (ids, seen, value) => {
  if (value === null || value === undefined || value === "") return;
  const key = String(value);
  if (seen.has(key)) return;
  seen.add(key);
  ids.push(value);
};

export function getBuildItemIds(build) {
  const ids = [];
  const seen = new Set();
  const heroBuild = build?.hero_build;

  const slots = Array.isArray(heroBuild?.slots) ? heroBuild.slots : [];
  slots.forEach((slot) => {
    addItemId(ids, seen, slot?.item_id ?? slot?.ability_id);
    if (Array.isArray(slot?.items)) {
      slot.items.forEach((item) => {
        addItemId(ids, seen, item?.item_id ?? item?.ability_id ?? item);
      });
    }
  });

  const categories = Array.isArray(heroBuild?.details?.mod_categories)
    ? heroBuild.details.mod_categories
    : [];
  categories.forEach((category) => {
    if (!Array.isArray(category?.mods)) return;
    category.mods.forEach((mod) => {
      addItemId(ids, seen, mod?.ability_id ?? mod?.item_id);
    });
  });

  return ids;
}

export function getBuildItems(build, itemMap, limit = Number.POSITIVE_INFINITY) {
  return getBuildItemIds(build)
    .map((id) => itemMap?.[id])
    .filter(Boolean)
    .slice(0, limit);
}
