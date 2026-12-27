import { useRef } from "react";
import { site } from "../content";
import { gsap, SplitText, useMotion } from "../lib/motion";
import "../styles/about.css";

export function About() {
  const root = useRef<HTMLElement>(null);
  const { title, statement, facts, portrait } = site.about;

  useMotion(root, (el) => {
    // Pulled into focus like a lens.
    const title = el.querySelector("h2")!;
    gsap.fromTo(title, { filter: window.innerWidth < 600 ? "blur(9px)" : "blur(22px)", opacity: 0.25, letterSpacing: "0.04em" }, { filter: "blur(0px)", opacity: 1, letterSpacing: "-0.035em", ease: "none", scrollTrigger: { trigger: title, start: "top 95%", end: "top 58%", scrub: 0.3 } });
    const text = el.querySelector(".about__statement")!;
    const split = SplitText.create(text, { type: "words" });
    // Read at the visitor's own pace, one word at a time.
    gsap.from(split.words, {
      opacity: 0.22,
      ease: "none",
      stagger: 0.05,
      scrollTrigger: { trigger: text, start: "top 80%", end: "bottom 55%", scrub: 0.35 },
    });
    return () => split.revert();
  });

  return (
    <section className={`about ${portrait ? "has-portrait" : ""}`} id="about" ref={root}>
      <h2>{title}</h2>
      {portrait && <img className="about__portrait" src={portrait} alt={site.fullName} loading="lazy" decoding="async" />}
      <p className="about__statement">{statement}</p>
      <dl className="about__facts">
        {facts.map((f) => (
          <div key={f.label}>
            <dt>{f.label}</dt>
            <dd>{f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
