// The list of cities. Each city-*.js file adds itself: its road and roofs (def), and the function that builds its scenery.
// line: road corners [x, z, radius]. roofs run in race order; "next" is how you leave each one (gap = jump).
const Maps = (() => {
  const list = [], builders = {};
  return { list, builders, ids: ['tokyo', 'hongkong', 'london', 'sanfran', 'newyork'], add(def, build) { list.push(def); builders[def.id] = build; }, get: id => list.find(m => m.id === id) || list[0], ok: id => list.some(m => m.id === id) };
})();
