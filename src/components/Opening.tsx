import { useEffect, useLayoutEffect, useRef, type MouseEvent } from "react";
import type { Phase } from "../App";
import { projectBySlug, projects, site, type Project } from "../content";
import { bus, setScene } from "../lib/bus";
import { ScrollTrigger } from "../lib/motion";
import { proxyFor } from "../lib/proxy";
import { Reel } from "./Reel";
import "../styles/hero.css";
import "../styles/showreel.css";
import "../styles/opening.css";

const shotAt = (i: number) => projects.find((p) => p.title === site.hero.shots[i]) ?? projectBySlug(site.hero.shots[i] ?? "");
const between = (v: number, from: number, to: number) => Math.min(Math.max((v - from) / (to - from), 0), 1);

/** Screens of scrolling: the film stands still, the camera flies back to the name, rests, and the lights go down. */
const HOLD = 0.08, FLIGHT = 1.75, NAME = 0.42, DARK = 0.35;
const isUpright = () => window.innerWidth < window.innerHeight;
const ALL = HOLD + FLIGHT + NAME + DARK;

/** The showreel first, then the flight back out of its screen to the name in solid letters. */
export function Opening({ staged, phase, onOpen }: { staged: boolean; phase: Phase; onOpen: (p: Project, el: HTMLElement) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const shot = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    bus.shot = shot.current;
    bus.onShot = (i) => {
      if (i >= 0) label.current!.textContent = site.hero.shots[i] ?? "";
      label.current!.classList.toggle("is-on", i >= 0);
    };
    return () => {
      bus.shot = null;
      bus.onShot = () => {};
    };
  }, []);

  useEffect(() => {
    const el = root.current!;
    // Flying away stops the film. Coming back starts it again, unless the visitor had stopped it.
    let resting = false;
    const film = (near: boolean) => {
      const video = bus.reelVideo;
      if (!video) return void (resting ||= !near);
      if (!near) {
        // A film that has not begun yet starts when its screen is reached for the first time.
        if (!video.paused || !video.currentTime) resting = true;
        video.pause();
      } else if (resting) {
        resting = false;
        video.play().catch(() => {});
      }
    };
    let dark = 0, room = 0;
    const dim = () => el.style.setProperty("--dark", (dark * (1 - room)).toFixed(3));
    const read = (self: ScrollTrigger) => {
      const at = self.progress * ALL;
      const flown = between(at, HOLD, HOLD + FLIGHT);
      bus.opening = 1 - flown;
      el.style.setProperty("--reel", (1 - between(flown, 0, 0.12)).toFixed(3));
      el.style.setProperty("--out", (1 - between(flown, 0.8, 0.98)).toFixed(3));
      dark = between(at, ALL - DARK, ALL - 0.03);
      dim();
      el.classList.toggle("is-away", flown > 0.1);
      el.classList.toggle("is-flying", flown < 0.75);
      film(flown < 0.2);
      if (self.progress < 1) setScene("opening", true);
      else {
        if (bus.scene === "opening") setScene("opening", false);
        // The page's own film lies above every section, so it never stays behind after a jump.
        if (bus.reel) bus.reel.style.opacity = "0";
      }
    };
    const flight = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: read, onRefresh: read });
    // On a phone the dark is short: the room behind it comes on while this section still slides away.
    const enter = (self: ScrollTrigger) => {
      room = isUpright() ? between(self.progress, 0.06, 0.5) : 0;
      el.classList.toggle("is-past", self.progress > 0 && isUpright());
      dim();
    };
    const arrival = ScrollTrigger.create({ trigger: el, start: "bottom bottom", end: "bottom top", onUpdate: enter, onRefresh: enter });
    return () => {
      flight.kill();
      arrival.kill();
    };
  }, []);

  const click = (e: MouseEvent) => {
    const { clientX, clientY } = e;
    // A tap has only just told the scene where it is: let it look once.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const project = bus.over >= 0 && bus.scene === "opening" ? shotAt(bus.over) : undefined;
      if (project) onOpen(project, proxyFor(project, bus.box ?? { left: clientX, top: clientY, width: 1, height: 1 }));
    }));
  };

  return (
    <div className="opening is-flying" id="top" ref={root} style={{ height: `${(ALL + 1) * 100}svh` }}>
      {staged && <Reel here={phase === "here"} bring={() => window.scrollTo({ top: root.current!.offsetTop, behavior: "instant" })} next={() => root.current!.offsetTop + (HOLD + FLIGHT + 0.06) * window.innerHeight} />}
      <section className="hero hero--deep">
        <h1 className="sr-only">{site.fullName}</h1>
        <div className="hero__stage" data-stage="name" data-cursor="scrub" onClick={click} />
        <div className="hero__tag" ref={shot} aria-hidden="true"><span ref={label} /></div>
        <div className="hero__foot">
          <p className="hero__role">{site.hero.role}</p>
          <p className="hero__intro">{site.hero.intro}</p>
          <a className="button" href="#work" data-magnet>{site.hero.cta}</a>
        </div>
        {/* The lights go down before the screening room. */}
        <div className="opening__dark" aria-hidden="true" />
      </section>
    </div>
  );
}
