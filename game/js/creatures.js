// Creatures: nightprowlers (shadow wolves) and thornwasps — AI, telegraphs, attacks.
// Prowlers are telegraphed by glowing eyes and a growl ring at the screen edge before they
// enter, so the camera shows the danger before it arrives. Fire light holds them back.
import { cyclePhase, nearestFireLight, fireRadius } from './daynight.js';
import { damagePlayer } from './player.js';
import { sfx } from './sound.js';

/** spawnWasps places day wasps near reed beds at the start of a day. */
export function spawnWasps(S) {
  S.creatures.wasps = [];
  const reeds = S.world.reeds;
  for (let i = 0; i < 3 && reeds.length > 0; i++) {
    const r = reeds[Math.floor(Math.random() * reeds.length)];
    S.creatures.wasps.push({
      x: r.x + 40 + Math.random() * 60, y: r.y + 40 + Math.random() * 60,
      hp: 20, maxHp: 20, speed: 70 + Math.random() * 25,
      stingCd: 0, wanderA: Math.random() * 6.28, wanderT: 0, homeX: r.x, homeY: r.y,
    });
  }
}

/** spawnNightProwlers telegraphs tonight's hunters at the screen edge, then releases them. */
export function spawnNightProwlers(S) {
  const count = 1 + Math.floor(S.day / 2); // night 1: 1 prowler, harder every night
  const p = S.player;
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 620 + Math.random() * 120;
    S.creatures.prowlers.push({
      x: p.x + Math.cos(ang) * dist, y: p.y + Math.sin(ang) * dist,
      hp: 30, maxHp: 30, speed: 92 + S.day * 6 + Math.random() * 18,
      telegraph: 1.6, attackCd: 0, circleDir: Math.random() < 0.5 ? 1 : -1, growled: false,
    });
  }
  sfx('growl');
  S.toast = `🌑 Night ${S.day} — ${count} prowler${count > 1 ? 's' : ''} hunt${count > 1 ? '' : 's'} in the dark! Get to the light!`;
  S.toastTimer = 4;
}

/** updateCreatures advances prowlers and wasps: hunting, circling fire, stinging. */
export function updateCreatures(S, dt) {
  const p = S.player;
  const phase = cyclePhase(S);

  // Prowlers only hunt at night; at dawn they melt back into the dark.
  if (phase !== 'night') {
    if (S.creatures.prowlers.length > 0) S.creatures.prowlers = [];
  } else {
    for (const c of S.creatures.prowlers) {
      if (c.hp <= 0) continue;
      if (c.telegraph > 0) { c.telegraph -= dt; continue; }
      c.attackCd = Math.max(0, c.attackCd - dt);
      const dx = p.x - c.x, dy = p.y - c.y;
      const d = Math.hypot(dx, dy) || 1;
      // Fire light is a wall: stop at its edge and circle, looking for a gap.
      let held = false;
      for (const f of S.structures.fires) {
        const r = fireRadius(S, f) + 8;
        const fd = Math.hypot(c.x - f.x, c.y - f.y);
        if (fd < r && d > r * 0.5) {
          held = true;
          // Circle the fire edge.
          const fa = Math.atan2(c.y - f.y, c.x - f.x) + c.circleDir * dt * 0.7;
          c.x = f.x + Math.cos(fa) * r;
          c.y = f.y + Math.sin(fa) * r;
          break;
        }
      }
      if (!held) {
        c.x += (dx / d) * c.speed * dt;
        c.y += (dy / d) * c.speed * dt;
      }
      // Strike when close and the player is outside the light.
      if (d < 30 && nearestFireLight(S, p.x, p.y) === 0 && c.attackCd <= 0) {
        c.attackCd = 1.1;
        damagePlayer(S, 8, 'prowler');
        S.toast = '🐺 A prowler bites! Get to the firelight!'; S.toastTimer = 2;
      }
    }
  }
  // Remove the dead (spear kills), count the victory.
  const before = S.creatures.prowlers.length;
  S.creatures.prowlers = S.creatures.prowlers.filter((c) => c.hp > 0);
  const slain = before - S.creatures.prowlers.length;
  if (slain > 0) { S.stats.kills += slain; p.inv.fibre += slain; S.toast = `🐺 Prowler slain! +${slain} fibre`; S.toastTimer = 2; }

  // Wasps drift near their reed bed by day and sting anything that comes close.
  for (const w of S.creatures.wasps) {
    if (w.hp <= 0) continue;
    w.stingCd = Math.max(0, w.stingCd - dt);
    w.wanderT -= dt;
    const dx = p.x - w.x, dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 110) {
      w.x += (dx / d) * w.speed * dt;
      w.y += (dy / d) * w.speed * dt;
      if (d < 26 && w.stingCd <= 0) {
        w.stingCd = 1.3;
        damagePlayer(S, 4, 'wasp');
        sfx('sting');
        S.toast = '🐝 Thornwasp sting!'; S.toastTimer = 1.5;
      }
    } else {
      if (w.wanderT <= 0) { w.wanderA = Math.random() * Math.PI * 2; w.wanderT = 1.5 + Math.random() * 2; }
      const hx = w.homeX - w.x, hy = w.homeY - w.y;
      const hd = Math.hypot(hx, hy) || 1;
      const ax = hd > 160 ? hx / hd : Math.cos(w.wanderA);
      const ay = hd > 160 ? hy / hd : Math.sin(w.wanderA);
      w.x += ax * w.speed * 0.45 * dt;
      w.y += ay * w.speed * 0.45 * dt;
    }
  }
  const wBefore = S.creatures.wasps.length;
  S.creatures.wasps = S.creatures.wasps.filter((w) => w.hp > 0);
  if (S.creatures.wasps.length < wBefore) { S.stats.kills += (wBefore - S.creatures.wasps.length); sfx('hit'); }
}
