const SIZES = ['tiny', 'sm', 'med', 'lg', 'huge', 'garg'];

function grantsPowerfulBuild(raceData) {
  // Powerful Build belongs to the species. Stone's Endurance is the ancestry option.
  return raceData?.identifier === 'goliath';
}

export function effectiveCarryingSize(raceData) {
  const size = raceData?.size || 'med';
  const index = SIZES.indexOf(size);
  if (index < 0 || !grantsPowerfulBuild(raceData)) return size;
  return SIZES[Math.min(index + 1, SIZES.length - 1)];
}

export function hasPowerfulBuild(items = []) {
  return items.some((item) => item.type === 'race' && grantsPowerfulBuild(item.system || item.data));
}
