// World: vale generation — emberwood trees, glowberry bushes, grey stone, fibre reeds.
// A seeded RNG keeps every run's vale the same for a given seed, so screenshots are reproducible.

/** mulberry32 is a small deterministic seeded random generator. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** createVale generates the vale: resources scattered across a 2400x1800 clearing. */
export function createVale(seed) {
  const rand = mulberry32(seed || 7);
  const W = 2400, H = 1800;
  const cx = W / 2, cy = H / 2;
  const vale = { width: W, height: H, seed, trees: [], bushes: [], stones: [], reeds: [], groundDots: [] };

  function scatter(minDistFromSpawn) {
    for (let tries = 0; tries < 40; tries++) {
      const x = 90 + rand() * (W - 180);
      const y = 90 + rand() * (H - 180);
      if (Math.hypot(x - cx, y - cy) < minDistFromSpawn) continue;
      return { x, y };
    }
    return { x: 120 + rand() * (W - 240), y: 120 + rand() * (H - 240) };
  }

  for (let i = 0; i < 52; i++) {
    const p = scatter(170);
    vale.trees.push({ x: p.x, y: p.y, hp: 3, maxHp: 3, size: 0.85 + rand() * 0.5, sway: rand() * 6.28 });
  }
  for (let i = 0; i < 18; i++) {
    const p = scatter(150);
    vale.bushes.push({ x: p.x, y: p.y, berries: 3, regrow: 0, size: 0.9 + rand() * 0.4 });
  }
  for (let i = 0; i < 24; i++) {
    const p = scatter(150);
    vale.stones.push({ x: p.x, y: p.y, hp: 3, maxHp: 3, size: 0.8 + rand() * 0.5, rot: rand() * 6.28 });
  }
  for (let i = 0; i < 28; i++) {
    const p = scatter(140);
    vale.reeds.push({ x: p.x, y: p.y, fibre: 2, regrow: 0, size: 0.9 + rand() * 0.4 });
  }
  // Pre-rolled ground speckles (grass tufts, pebbles, fallen leaves) for a lived-in floor.
  for (let i = 0; i < 900; i++) {
    vale.groundDots.push({ x: rand() * W, y: rand() * H, r: 1 + rand() * 3, kind: Math.floor(rand() * 4), shade: rand() });
  }
  return vale;
}

/** nearestResource finds the closest gatherable within maxDist of (x, y), or null. */
export function nearestResource(S, x, y, maxDist) {
  let best = null, bestD = maxDist;
  const consider = (list, kind) => {
    for (const r of list) {
      if (kind === 'tree' && r.hp <= 0) continue;
      if (kind === 'stone' && r.hp <= 0) continue;
      if (kind === 'bush' && r.berries <= 0) continue;
      if (kind === 'reed' && r.fibre <= 0) continue;
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < bestD) { bestD = d; best = { kind, item: r, dist: d }; }
    }
  };
  consider(S.world.trees, 'tree');
  consider(S.world.bushes, 'bush');
  consider(S.world.stones, 'stone');
  consider(S.world.reeds, 'reed');
  return best;
}

/** nearestFire finds the closest campfire within maxDist of (x, y), or null. */
export function nearestFire(S, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const f of S.structures.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best;
}

/** updateWorldRegrowth slowly regrows berries and fibre so the vale never runs dry. */
export function updateWorldRegrowth(S, dt) {
  for (const b of S.world.bushes) {
    if (b.berries < 3) { b.regrow += dt; if (b.regrow > 25) { b.berries++; b.regrow = 0; } }
  }
  for (const r of S.world.reeds) {
    if (r.fibre < 2) { r.regrow += dt; if (r.regrow > 20) { r.fibre++; r.regrow = 0; } }
  }
}

/** isBlockedByObstacle reports whether (x, y) collides with a solid world object. */
export function isBlockedByObstacle(S, x, y, radius) {
  for (const t of S.world.trees) {
    if (t.hp > 0 && Math.hypot(t.x - x, t.y - y) < 16 * t.size + radius) return true;
  }
  for (const s of S.world.stones) {
    if (s.hp > 0 && Math.hypot(s.x - x, s.y - y) < 18 * s.size + radius) return true;
  }
  for (const w of S.structures.walls) {
    if (Math.hypot(w.x - x, w.y - y) < 22 + radius) return true;
  }
  for (const f of S.structures.fires) {
    if (Math.hypot(f.x - x, f.y - y) < 20 + radius) return true;
  }
  return false;
}
