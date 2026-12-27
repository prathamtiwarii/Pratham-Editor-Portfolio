import { useRef, useState } from "react";
import { posterOf, projectBySlug, site, type Project } from "../content";
import { OpenEdit } from "./OpenEdit";
import { QuietClip } from "./QuietClip";
import { riseLines, useMotion } from "../lib/motion";
import "../styles/services.css";

/** Every claim sits next to the film that proves it. Choosing one brings its picture into the square. */
export function Services({ onOpen, covered }: { onOpen: (p: Project, el: HTMLElement) => void; covered: boolean }) {
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [last, setLast] = useState(-1);
  const items = site.services.items.map((item) => ({ ...item, film: projectBySlug(item.project)! })).filter((item) => item.film);

  useMotion(root, (el) => riseLines(el.querySelector("h2")!));

  const choose = (i: number) => {
    if (i === active) return;
    setLast(active);
    setActive(i);
  };

  return (
    <section className="services" id="services" ref={root}>
      <h2>{site.services.title}</h2>
      <OpenEdit onOpen={onOpen} covered={covered} />
      <div className="services__body">
        <ul className="services__list">
          {items.map((item, i) => (
            <li key={item.name} className={`service ${i === active ? "is-active" : ""}`}>
              <h3>
                <button onClick={() => choose(i)} aria-expanded={i === active} aria-controls={`service-${i}`}><span>{item.name}</span></button>
              </h3>
              <div className="service__more" id={`service-${i}`} inert={i !== active}>
                <div>
                  <p>{item.text}</p>
                  <button className="service__watch" onClick={() => onOpen(item.film, frame.current!)}><span>See {item.film.title}</span></button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="services__frame" ref={frame} aria-hidden="true" data-cursor="play" onClick={() => onOpen(items[active].film, frame.current!)}>
          {items.map((item, i) => (
            <div key={item.name} className={`plate is-${item.film.format} ${i === active ? "is-active" : i === last ? "is-last" : ""}`}>
              <img className="plate__soft" src={posterOf(item.film)} alt="" loading="lazy" decoding="async" />
              <div className="plate__film">
                <img src={posterOf(item.film)} alt="" loading="lazy" decoding="async" />
                {i === active && <QuietClip film={item.film} paused={covered} />}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
