import { useEffect, useRef, useState, type CSSProperties } from "react";
import { projectBySlug, site, type Project } from "../content";
import { unpacker } from "../lib/alpha";
import { gsap, prefersReduced, ScrollTrigger, useMotion } from "../lib/motion";
import { likeFilm } from "../lib/sound";
import "../styles/edit.css";

const DIR = "media/edit/";
const STILLS = ["footage", "backdrop", "typeback", "speaker", "scenes", "type"];
const SOUNDS = ["voice", "music", "effects"] as const;
const CELL = { w: 800, h: 450 };

declare global {
  interface Window { EDIT_SOUND?: Record<(typeof SOUNDS)[number], string> }
}

/** Safari plays the file but drops its transparency, so it gets a packed one. ?packed shows that one anywhere. */
const PACKED = /Apple/.test(navigator.vendor) || /[?&]packed\b/.test(location.search);

type Desk = { ctx: AudioContext; gains: GainNode[]; buffers: AudioBuffer[]; running: AudioBufferSourceNode[] };

async function openDesk(ctx: AudioContext): Promise<Desk> {
  if (!window.EDIT_SOUND) {
    await new Promise<void>((done, fail) => {
      const tag = document.createElement("script");
      tag.src = `./${DIR}sound.js`;
      tag.onload = () => done();
      tag.onerror = fail;
      document.head.append(tag);
    });
  }
  const buffers = await Promise.all(
    SOUNDS.map((s) => ctx.decodeAudioData(Uint8Array.from(atob(window.EDIT_SOUND![s]), (c) => c.charCodeAt(0)).buffer)),
  );
  const gains = SOUNDS.map(() => {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(ctx.destination);
    return gain;
  });
  return { ctx, gains, buffers, running: [] };
}

/** One finished moment from a real project, held apart so each layer can be seen, heard and switched off. */
export function OpenEdit({ onOpen, covered }: { onOpen: (p: Project, el: HTMLElement) => void; covered: boolean }) {
  const { title, text, layers, sounds, listen, mute, together, apart, watch, project } = site.edit;
  const film = projectBySlug(project);
  const root = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvases = useRef<(HTMLCanvasElement | null)[]>([]);
  const desk = useRef<Desk>(null);
  const speaker = useRef<AudioContext>(null);
  const follow = useRef<ScrollTrigger>(null);
  const [shown, setShown] = useState(() => layers.map(() => true));
  const [heard, setHeard] = useState(() => sounds.map(() => false));
  const [near, setNear] = useState(false);
  const [seen, setSeen] = useState(false);
  const [open, setOpen] = useState(true);
  const [focus, setFocus] = useState(-1);
  const loud = heard.some(Boolean);
  const live = seen && !covered && (loud || !prefersReduced());

  useEffect(() => {
    const close = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "60% 0px" });
    const inside = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.15 });
    close.observe(root.current!);
    inside.observe(root.current!);
    return () => {
      close.disconnect();
      inside.disconnect();
    };
  }, []);

  /* One film holds all six layers side by side, so they can never drift apart. */
  useEffect(() => {
    const el = video.current;
    if (!el || !live) return;
    const pens = canvases.current.map((c) => c!.getContext("2d")!);
    const whole = PACKED ? unpacker(1920, 720) : null;
    let last = 0;
    let call = 0;
    const byFrame = "requestVideoFrameCallback" in el;
    const next = () => (call = byFrame ? el.requestVideoFrameCallback(paint) : requestAnimationFrame(paint));
    const play = (offset: number) => {
      const d = desk.current;
      if (!d) return;
      d.running.forEach((s) => s.stop());
      d.running = d.buffers.map((buffer, i) => {
        const source = d.ctx.createBufferSource();
        source.buffer = buffer;
        // Heard on and on, even where the picture stands still.
        source.loop = true;
        source.connect(d.gains[i]);
        source.start(0, offset % buffer.duration);
        return source;
      });
    };
    function paint() {
      if (el!.readyState >= 2 && (whole || !PACKED)) {
        const from = whole ? whole.draw(el!) : el!;
        const cw = whole ? 640 : CELL.w, ch = whole ? 360 : CELL.h;
        pens.forEach((pen, i) => {
          pen.clearRect(0, 0, CELL.w, CELL.h);
          pen.drawImage(from, (i % 3) * cw, Math.floor(i / 3) * ch, cw, ch, 0, 0, CELL.w, CELL.h);
        });
        deck.current?.classList.add("is-live");
      }
      if (el!.readyState >= 2) {
        if (el!.currentTime < last) play(el!.currentTime);
        last = el!.currentTime;
      }
      next();
    }
    const start = () => play(el.currentTime);
    el.addEventListener("playing", start);
    if (loud) void desk.current?.ctx.resume().catch(() => {});
    el.play().catch(() => {});
    if (!el.paused && el.readyState > 2) start();
    // A phone that saves power may hold the picture back. The sound does not wait for it.
    const alone = window.setTimeout(() => desk.current?.running.length || start(), 500);
    next();
    return () => {
      el.removeEventListener("playing", start);
      if (byFrame) el.cancelVideoFrameCallback(call);
      else cancelAnimationFrame(call);
      clearTimeout(alone);
      whole?.end();
      el.pause();
      desk.current?.running.forEach((s) => s.stop());
      if (desk.current) desk.current.running = [];
    };
    // Sound starting is a new run: picture and sound begin together.
  }, [live, loud, near]);

  useEffect(() => {
    const d = desk.current;
    d?.gains.forEach((g, i) => g.gain.setTargetAtTime(heard[i] ? 1 : 0, d.ctx.currentTime, 0.03));
  }, [heard]);

  useEffect(() => () => void speaker.current?.close().catch(() => {}), []);

  const hear = async (next: boolean[]) => {
    if (next.some(Boolean)) {
      // Inside the tap itself: later an iPhone would not let it speak.
      likeFilm();
      speaker.current ??= new AudioContext();
      void speaker.current.resume().catch(() => {});
    }
    if (next.some(Boolean) && !desk.current) {
      try {
        desk.current = await openDesk(speaker.current!);
      } catch {
        return;
      }
    }
    setHeard(next);
  };

  useMotion(root, (el) => {
    const planes = deck.current!;
    // The film comes apart while it scrolls into view. After a press, the button decides.
    const apart = { at: 0 };
    planes.style.setProperty("--open", "0");
    follow.current = gsap.to(apart, {
      at: 1, ease: "power2.inOut", scrollTrigger: { trigger: el.querySelector(".edit__stage"), start: "top 72%", end: "center 52%", scrub: 0.4 },
      onUpdate: () => planes.style.setProperty("--open", apart.at.toFixed(4)),
    }).scrollTrigger!;
    const tilt = { x: gsap.quickTo(planes, "--tilt-x", { duration: 0.7, ease: "power3" }), y: gsap.quickTo(planes, "--tilt-y", { duration: 0.7, ease: "power3" }) };
    const stage = el.querySelector<HTMLElement>(".edit__stage")!;
    const lean = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const box = stage.getBoundingClientRect();
      tilt.x(((e.clientX - box.left) / box.width - 0.5) * 2);
      tilt.y(((e.clientY - box.top) / box.height - 0.5) * 2);
    };
    const rest = () => { tilt.x(0); tilt.y(0); };
    stage.addEventListener("pointermove", lean);
    stage.addEventListener("pointerleave", rest);
    gsap.from(el.querySelectorAll(".edit__switch"), {
      xPercent: 12, opacity: 0, duration: 0.8, ease: "expo.out", stagger: 0.035,
      scrollTrigger: { trigger: el.querySelector(".edit__desk"), start: "top 85%", once: true },
    });
    return () => {
      stage.removeEventListener("pointermove", lean);
      stage.removeEventListener("pointerleave", rest);
      follow.current?.kill();
    };
  });

  const pull = () => {
    follow.current?.kill();
    setOpen(!open);
    gsap.to(deck.current, { "--open": open ? 0 : 1, duration: prefersReduced() ? 0 : 1.1, ease: "expo.inOut" });
  };

  return (
    <div className="edit" ref={root}>
      <div className="edit__stage">
        <div className={`edit__deck ${focus >= 0 ? "has-focus" : ""}`} ref={deck}>
          {layers.map((name, i) => (
            <div
              key={name} className={`edit__layer ${shown[i] ? "" : "is-off"} ${focus === i ? "is-focus" : ""}`}
              style={{ "--i": i } as CSSProperties} aria-hidden="true"
            >
              <img src={`${DIR}${STILLS[i]}.webp`} alt="" loading="lazy" decoding="async" />
              <canvas ref={(c) => { canvases.current[i] = c; }} width={CELL.w} height={CELL.h} />
            </div>
          ))}
        </div>
        {near && <video ref={video} src={`${DIR}layers.${PACKED ? "mp4" : "webm"}`} muted loop playsInline preload="auto" tabIndex={-1} aria-hidden="true" />}
      </div>
      <div className="edit__desk">
        <h3>{title}</h3>
        <p>{text}</p>
        <div className="edit__switches" role="group" aria-label="Picture layers">
          {layers.map((name, i) => (
            <button
              key={name} className="edit__switch" aria-pressed={shown[i]} data-cursor="link"
              onClick={() => setShown(shown.map((on, n) => (n === i ? !on : on)))}
              onPointerEnter={(e) => e.pointerType === "mouse" && setFocus(i)} onPointerLeave={() => setFocus(-1)}
            >
              <i />{name}
            </button>
          ))}
        </div>
        <div className="edit__switches" role="group" aria-label="Sound layers">
          {sounds.map((name, i) => (
            <button
              key={name} className="edit__switch" aria-pressed={heard[i]} data-cursor="link"
              onClick={() => hear(heard.map((on, n) => (n === i ? !on : on)))}
            >
              <i />{name}
            </button>
          ))}
        </div>
        <div className="edit__actions">
          <button className="button" data-magnet onClick={() => hear(sounds.map(() => !loud))}>{loud ? mute : listen}</button>
          <button className="edit__link" onClick={pull}><span>{open ? together : apart}</span></button>
          {film && (
            <button className="edit__link" onClick={() => onOpen(film, root.current!.querySelector<HTMLElement>(".edit__stage")!)}><span>{watch}</span></button>
          )}
        </div>
      </div>
    </div>
  );
}
