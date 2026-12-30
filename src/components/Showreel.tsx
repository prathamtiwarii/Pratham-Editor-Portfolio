import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { Phase } from "../App";
import { bus } from "../lib/bus";
import { gsap } from "../lib/motion";
import { PairFilm } from "./PairFilm";
import { Reel } from "./Reel";

/** The two hero films without the 3D room: the page itself carries them in, in CSS perspective. */
export function Showreel({ phase }: { phase: Phase }) {
  const root = useRef<HTMLDivElement>(null);
  const pair = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  // Known at once, because the controls next to it look for the film first thing.
  const known = useCallback((film: HTMLVideoElement | null) => { bus.reelVideo = video.current = film; }, []);

  useLayoutEffect(() => {
    if (phase !== "flying") return;
    const tween = gsap.timeline()
      .fromTo(pair.current, { z: -9000, rotationY: -46, rotationX: 9, rotationZ: -5 }, { z: 90, rotationY: 3, rotationX: 0, rotationZ: 0, duration: 1.2, ease: "power2.out" }, 0.08)
      .to(pair.current, { z: 0, rotationY: 0, duration: 0.42, ease: "power2.inOut", clearProps: "transform" }, 1.26);
    return () => void tween.progress(1).kill();
  }, [phase]);

  // Whoever scrolls on is done watching: nothing keeps playing out of sight.
  useEffect(() => {
    const film = video.current!;
    const seen = new IntersectionObserver(([e]) => !e.isIntersecting && film.pause(), { threshold: 0.35 });
    seen.observe(root.current!);
    return () => seen.disconnect();
  }, []);

  return (
    <div className="flat" ref={root}>
      <div className="pair" ref={pair} aria-hidden="true"><PairFilm ref={known} still /><i className="pair__line" /></div>
      <Reel here={phase === "here"} flat next={() => root.current!.offsetTop + root.current!.offsetHeight} />
    </div>
  );
}
