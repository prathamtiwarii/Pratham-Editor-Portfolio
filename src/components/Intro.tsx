import { useEffect, useRef, useState, type CSSProperties } from "react";
import { site } from "../content";
import { gsap, prefersReduced } from "../lib/motion";
import { bus } from "../lib/bus";
import { drawHand, HAND_SIZE, PixelLine, portal } from "../lib/pixels";
import { allow } from "../lib/sound";
import { Typewriter, type Sound } from "../lib/typewriter";
import "../styles/intro.css";

const { name, line, click, tap, skip } = site.intro;
/** Seconds between the letters. The name is struck, the second line runs. */
const NAME = [0.13, 0.1, 0.09, 0.12, 0.09, 0.09, 0.08];
const LINE = 0.055;

type Props = {
  /** The 3D room behind the black is drawn and can be shown. */
  ready: boolean;
  /** The circle starts to open: the page behind it begins its own arrival. */
  onOpen(how: "portal" | "skip"): void;
  /** Nothing of the intro is left on the screen. */
  onDone(byKey: boolean): void;
};

const Letters = ({ text }: { text: string }) => (
  <>
    {[...text].map((c, i) => <i key={i}>{c === " " ? "\u00a0" : c}</i>)}
    <canvas width={0} height={0} />
  </>
);

/**
 * Black, a pixel hand, one real click, the typed words, and the hole that opens.
 * The typing comes after the click because no browser lets a page make a sound before it.
 */
export function Intro({ ready, onOpen, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const press = useRef<(byKey: boolean) => void>(() => {});
  const leave = useRef<() => void>(() => {});
  const isReady = useRef(ready);
  isReady.current = ready;
  const call = useRef({ onOpen, onDone });
  call.current = { onOpen, onDone };
  const [touch] = useState(() => window.matchMedia("(hover: none)").matches);
  const words = touch ? tap : click;
  /** On a phone the same scene is told in less time. */
  const pace = touch ? 0.66 : 1;

  useEffect(() => {
    const el = root.current!;
    const find = <T extends Element>(q: string) => el.querySelector<T>(q)!;
    const title = find<HTMLElement>(".intro__name"), text = find<HTMLElement>(".intro__line"), ask = find<HTMLElement>(".intro__ask");
    const dot = find<HTMLElement>(".intro__dot"), black = find<HTMLElement>(".intro__black"), edge = find<SVGPathElement>(".intro__rim path");
    const hand = find<HTMLCanvasElement>(".intro__hand");
    const still = prefersReduced();
    let stage: "setting" | "waiting" | "typing" | "pressed" | "gone" = "setting";
    const machine = still ? null : new Typewriter();
    let live = true;
    let byKey = false;
    /** A click that came before there was anything to click on. */
    let early: boolean | null = null;
    let typing: gsap.core.Timeline | null = null;
    let tapping: gsap.core.Timeline | null = null;
    let opening: gsap.core.Timeline | null = null;
    let blink: gsap.core.Tween | null = null;

    /** drop: how far below the centre the pixel waits, so that the hand and its words stand in the middle. */
    const view = { w: 0, h: 0, px: 6, drop: 0 };
    const measure = () => {
      view.w = el.clientWidth;
      view.h = el.clientHeight;
      view.px = Math.min(9, Math.max(5, Math.round(Math.min(view.w, view.h * 1.3) / 125)));
      view.drop = still ? 0 : view.px * 15;
      el.style.setProperty("--px", `${view.px}px`);
      el.style.setProperty("--drop", `${view.drop}px`);
    };
    measure();

    const lines = { name: new PixelLine(title, [0.13, 0.13, 0.07, 0.04]), line: new PixelLine(text, [0.16, 0.09]), ask: new PixelLine(ask, [0.16, 0.09]) };
    /** The cursor is one red block. Later it is the pixel the hand presses, and then the hole. */
    const block = (x: number, y: number, w: number, h: number) => gsap.set(dot, { x, y, scaleX: w / 10, scaleY: h / 10 });
    const follow = (l: PixelLine, node: HTMLElement) => {
      const size = parseFloat(getComputedStyle(node).fontSize);
      // The letters stand in the middle; the cursor hangs on to them.
      const shift = (l.width - l.end) / 2;
      node.style.transform = `translate3d(${shift.toFixed(1)}px,0,0)`;
      const w = size * 0.48, h = size * 0.74;
      block(node.offsetLeft - l.width / 2 + shift + l.end + (l.count ? size * 0.12 : -w / 2 + 0), node.offsetTop + (node.offsetHeight - h) / 2, w, h);
    };
    const type = (tl: gsap.core.Timeline, l: PixelLine, node: HTMLElement, gaps: (i: number) => number, at: number, hit: (i: number) => void) => {
      const state = { at: 0 };
      let t = at;
      for (let i = 0; i < l.length; i++) {
        tl.fromTo(state, { at: i + 0.01 }, { at: i + 1, duration: Math.min(gaps(i), 0.12), ease: "none", immediateRender: false, onStart: () => hit(i), onUpdate: () => { l.show(state.at); follow(l, node); } }, t);
        t += gaps(i);
      }
      return t;
    };

    /* The hand taps in steps of whole pixels, just above the red one, and never touches it by itself. */
    const REST = 3;
    const lift = (cells: number) => { hand.style.setProperty("--lift", String(cells)); };
    const wait = () => {
      if (stage !== "setting") return;
      stage = "waiting";
      el.classList.add("is-waiting");
      if (still) return;
      const s = { up: REST };
      tapping = gsap.timeline({ repeat: -1, repeatDelay: 0.85, delay: 0.5, onUpdate: () => lift(Math.round(s.up)) })
        .to(s, { up: 1, duration: 0.13, ease: "none" })
        .to(s, { up: REST, duration: 0.24, ease: "none" }, "+=0.09")
        .to(s, { up: 1, duration: 0.13, ease: "none" }, "+=0.1")
        .to(s, { up: REST, duration: 0.3, ease: "none" }, "+=0.09");
      blink = gsap.to(dot, { opacity: 0.35, duration: 0.01, repeat: -1, repeatDelay: 0.55, yoyo: true });
    };

    /** The pixel, and the hand above it. */
    const settle = () => {
      const { w, h, px, drop } = view;
      title.style.transform = text.style.transform = "";
      block(w / 2 - px, h / 2 - px + drop, px * 2, px * 2);
    };

    /** Uneven typing can be heard. The cursor blinks until the room behind has finished loading, but never for long. */
    const calm = (tl: gsap.core.Timeline) => {
      const since = performance.now();
      let last = since, quiet = since;
      tl.pause();
      const look = () => {
        if (!live || stage !== "typing") return gsap.ticker.remove(look);
        const now = performance.now();
        if (now - last > 50 || !isReady.current) quiet = now;
        last = now;
        if (now - quiet > 120 || now - since > 2500) {
          dot.style.opacity = "1";
          gsap.ticker.remove(look);
          return void tl.play();
        }
        dot.style.opacity = (now - since) % 1000 < 560 ? "1" : "0";
      };
      // On the ticker, which would otherwise fall asleep here and wake up with a jump over the first letters.
      gsap.ticker.add(look);
    };

    /** The first scene: nothing at all, then the red pixel, then the hand and what it asks for. */
    const intro = () => {
      // The first letter ever drawn is slow to draw. It is done here, before anything is shown, so the rhythm holds.
      Object.values(lines).forEach((l) => [0.4, 1.4, 0].forEach((at) => l.show(at)));
      const tl = gsap.timeline({ onComplete: wait });
      typing = tl;
      settle();
      tl.set(dot, { opacity: 1 }, touch ? 0 : 0.4).set(dot, { opacity: 0 }, 0.62 * pace).set(dot, { opacity: 1 }, 0.76 * pace);
      const grow = { part: 0 };
      tl.to(grow, { part: 1, duration: 0.38, ease: "none", onUpdate: () => drawHand(hand, grow.part) }, touch ? 0.5 : 0.9);
      tl.add(() => {
        lines.ask.show(lines.ask.length);
        el.classList.add("can-skip");
      }, touch ? 0.7 : 1.2);
      if (early !== null) press.current(early);
    };

    /** The click was made: the hand goes, the pixel becomes the cursor, and the machine types. */
    const tell = () => {
      const pixel = () => ({ x: gsap.getProperty(dot, "x"), y: gsap.getProperty(dot, "y"), scaleX: gsap.getProperty(dot, "scaleX"), scaleY: gsap.getProperty(dot, "scaleY") });
      const tl = gsap.timeline({ onComplete: enter });
      typing = tl;
      const from = pixel();
      follow(lines.name, title);
      const to = pixel();
      gsap.set(dot, from);
      const GO = 0.26 * pace;
      const grow = { part: 1 };
      tl.add(() => el.classList.add("is-telling"), GO);
      tl.to(grow, { part: 0, duration: 0.18, ease: "none", onUpdate: () => drawHand(hand, grow.part) }, GO);
      tl.fromTo(dot, from, { ...to, duration: 0.32, ease: "power3.inOut", immediateRender: false }, GO);
      tl.add(() => calm(tl), GO + 0.38);
      /** Each letter sounds from where it stands. */
      const keys = (word: string, gain: number) => (i: number) => {
        const kind: Sound = word[i] === " " ? "space" : "key";
        machine?.play(kind, (i / (word.length - 1)) * 2 - 1, gain);
      };
      let t = type(tl, lines.name, title, (i) => NAME[i % NAME.length] * (touch ? 0.8 : 1), GO + 0.4, keys(name, 1));
      tl.add(() => machine?.play("return", 0, 0.9), t + 0.03);
      tl.set(dot, { opacity: 0 }, t + 0.16 * pace).set(dot, { opacity: 1 }, t + 0.32 * pace);
      tl.add(() => follow(lines.line, text), t + 0.46 * pace);
      t = type(tl, lines.line, text, () => LINE * (touch ? 0.78 : 1), t + 0.52 * pace, keys(line, 0.85));
      // The words step down and make room, and the cursor shrinks to the pixel that opens.
      const go = t + 0.3 * pace;
      tl.add(() => {
        el.classList.add("is-low");
        title.style.transform = text.style.transform = "none";
      }, go);
      tl.to(dot, { x: () => view.w / 2 - view.px, y: () => view.h / 2 - view.px, scaleX: () => view.px / 5, scaleY: () => view.px / 5, duration: 0.42 * (touch ? 0.8 : 1), ease: "power3.inOut" }, go);
    };

    /** Everything is told. If the room is still loading, the pixel blinks until it is there. */
    const enter = () => {
      if (stage !== "typing") return;
      const since = performance.now();
      const look = () => {
        if (!live || stage !== "typing") return;
        const held = performance.now() - since;
        if (isReady.current || held > 7000) {
          stage = "pressed";
          return open();
        }
        dot.style.opacity = held % 1000 < 560 ? "1" : "0";
        requestAnimationFrame(look);
      };
      look();
    };

    const finish = () => {
      if (stage === "gone") return;
      stage = "gone";
      machine?.end();
      call.current.onDone(byKey);
    };
    const fade = (how: "portal" | "skip") => {
      call.current.onOpen(how);
      opening = gsap.timeline({ onComplete: finish }).to(el, { opacity: 0, duration: 0.45, ease: "power2.out" });
    };

    const open = () => {
      if (!live) return;
      const { w, h, px } = view;
      const cx = w / 2, cy = h / 2, far = Math.hypot(w, h) / 2 + 20;
      dot.style.visibility = "hidden";
      el.classList.add("is-open");
      call.current.onOpen("portal");
      const s = { r: px, cell: px };
      const draw = () => {
        const { mask, rim } = portal(w, h, cx, cy, s.r, s.cell);
        black.style.clipPath = mask;
        edge.setAttribute("d", rim);
        edge.style.strokeWidth = String(Math.max(2, px * 0.6 * (1 - s.r / far)));
      };
      draw();
      opening = gsap.timeline({ onUpdate: draw, onComplete: finish })
        // Out of the pixel at once, a breath, and then past the edges of the window.
        .to(s, { r: Math.min(w, h) * 0.2, duration: 0.26, ease: "power3.out" }, 0)
        .to(s, { r: far, duration: 0.86, ease: "power2.inOut" }, 0.2)
        .to(s, { cell: 1, duration: 0.5, ease: "power1.in" }, 0.05)
        .to(edge, { opacity: 0, duration: 0.3 }, 0.7);
    };

    press.current = (key) => {
      // Someone in a hurry: an early click counts, a second one makes the machine type faster.
      if (stage === "setting") {
        if (!typing) return void (early = key);
        typing.progress(1);
      }
      if (stage === "typing") return void typing?.timeScale(3);
      if (stage !== "waiting") return;
      byKey = key;
      allow(bus.reelVideo);
      tapping?.kill();
      blink?.kill();
      gsap.set(dot, { opacity: 1 });
      if (still) {
        stage = "pressed";
        return fade("portal");
      }
      stage = "typing";
      el.classList.add("is-pressed");
      machine?.play("press");
      lift(0);
      gsap.set(dot, { x: view.w / 2 - view.px * 2.5, y: view.h / 2 - view.px * 0.1 + view.drop, scaleX: (view.px * 5) / 10, scaleY: (view.px * 1.1) / 10 });
      tell();
    };
    leave.current = () => {
      if (stage === "pressed" || stage === "gone") return;
      stage = "pressed";
      allow(bus.reelVideo);
      typing?.kill();
      tapping?.kill();
      blink?.kill();
      fade("skip");
    };

    const keys = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (e.key === "Escape") {
        byKey = true;
        leave.current();
      } else if ((e.key === "Enter" || e.key === " ") && !(e.target as HTMLElement).closest?.(".intro__skip")) {
        e.preventDefault();
        press.current(true);
      }
    };
    const resize = new ResizeObserver(() => {
      if (stage === "pressed" || stage === "gone") return;
      measure();
      if (stage === "waiting") settle();
    });
    resize.observe(el);
    document.addEventListener("keydown", keys);

    // Letters are measured, so the real font has to be there. It is never waited for long.
    Promise.race([Promise.all([document.fonts.load('800 40px "Mona Sans Variable"'), document.fonts.ready]), new Promise((r) => setTimeout(r, 1500))]).then(() => {
      if (!live) return;
      if (!still) return intro();
      Object.values(lines).forEach((l) => l.show(l.length));
      drawHand(hand, 1);
      el.classList.add("is-low", "can-skip");
      settle();
      gsap.set(dot, { opacity: 1 });
      wait();
      if (early !== null) press.current(early);
    });

    return () => {
      live = false;
      machine?.end();
      typing?.kill();
      tapping?.kill();
      opening?.kill();
      blink?.kill();
      resize.disconnect();
      document.removeEventListener("keydown", keys);
    };
  }, []);

  return (
    <div className="intro" ref={root} style={{ "--hand-w": HAND_SIZE.w, "--hand-h": HAND_SIZE.h, "--tip-x": HAND_SIZE.tipX } as CSSProperties}>
      <div className="intro__black">
        <div className="intro__words" aria-hidden="true">
          <p className="intro__name"><Letters text={name} /></p>
          <p className="intro__line"><Letters text={line} /></p>
        </div>
        <p className="intro__ask" aria-hidden="true"><Letters text={words} /></p>
        <canvas className="intro__hand" width={HAND_SIZE.w} height={HAND_SIZE.h} aria-hidden="true" />
        <span className="intro__dot" aria-hidden="true" />
        <button className="intro__press" data-cursor="link" onClick={() => press.current(false)} aria-label={`${name}. ${line} ${words}`} />
        <button className="intro__skip" onClick={() => leave.current()}>{skip}</button>
      </div>
      <svg className="intro__rim" aria-hidden="true"><path /></svg>
    </div>
  );
}
