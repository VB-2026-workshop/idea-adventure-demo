/* 環境音：用 WebAudio 產生雜訊再濾波（浪、風、雨），不用音檔 */
import { settings, onSetting } from './core.js';

let ctx = null, master, ch = {};
const MIX = {
  coast: { wave: 0.55, wind: 0.12, rain: 0 },
  meadow: { wave: 0, wind: 0.5, rain: 0 },
  canyon: { wave: 0, wind: 0.1, rain: 0.5 },
  hub: { wave: 0.15, wind: 0.12, rain: 0 },
  tunnel: { wave: 0, wind: 0.35, rain: 0 },
  quiet: { wave: 0, wind: 0, rain: 0 },
};
let want = 'quiet';
function noise(c, brown) {
  const len = c.sampleRate * 3, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
  let last = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
  const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.start(); return s;
}
function chain(src, type, freq, q = 0.7) { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; src.connect(f).connect(g).connect(master); return { f, g }; }
export const audio = {
  start() {
    if (ctx) { ctx.resume && ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = settings.sound ? 0.6 : 0; master.connect(ctx.destination);
      ch.wave = chain(noise(ctx, true), 'lowpass', 500);
      ch.wind = chain(noise(ctx, false), 'bandpass', 600, 0.6);
      ch.rain = chain(noise(ctx, false), 'highpass', 2500);
      // 浪：音量慢慢起伏；風：濾波頻率飄動
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12; const lg = ctx.createGain(); lg.gain.value = 0.25; lfo.connect(lg).connect(ch.wave.g.gain); lfo.start();
      const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.07; const lg2 = ctx.createGain(); lg2.gain.value = 300; lfo2.connect(lg2).connect(ch.wind.f.frequency); lfo2.start();
      this.set(want);
    } catch (e) { ctx = null; }
  },
  set(key) {
    want = key; if (!ctx) return;
    const m = MIX[key] || MIX.quiet, t = ctx.currentTime;
    for (const k of ['wave', 'wind', 'rain']) ch[k].g.gain.setTargetAtTime(m[k], t, 1.2);
  },
};
onSetting.push(k => { if (k === 'sound' && master) master.gain.setTargetAtTime(settings.sound ? 0.6 : 0, ctx.currentTime, 0.3); });
