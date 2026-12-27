import { useEffect, useRef, useState } from "react";
import { previewOf, type Project } from "../content";
import { prefersReduced } from "../lib/motion";

/**
 * The short silent clip of a film, over its own still. It loads and plays only
 * while most of it is on screen, so two of them never run at the same time.
 */
export function QuietClip({ film, paused }: { film: Project; paused: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [seen, setSeen] = useState(false);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.6 });
    watch.observe(video.current!);
    return () => watch.disconnect();
  }, []);

  const live = seen && !paused;
  useEffect(() => {
    const el = video.current!;
    if (!live || prefersReduced()) return;
    const src = previewOf(film);
    // The still stands for a moment before it starts to move.
    const start = window.setTimeout(() => {
      if (el.getAttribute("src") !== src) el.src = src;
      el.play().catch(() => {});
    }, 700);
    return () => {
      clearTimeout(start);
      el.pause();
    };
  }, [live, film]);

  return (
    <video
      ref={video} className={`quiet ${playing ? "is-on" : ""}`} muted loop playsInline preload="none" tabIndex={-1} aria-hidden="true"
      onPlaying={() => setPlaying(true)}
    />
  );
}
