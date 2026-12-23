// Shared helpers for the city files. Each city lives in its own file (city-*.js) and is filled in by world.js.
const Cities = (() => {
  // Sign across the road, on two posts that stand outside the lanes.
  function arch(K, s, txt, bg, fg, o = {}) {
    const { T, scene, M, box, cyl, sign } = K, p = T.pos(s, 0), g = new THREE.Group(), w = o.w || 11.4; g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw + Math.PI; scene.add(g);
    for (const e of [-1, 1]) { cyl(.22, .28, 8.6, o.post || M.dark, e * w, 4.3, 0, g, 8); const q = T.pos(s, e * w); T.solids.push({ x: q.x, z: q.z, y0: p.y - 1, top: p.y + 8, yaw: q.yaw, hx: .3, hz: .3, r: .5, soft: 1 }); }
    box(w * 2, .35, .35, o.post || M.dark, 0, 8.4, 0, g); const f = new THREE.MeshBasicMaterial({ map: sign(txt, bg, fg, 1024, 150, 112) }); box(17.4, 2.7, .4, M.dark, 0, 6.7, 0, g);
    for (const e of [1, -1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(16.8, 2.3), f); m.position.set(0, 6.7, e * .23); if (e < 0) m.rotation.y = Math.PI; g.add(m); } return g;
  }
  const keep = (K, x0, x1, z0, z1) => K.taken.push([x0, x1, z0, z1]);        // open water: no buildings here
  const live = (K, g) => { g.userData.keep = g.userData.live = 1; K.scene.add(g); return g; };
  // Boat riding on the clouds
  function boat(K, x, z, yaw, sail, k = 1) {
    const { M, box, two, anim } = K, g = live(K, new THREE.Group()); g.scale.setScalar(k); box(4, 1.8, 13, M.wood, 0, .8, 0, g); box(4.4, .5, 13.6, M.dark, 0, 1.8, 0, g); box(3.4, 2, 3.4, M.pot, 0, 2.6, -4.6, g); box(3, 1.4, 2, M.wood, 0, 1.8, 6.6, g);
    const mt = two(sail); for (const [zz, h, w] of [[4.6, 9, 4.4], [0, 13, 6], [-4.4, 9, 4]]) { box(.25, h + 2, .25, M.dark, 0, 2 + h / 2, zz, g); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(w, .8); sh.quadraticCurveTo(w * 1.12, h * .6, w * .5, h); sh.lineTo(-w * .22, h * .9); sh.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), mt); m.rotation.y = 1.45; m.position.set(.1, 2.6, zz + w * .3); g.add(m); for (let i = 1; i < 6; i++) { const b = box(.08, .1, w * 1.05, M.wood, .16, 2.6 + h * i / 6.2, zz - w * .18, g); b.rotation.x = -.09; } }
    anim.push(t => { const a = t * .02 + x; g.position.set(x + Math.sin(a) * 12, CLOUD - 1.2 + Math.sin(t * .8 + x) * .35, z + Math.cos(a) * 9); g.rotation.set(Math.sin(t * .7 + z) * .03, yaw + Math.sin(a) * .2, Math.sin(t * .9 + x) * .05); });
  }

  return { arch, keep, live, boat };
})();
