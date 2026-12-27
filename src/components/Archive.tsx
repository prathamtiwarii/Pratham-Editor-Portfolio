import { ArrowLeft, CaretLeft, CaretRight } from "@phosphor-icons/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { heavier, projects, site, videoOf } from "../content";
import { around, bus, setScene } from "../lib/bus";
import { ScrollTrigger } from "../lib/motion";
import { sound } from "../lib/sound";
import { phoneFull, PlayerBar, toggle, toggleMute, turnWide } from "./PlayerBar";
import "../styles/player.css";
import "../styles/archive.css";

const last = projects.length - 1;
const isUpright = () => window.innerWidth < window.innerHeight;

/**
 * The page's side of the screening room. The room itself is drawn behind it;
 * here are the ten real buttons on the ten screens, the names and the player.
 */
export function Archive() {
  const root = useRef<HTMLElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const dwell = useRef(0);
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(-1);
  const [failed, setFailed] = useState(false);
  const film = projects[index];
  const playing = open >= 0 ? projects[open] : null;

  /** Puts a film on the main screen, or in front on a phone. */
  const show = useCallback((i: number) => {
    window.clearTimeout(dwell.current);
    bus.main = (i + projects.length) % projects.length;
    setIndex(bus.main);
  }, []);

  const stop = useCallback(() => {
    const el = bus.video;
    bus.reveal = false;
    if (document.fullscreenElement === el) void document.exitFullscreen();
    if (!el) return;
    el.pause();
    // Stops the download of a large original as soon as it is not needed.
    el.removeAttribute("src");
    el.load();
  }, []);

  const start = useCallback((i: number) => {
    const el = bus.video;
    if (!el) return;
    bus.reveal = false;
    bus.over = -1;
    bus.open = i;
    show(i);
    setFailed(false);
    setOpen(i);
    el.src = videoOf(projects[i]);
    el.muted = sound.muted;
    // Asked for inside the click, so the browser allows sound when the screen has arrived.
    el.play().catch(() => {});
    el.pause();
    // The room has to fill the window while a film is open.
    const box = root.current!.getBoundingClientRect();
    if (box.top > 1) window.scrollBy({ top: box.top });
    else if (box.bottom < window.innerHeight - 1) window.scrollBy({ top: box.bottom - window.innerHeight });
  }, [show]);

  const close = useCallback(() => {
    if (bus.open < 0) return;
    const from = bus.open;
    bus.open = -1;
    setOpen(-1);
    stop();
    if (document.activeElement?.closest(".archive__desk")) bus.screens[from]?.focus({ preventScroll: true });
  }, [stop]);

  const step = useCallback((by: number) => start((bus.open + by + projects.length) % projects.length), [start]);

  const full = useCallback(() => {
    const el = bus.video;
    if (!el) return;
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (el.requestFullscreen) el.requestFullscreen().then(() => projects[bus.open]?.format === "wide" && turnWide(), () => {});
    else phoneFull(el);
  }, []);

  useLayoutEffect(() => {
    bus.view = view.current;
    bus.label = label.current;
    video.current = bus.video;
    const el = bus.video;
    const broken = () => el?.hasAttribute("src") && !heavier(el) && setFailed(true);
    el?.addEventListener("error", broken);
    // The programme: when a clip is over, the next film rolls onto the main screen.
    bus.onEnded = () => {
      if (bus.over >= 0 || isUpright()) return false;
      show(bus.main === last ? 0 : bus.main + 1);
      return true;
    };
    return () => {
      el?.removeEventListener("error", broken);
      bus.view = bus.label = null;
      bus.onEnded = () => false;
      bus.open = -1;
      bus.over = -1;
    };
  }, [show]);

  useEffect(() => {
    const el = root.current!;
    const follow = (self: ScrollTrigger) => { bus.work = self.progress; };
    // Nothing can be chosen in a dark room: before the lights come on the screens do not answer.
    const light = (on: boolean) => {
      bus.lit = on;
      view.current?.classList.toggle("is-lit", on);
    };
    // Asked of the page itself: while it is still being put together a trigger may answer too early.
    const past = (self: ScrollTrigger) => self.start > 0 && self.scroll() >= self.start;
    const leaving = (on: boolean) => view.current?.classList.toggle("is-leaving", on);
    const triggers = [
      ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: follow, onRefresh: follow }),
      ScrollTrigger.create({
        trigger: el, start: "top bottom", end: "bottom top",
        onToggle: (self) => setScene("work", self.isActive),
        onRefresh: (self) => self.isActive && setScene("work", true),
      }),
      ScrollTrigger.create({
        trigger: el, start: () => (isUpright() ? "top 99%" : "top 60%"), end: "max",
        onToggle: (self) => light(past(self)),
        onRefresh: (self) => light(past(self)),
      }),
      // The room stands still while the page slides over it, so the words wait until both are in line.
      ScrollTrigger.create({
        trigger: el, start: "top 14%", end: "max",
        onToggle: (self) => view.current?.classList.toggle("is-here", past(self)),
        onRefresh: (self) => view.current?.classList.toggle("is-here", past(self)),
      }),
      ScrollTrigger.create({
        trigger: el, start: "top 40%", end: "bottom 72%",
        onToggle: (self) => { bus.front = self.isActive; },
        onRefresh: (self) => { bus.front = self.isActive; },
      }),
      // The room stands still while the page moves on: the words go first, before they would slide over the film.
      ScrollTrigger.create({ trigger: el, start: "bottom 97%", end: "max", onToggle: (self) => leaving(past(self)), onRefresh: (self) => leaving(past(self)) }),
      // Scrolling on is always allowed. It simply puts the film away.
      ScrollTrigger.create({ trigger: el, start: "top 65%", end: () => (isUpright() ? "bottom 74%" : "bottom 40%"), onToggle: (self) => !self.isActive && close() }),
    ];
    // The room is drawn into the space between the title and the name of the film.
    const name = new ResizeObserver(() => {
      if (!isUpright()) return;
      const title = view.current!.querySelector<HTMLElement>(".archive__intro")!;
      bus.head = title.offsetTop + title.offsetHeight + 10;
      bus.foot = view.current!.offsetHeight - label.current!.offsetTop + 14;
    });
    name.observe(label.current!);
    name.observe(view.current!);
    const settle = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      cancelAnimationFrame(settle);
      name.disconnect();
      triggers.forEach((t) => t.kill());
    };
  }, [close]);

  const watching = open >= 0;
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("is-watching", watching);
    // Set by hand: React would write the whole class list and wipe out the marks the scrolling has left there.
    view.current!.classList.toggle("is-open", watching);
    if (!watching) return;
    const measure = () => {
      const stage = document.querySelector<HTMLElement>(".stage");
      if (desk.current && stage) bus.desk = desk.current.offsetHeight + stage.offsetHeight - view.current!.offsetHeight + 20;
    };
    measure();
    const size = new ResizeObserver(measure);
    size.observe(desk.current!);
    desk.current!.querySelector<HTMLElement>(".player__bar button")?.focus({ preventScroll: true });
    const keys = (e: globalThis.KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
      const target = e.target as HTMLElement;
      const key = e.key.toLowerCase();
      if ((key === " " && target.closest("button, a")) || (key.startsWith("arrow") && target.closest("input"))) return;
      const act = ({
        escape: close, arrowright: () => step(1), arrowleft: () => step(-1),
        " ": () => toggle(bus.video!), k: () => toggle(bus.video!), m: () => toggleMute(bus.video!), f: full,
      } as Record<string, () => void>)[key];
      if (!act) return;
      e.preventDefault();
      act();
    };
    document.addEventListener("keydown", keys);
    return () => {
      size.disconnect();
      document.removeEventListener("keydown", keys);
      document.documentElement.classList.remove("is-watching");
    };
  }, [watching, close, step, full]);

  const enter = (i: number, wait: number) => {
    if (bus.open >= 0) return;
    bus.over = i;
    window.clearTimeout(dwell.current);
    // Crossing the stage quickly does not make the main screen flicker through every film.
    dwell.current = window.setTimeout(() => show(i), wait);
  };
  const leave = (i: number) => {
    window.clearTimeout(dwell.current);
    if (bus.over === i) bus.over = -1;
  };
  const press = (i: number) => {
    if (swipe.current.moved) return;
    if (bus.open === i) return toggle(bus.video!);
    if (bus.open < 0 && isUpright() && i !== bus.main) return show(i);
    start(i);
  };
  const walk = (e: KeyboardEvent, i: number) => {
    const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!by || bus.open >= 0) return;
    e.preventDefault();
    bus.screens[Math.min(Math.max(i + by, 0), last)]?.focus({ preventScroll: true });
  };

  /* On a phone a finger turns the stage, and a throw carries it on. Up and down still scrolls the page. */
  const swipe = useRef({ on: false, moved: false, x: 0, v: 0, last: 0, at: 0 });
  const down = (e: PointerEvent) => {
    swipe.current = { v: 0, last: 0, at: 0, on: isUpright() && e.isPrimary && !(e.target as HTMLElement).closest(".archive__desk"), moved: false, x: e.clientX };
  };
  const pull = (e: PointerEvent) => {
    const s = swipe.current;
    if (!s.on || (e.pointerType === "mouse" && !e.buttons)) return;
    const dx = e.clientX - s.x;
    if (!s.moved && Math.abs(dx) < 8) return;
    // The first few pixels only decide that this is a swipe; the stage starts from rest.
    if (!s.moved) [s.moved, s.x, s.last, s.at] = [true, e.clientX, e.clientX, e.timeStamp];
    const gap = e.timeStamp - s.at;
    if (gap > 0) {
      s.v += ((e.clientX - s.last) / gap - s.v) * Math.min(1, gap / 40);
      [s.last, s.at] = [e.clientX, e.timeStamp];
    }
    if (bus.open >= 0) return;
    bus.dragging = true;
    bus.swipe = (e.clientX - s.x) * bus.grip;
  };
  const up = (e: PointerEvent) => {
    const s = swipe.current;
    if (!s.on) return;
    s.on = false;
    if (!s.moved) return;
    const dx = e.clientX - s.x;
    // A finger that rests before it lifts throws nothing.
    const speed = e.timeStamp - s.at > 90 ? 0 : s.v;
    if (bus.open >= 0) {
      if (e.type === "pointerup" && Math.abs(dx) > (Math.abs(speed) > 0.3 ? 24 : window.innerWidth * 0.22)) step(dx < 0 ? 1 : -1);
    } else {
      // The stage runs out the way a thrown thing does, and stops at the film nearest to that place.
      const here = (bus.angles[bus.main] ?? 0) - bus.swipe;
      const rest = here - (e.type === "pointerup" ? speed * 190 * bus.grip : 0);
      let next = bus.main;
      bus.angles.forEach((a, i) => { if (Math.abs(around(a - rest)) < Math.abs(around(bus.angles[next] - rest))) next = i; });
      if (next === bus.main && Math.abs(speed) > 0.3 && Math.abs(dx) > 20) next += dx < 0 ? 1 : -1;
      bus.dragging = false;
      bus.swipe = 0;
      show(next);
    }
    // The click that belongs to this finger is not a choice.
    window.setTimeout(() => { s.moved = false; }, 60);
  };

  return (
    <section className="archive" id="work" ref={root}>
      <div
        className="archive__view" ref={view} data-stage="work"
        onPointerDown={down} onPointerMove={pull} onPointerUp={up} onPointerCancel={up}
      >
        <header className="archive__intro">
          <h2>{site.work.title}</h2>
          <p>{site.work.text}</p>
        </header>

        <button
          className="archive__main" ref={(el) => { bus.mainScreen = el; }} tabIndex={-1} aria-hidden="true" data-cursor="play"
          disabled={watching} onClick={() => start(bus.main)}
        />
        <div className="archive__stage" role="group" aria-label="Films">
          {projects.map((p, i) => (
            <button
              key={p.slug} ref={(el) => { bus.screens[i] = el; }} className={`archive__screen is-${p.format} ${i === open ? "is-front" : ""}`}
              data-cursor={i === open ? "link" : "play"} aria-label={i === open ? `Play or pause ${p.title}` : `Watch ${p.title}`}
              onPointerEnter={(e) => e.pointerType === "mouse" && !isUpright() && enter(i, 110)} onPointerLeave={() => leave(i)}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && (isUpright() ? show(i) : enter(i, 0))} onBlur={() => leave(i)}
              onKeyDown={(e) => walk(e, i)} onClick={() => press(i)}
            />
          ))}
        </div>

        <div className="archive__label" ref={label} aria-hidden={watching}>
          <button className="archive__turn" onClick={() => show(index - 1)} aria-label="Previous film"><CaretLeft size={26} weight="light" /></button>
          <div className="archive__name" key={film.slug}>
            <h3><span>{film.title}</span></h3>
            <p><span>{film.category}, {film.duration}</span></p>
          </div>
          <button className="archive__turn" onClick={() => show(index + 1)} aria-label="Next film"><CaretRight size={26} weight="light" /></button>
        </div>

        {playing && (
          <div className="archive__desk" ref={desk} role="group" aria-label={`Now watching ${playing.title}`}>
            <div className="archive__about" key={playing.slug}>
              <h3>{playing.title}</h3>
              {failed
                ? <p role="alert">This film could not be loaded. Check that the video file is still in its folder.</p>
                : <p>{playing.description}</p>}
            </div>
            <PlayerBar film={video} full={false} duration={playing.duration} onFull={full} />
            <div className="archive__steps">
              <button onClick={() => step(-1)} aria-label="Previous film"><CaretLeft size={24} weight="light" /></button>
              <button onClick={() => step(1)} aria-label="Next film"><CaretRight size={24} weight="light" /></button>
            </div>
            <button className="archive__back" onClick={close}><ArrowLeft size={20} weight="light" /><span>{site.work.back}</span></button>
          </div>
        )}
      </div>
    </section>
  );
}
