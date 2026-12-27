import { Play } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { site } from "../content";
import { gsap, prefersReduced, useMotion } from "../lib/motion";
import { Player } from "./Player";
import "../styles/showreel.css";

/** Black and waiting until content.js names a film, then a full player. */
export function Showreel({ pinned = false, bring }: { pinned?: boolean; bring?: () => void }) {
  const { label, video, poster, emptyMessage } = site.showreel;
  const root = useRef<HTMLElement>(null);
  const head = useRef<HTMLSpanElement>(null);
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState("");

  useMotion(root, () => {
    if (pinned) return;
    // The screen grows to full width, like the lights going down.
    gsap.from(".showreel__screen", {
      scale: 0.84,
      ease: "none",
      scrollTrigger: { trigger: root.current, start: "top bottom", end: "top 12%", scrub: true },
    });
  });

  // The play button is replaced by the player: bring all of it into view and keep the focus there.
  useEffect(() => {
    if (!started) return;
    const screen = root.current!.querySelector(".showreel__screen")!;
    if (!pinned) screen.scrollIntoView({ block: "center" });
    screen.querySelector<HTMLElement>(".player__bar button")?.focus({ preventScroll: true });
  }, [started, pinned]);

  // Whoever scrolls on is done watching: nothing keeps playing out of sight.
  useEffect(() => {
    if (!started) return;
    const film = root.current!.querySelector("video")!;
    const seen = new IntersectionObserver(([e]) => !e.isIntersecting && film.pause(), { threshold: 0.35 });
    seen.observe(film);
    return () => seen.disconnect();
  }, [started]);

  const press = () => {
    if (video) return setStarted(true);
    setMessage(emptyMessage);
    if (prefersReduced()) return;
    gsap.fromTo(
      head.current,
      { xPercent: 0 },
      { keyframes: [{ xPercent: 7, duration: 0.5, ease: "power1.in" }, { xPercent: 0, duration: 0.6, ease: "power3.out" }], overwrite: true },
    );
  };

  return (
    <section className="showreel" id="showreel" ref={root} aria-label="Showreel" onFocus={() => !root.current!.classList.contains("is-in") && bring?.()}>
      <div className="showreel__screen">
        {started ? (
          <Player src={video} poster={poster} title={label} format="wide" />
        ) : (
          <>
            {poster && <img className="showreel__poster" src={poster} alt="" loading="lazy" decoding="async" />}
            <button className="showreel__play" data-cursor="play" onClick={press} aria-label="Play the showreel">
              <Play weight="fill" />
            </button>
            <p className="showreel__message" role="status">{message}</p>
            <div className="showreel__foot">
              <span>{label}</span>
            </div>
            <div className="showreel__line" aria-hidden="true"><span ref={head}><i /></span></div>
          </>
        )}
      </div>
    </section>
  );
}
