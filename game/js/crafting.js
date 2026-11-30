// Crafting: recipes that answer a danger — fire for the dark, walls for the hunt,
// a spear to fight back, a shelter to keep the fire dry, a beacon to go home.
import { nearestFire } from './world.js';
import { sfx } from './sound.js';

/** RECIPES lists every craftable, in menu order, with costs and what it does. */
export const RECIPES = [
  { id: 'campfire', icon: '🔥', name: 'Campfire', cost: { wood: 5, stone: 3 }, desc: 'Light + warmth. Holds prowlers back. Cooks food.', place: 'fire' },
  { id: 'torch', icon: '🕯️', name: 'Torch', cost: { wood: 2, fibre: 1 }, desc: 'Portable light — carry the fire with you.', place: 'item' },
  { id: 'wall', icon: '🪵', name: 'Wooden Wall', cost: { wood: 4 }, desc: 'Blocks prowler paths. Build a ring around camp.', place: 'wall' },
  { id: 'spear', icon: '🔱', name: 'Spear', cost: { wood: 3, stone: 2, fibre: 1 }, desc: 'Fight back — 3 hits fells a prowler.', place: 'item' },
  { id: 'cooked', icon: '🍲', name: 'Cooked Meal', cost: { berry: 1 }, desc: 'Needs a campfire nearby. Restores hunger + health.', place: 'cook' },
  { id: 'shelter', icon: '⛺', name: 'Shelter Roof', cost: { wood: 6, fibre: 4 }, desc: 'Keeps a nearby fire dry in the rain.', place: 'shelter' },
  { id: 'beacon', icon: '🗼', name: 'Rescue Beacon', cost: { wood: 10, stone: 8, fibre: 5 }, desc: 'Your way home — light it at dawn of Day 8.', place: 'beacon' },
];

/** formatCost renders a recipe's cost as "5 wood · 3 stone". */
export function formatCost(cost) {
  return Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' · ');
}

/** canCraft reports whether the player can afford (and place) a recipe now. */
export function canCraft(S, recipe) {
  const p = S.player;
  for (const [k, v] of Object.entries(recipe.cost)) {
    if ((p.inv[k] || 0) < v) return false;
  }
  if (recipe.id === 'cooked' && !nearestFire(S, p.x, p.y, 90)) return false;
  if (recipe.id === 'beacon' && S.structures.beacon) return false;
  if (recipe.id === 'spear' && p.inv.spear > 0) return false;
  return true;
}

/** craft spends the cost and builds the thing (or pockets the item). Returns true on success. */
export function craft(S, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canCraft(S, recipe)) return false;
  const p = S.player;
  for (const [k, v] of Object.entries(recipe.cost)) p.inv[k] -= v;

  const fx = p.x + Math.cos(p.facing) * 56;
  const fy = p.y + Math.sin(p.facing) * 56;
  if (recipe.place === 'fire') {
    S.structures.fires.push({ x: fx, y: fy, fuel: 100, baseRadius: 150, flicker: Math.random() * 6 });
    S.toast = '🔥 Campfire built! It pushes back the dark.';
  } else if (recipe.place === 'wall') {
    S.structures.walls.push({ x: fx, y: fy, rot: p.facing });
    S.toast = '🪵 Wall raised — the ring grows.';
  } else if (recipe.place === 'shelter') {
    S.structures.shelters.push({ x: fx, y: fy });
    S.toast = '⛺ Shelter roof built — fires under it stay dry.';
  } else if (recipe.place === 'beacon') {
    S.structures.beacon = { x: fx, y: fy, lit: false };
    S.toast = '🗼 Beacon built! Light it at dawn of Day 8.';
  } else if (recipe.place === 'item') {
    if (recipe.id === 'torch') { p.torch += 1; S.toast = '🕯️ Torch lit — your light reaches further.'; }
    if (recipe.id === 'spear') { p.inv.spear = 1; S.toast = '🔱 Spear crafted — now you can fight back.'; }
  } else if (recipe.place === 'cook') {
    p.inv.cooked += 1;
    S.toast = '🍲 Meal cooked over the fire — hunger +35, health +12 when eaten.';
  }
  S.toastTimer = 2.5;
  sfx('craft');
  return true;
}
