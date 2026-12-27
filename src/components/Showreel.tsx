import { Play } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Phase } from "../App";
import { reelSource, site } from "../content";
import { gsap, prefersReduced } from "../lib/motion";
import { Player } from "./Player";
import { ScrollHint } from "./ScrollHint";
import "../styles/showreel.css";

/** Data saver and reduced motion both mean: nothing starts by itself. */
const mayStart = () => !prefersReduced() && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** The showreel without the 3D room: the page itself carries the screen in, in CSS perspective. */
export function Showreel({ phase }: { phase: Phase }) {
  const { label, poster, emptyMessage } = site.showreel;
  const video = reelSource();
  const root = useRef<HTMLElement>(null);
  const [started, setStarted] = useState<"" | "alone" | "pressed">("");
  const [message, setMessage] = useState("");
  const first = useRef(phase);

  useLayoutEffect(() => {
    if (phase !== "flying") return;
    const screen = root.current!.querySelector(".showreel__screen")!;
    const tween = gsap.timeline()
      .fromTo(screen, { z: -9000, rotationY: -46, rotationX: 9, rotationZ: -5 }, { z: 90, rotationY: 3, rotationX: 0, rotationZ: 0, duration: 1.2, ease: "power2.out" }, 0.08)
      .to(screen, { z: 0, rotationY: 0, duration: 0.42, ease: "power2.inOut", clearProps: "transform" }, 1.26);
    return () => void tween.progress(1).kill();
  }, [phase]);

  useEffect(() => {
    if (phase === "here" && first.current !== "here" && video && mayStart()) setStarted((s) => s || "alone");
  }, [phase, video]);

  // The play button is replaced by the player: keep the focus there.
  useEffect(() => {
    if (started === "pressed") root.current!.querySelector<HTMLElement>(".player__bar button")?.focus({ preventScroll: true });
  }, [started]);

  // Whoever scrolls on is done watching: nothing keeps playing out of sight.
  useEffect(() => {
    if (!started) return;
    const film = root.current!.querySelector("video")!;
    const seen = new IntersectionObserver(([e]) => !e.isIntersecting && film.pause(), { threshold: 0.35 });
    seen.observe(film);
    return () => seen.disconnect();
  }, [started]);

  return (
    <section className="showreel showreel--flat" id="showreel" ref={root} aria-label={label}>
      <div className="showreel__screen">
        {started ? (
          <Player src={video} poster={poster} title={label} format="wide" alone={started === "alone"} />
        ) : (
          <>
            {poster && <img className="showreel__poster" src={poster} alt="" decoding="async" />}
            <button className="showreel__play" data-cursor="play" onClick={() => (video ? setStarted("pressed") : setMessage(emptyMessage))} aria-label="Play the showreel">
              {phase === "here" && <Play weight="fill" />}
            </button>
            <p className="showreel__message" role="status">{message}</p>
          </>
        )}
      </div>
      {phase === "here" && <ScrollHint to={() => root.current!.offsetTop + root.current!.offsetHeight} />}
    </section>
  );
}
