// Main: boot, game loop, state machine (title / play / death / win) and input.
// Embervale — a firekeeper survives 7 nights in the vale, then lights the beacon home.
import { createVale, updateWorldRegrowth } from './world.js';
import { createPlayer, updatePlayer, tryGather, tryEat, tryAttack } from './player.js';
import { updateCreatures, spawnWasps, spawnNightProwlers } from './creatures.js';
import { advanceClock, updateWeather, cyclePhase, CYCLE_LEN } from './daynight.js';
import { drawWorld } from './render.js';
import { buildHotbar, buildCraftMenu, renderHUD } from './hud.js';
import { initAudio, sfx, startCrackle, stopCrackle } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

/** createGameState builds a fresh run: a new vale, a fed firekeeper, day one. */
export function createGameState(seed) {
  const world = createVale(seed);
  const S = {
    screen: 'title',
    seed: seed || 7,
    world,
    player: createPlayer(world.width / 2, world.height / 2),
    structures: { fires: [], walls: [], shelters: [], beacon: null },
    creatures: { prowlers: [], wasps: [] },
    day: 1, clock: 40, // morning of day 1
    nightsSurvived: 0,
    weather: { raining: false, timer: 60 + Math.random() * 60 },
    stats: { kills: 0, gathered: 0 },
    craftOpen: false,
    toast: '', toastTimer: 0,
    time: 0,
    camera: { x: 0, y: 0 },
  };
  spawnWasps(S);
  return S;
}

let S = createGameState(Number(params.get('seed')) || 7);

const input = { up: false, down: false, left: false, right: false, sprint: false };
let mouseWorld = { x: 0, y: 0 };

/** startGame begins a run from the title screen (or restarts after death / victory). */
export function startGame() {
  initAudio();
  // Keep the same state object identity: the HUD buttons and hotbar were bound
  // to this object at boot, so a fresh run replaces its contents, not the object.
  Object.assign(S, createGameState(S.seed));
  S.screen = 'play';
  S.toast = 'Day 1 — gather wood, berries and stone before dusk!';
  S.toastTimer = 4;
  sfx('dawn');
}

/** restartGame is the death / victory screen button action. */
function restartGame() { startGame(); }

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-retry').addEventListener('click', restartGame);
document.getElementById('btn-again').addEventListener('click', restartGame);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Tab') { e.preventDefault(); if (S.screen === 'play') { S.craftOpen = !S.craftOpen; renderHUD(S); } return; }
  if (S.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) { startGame(); return; }
  if ((S.screen === 'dead' || S.screen === 'win') && e.key.toLowerCase() === 'r') { restartGame(); return; }
  if (S.screen !== 'play') return;
  switch (e.key.toLowerCase()) {
    case 'w': case 'arrowup': input.up = true; break;
    case 's': case 'arrowdown': input.down = true; break;
    case 'a': case 'arrowleft': input.left = true; break;
    case 'd': case 'arrowright': input.right = true; break;
    case 'shift': input.sprint = true; break;
    case 'e': tryGather(S); break;
    case 'f': tryEat(S); break;
    case ' ': e.preventDefault(); tryAttack(S); break;
    default: {
      const n = Number(e.key);
      if (n >= 1 && n <= 6) S.player.selected = n - 1;
    }
  }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(e.key.toLowerCase())) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  switch (e.key.toLowerCase()) {
    case 'w': case 'arrowup': input.up = false; break;
    case 's': case 'arrowdown': input.down = false; break;
    case 'a': case 'arrowleft': input.left = false; break;
    case 'd': case 'arrowright': input.right = false; break;
    case 'shift': input.sprint = false; break;
    default: break;
  }
});
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  mouseWorld = { x: sx + S.camera.x, y: sy + S.camera.y };
  S.player.facing = Math.atan2(mouseWorld.y - S.player.y, mouseWorld.x - S.player.x);
});
canvas.addEventListener('mousedown', (e) => {
  initAudio();
  if (S.screen === 'title') { startGame(); return; }
  if (S.screen !== 'play') return;
  // Aim from this click's own position, not a stale mousemove: a click with
  // no prior mouse movement must still strike toward where it landed.
  const rect = canvas.getBoundingClientRect();
  const sx = (e.clientX - rect.left) * (canvas.width / rect.width);
  const sy = (e.clientY - rect.top) * (canvas.height / rect.height);
  mouseWorld = { x: sx + S.camera.x, y: sy + S.camera.y };
  S.player.facing = Math.atan2(mouseWorld.y - S.player.y, mouseWorld.x - S.player.x);
  tryAttack(S);
});

/** updateCamera keeps the firekeeper centred, clamped to the vale. */
function updateCamera() {
  const p = S.player;
  S.camera.x = Math.max(0, Math.min(S.world.width - 1280, p.x - 640));
  S.camera.y = Math.max(0, Math.min(S.world.height - 800, p.y - 400));
}

/** step advances one fixed 1/60 s tick of the simulation. */
function step(dt) {
  S.time += dt;
  if (S.toastTimer > 0) S.toastTimer -= dt;
  if (S.screen !== 'play') return;
  updatePlayer(S, dt, input);
  if (S.screen !== 'play') { stopCrackle(); return; } // died this tick
  const events = advanceClock(S, dt);
  for (const ev of events) {
    if (ev === 'dusk') { S.toast = '🌇 Dusk — night falls soon. Get to light!'; S.toastTimer = 4; }
    if (ev === 'nightfall') spawnNightProwlers(S);
    if (ev === 'dawn') {
      sfx('dawn');
      spawnWasps(S);
      if (S.day >= 8 && S.structures.beacon) {
        S.structures.beacon.lit = true;
        S.screen = 'win';
        sfx('win');
        stopCrackle();
        return;
      }
      S.toast = S.day >= 8
        ? '🌅 Dawn of Day 8 — build the beacon and survive one more night!'
        : `🌅 Dawn of Day ${S.day} — you survived the night!`;
      S.toastTimer = 4;
    }
  }
  updateWeather(S, dt);
  updateWorldRegrowth(S, dt);
  updateCreatures(S, dt);
  // Campfires burn down; a spent fire goes out.
  for (const f of S.structures.fires) {
    f.fuel -= dt * 0.9;
    if (f.fuel <= 0) { f.fuel = 0; }
  }
  S.structures.fires = S.structures.fires.filter((f) => f.fuel > 0);
  if (S.structures.fires.length > 0) startCrackle(); else stopCrackle();
  if (S.screen !== 'play') stopCrackle();
  updateCamera();
}

// Fixed-timestep loop: several 1/60 s steps in a slow frame, none in a fast one.
let last = performance.now();
let acc = 0;
function loop(now) {
  const frameDt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += frameDt;
  while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; }
  updateCamera();
  drawWorld(S, ctx);
  renderHUD(S);
  requestAnimationFrame(loop);
}

// ---- Screenshot staging + debug hooks (test / screenshot setup only) ----
// ?shot=day|dusk|night|dawn stages a scene, paints it and sets window.__shotReady.
// ?debug=night4 (or nightN) jumps a live run to that night. The game is fully
// playable without either: they only set up states for testing and screenshots.

/** stageShot arranges one of the four planned screenshots, then starts play. */
export function stageShot(name) {
  const p = S.player;
  const cx = S.world.width / 2, cy = S.world.height / 2;
  S.screen = 'play';
  p.x = cx; p.y = cy;
  p.inv = { wood: 14, berry: 8, stone: 10, fibre: 6, cooked: 2, spear: 1 };
  p.torch = 1;
  S.structures.fires = [{ x: cx + 90, y: cy + 40, fuel: 100, baseRadius: 150, flicker: 1 }];
  S.structures.walls = [
    { x: cx - 120, y: cy - 60, rot: 0.2 },
    { x: cx - 40, y: cy - 110, rot: 1.4 },
    { x: cx + 180, y: cy - 90, rot: 0.9 },
  ];
  if (name === 'day') {
    S.day = 1; S.clock = 90; // midday
    p.hp = 100; p.hunger = 92; p.warmth = 100;
    S.creatures.wasps = [{ x: cx + 430, y: cy - 160, hp: 20, maxHp: 20, speed: 80, stingCd: 0, wanderA: 0, wanderT: 2, homeX: cx + 400, homeY: cy - 140 }];
    S.toast = ''; S.toastTimer = 0;
  } else if (name === 'dusk') {
    S.day = 2; S.clock = 195; // dusk light
    p.hp = 88; p.hunger = 64; p.warmth = 90;
    S.craftOpen = true;
    S.toast = ''; S.toastTimer = 0;
  } else if (name === 'night') {
    S.day = 4; S.clock = 300; // deep night, Night 4 of 7
    p.hp = 62; p.hunger = 48; p.warmth = 71;
    S.creatures.prowlers = [
      // Prowler 1: INSIDE the torch light ring beside the player (north-west, clear of the fire).
      { x: cx - 110, y: cy - 40, hp: 18, maxHp: 30, speed: 110, telegraph: 0.9, attackCd: 0, circleDir: 1, growled: true },
      // Prowler 2: held back at the campfire's light edge, inside the glow so it reads.
      { x: cx + 90 + 105, y: cy + 40 + 60, hp: 30, maxHp: 30, speed: 110, telegraph: 0, attackCd: 0, circleDir: -1, growled: true },
    ];
    S.toast = '🌑 Night 4 — hold the light!'; S.toastTimer = 10;
  } else if (name === 'dawn') {
    S.day = 8; S.clock = 8; // dawn of day 8, beacon path
    p.hp = 74; p.hunger = 26; p.warmth = 82;
    S.structures.shelters = [{ x: cx + 90, y: cy + 40 }];
    S.structures.walls.push(
      { x: cx + 200, y: cy + 60, rot: 1.2 },
      { x: cx - 160, y: cy + 80, rot: 0.5 },
      { x: cx + 60, y: cy - 160, rot: 0.1 },
    );
    S.structures.beacon = { x: cx - 180, y: cy + 30, lit: false };
    S.structures.fires.push({ x: cx - 60, y: cy + 90, fuel: 80, baseRadius: 150, flicker: 2 });
    S.toast = '🌅 Dawn — the beacon is ready. Survive one more night!'; S.toastTimer = 10;
  }
  updateCamera();
}

/** applyDebug jumps a live run to a named state for playtesting (?debug=night4). */
function applyDebug(value) {
  const m = /^night(\d)$/.exec(value || '');
  if (m) {
    S.screen = 'play';
    S.day = Number(m[1]);
    S.clock = 230;
    S.creatures.prowlers = [];
    spawnNightProwlers(S);
    for (const c of S.creatures.prowlers) c.telegraph = 0;
  }
}

buildHotbar(S);
buildCraftMenu(S);
renderHUD(S);

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
  // Paint the staged scene a few times, then signal the screenshot driver.
  let paints = 0;
  const paint = () => {
    step(1 / 60);
    drawWorld(S, ctx);
    renderHUD(S);
    paints += 1;
    if (paints < 4) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  const debug = params.get('debug');
  if (debug) { applyDebug(debug); S.screen = 'play'; }
  requestAnimationFrame(loop);
}

// Headless playtest handle: state, staging and controls for the test driver.
window.EMBER = { get S() { return S; }, startGame, stageShot, step, createGameState };
