import { CornersIn, CornersOut, Pause, Play, SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type RefObject } from "react";
import { sound } from "../lib/sound";
import { clock } from "../lib/time";


/** Play, seek, sound and full screen for any video element. The same bar everywhere on the site. */
export function PlayerBar({ film, full, duration, onFull, spoken }: {
  film: RefObject<HTMLVideoElement | null>; full: boolean; duration?: string; onFull: () => void;
  /** Says in words that the sound is off, for a film the browser would only start silent. */
  spoken?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const time = useRef<HTMLSpanElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(sound.muted);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const el = film.current!;
    const read = () => {
      setPlaying(!el.paused);
      setMuted(el.muted);
    };
    const wait = () => setLoading(true);
    const go = () => setLoading(false);
    read();
    if (el.readyState > 2) go();
    const on: [string, () => void][] = [["play", read], ["pause", read], ["volumechange", read], ["waiting", wait], ["loadstart", wait], ["playing", go], ["canplay", go]];
    on.forEach(([name, run]) => el.addEventListener(name, run));
    let frame = 0;
    const paint = () => {
      // The bar may be gone one frame before it is told so.
      if (!root.current) return;
      const at = el.duration ? el.currentTime / el.duration : 0;
      root.current!.style.setProperty("--at", String(at));
      range.current!.value = String(at * 1000);
      range.current!.setAttribute("aria-valuetext", `${clock(el.currentTime)} of ${clock(el.duration)}`);
      time.current!.textContent = clock(el.currentTime);
      frame = requestAnimationFrame(paint);
    };
    paint();
    return () => {
      cancelAnimationFrame(frame);
      on.forEach(([name, run]) => el.removeEventListener(name, run));
    };
  }, [film]);

  return (
    <div className="player__bar" ref={root}>
      <button onClick={() => toggle(film.current!)} aria-label={playing ? "Pause" : "Play"}>
        {playing ? <Pause size={22} weight="fill" /> : <Play size={22} weight="fill" />}
      </button>
      <div className={`player__track ${loading ? "is-loading" : ""}`}>
        <input
          ref={range} type="range" min={0} max={1000} step="any" defaultValue={0} aria-label="Seek"
          onInput={(e) => {
            const el = film.current!;
            if (el.duration) el.currentTime = (Number(e.currentTarget.value) / 1000) * el.duration;
          }}
        />
      </div>
      <span className="player__time"><span ref={time}>0:00</span> / {duration ?? clock(film.current?.duration ?? NaN)}</span>
      <button className={spoken && muted ? "player__sound" : undefined} onClick={() => toggleMute(film.current!)} aria-label={muted ? "Turn sound on" : "Mute"}>
        {muted ? <SpeakerSlash size={22} weight="light" /> : <SpeakerHigh size={22} weight="light" />}
        {spoken && muted && <span>Turn sound on</span>}
      </button>
      <button onClick={onFull} aria-label={full ? "Leave full screen" : "Full screen"}>
        {full ? <CornersIn size={22} weight="light" /> : <CornersOut size={22} weight="light" />}
      </button>
    </div>
  );
}

export const toggle = (el: HTMLVideoElement) => (el.paused ? void el.play().catch(() => {}) : el.pause());
/** A click on the picture itself. If the browser held back the sound, that is what the first click is for. */
export const touchFilm = (el: HTMLVideoElement) => {
  if (!el.paused && el.muted && !sound.muted) el.muted = false;
  else toggle(el);
};
export const toggleMute = (el: HTMLVideoElement) => {
  sound.muted = !el.muted;
  el.muted = sound.muted;
};
/** A wide film fills a phone only when the phone lies on its side. Phones that allow it are turned by the site. */
export const turnWide = () => {
  const way = screen.orientation as (ScreenOrientation & { lock?: (to: string) => Promise<void> }) | undefined;
  if (window.innerWidth < window.innerHeight) way?.lock?.("landscape").catch(() => {});
};
/** iPhone only offers full screen on the video element itself. */
export const phoneFull = (el: HTMLVideoElement) => (el as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
