/** Returns declared passive HP-per-character-level bonuses from owned abilities. */
export function passiveHpPerLevel(items = []) {
  return (items || []).reduce((sum, item) => {
    if (!['race', 'feature', 'feat', 'background', 'class', 'subclass'].includes(item?.type)) return sum;
    const data = item.system || item.data || {};
    const value = Number(data.bonuses?.hpPerLevel);
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
}
