// Day/night: the clock, light levels, dusk warnings and weather fronts.
// One full cycle is DAY_LEN seconds of daylight plus NIGHT_LEN of night.

export const DAY_LEN = 210;   // ~3.5 min of day
export const NIGHT_LEN = 150; // ~2.5 min of night
export const CYCLE_LEN = DAY_LEN + NIGHT_LEN;

/** cyclePhase names the current part of the cycle from the clock. */
export function cyclePhase(S) {
  const t = S.clock;
  if (t < DAY_LEN - 30) return 'day';
  if (t < DAY_LEN) return 'dusk';
  return 'night';
}

/** lightLevel returns 0..1 daylight (1 = noon, ~0.12 = deep night). */
export function lightLevel(S) {
  const t = S.clock;
  const phase = cyclePhase(S);
  if (phase === 'day') return 1.0;
  if (phase === 'dusk') {
    const k = (t - (DAY_LEN - 30)) / 30;
    return 1.0 - k * 0.75;
  }
  // night: darkest just after dusk, a little lighter toward dawn
  const k = (t - DAY_LEN) / NIGHT_LEN;
  return 0.12 + 0.1 * Math.sin(k * Math.PI);
}

/** phaseLabel is the short readable clock text for the HUD. */
export function phaseLabel(S) {
  const phase = cyclePhase(S);
  if (phase === 'day') return S.clock < 60 ? 'Morning' : S.clock < 130 ? 'Midday' : 'Afternoon';
  if (phase === 'dusk') return 'Dusk — night falls!';
  const k = (S.clock - DAY_LEN) / NIGHT_LEN;
  return k < 0.5 ? 'Deep night' : 'Near dawn';
}

/** nightLabel is the "Night N of 7" counter text. */
export function nightLabel(S) {
  const n = Math.min(S.day, 7);
  return `Night ${n} of 7`;
}

/** advanceClock moves time forward and fires dawn/dusk transitions. Returns events. */
export function advanceClock(S, dt) {
  const events = [];
  const before = cyclePhase(S);
  S.clock += dt;
  if (S.clock >= CYCLE_LEN) {
    S.clock -= CYCLE_LEN;
    S.day += 1;
    S.nightsSurvived = S.day - 1;
    events.push('dawn');
  }
  const after = cyclePhase(S);
  if (before === 'day' && after === 'dusk') events.push('dusk');
  if (before === 'dusk' && after === 'night') events.push('nightfall');
  return events;
}

/** updateWeather rolls random rain fronts: rain shrinks unprotected fires and slows the player. */
export function updateWeather(S, dt) {
  const w = S.weather;
  w.timer -= dt;
  if (w.timer <= 0) {
    if (w.raining) {
      w.raining = false;
      w.timer = 55 + Math.random() * 70; // dry spell
    } else {
      w.raining = true;
      w.timer = 18 + Math.random() * 22; // rain front
      S.toast = '🌧 Rain front — unroofed fires burn smaller!';
      S.toastTimer = 3;
    }
  }
}

/** fireRadius returns a campfire's effective light radius (rain + shelter aware). */
export function fireRadius(S, fire) {
  let r = fire.baseRadius;
  if (S.weather.raining && !fireRoofed(S, fire)) r *= 0.6;
  return r;
}

/** fireRoofed reports whether a shelter roof covers this fire. */
export function fireRoofed(S, fire) {
  for (const sh of S.structures.shelters) {
    if (Math.hypot(sh.x - fire.x, sh.y - fire.y) < 150) return true;
  }
  return false;
}

/** nearestFireLight returns the light radius covering point (x,y), or 0. */
export function nearestFireLight(S, x, y) {
  let best = 0;
  for (const f of S.structures.fires) {
    const r = fireRadius(S, f);
    if (Math.hypot(f.x - x, f.y - y) < r) best = Math.max(best, r);
  }
  return best;
}
