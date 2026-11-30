// HUD: bars, hotbar, prompts, craft menu and screen switching (DOM, same wood/ember art).
import { RECIPES, canCraft, craft, formatCost } from './crafting.js';
import { nearestResource, nearestFire } from './world.js';
import { phaseLabel, nightLabel } from './daynight.js';

const HOTBAR = [
  { key: 'wood', icon: '🪵', name: 'Wood' },
  { key: 'berry', icon: '🫐', name: 'Berry' },
  { key: 'stone', icon: '🪨', name: 'Stone' },
  { key: 'fibre', icon: '🌾', name: 'Fibre' },
  { key: 'cooked', icon: '🍲', name: 'Meal' },
  { key: 'spear', icon: '🔱', name: 'Spear' },
];

/** buildHotbar creates the six inventory slots once. */
export function buildHotbar(S) {
  const bar = document.getElementById('hotbar');
  bar.innerHTML = '';
  HOTBAR.forEach((slot, i) => {
    const el = document.createElement('div');
    el.className = 'slot';
    el.id = `slot-${i}`;
    el.innerHTML = `<span class="count" id="count-${i}">0</span><span class="icon">${slot.icon}</span><span class="name">${slot.name}</span><span class="key">${i + 1}</span>`;
    el.addEventListener('click', () => { S.player.selected = i; renderHUD(S); });
    bar.appendChild(el);
  });
}

/** buildCraftMenu creates the recipe list once; availability refreshes every frame. */
export function buildCraftMenu(S) {
  const box = document.getElementById('recipes');
  box.innerHTML = '';
  for (const recipe of RECIPES) {
    const row = document.createElement('div');
    row.className = 'recipe';
    row.id = `recipe-${recipe.id}`;
    row.innerHTML = `<span class="ricon">${recipe.icon}</span><span class="rbody"><span class="rname">${recipe.name}</span><br><span class="rcost">${formatCost(recipe.cost)}</span><br><span class="rdesc">${recipe.desc}</span></span>`;
    const btn = document.createElement('button');
    btn.textContent = 'Craft';
    btn.id = `craft-${recipe.id}`;
    btn.addEventListener('click', () => { craft(S, recipe.id); renderHUD(S); });
    row.appendChild(btn);
    box.appendChild(row);
  }
}

/** renderHUD updates bars, clock, hotbar, prompt, craft availability and screens. */
export function renderHUD(S) {
  const p = S.player;
  const setW = (id, v) => { const el = document.getElementById(id); if (el) el.style.width = `${Math.max(0, Math.min(100, v))}%`; };
  setW('hp-fill', p.hp);
  setW('hunger-fill', p.hunger);
  setW('warmth-fill', p.warmth);
  const num = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(Math.ceil(v)); };
  num('hp-num', p.hp); num('hunger-num', p.hunger); num('warmth-num', p.warmth);

  const nightEl = document.getElementById('night-label');
  if (nightEl) nightEl.textContent = S.day >= 8 ? 'Day 8 — light the beacon!' : nightLabel(S);
  const phaseEl = document.getElementById('phase-label');
  if (phaseEl) phaseEl.textContent = `${phaseLabel(S)} · Day ${S.day}${S.weather.raining ? ' · 🌧 Rain' : ''}`;
  const hand = document.getElementById('dial-hand');
  if (hand) {
    const frac = S.clock / 360;
    hand.style.transform = `translateX(-50%) rotate(${frac * 360}deg)`;
  }
  const sun = document.getElementById('dial-sun');
  if (sun) sun.textContent = S.clock < 210 ? '☀' : '🌙';

  HOTBAR.forEach((slot, i) => {
    const c = document.getElementById(`count-${i}`);
    if (c) c.textContent = String(p.inv[slot.key] || 0);
    const el = document.getElementById(`slot-${i}`);
    if (el) el.classList.toggle('selected', p.selected === i);
  });

  // Contextual prompt: what E does right now.
  const promptEl = document.getElementById('prompt');
  if (promptEl) {
    if (S.screen !== 'play') { promptEl.textContent = ''; }
    else {
      const fire = nearestFire(S, p.x, p.y, 60);
      const res = nearestResource(S, p.x, p.y, 62);
      if (fire && (!res || Math.hypot(fire.x - p.x, fire.y - p.y) < res.dist)) {
        promptEl.textContent = p.inv.wood > 0 ? 'E — Stoke the fire (1 wood)' : 'Campfire — feed it wood to keep it roaring';
      } else if (res) {
        const verb = { tree: 'Chop emberwood', bush: 'Pick glowberries', stone: 'Mine stone', reed: 'Gather fibre' }[res.kind];
        promptEl.textContent = `E — ${verb}`;
      } else if (S.craftOpen) {
        promptEl.textContent = 'Choose a recipe — or press Tab to close';
      } else {
        promptEl.textContent = 'WASD move · E gather · F eat · Tab craft · Click strike';
      }
    }
  }

  // Craft menu availability.
  for (const recipe of RECIPES) {
    const row = document.getElementById(`recipe-${recipe.id}`);
    const btn = document.getElementById(`craft-${recipe.id}`);
    const ok = canCraft(S, recipe);
    if (row) row.classList.toggle('cant', !ok);
    if (btn) btn.disabled = !ok;
  }
  const menu = document.getElementById('craft-menu');
  if (menu) menu.classList.toggle('hidden', !S.craftOpen || S.screen !== 'play');

  // Toast.
  const toastEl = document.getElementById('toast');
  if (toastEl) toastEl.textContent = S.toastTimer > 0 ? S.toast : '';

  // Screens.
  const show = (id, on) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !on); };
  show('screen-title', S.screen === 'title');
  show('screen-dead', S.screen === 'dead');
  show('screen-win', S.screen === 'win');
  const hud = document.getElementById('hud');
  if (hud) hud.classList.toggle('hidden', S.screen === 'title');
  if (S.screen === 'dead') {
    const ds = document.getElementById('dead-stats');
    if (ds) ds.textContent = `You survived ${S.nightsSurvived} night${S.nightsSurvived === 1 ? '' : 's'} · ${S.stats.kills} creature${S.stats.kills === 1 ? '' : 's'} slain · ${S.stats.gathered} resources gathered.`;
  }
  if (S.screen === 'win') {
    const ws = document.getElementById('win-stats');
    if (ws) ws.textContent = `Seven nights survived · ${S.stats.kills} creatures slain · ${S.stats.gathered} resources gathered. The beacon burned bright and rescue came at dawn.`;
  }
  const status = document.getElementById('status');
  if (status) status.textContent = `${nightLabel(S)}, Day ${S.day}, health ${Math.ceil(p.hp)}, hunger ${Math.ceil(p.hunger)}`;
}
