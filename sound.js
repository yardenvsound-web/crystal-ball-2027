// The game sounds, made in the browser, so there are no audio files to load.
const VOLUME = 0.95; // The loudest moment stays just under the limit, so there is no distortion
const CHIME_NOTES = [523.25, 659.25, 783.99, 1046.5, 1318.51]; // C major, going up
const NOTE_GAP_S = 0.11;
const POP_LENGTH_S = 0.9;
const DRONE_NOTES = [110, 164.81, 220.8]; // Slightly out of tune, for a mysterious feel
const DRONE_FADE_S = 0.25;

let context = null;

// Browsers allow sound only after a tap, so this must run inside a click handler.
export function unlockSound() {
  try {
    // On iPhone this keeps the sound on when the silent switch is on.
    if (navigator.audioSession) navigator.audioSession.type = 'playback';
    context ??= new AudioContext();
    context.resume().catch(() => {});
  } catch {
    // No sound support. The game works without it.
  }
}

function playBell(ctx, output, frequency, start, volume, length) {
  // A quiet second tone, higher and shorter, gives the bell its sparkle.
  for (const [ratio, level, duration] of [[1, volume, length], [3, volume * 0.18, length * 0.4]]) {
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.frequency.value = frequency * ratio;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    tone.connect(gain).connect(output);
    tone.start(start);
    tone.stop(start + duration);
  }
}

// A distant firework: filtered noise that fades fast.
function playPop(ctx, output, noise, start) {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = noise;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1400, start);
  filter.frequency.exponentialRampToValueAtTime(200, start + 0.5);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.9, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + POP_LENGTH_S);
  source.connect(filter).connect(gain).connect(output);
  source.start(start);
  source.stop(start + POP_LENGTH_S);
}

// A soft clock tick with a low heartbeat under it.
function playTick(ctx, output, start, volume) {
  for (const [from, to, level, length] of [[950, 700, volume * 0.5, 0.06], [190, 80, volume, 0.2]]) {
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    tone.connect(gain).connect(output);
    tone.start(start);
    tone.stop(start + length);
  }
}

// Grows until the count reaches zero, then stays quietly until stop() is called.
export function scheduleTension(ctx, seconds) {
  const start = ctx.currentTime + 0.03;
  const zero = start + seconds;
  const output = ctx.createGain();
  output.gain.value = VOLUME;
  output.connect(ctx.destination);

  const filter = ctx.createBiquadFilter();
  const swell = ctx.createGain();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(250, start);
  filter.frequency.exponentialRampToValueAtTime(1500, zero);
  filter.frequency.exponentialRampToValueAtTime(450, zero + 1);
  swell.gain.setValueAtTime(0, start);
  swell.gain.linearRampToValueAtTime(0.08, start + 1);
  swell.gain.linearRampToValueAtTime(0.2, zero);
  swell.gain.linearRampToValueAtTime(0.09, zero + 1);
  filter.connect(swell).connect(output);

  const drones = DRONE_NOTES.map((note) => {
    const drone = ctx.createOscillator();
    drone.type = 'sawtooth';
    drone.frequency.setValueAtTime(note, start);
    drone.frequency.linearRampToValueAtTime(note * 1.12, zero);
    drone.connect(filter);
    drone.start(start);
    return drone;
  });

  // One tick a second, two in the last five seconds, four in the last two.
  for (let left = seconds; left > 0; left -= left > 5 ? 1 : left > 2 ? 0.5 : 0.25) {
    playTick(ctx, output, zero - left, 0.25 + 0.25 * (1 - left / seconds));
  }

  return () => {
    const now = ctx.currentTime;
    output.gain.setValueAtTime(VOLUME, now);
    output.gain.linearRampToValueAtTime(0, now + DRONE_FADE_S);
    for (const drone of drones) drone.stop(now + DRONE_FADE_S);
    setTimeout(() => output.disconnect(), DRONE_FADE_S * 1000 + 100);
  };
}

// Returns a function that stops the sound.
export function startTensionSound(seconds) {
  let stopped = false;
  let stopSound = null;
  context?.resume().then(() => {
    if (!stopped) stopSound = scheduleTension(context, seconds);
  }).catch(() => {});
  return () => {
    stopped = true;
    stopSound?.();
    stopSound = null;
  };
}

// popTimes: seconds from the start of the sound, one for each firework.
export function scheduleRevealSound(ctx, popTimes) {
  const start = ctx.currentTime + 0.03;
  const output = ctx.createGain();
  output.gain.value = VOLUME;
  output.connect(ctx.destination);

  CHIME_NOTES.forEach((note, i) => playBell(ctx, output, note, start + i * NOTE_GAP_S, 0.3, 2.2));
  const chordAt = start + CHIME_NOTES.length * NOTE_GAP_S;
  for (const note of CHIME_NOTES.slice(0, 4)) playBell(ctx, output, note, chordAt, 0.2, 4.5);

  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * POP_LENGTH_S), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  for (const time of popTimes) playPop(ctx, output, noise, start + time);
}

export function playRevealSound(popTimes) {
  // A phone may have paused the sound during the countdown.
  context?.resume().then(() => scheduleRevealSound(context, popTimes)).catch(() => {});
}
