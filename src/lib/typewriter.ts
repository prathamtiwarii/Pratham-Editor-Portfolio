/*
 * The typewriter of the intro. Every sound is worked out here, so there is no
 * file to load and nothing to license: a key goes down, the metal arm hits the
 * roller, the frame rattles, the key comes back up.
 */

/** The same machine every time: noise that repeats. */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

type Draw = (data: Float32Array, rate: number, roll: () => number) => void;

const ring = (d: Float32Array, rate: number, at: number, hz: number, decay: number, gain: number, bend = 0) => {
  const from = Math.round(at * rate);
  let phase = 0;
  for (let i = from; i < d.length; i++) {
    const t = (i - from) / rate;
    if (t > decay * 7) break;
    phase += (2 * Math.PI * hz * (1 + bend * Math.exp(-t / 0.006))) / rate;
    d[i] += Math.sin(phase) * Math.exp(-t / decay) * Math.min(1, t * 6000) * gain;
  }
};

/** A burst of noise between two pitches. */
const burst = (d: Float32Array, rate: number, roll: () => number, at: number, low: number, high: number, decay: number, gain: number) => {
  const from = Math.round(at * rate);
  const up = 1 - Math.exp((-2 * Math.PI * high) / rate), down = 1 - Math.exp((-2 * Math.PI * low) / rate);
  let a = 0, b = 0;
  for (let i = from; i < d.length; i++) {
    const t = (i - from) / rate;
    if (t > decay * 7) break;
    a += (roll() * 2 - 1 - a) * up;
    b += (a - b) * down;
    d[i] += (a - b) * Math.exp(-t / decay) * gain;
  }
};

const METAL = [1180, 1730, 2480, 3290, 4460, 6150];

const strike = (force: number): Draw => (d, rate, roll) => {
  const near = (v: number, by = 0.05) => v * (1 + (roll() - 0.5) * 2 * by);
  // The key reaches the bottom.
  burst(d, rate, roll, 0, 300, 2400, 0.005, 0.6 * force);
  ring(d, rate, 0, near(190), 0.008, 0.16 * force, 0.5);
  // The arm hits paper and roller.
  const hit = near(0.013, 0.2);
  burst(d, rate, roll, hit, 1900, 5200, 0.0034, 2.7);
  burst(d, rate, roll, hit, 800, 3000, 0.0085, 2);
  ring(d, rate, hit, near(410), 0.01, 0.2 * force, 0.6);
  ring(d, rate, hit, near(148), 0.013, 0.17 * force, 0.4);
  METAL.forEach((hz, i) => ring(d, rate, hit, near(hz), near(0.026 - i * 0.0026, 0.25), near(0.13 - i * 0.011, 0.3)));
  // The frame answers, then the carriage moves on by one tooth.
  burst(d, rate, roll, hit + 0.004, 900, 4800, 0.038, 0.13 * force);
  const tooth = near(0.047, 0.15);
  burst(d, rate, roll, tooth, 1800, 7500, 0.0022, 0.34);
  ring(d, rate, tooth, near(2050), 0.007, 0.07);
  // The key comes back up.
  const back = near(0.092, 0.15);
  burst(d, rate, roll, back, 500, 3800, 0.004, 0.2);
  ring(d, rate, back, near(390), 0.009, 0.06);
};

const space: Draw = (d, rate, roll) => {
  burst(d, rate, roll, 0, 250, 2200, 0.009, 1.2);
  ring(d, rate, 0, 138, 0.016, 0.26, 0.5);
  ring(d, rate, 0.002, 330, 0.011, 0.18, 0.3);
  burst(d, rate, roll, 0.026, 1500, 4600, 0.003, 1.3);
  ring(d, rate, 0.026, 1900, 0.009, 0.09);
  burst(d, rate, roll, 0.098, 400, 2600, 0.005, 0.2);
};

/** The end of a line: a small bell, the carriage runs back over its teeth and stops. */
const back: Draw = (d, rate, roll) => {
  ([[2093, 0.3, 0.085], [4190, 0.17, 0.04], [5870, 0.1, 0.022], [8240, 0.05, 0.012]] as const).forEach(([hz, decay, gain]) => ring(d, rate, 0, hz, decay, gain));
  let t = 0.05;
  for (let i = 0; i < 15; i++) {
    burst(d, rate, roll, t, 1200, 4200, 0.0024, 0.5 + 0.02 * i);
    ring(d, rate, t, 1500 + roll() * 500, 0.006, 0.05);
    t += 0.026 - i * 0.0007;
  }
  burst(d, rate, roll, 0.05, 500, 2400, 0.16, 0.05);
  burst(d, rate, roll, t, 500, 3000, 0.009, 2);
  ring(d, rate, t, 150, 0.018, 0.3, 0.5);
  METAL.forEach((hz, i) => ring(d, rate, t, hz * 0.8, 0.02, 0.07 - i * 0.008));
};

export type Sound = "key" | "space" | "return" | "press";
const VOICES = 7;

/** One sound as plain samples between -1 and 1. */
export function sample(kind: Sound, rate: number, voice = 0): Float32Array {
  const d = new Float32Array(Math.round(rate * ({ key: 0.24, space: 0.26, return: 1.1, press: 0.42 })[kind]));
  const roll = dice(voice * 7919 + kind.length * 101 + 3);
  ({ key: strike(0.85 + (voice % 3) * 0.12), space, return: back, press: strike(1.75) })[kind](d, rate, roll);
  for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 1.15) * Math.min(1, (d.length - i) / (rate * 0.01));
  return d;
}

/**
 * Browsers keep a page silent until its visitor has clicked, tapped or pressed
 * a key. Some allow it sooner. So it is always tried, and never waited for.
 */
export class Typewriter {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private store = new Map<string, AudioBuffer>();
  private last = -1;
  private turn = 0;
  private wake = () => void this.ctx?.resume().catch(() => {});

  constructor(volume = 0.5) {
    try {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      this.ctx = ctx;
      this.out = ctx.createGain();
      this.out.gain.value = volume;
      this.out.connect(ctx.destination);
      // One at a time, in the first black half second, so the page never waits for them.
      const jobs: [Sound, number][] = [...Array.from({ length: VOICES }, (_, v): [Sound, number] => ["key", v]), ["return", 0], ["space", 0], ["press", 0]];
      const next = () => {
        const job = jobs.shift();
        if (!job || !this.ctx) return;
        this.make(...job);
        window.setTimeout(next, 0);
      };
      next();
      this.wake();
      for (const e of ["pointerdown", "pointerup", "keydown"]) document.addEventListener(e, this.wake, true);
    } catch {
      this.ctx = null;
    }
  }

  private make(kind: Sound, voice: number) {
    const d = sample(kind, this.ctx!.sampleRate, voice);
    const b = this.ctx!.createBuffer(1, d.length, this.ctx!.sampleRate);
    b.getChannelData(0).set(d);
    this.store.set(kind + voice, b);
  }

  /** place: -1 left to 1 right, where the letter stands. */
  play(kind: Sound, place = 0, gain = 1) {
    const { ctx, out } = this;
    if (!ctx || !out || document.hidden) return;
    if (ctx.state !== "running") {
      // The click that opens the site also wakes the sound: that one may be a few milliseconds late.
      if (kind === "press") void ctx.resume().then(() => this.fire(kind, place, gain), () => {});
      return;
    }
    // Two letters in one frame are heard one after the other. Someone hurrying the typing hears fewer of them.
    const at = Math.max(ctx.currentTime, kind === "press" ? 0 : this.last + 0.045);
    if (at - ctx.currentTime > 0.06) return;
    this.last = at;
    this.fire(kind, place, gain, at);
  }

  private fire(kind: Sound, place: number, gain: number, at = 0) {
    const ctx = this.ctx!;
    if (ctx.state !== "running") return;
    // Never the same key twice in a row.
    this.turn = (this.turn + 1 + Math.floor(Math.random() * (VOICES - 1))) % VOICES;
    const sound = this.store.get(kind + (kind === "key" ? this.turn : 0));
    if (!sound) return;
    const node = ctx.createBufferSource();
    node.buffer = sound;
    if (kind === "key") node.playbackRate.value = 0.96 + Math.random() * 0.08;
    const level = ctx.createGain();
    level.gain.value = gain * (kind === "key" ? 0.86 + Math.random() * 0.14 : 1);
    const pan = ctx.createStereoPanner();
    pan.pan.value = place * 0.45;
    node.connect(level).connect(pan).connect(this.out!);
    node.start(at);
  }

  /** Lets the last sound ring out, then gives the sound card back. */
  end() {
    for (const e of ["pointerdown", "pointerup", "keydown"]) document.removeEventListener(e, this.wake, true);
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) window.setTimeout(() => void ctx.close().catch(() => {}), 600);
  }
}
