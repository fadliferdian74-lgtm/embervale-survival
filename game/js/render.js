// Render: canvas drawing — the vale, its light radius, creatures, rain and night.
// Everything is drawn from code (original art only): no images, no network.
import { lightLevel, cyclePhase, fireRadius } from './daynight.js';

/** drawWorld paints one frame of the vale from state S onto ctx (1280x800 view). */
export function drawWorld(S, ctx) {
  const W = 1280, H = 800;
  const cam = S.camera;
  const light = lightLevel(S);
  const phase = cyclePhase(S);

  // Sky-tinted ground: meadow green by day, cold blue-grey by night.
  const ground = ctx.createLinearGradient(0, 0, 0, H);
  if (phase === 'night') { ground.addColorStop(0, '#1d2b1e'); ground.addColorStop(1, '#141f18'); }
  else if (phase === 'dusk') { ground.addColorStop(0, '#5d4a2a'); ground.addColorStop(1, '#3d3220'); }
  else { ground.addColorStop(0, '#5d8a44'); ground.addColorStop(1, '#43682f'); }
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);

  // Ground speckles (only those on screen).
  for (const d of S.world.groundDots) {
    const sx = d.x - cam.x, sy = d.y - cam.y;
    if (sx < -8 || sx > W + 8 || sy < -8 || sy > H + 8) continue;
    ctx.fillStyle = d.kind === 0 ? 'rgba(30,60,25,.5)' : d.kind === 1 ? 'rgba(120,90,40,.45)' : d.kind === 2 ? 'rgba(200,170,90,.35)' : 'rgba(20,40,20,.5)';
    ctx.beginPath(); ctx.arc(sx, sy, d.r, 0, 6.29); ctx.fill();
  }

  const drawList = [];
  for (const t of S.world.trees) if (t.hp > 0) drawList.push({ y: t.y, fn: () => drawTree(ctx, t, cam, S.time) });
  for (const b of S.world.bushes) drawList.push({ y: b.y, fn: () => drawBush(ctx, b, cam) });
  for (const s of S.world.stones) if (s.hp > 0) drawList.push({ y: s.y, fn: () => drawStone(ctx, s, cam) });
  for (const r of S.world.reeds) if (r.fibre > 0) drawList.push({ y: r.y, fn: () => drawReeds(ctx, r, cam, S.time) });
  for (const sh of S.structures.shelters) drawList.push({ y: sh.y, fn: () => drawShelter(ctx, sh, cam) });
  for (const w of S.structures.walls) drawList.push({ y: w.y, fn: () => drawWall(ctx, w, cam) });
  for (const f of S.structures.fires) drawList.push({ y: f.y, fn: () => drawFire(ctx, f, cam, S, light) });
  if (S.structures.beacon) drawList.push({ y: S.structures.beacon.y, fn: () => drawBeacon(ctx, S.structures.beacon, cam, S) });
  for (const c of S.creatures.prowlers) drawList.push({ y: c.y, fn: () => drawProwler(ctx, c, cam, S.time) });
  for (const w of S.creatures.wasps) drawList.push({ y: w.y, fn: () => drawWasp(ctx, w, cam, S.time) });
  drawList.push({ y: S.player.y, fn: () => drawPlayer(ctx, S, cam) });
  drawList.sort((a, b) => a.y - b.y);
  for (const d of drawList) d.fn();

  // Night darkness with holes punched for every light.
  if (light < 0.98) {
    const dark = document.createElement('canvas');
    dark.width = W; dark.height = H;
    const dctx = dark.getContext('2d');
    const alpha = phase === 'night' ? 0.86 : phase === 'dusk' ? 0.5 : 0.12;
    dctx.fillStyle = `rgba(5,8,28,${alpha})`;
    dctx.fillRect(0, 0, W, H);
    dctx.globalCompositeOperation = 'destination-out';
    const punch = (x, y, r) => {
      const g = dctx.createRadialGradient(x, y, r * 0.15, x, y, r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = g;
      dctx.beginPath(); dctx.arc(x, y, r, 0, 6.29); dctx.fill();
    };
    for (const f of S.structures.fires) {
      const flick = 1 + Math.sin(S.time * 7 + f.flicker) * 0.06;
      punch(f.x - cam.x, f.y - cam.y, fireRadius(S, f) * flick);
    }
    const p = S.player;
    punch(p.x - cam.x, p.y - cam.y, 70 + p.torch * 55);
    ctx.drawImage(dark, 0, 0);
  }

  // Warm glow wash over fires at night (ember halo).
  if (phase === 'night' || phase === 'dusk') {
    for (const f of S.structures.fires) {
      const sx = f.x - cam.x, sy = f.y - cam.y;
      const g = ctx.createRadialGradient(sx, sy, 6, sx, sy, fireRadius(S, f) * 0.8);
      g.addColorStop(0, 'rgba(255,140,40,.20)');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, fireRadius(S, f) * 0.8, 0, 6.29); ctx.fill();
    }
  }

  // Rain streaks.
  if (S.weather.raining) {
    ctx.strokeStyle = 'rgba(180,200,230,.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = ((i * 173 + S.time * 420) % (W + 60)) - 30;
      const ry = ((i * 97 + S.time * 700) % (H + 40)) - 20;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 8, ry + 22);
    }
    ctx.stroke();
  }

  // Vignette for mood.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function drawTree(ctx, t, cam, time) {
  const x = t.x - cam.x, y = t.y - cam.y;
  const sway = Math.sin(time * 0.9 + t.sway) * 3;
  ctx.fillStyle = '#4a2f1a';
  ctx.fillRect(x - 5 * t.size, y - 6, 10 * t.size, 22);
  // Emberwood canopy: layered orange-green crowns.
  const blobs = [[0, -34, 26], [-18, -18, 19], [18, -18, 19], [0, -12, 22]];
  for (const [dx, dy, r] of blobs) {
    ctx.fillStyle = '#c96a1e';
    ctx.beginPath(); ctx.arc(x + dx * t.size + sway * 0.4, y + dy * t.size, r * t.size, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#7c8a2e';
    ctx.beginPath(); ctx.arc(x + dx * t.size + sway * 0.4, y + (dy + 6) * t.size, r * t.size * 0.82, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#e8a33d';
  ctx.beginPath(); ctx.arc(x - 8 * t.size + sway * 0.4, y - 30 * t.size, 6 * t.size, 0, 6.29); ctx.fill();
}

function drawBush(ctx, b, cam) {
  const x = b.x - cam.x, y = b.y - cam.y;
  ctx.fillStyle = '#2c4a22';
  ctx.beginPath(); ctx.arc(x, y - 6 * b.size, 24 * b.size, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3d6128';
  ctx.beginPath(); ctx.arc(x - 12 * b.size, y, 15 * b.size, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 12 * b.size, y, 15 * b.size, 0, 6.29); ctx.fill();
  // Glowberries shine even at dusk.
  for (let i = 0; i < b.berries; i++) {
    const bx = x + [-14, 0, 14][i] * b.size;
    const by = y - [12, 20, 12][i] * b.size;
    ctx.fillStyle = '#ff5a2a';
    ctx.beginPath(); ctx.arc(bx, by, 5, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,120,60,.35)';
    ctx.beginPath(); ctx.arc(bx, by, 10, 0, 6.29); ctx.fill();
  }
}

function drawStone(ctx, s, cam) {
  const x = s.x - cam.x, y = s.y - cam.y;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(s.rot);
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(-20 * s.size, 8); ctx.lineTo(-12 * s.size, -14 * s.size);
  ctx.lineTo(10 * s.size, -16 * s.size); ctx.lineTo(20 * s.size, 4);
  ctx.lineTo(8 * s.size, 12); ctx.lineTo(-10 * s.size, 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b9b9c0';
  ctx.beginPath(); ctx.moveTo(-12 * s.size, -14 * s.size); ctx.lineTo(10 * s.size, -16 * s.size); ctx.lineTo(2 * s.size, -4); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawReeds(ctx, r, cam, time) {
  const x = r.x - cam.x, y = r.y - cam.y;
  ctx.strokeStyle = '#6f9a3a';
  ctx.lineWidth = 3;
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(time * 1.4 + r.x + i) * 4;
    ctx.beginPath();
    ctx.moveTo(x + i * 7 * r.size, y + 8);
    ctx.quadraticCurveTo(x + i * 7 * r.size + sway, y - 14 * r.size, x + i * 7 * r.size + sway * 1.6, y - 30 * r.size);
    ctx.stroke();
  }
}

function drawShelter(ctx, sh, cam) {
  const x = sh.x - cam.x, y = sh.y - cam.y;
  ctx.fillStyle = '#4a2f1a';
  ctx.fillRect(x - 58, y - 8, 8, 44);
  ctx.fillRect(x + 50, y - 8, 8, 44);
  ctx.fillStyle = '#7a4a22';
  ctx.beginPath();
  ctx.moveTo(x - 70, y - 6); ctx.lineTo(x, y - 44); ctx.lineTo(x + 70, y - 6);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a86a30';
  ctx.beginPath(); ctx.moveTo(x - 70, y - 6); ctx.lineTo(x, y - 44); ctx.lineTo(x, y - 6); ctx.closePath(); ctx.fill();
}

function drawWall(ctx, w, cam) {
  const x = w.x - cam.x, y = w.y - cam.y;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(w.rot);
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-26, -14, 52, 14);
  ctx.fillStyle = '#8a5a2a';
  ctx.fillRect(-26, -14, 52, 5);
  ctx.fillStyle = '#3a2a1a';
  ctx.beginPath(); ctx.arc(-20, -7, 4, 0, 6.29); ctx.arc(0, -7, 4, 0, 6.29); ctx.arc(20, -7, 4, 0, 6.29); ctx.fill();
  ctx.restore();
}

function drawFire(ctx, f, cam, S, light) {
  const x = f.x - cam.x, y = f.y - cam.y;
  const flick = Math.sin(S.time * 9 + f.flicker) * 3;
  // Stone ring.
  ctx.fillStyle = '#777';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28;
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 6, 0, 6.29); ctx.fill();
  }
  // Charred logs.
  ctx.strokeStyle = '#2b1a08';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x - 12, y + 4); ctx.lineTo(x + 12, y - 4); ctx.moveTo(x + 12, y + 4); ctx.lineTo(x - 12, y - 4); ctx.stroke();
  // Flame: three layered tongues.
  const flame = (h, w, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 0.4, y - h * 0.6, x + flick * 0.4, y - h);
    ctx.quadraticCurveTo(x + w * 0.4, y - h * 0.6, x + w, y);
    ctx.closePath(); ctx.fill();
  };
  flame(34, 13, '#ff7a2f');
  flame(24, 9, '#ffb347');
  flame(14, 5, '#ffe9a8');
  // Fuel ember bar above the fire when low.
  if (f.fuel < 45) {
    ctx.fillStyle = '#1a1208';
    ctx.fillRect(x - 22, y - 52, 44, 7);
    ctx.fillStyle = '#ff7a2f';
    ctx.fillRect(x - 21, y - 51, 42 * (f.fuel / 100), 5);
  }
}

function drawBeacon(ctx, b, cam, S) {
  const x = b.x - cam.x, y = b.y - cam.y;
  ctx.fillStyle = '#5a4630';
  ctx.fillRect(x - 6, y - 52, 12, 56);
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath(); ctx.arc(x, y - 56, 12, 0, 6.29); ctx.fill();
  ctx.fillStyle = b.lit ? '#ffe9a8' : '#c9c9cf';
  ctx.beginPath(); ctx.arc(x, y - 56, 7, 0, 6.29); ctx.fill();
  if (b.lit) {
    ctx.fillStyle = 'rgba(255,220,120,.4)';
    ctx.beginPath(); ctx.arc(x, y - 56, 20 + Math.sin(S.time * 5) * 4, 0, 6.29); ctx.fill();
  }
}

function drawProwler(ctx, c, cam, time) {
  const x = c.x - cam.x, y = c.y - cam.y;
  if (c.telegraph > 0) {
    // Telegraph: glowing eyes in the dark + a growl ring at the screen edge.
    ctx.strokeStyle = `rgba(255,60,40,${0.5 + 0.4 * Math.sin(time * 10)})`;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 34 + Math.sin(time * 8) * 5, 0, 6.29); ctx.stroke();
  }
  const bob = Math.sin(time * 6 + c.x) * 2;
  // Body: dark slate-violet with a faint rim so the silhouette reads at night.
  ctx.strokeStyle = 'rgba(150,140,190,.55)';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#2a2138';
  ctx.beginPath(); ctx.ellipse(x, y + bob, 26, 14, 0, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + 24, y - 8 + bob, 11, 0, 6.29); ctx.fill(); ctx.stroke();
  // Ears.
  ctx.beginPath(); ctx.moveTo(x + 18, y - 16 + bob); ctx.lineTo(x + 22, y - 28 + bob); ctx.lineTo(x + 27, y - 15 + bob); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 28, y - 15 + bob); ctx.lineTo(x + 33, y - 27 + bob); ctx.lineTo(x + 36, y - 14 + bob); ctx.closePath(); ctx.fill();
  // Tail.
  ctx.strokeStyle = '#14101f';
  ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - 24, y + bob); ctx.quadraticCurveTo(x - 38, y - 8 + bob, x - 34, y - 18 + bob); ctx.stroke();
  // Glowing amber eyes — the tell. A halo makes them read across the dark.
  ctx.fillStyle = 'rgba(255,179,71,.3)';
  ctx.beginPath(); ctx.arc(x + 27, y - 11 + bob, 7, 0, 6.29); ctx.arc(x + 32, y - 10 + bob, 7, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(x + 27, y - 11 + bob, 3.2, 0, 6.29); ctx.arc(x + 32, y - 10 + bob, 3.2, 0, 6.29); ctx.fill();
  // Health ticks.
  if (c.hp < c.maxHp) {
    ctx.fillStyle = '#1a1208'; ctx.fillRect(x - 20, y - 34, 40, 5);
    ctx.fillStyle = '#d33a2c'; ctx.fillRect(x - 19, y - 33, 38 * (c.hp / c.maxHp), 3);
  }
}

function drawWasp(ctx, w, cam, time) {
  const x = w.x - cam.x, y = w.y - cam.y + Math.sin(time * 9 + w.x) * 4;
  ctx.fillStyle = '#e8b81d';
  ctx.beginPath(); ctx.ellipse(x, y, 11, 8, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 3, y - 7); ctx.lineTo(x - 3, y + 7); ctx.moveTo(x + 3, y - 7); ctx.lineTo(x + 3, y + 7); ctx.stroke();
  ctx.fillStyle = 'rgba(220,230,255,.75)';
  ctx.beginPath(); ctx.ellipse(x - 4, y - 10, 7, 4, -0.5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 4, y - 10, 7, 4, 0.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(x + 8, y - 2, 2, 0, 6.29); ctx.fill();
}

function drawPlayer(ctx, S, cam) {
  const p = S.player;
  const x = p.x - cam.x, y = p.y - cam.y;
  const bob = p.moving ? Math.sin(S.time * 11) * 2 : Math.sin(S.time * 2) * 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 16, 18, 7, 0, 0, 6.29); ctx.fill();
  // Cloak (deep ember red) + hood.
  ctx.fillStyle = '#8a2f1d';
  ctx.beginPath();
  ctx.moveTo(x, y - 22 + bob);
  ctx.quadraticCurveTo(x - 16, y + 2, x - 13, y + 16);
  ctx.lineTo(x + 13, y + 16);
  ctx.quadraticCurveTo(x + 16, y + 2, x, y - 22 + bob);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5e1f12';
  ctx.beginPath(); ctx.arc(x, y - 14 + bob, 11, 0, 6.29); ctx.fill();
  // Face + lantern glow.
  ctx.fillStyle = '#f3d9a8';
  ctx.beginPath(); ctx.arc(x, y - 13 + bob, 6.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(x + 14, y + 2, 4, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,179,71,.35)';
  ctx.beginPath(); ctx.arc(x + 14, y + 2, 9, 0, 6.29); ctx.fill();
  // Spear in hand when owned; swing arc on attack.
  if (p.inv.spear > 0 || p.swing > 0) {
    const ang = p.swing > 0 ? p.facing + (0.28 - p.swing) * 6 : p.facing;
    ctx.strokeStyle = '#8d8d94';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * 8, y + Math.sin(ang) * 8);
    ctx.lineTo(x + Math.cos(ang) * 34, y + Math.sin(ang) * 34);
    ctx.stroke();
    ctx.fillStyle = '#d9d9de';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(ang) * 34, y + Math.sin(ang) * 34);
    ctx.lineTo(x + Math.cos(ang + 0.35) * 26, y + Math.sin(ang + 0.35) * 26);
    ctx.lineTo(x + Math.cos(ang - 0.35) * 26, y + Math.sin(ang - 0.35) * 26);
    ctx.closePath(); ctx.fill();
  }
  // Name tag — readable even shrunk.
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.fillRect(x - 42, y - 46 + bob, 84, 19);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('FIREKEEPER', x, y - 32 + bob);
}
