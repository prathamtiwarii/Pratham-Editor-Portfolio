import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { flushSync } from "react-dom";
import { projects, type Project } from "./content";
import { bus } from "./lib/bus";
import { prefersReduced, ScrollTrigger } from "./lib/motion";
import { loadStage, wants3D } from "./lib/stage";
import { About } from "./components/About";
import { Archive } from "./components/Archive";
import { Approach } from "./components/Approach";
import { Contact } from "./components/Contact";
import { Cursor } from "./components/Cursor";
import { Header } from "./components/Header";
import { Hero } from "./components/Hero";
import { Opening } from "./components/Opening";
import { Services } from "./components/Services";
import { Showreel } from "./components/Showreel";
import { StageLayer } from "./components/StageLayer";
import { Theatre } from "./components/Theatre";
import { Work } from "./components/Work";

type Origin = { slug: string; el: HTMLElement };

const theatreFrame = () => document.querySelector<HTMLElement>(".theatre__frame");

/** The thumbnail to shrink back into, if it is on screen right now. */
function landing(slug: string, origin: Origin | null) {
  const el =
    origin?.slug === slug && origin.el.isConnected
      ? origin.el
      : document.querySelector<HTMLElement>(`[data-frame="${slug}"]`);
  if (!el) return null;
  const box = el.getBoundingClientRect();
  return box.bottom > 0 && box.top < window.innerHeight ? el : null;
}

/** Morphs a thumbnail into the player and back where the browser supports it. */
function morph(update: () => void, before: HTMLElement | null, after: () => HTMLElement | null) {
  if (prefersReduced() || !document.startViewTransition) return update();
  if (before) {
    before.style.viewTransitionName = "frame";
    before.classList.add("is-framed");
  }
  let landed: HTMLElement | null = null;
  const transition = document.startViewTransition(() => {
    before?.classList.remove("is-framed");
    if (before) before.style.viewTransitionName = "";
    update();
    landed = after();
    landed?.classList.add("is-framed");
    if (landed) landed.style.viewTransitionName = "frame";
  });
  transition.finished.finally(() => {
    landed?.classList.remove("is-framed");
    if (landed) landed.style.viewTransitionName = "";
  });
}

export function App() {
  // Decided before the first paint. Without 3D the page keeps its flat layout.
  const [deep, setDeep] = useState(wants3D);
  const [Stage, setStage] = useState<ComponentType<{ letters: string; shots: string[] }> | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("has-stage", deep);
    ScrollTrigger.refresh();
  }, [deep]);

  useEffect(() => {
    if (!deep) return;
    const flat = () => setDeep(false);
    bus.onReady = () => setReady(true);
    bus.onTooSlow = flat;
    loadStage().then((stage) => setStage(() => stage), flat);
    return () => {
      bus.onReady = bus.onTooSlow = () => {};
    };
  }, [deep]);

  const [active, setActive] = useState<Project | null>(null);
  const activeRef = useRef<Project | null>(null);
  activeRef.current = active;
  const origin = useRef<Origin | null>(null);

  const open = useCallback((project: Project, el: HTMLElement) => {
    origin.current = { slug: project.slug, el };
    morph(() => flushSync(() => setActive(project)), el, theatreFrame);
  }, []);

  const close = useCallback(() => {
    const slug = activeRef.current?.slug;
    if (!slug) return;
    morph(
      () => flushSync(() => setActive(null)),
      theatreFrame(),
      () => landing(slug, origin.current),
    );
  }, []);

  const step = useCallback((by: number) => {
    setActive((current) => {
      const at = projects.findIndex((p) => p.slug === current?.slug);
      return projects[(at + by + projects.length) % projects.length];
    });
  }, []);

  return (
    <>
      <a className="skip" href="#work">Skip to the work</a>
      <Header />
      {deep && Stage && <StageLayer Stage={Stage} open={active} ready={ready} />}
      <main>
        {deep ? (
          <>
            <Opening ready={ready} onOpen={open} />
            {Stage ? <Archive /> : <section className="archive" id="work" />}
          </>
        ) : (
          <>
            <Hero />
            <Showreel />
            <Work onOpen={open} />
          </>
        )}
        <Services onOpen={open} covered={!!active} />
        <Approach onOpen={open} covered={!!active} />
        <About />
        <Contact />
      </main>
      {active && <Theatre project={active} onClose={close} onStep={step} />}
      <div className="grain" aria-hidden="true" />
      <Cursor />
    </>
  );
}
