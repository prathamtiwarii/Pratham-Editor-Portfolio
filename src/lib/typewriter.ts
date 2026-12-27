/// <reference types="vite/client" />
/*
 * The typewriter of the intro: a real machine. Its best hits were cut out of
 * one recording and lie one after the other in a single small strip, which
 * travels inside the script, so it is there at once and works without a server.
 */
import strip from "../assets/typewriter.mp3?inline";

export type Sound = "key" | "space" | "return" | "press";

/** Where each sound lies in the strip, and how long it is, in seconds. */
const KEYS = 12;
const at = (kind: Sound, voice: number): [number, number] =>
  ({ key: [0.05 + voice * 0.165, 0.105], space: [2.03, 0.135], return: [2.225, 0.885], press: [3.17, 0.265] } as Record<Sound, [number, number]>)[kind];
/** The first hit. Browsers add a little silence in front, each its own amount: this finds it. */
const FIRST = 0.055;

/**
 * Browsers keep a page silent until its visitor has clicked, tapped or pressed
 * a key. That is why the intro types only after its click, which wakes the sound here.
 */
export class Typewriter {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private tape: AudioBuffer | null = null;
  private shift = 0;
  private last = -1;
  private turn = 0;
  private wake = () => void this.ctx?.resume().catch(() => {});

  constructor(volume = 0.82) {
    try {
      const ctx = new AudioContext({ latencyHint: "interactive" });
      this.ctx = ctx;
      this.out = ctx.createGain();
      this.out.gain.value = volume;
      this.out.connect(ctx.destination);
      const raw = Uint8Array.from(atob(strip.slice(strip.indexOf(",") + 1)), (c) => c.charCodeAt(0));
      ctx.decodeAudioData(raw.buffer).then((tape) => {
        const first = tape.getChannelData(0).findIndex((v) => Math.abs(v) > 0.2);
        this.shift = Math.max(first / tape.sampleRate - FIRST, 0);
        this.tape = tape;
      }, () => {});
      this.wake();
      for (const e of ["pointerdown", "pointerup", "click", "keydown"]) document.addEventListener(e, this.wake, true);
    } catch {
      this.ctx = null;
    }
  }

  /** place: -1 left to 1 right, where the letter stands. */
  play(kind: Sound, place = 0, gain = 1) {
    const { ctx } = this;
    if (!ctx || document.hidden) return;
    if (ctx.state !== "running") {
      // The click that opens the site also wakes the sound: that one may be a few milliseconds late.
      if (kind === "press") void ctx.resume().then(() => this.fire(kind, place, gain), () => {});
      return;
    }
    // Two letters in one frame are heard one after the other. Someone hurrying the typing hears fewer of them.
    const when = Math.max(ctx.currentTime, kind === "press" ? 0 : this.last + 0.045);
    if (when - ctx.currentTime > 0.06) return;
    this.last = when;
    this.fire(kind, place, gain, when);
  }

  private fire(kind: Sound, place: number, gain: number, when = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.tape || ctx.state !== "running") return;
    // Never the same key twice in a row.
    this.turn = (this.turn + 1 + Math.floor(Math.random() * (KEYS - 1))) % KEYS;
    const node = ctx.createBufferSource();
    node.buffer = this.tape;
    if (kind === "key") node.playbackRate.value = 0.97 + Math.random() * 0.06;
    const level = ctx.createGain();
    level.gain.value = gain * (kind === "key" ? 0.86 + Math.random() * 0.14 : 1);
    const pan = ctx.createStereoPanner();
    pan.pan.value = place * 0.45;
    node.connect(level).connect(pan).connect(this.out!);
    const [from, length] = at(kind, this.turn);
    node.start(when, from + this.shift, length);
  }

  /** Lets the last sound ring out, then gives the sound card back. */
  end() {
    for (const e of ["pointerdown", "pointerup", "click", "keydown"]) document.removeEventListener(e, this.wake, true);
    const ctx = this.ctx;
    this.ctx = null;
    if (ctx) window.setTimeout(() => void ctx.close().catch(() => {}), 600);
  }
}
