// Sound: tiny WebAudio synth effects, generated in code — no audio files, no network.
let audioCtx = null;
let crackleTimer = null;

/** initAudio starts the audio context on the first user gesture. */
export function initAudio() {
  if (audioCtx) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
  } catch { audioCtx = null; }
}

/** playTone renders one short synthesised blip. */
function playTone(freq, dur, type, vol, slideTo) {
  if (!audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch { /* audio is cosmetic; never break the game */ }
}

/** playNoise renders a short burst of filtered noise (chop thock, fire crackle). */
function playNoise(dur, vol, freq) {
  if (!audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * dur));
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq || 900;
    const gain = audioCtx.createGain();
    gain.gain.setValueAtTime(vol || 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(audioCtx.destination);
    src.start(t);
  } catch { /* cosmetic */ }
}

/** sfx plays a named game effect: chop, pickup, eat, craft, fire, growl, hit, hurt, win, lose. */
export function sfx(name) {
  if (!audioCtx) return;
  switch (name) {
    case 'chop': playNoise(0.09, 0.2, 700); playTone(140, 0.08, 'triangle', 0.12, 70); break;
    case 'pickup': playTone(660, 0.09, 'sine', 0.12, 990); break;
    case 'eat': playTone(320, 0.12, 'sine', 0.12, 520); break;
    case 'craft': playTone(440, 0.1, 'triangle', 0.12, 660); setTimeout(() => playTone(660, 0.12, 'triangle', 0.12, 880), 90); break;
    case 'fire': playNoise(0.35, 0.1, 500); break;
    case 'growl': playTone(70, 0.7, 'sawtooth', 0.14, 45); break;
    case 'hit': playNoise(0.08, 0.18, 1200); playTone(200, 0.07, 'square', 0.08, 90); break;
    case 'hurt': playTone(220, 0.25, 'sawtooth', 0.14, 110); break;
    case 'die': playTone(160, 0.9, 'sawtooth', 0.14, 40); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.25, 'triangle', 0.13), i * 130)); break;
    case 'dawn': playTone(392, 0.4, 'sine', 0.1, 587); break;
    case 'sting': playTone(880, 0.12, 'square', 0.07, 440); break;
    default: break;
  }
}

/** startCrackle begins the soft looping campfire crackle while a fire burns nearby. */
export function startCrackle() {
  if (!audioCtx || crackleTimer) return;
  crackleTimer = setInterval(() => { if (Math.random() < 0.6) playNoise(0.05, 0.03, 1400); }, 320);
}

/** stopCrackle silences the campfire loop. */
export function stopCrackle() {
  if (crackleTimer) { clearInterval(crackleTimer); crackleTimer = null; }
}
