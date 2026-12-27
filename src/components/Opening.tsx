import { useEffect, useLayoutEffect, useRef, type MouseEvent } from "react";
import { projectBySlug, projects, site, type Project } from "../content";
import { bus, setScene } from "../lib/bus";
import { gsap, ScrollTrigger, useMotion } from "../lib/motion";
import { proxyFor } from "../lib/proxy";
import { Showreel } from "./Showreel";
import "../styles/hero.css";
import "../styles/opening.css";

const letters = [...site.name.toUpperCase()];
const shotAt = (i: number) => projects.find((p) => p.title === site.hero.shots[i]) ?? projectBySlug(site.hero.shots[i] ?? "");
/** Screens of scrolling for the flight, then for the still black screen. */
const FLIGHT = 1.9;

/** The name in solid letters, then the flight over it into the empty showreel screen. */
export function Opening({ ready, onOpen }: { ready: boolean; onOpen: (p: Project, el: HTMLElement) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const shot = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const stage = useRef<HTMLDivElement>(null);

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
    const reel = el.querySelector<HTMLElement>(".showreel")!;
    const flight = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: () => `+=${window.innerHeight * FLIGHT}`,
      onUpdate: ({ progress }) => {
        bus.opening = progress;
        const arrived = Math.min(Math.max((progress - 0.9) / 0.09, 0), 1);
        reel.style.setProperty("--in", String(arrived));
        reel.classList.toggle("is-in", arrived > 0.5);
        // Flying back out of the screen also stops the film on it.
        if (arrived < 0.5) reel.querySelector("video")?.pause();
        el.classList.toggle("is-flying", progress > 0.3);
        setScene("opening", progress < 1);
      },
      onRefresh: (self) => {
        bus.opening = self.progress;
        reel.style.setProperty("--in", self.progress >= 1 ? "1" : "0");
        reel.classList.toggle("is-in", self.progress >= 1);
        if (self.progress < 1) setScene("opening", true);
        else if (bus.scene === "opening") setScene("opening", false);
      },
    });
    return () => flight.kill();
  }, []);

  useMotion(root, () => {
    gsap.from(".hero__foot > *", { y: 24, opacity: 0, duration: 1, ease: "expo.out", stagger: 0.08, delay: 0.5, clearProps: "all" });
    gsap.fromTo(".hero__foot", { "--out": 0 }, {
      "--out": 1,
      ease: "none",
      scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${window.innerHeight * 0.5}`, scrub: true },
    });
  });

  const click = (e: MouseEvent) => {
    const { clientX, clientY } = e;
    // A tap has only just told the scene where it is: let it look once.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const project = bus.over >= 0 && bus.scene === "opening" ? shotAt(bus.over) : undefined;
      if (project) onOpen(project, proxyFor(project, bus.box ?? { left: clientX, top: clientY, width: 1, height: 1 }));
    }));
  };

  return (
    <div className="opening" id="top" ref={root}>
      <section className={`hero hero--deep ${ready ? "is-ready" : ""}`}>
        <h1 className="sr-only">{site.fullName}</h1>
        <div className="hero__stage" data-stage="name" data-cursor="scrub" ref={stage} onClick={click}>
          <span className="hero__name hero__wait" aria-hidden="true">
            <span className="hero__dim">{letters.map((l, i) => <span key={i}>{l}</span>)}</span>
          </span>
        </div>
        <div className="hero__tag" ref={shot} aria-hidden="true"><span ref={label} /></div>
        <div className="hero__foot">
          <p className="hero__role">{site.hero.role}</p>
          <p className="hero__intro">{site.hero.intro}</p>
          <a className="button" href="#work" data-magnet>{site.hero.cta}</a>
        </div>
      </section>
      <Showreel
        pinned
        bring={() => window.scrollTo({ top: root.current!.offsetTop + window.innerHeight * (FLIGHT + 0.02), behavior: "instant" })}
      />
    </div>
  );
}
