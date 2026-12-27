import { useRef } from "react";
import { site } from "../content";
import { bus, setScene } from "../lib/bus";
import { ScrollTrigger, useMotion } from "../lib/motion";
import { BrandLogo } from "./BrandLogo";
import "../styles/contact.css";

/** Closes the way the hero opened: the playhead crosses the words and lights them. */
export function Contact() {
  const root = useRef<HTMLElement>(null);
  const { headline, text, links } = site.contact;

  useMotion(root, (el) => {
    const title = el.querySelector<HTMLElement>(".contact__title")!;
    el.classList.add("is-scrubbed");
    // The 3D light behind the words stands exactly where this playhead is.
    let box = { left: 0, width: 0 };
    const light = (progress: number) => {
      title.style.setProperty("--at", String(progress));
      bus.contactX = box.left + box.width * progress;
    };
    const measure = (self: ScrollTrigger) => {
      box = title.getBoundingClientRect();
      light(self.progress);
    };
    ScrollTrigger.create({
      trigger: el, start: "top bottom", end: "max",
      onToggle: (self) => setScene("contact", self.isActive || self.progress === 1),
      onRefresh: (self) => setScene("contact", self.progress > 0),
      onUpdate: (self) => self.progress > 0 && setScene("contact", true),
      onLeaveBack: () => setScene("contact", false),
    });
    ScrollTrigger.create({
      trigger: title,
      start: "top 85%",
      // Clamped to the end of the page, so the words always finish lighting up.
      end: "clamp(bottom 62%)",
      scrub: true,
      onUpdate: ({ progress }) => light(progress),
      onRefresh: measure,
    });
    return () => el.classList.remove("is-scrubbed");
  });

  return (
    <section className="contact" id="contact" ref={root}>
      <h2 className="contact__title">
        <span className="contact__dim">{headline.map((l) => <span key={l}>{l} </span>)}</span>
        <span className="contact__lit" aria-hidden="true">{headline.map((l) => <span key={l}>{l} </span>)}</span>
        <i aria-hidden="true" />
      </h2>
      <div className="contact__body">
        <p>{text}</p>
        <ul className="contact__links">
          {links.map((l) => (
            <li key={l.label}>
              <a className={`contact__link is-${l.logo}`} href={l.url} {...(/^https/.test(l.url) ? { target: "_blank", rel: "noreferrer" } : {})}>
                <BrandLogo name={l.logo} />
                <span className="contact__who"><span className="contact__on">{l.label}</span> <span className="contact__name">{l.name}</span></span>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <footer className="footer">
        <span>© {new Date().getFullYear()} {site.fullName}</span>
        <a href="#top">Back to top</a>
      </footer>
    </section>
  );
}
