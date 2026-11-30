// Player: movement, needs (health / hunger / warmth) and the gather / eat / strike actions.
import { nearestResource, nearestFire, isBlockedByObstacle } from './world.js';
import { cyclePhase, nearestFireLight } from './daynight.js';
import { sfx } from './sound.js';

/** createPlayer builds the firekeeper at the vale's centre. */
export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: -Math.PI / 2, moving: false, sprinting: false,
    hp: 100, maxHp: 100, hunger: 100, warmth: 100,
    inv: { wood: 0, berry: 0, stone: 0, fibre: 0, cooked: 0, spear: 0 },
    torch: 0, selected: 0,
    attackCd: 0, gatherCd: 0, hurtCd: 0, eatCd: 0,
    swing: 0, // attack animation timer
  };
}

/** updatePlayer moves the firekeeper, drains needs and handles cold, hunger and regen. */
export function updatePlayer(S, dt, input) {
  const p = S.player;
  p.attackCd = Math.max(0, p.attackCd - dt);
  p.gatherCd = Math.max(0, p.gatherCd - dt);
  p.hurtCd = Math.max(0, p.hurtCd - dt);
  p.eatCd = Math.max(0, p.eatCd - dt);
  p.swing = Math.max(0, p.swing - dt);

  // Movement: WASD / arrows, Shift sprints at a hunger cost.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(mx, my);
  p.moving = len > 0;
  if (len > 0) {
    mx /= len; my /= len;
    p.sprinting = !!input.sprint && p.hunger > 5;
    let speed = p.sprinting ? 265 : 165;
    if (S.weather.raining) speed *= 0.85;
    const nx = p.x + mx * speed * dt;
    const ny = p.y + my * speed * dt;
    // Axis-separated movement so the player slides along obstacles.
    if (!isBlockedByObstacle(S, nx, p.y, 14)) p.x = nx;
    if (!isBlockedByObstacle(S, p.x, ny, 14)) p.y = ny;
    p.x = Math.max(24, Math.min(S.world.width - 24, p.x));
    p.y = Math.max(24, Math.min(S.world.height - 24, p.y));
    p.facing = Math.atan2(my, mx);
  } else {
    p.sprinting = false;
  }

  // Hunger always drains; faster while sprinting or chopping.
  p.hunger -= (p.sprinting ? 0.55 : 0.25) * dt;
  if (p.hunger <= 0) {
    p.hunger = 0;
    damagePlayer(S, 2 * dt, 'starving');
  }

  // Cold at night away from fire; warmth recovers near fire or by day.
  const phase = cyclePhase(S);
  const nearLight = nearestFireLight(S, p.x, p.y) > 0;
  if (phase === 'night' && !nearLight) {
    p.warmth -= 3.0 * dt;
    if (p.warmth <= 0) { p.warmth = 0; damagePlayer(S, 2 * dt, 'freezing'); }
  } else if (nearLight || phase !== 'night') {
    p.warmth = Math.min(100, p.warmth + (nearLight ? 7 : 2) * dt);
  }

  // Slow regen when well fed.
  if (p.hunger > 60 && p.hp > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 0.8 * dt);

  if (p.hp <= 0) { p.hp = 0; S.screen = 'dead'; sfx('die'); }
}

/** damagePlayer hurts the firekeeper with a short invulnerability window (except drains). */
export function damagePlayer(S, amount, cause) {
  const p = S.player;
  if (S.screen !== 'play' || p.hp <= 0) return;
  if (cause !== 'starving' && cause !== 'freezing') {
    if (p.hurtCd > 0) return;
    p.hurtCd = 0.8;
  }
  p.hp -= amount;
  if (cause !== 'starving' && cause !== 'freezing') sfx('hurt');
  if (p.hp <= 0) { p.hp = 0; S.screen = 'dead'; sfx('die'); }
}

/** tryGather chops, picks, mines or pulls fibre from the nearest resource (E key). */
export function tryGather(S) {
  const p = S.player;
  if (S.screen !== 'play' || p.gatherCd > 0) return;
  const fire = nearestFire(S, p.x, p.y, 60);
  const res = nearestResource(S, p.x, p.y, 62);
  // Stoke a campfire first if standing on one with wood to spare and no resource nearer.
  if (fire && (!res || Math.hypot(fire.x - p.x, fire.y - p.y) < res.dist)) {
    if (p.inv.wood > 0 && fire.fuel < 140) {
      p.inv.wood -= 1; fire.fuel = Math.min(160, fire.fuel + 45);
      p.gatherCd = 0.4; sfx('fire');
      S.toast = 'Fire stoked — it burns bright again.'; S.toastTimer = 2;
      return;
    }
    if (fire.fuel >= 140) { S.toast = 'The fire is already roaring.'; S.toastTimer = 1.5; }
    return;
  }
  if (!res) return;
  p.gatherCd = 0.38;
  p.hunger = Math.max(0, p.hunger - 0.6); // chopping costs energy
  if (res.kind === 'tree') {
    res.item.hp -= 1; p.inv.wood += 1; sfx('chop');
    S.toast = res.item.hp <= 0 ? '🌲 Emberwood felled! +2 wood' : '🪓 Chop! +1 wood';
    if (res.item.hp <= 0) p.inv.wood += 1;
  } else if (res.kind === 'bush') {
    res.item.berries -= 1; p.inv.berry += 2; sfx('pickup');
    S.toast = '🫐 Glowberries picked! +2 berries';
  } else if (res.kind === 'stone') {
    res.item.hp -= 1; p.inv.stone += 1; sfx('chop');
    S.toast = res.item.hp <= 0 ? '⛏ Stone broken! +2 stone' : '⛏ Stone chipped! +1 stone';
    if (res.item.hp <= 0) p.inv.stone += 1;
  } else if (res.kind === 'reed') {
    res.item.fibre -= 1; p.inv.fibre += 2; sfx('pickup');
    S.toast = '🌾 Fibre gathered! +2 fibre';
  }
  S.toastTimer = 1.6;
  S.stats.gathered += 1;
}

/** tryEat eats a berry (or cooked food first) to restore hunger and some health (F key). */
export function tryEat(S) {
  const p = S.player;
  if (S.screen !== 'play' || p.eatCd > 0) return;
  if (p.inv.cooked > 0) {
    p.inv.cooked -= 1; p.hunger = Math.min(100, p.hunger + 35); p.hp = Math.min(p.maxHp, p.hp + 12);
    p.eatCd = 0.5; sfx('eat');
    S.toast = '🍲 Cooked meal — hunger +35, health +12'; S.toastTimer = 2;
  } else if (p.inv.berry > 0) {
    p.inv.berry -= 1; p.hunger = Math.min(100, p.hunger + 18);
    p.eatCd = 0.5; sfx('eat');
    S.toast = '🫐 Berry eaten — hunger +18'; S.toastTimer = 2;
  } else {
    S.toast = 'Nothing to eat — pick glowberries first!'; S.toastTimer = 2;
  }
}

/** tryAttack swings the spear (or fists) toward the aim point; hits creatures in an arc. */
export function tryAttack(S) {
  const p = S.player;
  if (S.screen !== 'play' || p.attackCd > 0) return;
  p.attackCd = 0.45;
  p.swing = 0.28;
  const reach = 78;
  const dmg = p.inv.spear > 0 ? 14 : 6;
  let hitAny = false;
  const strike = (list) => {
    for (const c of list) {
      if (c.hp <= 0) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d > reach + 16) continue;
      const ang = Math.atan2(c.y - p.y, c.x - p.x);
      let diff = Math.abs(ang - p.facing);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff < 1.1) {
        c.hp -= dmg;
        const kb = 12; // small shove: a 3-hit kill stays in spear reach
        c.x += Math.cos(ang) * kb; c.y += Math.sin(ang) * kb;
        hitAny = true;
      }
    }
  };
  strike(S.creatures.prowlers);
  strike(S.creatures.wasps);
  sfx(hitAny ? 'hit' : 'chop');
}
