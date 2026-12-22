// Kart parts. Every part trades something away, so no build is best at everything.
const Parts = (() => {
  const LIST = {
    body: [['classic', 'Classic', 'Balanced all round.', {}],
      ['brick', 'Bulldozer', 'Heavy. Bumps barely move you and you shove everyone else. Slow to turn.', { top: 1.03, acc: .9, turn: .92, mass: 1.6 }],
      ['zippy', 'Zipper', 'Light and quick off the line, but easy to knock around.', { acc: 1.15, turn: 1.08, top: .97, mass: .7 }],
      ['glider', 'Glider', 'Wings carry you further on jumps, and you can steer in the air.', { grav: .84, air: 2.2, mass: .9, top: .99 }]],
    wheels: [['street', 'Street', 'Balanced all round.', {}],
      ['grippy', 'Grippers', 'Sharper turns and more grip. Drift boosts charge slower.', { turn: 1.12, grip: 1.15, drift: .85 }],
      ['slick', 'Slicks', 'Drift boosts charge much faster, but less grip when steering.', { drift: 1.32, turn: .93, top: 1.01 }],
      ['big', 'Monster', 'Spin-outs from paint and fans last half as long. A bit heavier.', { spin: .5, mass: 1.2, acc: .95 }]],
    engine: [['stock', 'Stock', 'Balanced all round.', {}],
      ['turbo', 'Turbo V8', 'Highest top speed, slow to get going.', { top: 1.07, acc: .84 }],
      ['electric', 'Electric', 'Instant pickup, slightly lower top speed.', { acc: 1.28, top: .96 }],
      ['rocket', 'Rocket', 'Every boost lasts longer and pushes harder.', { boost: 1.35, kick: 1.06, top: .98, acc: .96 }]],
    extra: [['spoiler', 'Spoiler', 'Blowers, fans and bumps push you around half as much.', { steady: .5 }],
      ['magnet', 'Magnet', 'Grabs item boxes from twice as far away.', { magnet: 2 }],
      ['chute', 'Parachute', 'After a fall, the drone brings you back twice as fast.', { drone: .5 }],
      ['charm', 'Lucky Charm', '1 in 3 chance to keep your item after using it.', { keep: .33 }]] };
  const KINDS = Object.keys(LIST), NAMES = { body: 'Body', wheels: 'Wheels', engine: 'Engine', extra: 'Extra' };
  const BASE = { top: 1, acc: 1, turn: 1, grip: 1, drift: 1, boost: 1, kick: 1, mass: 1, grav: 1, air: 1, spin: 1, steady: 1, magnet: 1, drone: 1, keep: 0 };
  const find = (k, id) => LIST[k].find(p => p[0] === id) || LIST[k][0];
  const clean = b => { const o = {}; for (const k of KINDS) o[k] = find(k, b && b[k])[0]; return o; };
  function stats(b) { b = clean(b); const s = { ...BASE }; for (const k of KINDS) for (const [n, v] of Object.entries(find(k, b[k])[3])) s[n] = n === 'keep' ? v : s[n] * v; return s; }
  const random = () => { const o = {}; for (const k of KINDS) o[k] = LIST[k][Math.floor(Math.random() * 4)][0]; return o; };
  // Bars out of 10, for the garage
  const bars = s => [['Speed', 5 + (s.top - 1) * 55], ['Acceleration', 5 + (s.acc - 1) * 13], ['Handling', 5 + (s.turn * s.grip - 1) * 18], ['Drift', 5 + (s.drift - 1) * 9], ['Weight', 5 + (s.mass - 1) * 5]].map(([n, v]) => [n, Math.max(1, Math.min(10, v))]);
  return { LIST, KINDS, NAMES, find, clean, stats, random, bars, label: b => KINDS.map(k => find(k, clean(b)[k])[1]).join(' · ') };
})();
