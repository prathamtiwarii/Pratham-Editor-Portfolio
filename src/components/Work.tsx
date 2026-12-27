import { useRef } from "react";
import { projects, site, type Project } from "../content";
import { gsap, riseLines, useMotion, ScrollTrigger, EASE_OUT } from "../lib/motion";
import { WorkCard } from "./WorkCard";
import "../styles/work.css";

export function Work({ onOpen }: { onOpen: (p: Project, el: HTMLElement) => void }) {
  const root = useRef<HTMLElement>(null);

  useMotion(root, (el) => {
    riseLines(el.querySelector("h2")!);

    // Frames open like a gate, once, as they arrive.
    const frames = gsap.utils.toArray<HTMLElement>(".card__frame", el);
    gsap.set(frames, { clipPath: "inset(100% 0% 0% 0%)" });
    ScrollTrigger.batch(".card", {
      start: "top 90%",
      once: true,
      onEnter: (cards) =>
        gsap.to(cards.map((c) => c.querySelector(".card__frame")), {
          clipPath: "inset(0% 0% 0% 0%)",
          duration: 1.2,
          ease: EASE_OUT,
          stagger: 0.12,
          clearProps: "clipPath",
        }),
    });

    // The picture drifts slightly inside its frame.
    gsap.utils.toArray<HTMLElement>(".card__media", el).forEach((media) => {
      gsap.fromTo(media, { yPercent: -2.4 }, {
        yPercent: 2.4,
        ease: "none",
        scrollTrigger: { trigger: media.parentElement, start: "top bottom", end: "bottom top", scrub: true },
      });
    });
  });

  return (
    <section className="work" id="work" ref={root}>
      <header className="work__intro">
        <h2>{site.work.title}</h2>
        <p>
          {site.work.text} <span className="work__hint">{site.work.hint}</span>
          <span className="work__hint work__hint--touch">{site.work.hintTouch}</span>
        </p>
      </header>
      <div className="work__grid">
        {projects.map((p) => <WorkCard key={p.slug} project={p} onOpen={onOpen} />)}
      </div>
    </section>
  );
}
