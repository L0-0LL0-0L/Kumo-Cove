import type { Simulation } from "./sim";

/** Noise through two filters makes the wash on sand and the patter of a shower. */
export class CoveAudio {
  private ctx?: AudioContext;
  private volume?: GainNode;
  private rain?: GainNode;
  private tide?: GainNode;
  private wind?: GainNode;
  private chirpAt = 4;
  enabled = false;
  private init() {
    const ac = (this.ctx = new AudioContext());
    this.volume = ac.createGain();
    this.volume.gain.value = 0;
    this.volume.connect(ac.destination);
    const buf = ac.createBuffer(1, ac.sampleRate * 7, ac.sampleRate),
      data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = (type: BiquadFilterType, freq: number, q: number) => {
      const src = ac.createBufferSource(),
        filter = ac.createBiquadFilter(),
        level = ac.createGain();
      src.buffer = buf;
      src.loop = true;
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      level.gain.value = 0;
      src.connect(filter).connect(level).connect(this.volume!);
      src.start(0, Math.random() * 6);
      return level;
    };
    this.tide = noise("lowpass", 730, 0.2);
    this.wind = noise("bandpass", 350, 0.42);
    this.rain = noise("highpass", 3200, 0.1);
  }
  async toggle() {
    if (!this.ctx) this.init();
    const ctx = this.ctx!;
    if (ctx.state === "suspended") await ctx.resume();
    this.enabled = !this.enabled;
    this.volume!.gain.setTargetAtTime(this.enabled ? 0.49 : 0, ctx.currentTime, 0.07);
  }
  private tone(f: number, end: number, vol: number, duration: number, delay = 0) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx,
      t = ctx.currentTime + delay,
      osc = ctx.createOscillator(),
      level = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration * 0.85);
    level.gain.setValueAtTime(0.00001, t);
    level.gain.exponentialRampToValueAtTime(vol, t + 0.009);
    level.gain.exponentialRampToValueAtTime(0.00001, t + duration);
    osc.connect(level).connect(this.volume!);
    osc.start(t);
    osc.stop(t + duration + 0.04);
  }
  bell() {
    this.tone(844, 840, 0.22, 2.7);
    this.tone(862, 857, 0.07, 1.51);
    this.tone(1894, 1892, 0.055, 1.07);
    this.tone(2741, 2730, 0.028, 0.57);
  }
  catch() {
    this.tone(362, 122, 0.075, 0.135);
  }
  update(sim: Simulation) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime,
      w = sim.weather,
      s = sim.elapsed;
    this.tide!.gain.setTargetAtTime(
      0.153 + 0.069 * Math.sin(s * 0.87) + 0.03 * Math.sin(s * 1.39),
      t,
      0.2,
    );
    this.rain!.gain.setTargetAtTime(0.068 * w.rain, t, 0.27);
    this.wind!.gain.setTargetAtTime(0.063 * w.wind, t, 0.39);
    if (s > this.chirpAt && w.rain < 0.2) {
      this.chirpAt = s + 8 + Math.random() * 16;
      if (sim.hour > 6 && sim.hour < 18.5) {
        this.tone(1880, 2760, 0.041, 0.24);
        this.tone(2260, 1680, 0.034, 0.33, 0.18);
      } else for (let i = 0; i < 4; i++) this.tone(3390, 3510, 0.012, 0.072, i * 0.112);
    }
  }
  close() {
    this.ctx?.close();
  }
}
