import { Play } from "@phosphor-icons/react";
import { useRef } from "react";
import { posterOf, projectBySlug, site, type Project } from "../content";
import { gsap, riseLines, useMotion } from "../lib/motion";
import { QuietClip } from "./QuietClip";
import "../styles/approach.css";

/** One film that says how he works, shown large and whole, and the five things he does under it. */
export function Approach({ onOpen, covered }: { onOpen: (p: Project, el: HTMLElement) => void; covered: boolean }) {
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const { title, steps, feature } = site.approach;
  const film = projectBySlug(feature.project)!;

  useMotion(root, (el) => {
    // Cut through the middle, and the two halves slide back into one.
    const title = el.querySelector("h2")!;
    title.classList.add("is-cut");
    gsap.fromTo(title, { "--cut": 1 }, { "--cut": 0, ease: "power2.out", scrollTrigger: { trigger: title, start: "top 95%", end: "top 55%", scrub: 0.3 } });

    // The frame opens like a shutter, and film and background move at different depths.
    const box = el.querySelector(".feature")!;
    const wide = window.matchMedia("(min-width: 801px)").matches;
    gsap.fromTo(".feature__room", { clipPath: "inset(22% 14% 22% 14%)" }, { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger: box, start: "top 92%", end: "top 30%", scrub: 0.4 } });
    gsap.fromTo(".feature__soft", { yPercent: -7 }, { yPercent: 7, ease: "none", scrollTrigger: { trigger: box, start: "top bottom", end: "bottom top", scrub: 0.5 } });
    if (wide) gsap.fromTo(".feature__film", { y: 70 }, { y: 0, ease: "none", scrollTrigger: { trigger: box, start: "top 92%", end: "center center", scrub: 0.4 } });
    riseLines(el.querySelector(".feature__text h3")!);

    const track = el.querySelector<HTMLElement>(".track")!;
    const cells = [...el.querySelectorAll<HTMLElement>(".step")];
    el.classList.add("is-scrubbed");
    // Where each step begins along the line, measured on layout changes and never while scrolling.
    let starts: number[] = [];
    const measure = () => {
      const sideways = cells[1].offsetLeft > cells[0].offsetLeft;
      starts = cells.map((c) => (sideways ? c.offsetLeft / track.offsetWidth : c.offsetTop / track.offsetHeight));
    };
    measure();
    const line = { at: 0 };
    gsap.to(line, {
      at: 1, ease: "none", scrollTrigger: { trigger: track, start: "top 88%", end: "bottom 62%", scrub: 0.35, onRefresh: measure },
      onUpdate: () => {
        track.style.setProperty("--at", line.at.toFixed(4));
        cells.forEach((c, i) => c.classList.toggle("is-lit", line.at > 0 && line.at >= starts[i]));
      },
    });
    return () => {
      el.classList.remove("is-scrubbed");
      title.classList.remove("is-cut");
    };
  });

  const watch = () => onOpen(film, frame.current!);

  return (
    <section className="approach" id="approach" ref={root}>
      <h2 data-text={title}>{title}</h2>
      <div className={`feature is-${film.format}`}>
        <div className="feature__room" aria-hidden="true"><img className="feature__soft" src={posterOf(film)} alt="" loading="lazy" decoding="async" /></div>
        <div className="feature__text">
          <h3>{feature.title}</h3>
          <p>{feature.text}</p>
          <button className="feature__play" onClick={watch}><i><Play size={22} weight="fill" /></i><span>{feature.watch}</span></button>
        </div>
        <div className="feature__film" ref={frame} aria-hidden="true" data-cursor="play" onClick={watch}>
          <img src={posterOf(film)} alt="" loading="lazy" decoding="async" />
          <QuietClip film={film} paused={covered} />
        </div>
      </div>
      <ol className="track">
        {steps.map((step) => (
          <li className="step" key={step.name}>
            <h3>{step.name}</h3>
            <p>{step.text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
