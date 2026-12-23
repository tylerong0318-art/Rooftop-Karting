// The four cities. Each map says where its roofs, road, shortcut and moving hazard are, and how the city looks.
// line: road corners [x, z, radius]. roofs run in race order; "next" is how you leave each one (gap = jump).
const Maps = (() => {
  const sunset = {
    id: 'sunset', name: 'Sunset City', tag: 'Cranes and glass roofs', seed: 7,
    line: [[0, 0, 0], [0, 178, 22], [156, 178, 18], [156, 12, 18], [242, 12, 22], [242, -140, 22], [0, -140, 20]],
    roofs: [
      { box: [-16, 16, -45, 50], h: 29.5, next: 'gap', fence: 'ew', st: 'brick', theme: 'tar' },
      { box: [-22, 16, 61, 116], h: 28.5, next: 'bridge', fence: 'w', st: 'cream', theme: 'tile' },
      { box: [-24, 42, 140, 202], h: 32, next: 'gap', fence: 'nw', st: 'loft', theme: 'garden', inner: 'tile' },
      { box: [53, 110, 146, 204], h: 31, next: 'gap', fence: 'n', st: 'fins', theme: 'heli', deco: [72, 157] },
      { round: [156, 178, 34], h: 30, next: 'bridge', fence: 'ne', st: 'glass', theme: 'rings' },
      { box: [126, 168, 61, 114], h: 33, next: 'gap', fence: 'e', st: 'teal', theme: 'mall' },
      { box: [126, 194, -2, 50], h: 31, next: 'gap', fence: 'sw', st: 'sand', theme: 'court', deco: [158, 24] },
      { box: [205, 262, -22, 46], cut: 8, h: 29, next: 'bridge', fence: 'ne', st: 'pink', theme: 'pool', deco: [215, 33] },
      { box: [218, 258, -92, -43], h: 33, next: 'gap', fence: 'e', st: 'jade', theme: 'deck' },
      { box: [194, 256, -164, -103], h: 30.5, next: 'gap', fence: 'es', st: 'dark', theme: 'solar' },
      { box: [130, 183, -164, -116], h: 29, next: 'bridge', fence: 's', st: 'umber', theme: 'parking' },
      { box: [62, 109, -162, -114], h: 32, next: 'gap', fence: 'n', st: 'cream', theme: 'tile' },
      { box: [-24, 51, -166, -104], cut: 12, h: 30, next: 'bridge', fence: 'sw', st: 'brick', theme: 'garden' },
      { box: [-16, 18, -87, -56], h: 29.5, next: 'gap', fence: 'e', st: 'fins', theme: 'tar' }],
    boxes: [[0, 24], [0, 90], [76, 178], [176, 12], [242, -64], [152, -140], [22, -140]], glass: [156, 100],
    short: { A: [97, 153], B: [139, 108], from: [60, 178], exit: [147, 78], hw: 4.8, flare: 8.5, taper: 36, board: [70, 163, -1.37], skin: 'crane' },
    padLat: { 1: 5.6, 2: 5.6 },      // right lane boosts, left lane sets you up for the crane
    show: { s: 26, cam: 2.5, lift: 3 }, blimp: 'GO GO GO',
    look: { haze: '#f6a87c', sky: ['#f6a87c', '#f27870', '#8c5487', '#33366e'], sun: [-.62, .2, .76], disc: '#fff2c2', glow: '#ff8c33', streak: '#ffb88f', cloud: ['#b86b85', '#ffd4ad'], puff: ['#d48791', '#ffe0bf'], sink: '#edb09e', fog: [130, 620], hemi: ['#ffcfb8', '#7a5a80', 1.9], key: ['#ffc383', 3, [-.55, .62, .56]], lit: .45, pane: ['#f0a184', '#4a4068'], em: '#9a8a78' },
    styles: ['brick', 'umber', 'sand', 'glass', 'jade', 'cream', 'teal', 'pink', 'fins', 'loft', 'dark', 'mint', 'plum'],
    city: { once: ['clock', 'dome', 'frame', 'frame', 'radio', 'dome', 'wheel'], low: ['box', 'box', 'gable', 'L', 'oct', 'round', 'mans'], high: ['box', 'step', 'step', 'round', 'oct', 'slabs', 'pyr', 'twin', 'L', 'mans'], chance: [.68, .35, .2], near: [38, 62], far: [32, 105] }
  };

  const hongkong = {
    id: 'hongkong', name: 'Hong Kong', tag: 'Neon night, dancing dragon', seed: 88, legs: 1,
    line: [[0, 0, 0], [0, 120, 40], [95, 215, 30], [215, 215, 20], [215, 90, 18], [110, 90, 18], [110, -30, 30], [170, -90, 30], [170, -150, 18], [0, -150, 20]],
    roofs: [
      { leg: 0, a: -50, b: 44, l: 14, r: 14, h: 31, next: 'gap', fence: 'ew', st: 'hkblue', theme: 'market' },
      { turn: 0, a: 65, b: 34, w: 17, out: 17, h: 30, next: 'gap', fence: 'w', st: 'hkpink', theme: 'laundry' },
      { leg: 1, a: 45, b: 84, l: 17, r: 17, h: 29, next: 'bridge', fence: '', st: 'hkcream', theme: 'tar' },
      { turn: 1, a: 30.35, b: 34, w: 17, out: 17, h: 32, next: 'gap', fence: 'n', st: 'hkglass', theme: 'mall' },
      { leg: 2, a: 45, b: 142, l: 44, r: 18, h: 30, next: 'gap', fence: 'n', st: 'hkred', theme: 'temple' },
      { leg: 3, a: 55, b: 147, l: 42, r: 18, h: 28.5, next: 'bridge', fence: 'e', st: 'hkmint', theme: 'market' },
      { leg: 4, a: 68, b: 127, l: 18, r: 36, h: 32.5, next: 'gap', fence: 'n', st: 'hkblue', theme: 'pool', deco: [135, 62] },
      { leg: 5, a: 47, b: 83, l: 18, r: 18, h: 31, next: 'gap', fence: 'e', st: 'hkcream', theme: 'laundry' },
      { turn: 5, a: 27, b: 31, w: 17, out: 17, h: 29, next: 'bridge', fence: '', st: 'hkpink', theme: 'tar' },
      { poly: [[132.6, -76.7], [156.7, -52.6], [192, -88], [192, -172], [130, -172], [130, -79.3]], h: 30.5, next: 'gap', fence: 'es', st: 'hkglass', theme: 'heli', deco: [147, -112] },
      { leg: 8, a: 51, b: 100, l: 24, r: 34, h: 30, next: 'gap', fence: 's', st: 'hkmint', theme: 'market' },
      { leg: 8, a: 111, b: 192, l: 38, r: 20, h: 29, next: 'bridge', fence: 'sw', st: 'hkred', theme: 'garden' },
      { leg: 0, a: -90, b: -61, l: 14, r: 14, h: 32, next: 'gap', fence: 'e', st: 'hkblue', theme: 'tar' }],
    boxes: [[0, 22], [0, 75], [1, 62], [2, 88], [3, 85], [5, 60], [7, 18], [8, 78]], glass: [8, 122],
    short: { A: [111, -36], B: [84, -135], from: [110, -1], exit: [62, -150], hw: 4.2, flare: 5, board: [97, -12, .15], skin: 'bamboo' },
    movers: [{ kind: 'dragon', roof: 4, x: 166, z: 203, ax: 13, az: 24, w: .5, road: [166, 215] }], clear: [[166, 203, 31]],
    show: { s: 24, cam: 2.6, lift: 3 }, blimp: null,
    look: { night: 1, haze: '#4b3170', sky: ['#5a3a80', '#33265f', '#17183f', '#080b22'], sun: [.5, .42, .76], disc: '#fff6dc', glow: '#7f7bd0', streak: '#7a4c96', cloud: ['#2a2352', '#7d62b0'], puff: ['#3a2f68', '#a383cf'], sink: '#5f4488', fog: [120, 560], hemi: ['#a9a2ff', '#6a3f78', 1.75], key: ['#ffc4ea', 1.9, [.45, .7, .55]], lit: .56, pane: ['#3c3f78', '#1d1b3f'], em: '#d8d0e8', stars: 1 },
    styles: ['hkblue', 'hkpink', 'hkcream', 'hkmint', 'hkglass', 'hkred', 'hkdark'],
    city: { once: ['wheel', 'frame'], low: ['tong', 'tong', 'box', 'L'], high: ['tong', 'tong', 'tong', 'box', 'twin', 'step', 'slabs', 'round'], chance: [.42, .2, .1], near: [40, 78], far: [45, 135], slim: 1 }
  };

  const sanfran = {
    id: 'sanfran', name: 'San Francisco', tag: 'Foggy hills and cable cars', seed: 41, legs: 1,
    line: [[0, 0, 0], [0, 157, 20], [-170, 157, 40], [-260, 67, 30], [-260, -90, 20], [-150, -90, 20], [-150, -210, 20], [0, -210, 20]],
    roofs: [
      { leg: 0, a: -53, b: 48, l: 15, r: 15, h: 28, next: 'gap', fence: 'ew', st: 'vblue', theme: 'tile' },
      { leg: 0, a: 59, b: 102, l: 20, r: 16, h: 27, next: 'bridge', fence: 'e', st: 'vpink', theme: 'garden', inner: 'deck' },
      { leg: 0, a: 122, b: 183, l: 18, r: 40, h: 31, next: 'bridge', deck: 'red', hw: 8.5, fence: 'n', st: 'vcream', theme: 'tar' },
      { turn: 1, a: 32, b: 35, w: 17, out: 17, h: 33, next: 'gap', fence: 'n', st: 'sfstone', theme: 'mall' },
      { leg: 2, a: 46, b: 86, l: 17, r: 17, h: 29, next: 'gap', fence: '', st: 'vyellow', theme: 'deck' },
      { turn: 2, a: 30.3, b: 32, w: 17, out: 17, h: 27, next: 'bridge', fence: 'w', st: 'vgreen', theme: 'garden', inner: 'pool' },
      { leg: 3, a: 67, b: 111, l: 22, r: 22, h: 32, next: 'gap', fence: '', st: 'sfbrick', theme: 'street' },
      { leg: 3, a: 122, b: 181, l: 20, r: 36, h: 30, next: 'gap', fence: 'w', st: 'vlav', theme: 'tile' },
      { turn: 4, a: 63, b: 38, w: 17, out: 18, h: 28, next: 'bridge', fence: 'e', st: 'sfstone', theme: 'mall' },
      { leg: 5, a: 62, b: 144, l: 20, r: 40, h: 32, next: 'gap', fence: 's', st: 'vpink', theme: 'court', deco: [-140, -178], small: 1 },
      { leg: 6, a: 52, b: 95, l: 18, r: 18, h: 30, next: 'gap', fence: 'n', st: 'vblue', theme: 'deck' },
      { leg: 6, a: 106, b: 172, l: 20, r: 40, h: 29.5, next: 'bridge', fence: 'es', st: 'sfglass', theme: 'solar' },
      { leg: 0, a: -146, b: -105, l: 15, r: 17, h: 30, next: 'gap', fence: 'w', st: 'vyellow', theme: 'garden', inner: 'tile' },
      { leg: 0, a: -94, b: -64, l: 14, r: 14, h: 29, next: 'gap', fence: 'e', st: 'vgreen', theme: 'tar' }],
    boxes: [[0, 22], [0, 82], [2, 62], [3, 129], [4, 84], [5, 82], [6, 120], [0, -126]], glass: [4, 61],
    short: { A: [-240, -104], B: [-160, -188], from: [-260, -60], exit: [-136, -208], hw: 4.6, flare: 5.5, board: [-246, -68, -.12], skin: 'pier' },
    movers: [{ kind: 'cable', roof: 6, from: [-330, -20], to: [-190, -20], speed: 9, side: 3, off: 6, road: [-260, -20] }], clear: [[-260, -20, 10], [-245, -20, 7], [-275, -20, 7]],
    tunnels: [[-342, -20, 24, 20], [-178, -20, 24, 20]],
    show: { s: 20, cam: 2.62, lift: 3 }, blimp: null,
    look: { haze: '#d5dee3', sky: ['#dbe3e6', '#c3d6e0', '#9dc3da', '#6fa6cf'], sun: [.6, .5, -.55], disc: '#ffffff', glow: '#ffe9c0', streak: '#f3f7f8', cloud: ['#b5c4ce', '#ffffff'], puff: ['#cdd8df', '#ffffff'], sink: '#dde6ea', fog: [90, 470], hemi: ['#eef6ff', '#8f9ba6', 2.1], key: ['#fff0d2', 2.4, [.5, .72, -.45]], lit: .16, pane: ['#b9dcec', '#5b7f98'], em: '#6b6255', puffs: 190 },
    styles: ['vblue', 'vpink', 'vyellow', 'vgreen', 'vlav', 'vcream', 'sfstone', 'sfglass', 'sfbrick'],
    city: { once: ['dome', 'coit'], low: ['vic', 'vic', 'vic', 'vic', 'gable', 'box'], high: ['box', 'step', 'slabs', 'round', 'L', 'mans'], chance: [.86, .66, .3], near: [34, 50], far: [30, 88], hills: 1 }
  };

  const newyork = {
    id: 'newyork', name: 'New York', tag: 'Skyscrapers and the subway', seed: 212, legs: 1,
    line: [[0, 0, 0], [0, 130, 20], [110, 130, 20], [110, 220, 20], [240, 220, 20], [240, 20, 20], [130, 20, 20], [130, -130, 20], [0, -130, 20]],
    roofs: [
      { leg: 0, a: -66, b: 46, l: 15, r: 15, h: 30, next: 'gap', fence: 'ew', st: 'nybrown', theme: 'tar' },
      { leg: 0, a: 57, b: 154, l: 44, r: 18, h: 29, next: 'bridge', fence: 'nw', st: 'nylime', theme: 'court', deco: [27, 80], small: 1 },
      { leg: 1, a: 72, b: 132, l: 18, r: 38, h: 31, next: 'gap', fence: 's', st: 'nyred', theme: 'taxi' },
      { leg: 2, a: 49, b: 112, l: 40, r: 18, h: 30, next: 'gap', fence: 'nw', st: 'nyglass', theme: 'heli', deco: [133, 194], small: 1 },
      { leg: 3, a: 51, b: 154, l: 42, r: 20, h: 28.5, next: 'bridge', deck: 'stone', hw: 8.5, fence: 'n', st: 'nyblack', theme: 'square' },
      { leg: 4, a: 142, b: 224, l: 42, r: 20, h: 32, next: 'gap', fence: 'e', st: 'nylime', theme: 'tar' },
      { turn: 5, a: 56, b: 40, w: 17, out: 18, h: 30.5, next: 'gap', fence: 'n', st: 'nybrown', theme: 'garden', inner: 'garden' },
      { leg: 6, a: 51, b: 98, l: 20, r: 20, h: 29.5, next: 'bridge', fence: 'w', st: 'nyred', theme: 'taxi' },
      { leg: 6, a: 115, b: 172, l: 42, r: 20, h: 31, next: 'gap', fence: 'es', st: 'nydeco', theme: 'deck' },
      { leg: 7, a: 53, b: 152, l: 38, r: 20, h: 30, next: 'bridge', fence: 'sw', st: 'nybrown', theme: 'mall' }],
    boxes: [[0, 20], [1, 84], [2, 62], [3, 102], [4, 165], [5, 82], [6, 78], [7, 102]], glass: [7, 70],
    short: { A: [216, 12], B: [143, -56], from: [240, 60], exit: [130, -84], hw: 4.6, flare: 5.5, board: [255.5, 38, -.2], skin: 'girder' },
    movers: [{ kind: 'train', roof: 4, from: [190, 312], to: [190, 112], speed: 30, every: 13, car: 13, cars: 4, off: 6, road: [190, 220] }], clear: [[190, 200, 7], [190, 186, 7], [190, 234, 7]],
    tunnels: [[190, 326, 26, 26], [190, 99, 26, 26]],
    show: { s: 22, cam: 3.35, lift: 3 }, blimp: 'I LOVE KARTS',
    look: { haze: '#c4e2f1', sky: ['#cbe7f4', '#8ec9ee', '#4f9fdf', '#2767b8'], sun: [-.5, .55, -.6], disc: '#ffffff', glow: '#fff0b8', streak: '#ffffff', cloud: ['#c3dcec', '#ffffff'], puff: ['#d5e7f2', '#ffffff'], sink: '#d9ecf6', fog: [170, 760], hemi: ['#e6f3ff', '#9a9088', 2], key: ['#fff1cf', 3.1, [-.5, .72, -.42]], lit: .1, pane: ['#a5d6f2', '#3f6286'], em: '#50483c' },
    styles: ['nybrown', 'nyred', 'nylime', 'nyglass', 'nyblack', 'nydeco', 'nytan'],
    city: { once: ['frame'], low: ['box', 'box', 'L', 'mans'], high: ['step', 'step', 'step', 'box', 'box', 'twin', 'pyr', 'slabs'], chance: [.36, .2, .1], near: [44, 92], far: [50, 165] }
  };
  const list = [sunset, hongkong, sanfran, newyork];
  return { list, ids: list.map(m => m.id), get: id => list.find(m => m.id === id) || sunset, ok: id => list.some(m => m.id === id) };
})();
