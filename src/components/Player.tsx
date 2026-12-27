import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { heavier } from "../content";
import { begin } from "../lib/sound";
import { phoneFull, PlayerBar, toggle, toggleMute, touchFilm, turnWide } from "./PlayerBar";
import "../styles/player.css";

type Props = {
  src: string;
  poster?: string;
  title: string;
  format: "wide" | "tall";
  /** Shown before the file has told us its length. */
  duration?: string;
  frameClass?: string;
  /** Listen for shortcuts on the whole page, used by the full screen theatre. */
  globalKeys?: boolean;
  /** Nobody pressed play on this film, so the browser may hold back its sound. */
  alone?: boolean;
};

export function Player({ src, poster, title, format, duration, frameClass = "", globalKeys, alone }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const film = video.current!;
    begin(film).catch(() => {});
    const onFull = () => setFull(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", onFull);
    return () => {
      document.removeEventListener("fullscreenchange", onFull);
      // Stops the download of a large original as soon as the player closes.
      film.pause();
      film.removeAttribute("src");
      film.load();
    };
  }, []);

  const jump = (by: number) => {
    const film = video.current!;
    film.currentTime = Math.min(Math.max(film.currentTime + by, 0), film.duration || 0);
  };
  const toggleFull = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (root.current?.requestFullscreen) return void root.current.requestFullscreen().then(() => format === "wide" && turnWide(), () => {});
    phoneFull(video.current!);
  };

  const onKey = (e: KeyboardEvent | globalThis.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target as HTMLElement;
    const key = e.key.toLowerCase();
    if (key === " " && target.closest("button, a")) return;
    const action = {
      " ": () => toggle(video.current!),
      k: () => toggle(video.current!),
      arrowright: () => jump(5),
      arrowleft: () => jump(-5),
      m: () => toggleMute(video.current!),
      f: toggleFull,
    }[key];
    if (!action) return;
    e.preventDefault();
    action();
  };
  const latestKey = useRef(onKey);
  latestKey.current = onKey;
  useEffect(() => {
    if (!globalKeys) return;
    const listen = (e: globalThis.KeyboardEvent) => latestKey.current(e);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, [globalKeys]);

  return (
    <div className={`player player--${format}`} ref={root} onKeyDown={globalKeys ? undefined : onKey}>
      <div className={`player__frame ${frameClass}`}>
        <video
          ref={video} src={src} poster={poster || undefined} playsInline preload="auto" aria-label={title}
          onClick={() => touchFilm(video.current!)} onError={(e) => e.currentTarget.hasAttribute("src") && !heavier(e.currentTarget) && setFailed(true)}
        />
        {failed && <p className="player__error" role="alert">This film could not be loaded. Check that the video file is still in its folder.</p>}
      </div>
      <PlayerBar film={video} full={full} duration={duration} onFull={toggleFull} spoken={alone} />
    </div>
  );
}
