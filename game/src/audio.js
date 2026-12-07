// All sound is synthesised with WebAudio — no audio files, no network. A kick is a short
// low thump, the whistle is two tones, a goal is a burst of filtered noise (the crowd)
// with a rising cheer underneath. Everything is guarded: if audio is unavailable or the
// page has had no gesture yet, the calls simply do nothing.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  /** Call from any user gesture so later sounds are allowed to play. */
  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(frequency, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime + when;
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + seconds + 0.05);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(seconds, gainValue, filterFrequency) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      const start = ctx.currentTime;
      const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFrequency;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start(start);
      source.stop(start + seconds + 0.05);
    } catch {
      // See above.
    }
  }

  return {
    unlock,
    /** A soft thump when a foot meets the ball. */
    kick(power = 1) {
      tone(140 + 60 * power, 0.09, 'sine', 0.22 * power);
      noise(0.05, 0.1 * power, 900);
    },
    /** The referee's whistle: one peep for kickoff, three for full time. */
    whistle(times = 1) {
      for (let i = 0; i < times; i += 1) tone(2350, 0.28, 'square', 0.05, i * 0.38);
    },
    /** The crowd erupts: noise swell plus a rising chord underneath. */
    cheer() {
      noise(1.8, 0.16, 1200);
      tone(523, 0.9, 'triangle', 0.05);
      tone(659, 0.9, 'triangle', 0.05, 0.08);
      tone(784, 1.1, 'triangle', 0.06, 0.16);
    },
    /** A soft click for menu moves. */
    click() {
      tone(660, 0.05, 'sine', 0.08);
    },
  };
}
