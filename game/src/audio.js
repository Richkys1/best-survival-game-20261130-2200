// Tiny synthesized sound: no audio files, everything is an oscillator or filtered
// noise through one AudioContext. The context is created on the first user gesture,
// so browsers never autoplay-block it.
export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || ctx.state === 'suspended') return;
    try { ctx.resume(); } catch { /* ignore */ }
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, filterFreq, vol) {
    if (!ensure() || ctx.state === 'suspended') return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
  }

  return {
    unlock() { ensure(); },
    chop() { noise(0.09, 900, 0.7); tone(140, 0.08, 'triangle', 0.5, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.5, 990); },
    craft() { tone(440, 0.1, 'triangle', 0.5); setTimeout(() => tone(587, 0.12, 'triangle', 0.5), 90); },
    eat() { tone(520, 0.08, 'sine', 0.4, 700); setTimeout(() => tone(700, 0.1, 'sine', 0.35), 110); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.5, 90); },
    wolfDown() { tone(330, 0.16, 'square', 0.4, 110); },
    growl() { tone(85, 0.5, 'sawtooth', 0.35, 60); },
    dawn() { tone(523, 0.14, 'sine', 0.4); setTimeout(() => tone(659, 0.14, 'sine', 0.4), 130); setTimeout(() => tone(784, 0.2, 'sine', 0.4), 260); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.5), i * 150));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.4), i * 170));
    },
  };
}
