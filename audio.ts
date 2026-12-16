// Short noise envelopes follow the length of the spin. Wooden taps still carry the bell motif.
/** Optional generated ambience: sea, wind, rain and the cracked bell. Silent until the visitor turns it on. */
export class Ambience {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sea: GainNode | null = null;
  private wind: GainNode | null = null;
  private rain: GainNode | null = null;
  enabled = false;

  private build(): void {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    this.master = master;

    const len = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.35 + last * 2.2;
    }
    const layer = (type: BiquadFilterType, freq: number, q: number): GainNode => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.playbackRate.value = 0.8 + Math.random() * 0.4;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(master);
      src.start();
      return gain;
    };
    this.sea = layer("lowpass", 520, 0.4);
    this.wind = layer("bandpass", 620, 0.7);
    this.rain = layer("highpass", 3200, 0.3);
    // slow swell on the sea
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const depth = ctx.createGain();
    depth.gain.value = 0.09;
    lfo.connect(depth).connect(this.sea.gain);
    lfo.start();
  }

  async setEnabled(on: boolean): Promise<void> {
    this.enabled = on;
    if (on && !this.ctx) this.build();
    if (!this.ctx || !this.master) return;
    if (on) await this.ctx.resume();
    this.master.gain.setTargetAtTime(on ? 0.55 : 0, this.ctx.currentTime, 0.25);
  }

  setLevels(windLevel: number, rainLevel: number, night: number): void {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime;
    this.sea?.gain.setTargetAtTime(0.2 + windLevel * 0.08 - night * 0.04, t, 0.6);
    this.wind?.gain.setTargetAtTime(0.02 + windLevel * 0.2, t, 0.8);
    this.rain?.gain.setTargetAtTime(rainLevel * 0.2, t, 0.6);
  }

  /** A flat, stubborn, cracked brass note. */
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
    osc.connect(level).connect(this.master!);
    osc.start(t);
    osc.stop(t + duration + 0.04);
  }
  discovery(kind: "coins" | "letter") {
    if (kind === "coins")
      for (const [i, n] of [659, 880, 1109, 1318, 1760].entries()) {
        this.tone(n, n * 1.002, 0.046, 0.44, i * 0.104);
        this.tone(n * 2, n * 2.01, 0.012, 0.21, i * 0.104);
      }
    else {
      this.tone(320, 820, 0.067, 0.088);
      this.tone(880, 887, 0.028, 0.41, 0.24);
      this.tone(1174, 1174, 0.025, 0.53, 0.51);
    }
  }
  chirp(call: "arrive" | "answer" | "farewell") {
    const f = call === "answer" ? 2130 : call === "farewell" ? 1740 : 1950;
    this.tone(f, f * 1.38, 0.026, 0.125);
    this.tone(f * 1.42, f * 1.09, 0.024, 0.148, 0.135);
    if (call !== "answer") {
      this.tone(f * 0.91, f * 1.19, 0.019, 0.097, 0.47);
      this.tone(f * 1.15, f * 1.39, 0.02, 0.128, 0.59);
    }
  }
  swish(index: number) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx,
      now = ctx.currentTime,
      env = ctx.createGain(),
      filter = ctx.createBiquadFilter(),
      s = ctx.createBufferSource();
    const duration = index < 2 ? 0.48 : 0.76,
      buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * duration), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let j = 0; j < data.length; j++) data[j] = Math.random() * 2 - 1;
    filter.type = "bandpass";
    filter.Q.value = 1.72;
    filter.frequency.setValueAtTime(330, now);
    filter.frequency.exponentialRampToValueAtTime(index % 2 ? 1400 : 1900, now + duration * 0.53);
    filter.frequency.exponentialRampToValueAtTime(415, now + duration);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.085, now + duration * 0.59);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    s.buffer = buffer;
    s.connect(filter).connect(env).connect(this.master!);
    s.start(now);
  }
  wood(sound: "snap" | "tap", i: number) {
    const f = (i % 2 ? 742 : 570) * (sound === "snap" ? 1.5 : 1);
    this.tone(f, f * 0.91, 0.068, 0.094);
    this.tone(f * 2.51, f * 2.18, 0.034, 0.062);
    if (sound === "snap") this.tone(1240, 462, 0.043, 0.051, 0.046);
  }
  splash(strength = 1) {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.55), ctx.sampleRate);
    const data = source.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const t = ctx.currentTime;
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(670, t);
    filter.frequency.exponentialRampToValueAtTime(4500, t + 0.176);
    filter.frequency.exponentialRampToValueAtTime(1350, t + 0.48);
    gain.gain.setValueAtTime(0.00001, t);
    gain.gain.exponentialRampToValueAtTime(0.37 * strength, t + 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.54);
    source.connect(filter).connect(gain).connect(this.master!);
    source.start(t);
    for (let i = 0; i < 7; i++) {
      const f = 330 + Math.random() * 730;
      this.tone(f, f * 1.63, 0.045 * strength, 0.085, 0.027 + i * 0.049);
    }
  }
  bell(second: boolean): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const base = second ? 508 : 523;
    const partials: [number, number, number][] = [
      [1, 0.34, 1.7],
      [2.02, 0.2, 1.1],
      [2.74, 0.16, 0.8],
      [1.013, 0.16, 0.9],
      [5.3, 0.07, 0.3],
    ];
    for (const [ratio, level, decay] of partials) {
      const osc = ctx.createOscillator();
      osc.type = ratio > 5 ? "square" : "sine";
      osc.frequency.value = base * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * 0.5, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + decay + 0.05);
    }
  }

  /** A soft paw-on-peel pat when the orange is caught. */
  pat(): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(240, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.12);
  }

  dispose(): void {
    void this.ctx?.close();
    this.ctx = null;
  }
}
