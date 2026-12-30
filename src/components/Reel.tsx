import { Play } from "@phosphor-icons/react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { site } from "../content";
import { bus } from "../lib/bus";
import { mayStart } from "../lib/motion";
import { places, tell } from "../lib/pair";
import { begin } from "../lib/sound";
import { phoneFull, PlayerBar, toggle, toggleMute, touchFilm, turnWide } from "./PlayerBar";
import { ScrollHint } from "./ScrollHint";
import "../styles/player.css";
import "../styles/showreel.css";

/**
 * The controls of the two hero films, their names, and their manners. The
 * pictures belong to the room, or to the flat page behind this section.
 */
export function Reel({ here, flat, bring, next }: { here: boolean; flat?: boolean; bring?: () => void; next: () => number }) {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"waiting" | "asking" | "started" | "failed">("waiting");

  // The room's own effects have already run, so its video is there.
  useLayoutEffect(() => { video.current = bus.reelVideo; }, []);

  // The window decides where both films stand. The room and the page follow the same numbers.
  useLayoutEffect(() => {
    const el = root.current!;
    const place = () => {
      bus.pair = places(el.clientWidth, el.clientHeight);
      tell(document.documentElement, bus.pair);
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(el);
    return () => size.disconnect();
  }, []);

  useEffect(() => {
    const film = video.current!;
    const go = () => setState("started");
    const broken = () => film.hasAttribute("src") && setState("failed");
    film.addEventListener("playing", go);
    film.addEventListener("error", broken);
    if (film.error) broken();
    return () => {
      film.removeEventListener("playing", go);
      film.removeEventListener("error", broken);
    };
  }, []);

  // It starts by itself, with its sound, once its screen stands still. A browser that refuses gets a play button.
  useEffect(() => {
    if (!here || !site.showreel.video) return;
    if (bus.opening < 0.8 || (flat && !mayStart())) return setState((s) => (s === "waiting" ? "asking" : s));
    const film = video.current!;
    begin(film).catch(() => film.error || setState("asking"));
  }, [here]);

  const full = () => {
    const film = video.current!;
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (film.requestFullscreen) film.requestFullscreen().then(turnWide, () => {});
    else phoneFull(film);
  };
  const keys = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const film = video.current!;
    const key = e.key.toLowerCase();
    if (key === " " || (key.startsWith("arrow") && (e.target as HTMLElement).closest("input"))) return;
    const jump = (by: number) => { film.currentTime = Math.min(Math.max(film.currentTime + by, 0), film.duration || 0); };
    const act = ({ k: () => toggle(film), m: () => toggleMute(film), f: full, arrowright: () => jump(5), arrowleft: () => jump(-5) } as Record<string, () => void>)[key];
    if (!act) return;
    e.preventDefault();
    act();
  };

  return (
    <section className="showreel" id="showreel" ref={root} aria-label={site.showreel.label} onFocus={() => bus.opening < 0.9 && bring?.()} onKeyDown={keys}>
      <button className="showreel__play" data-cursor={state === "asking" ? "play" : "link"} onClick={() => touchFilm(video.current!)} aria-label="Play or pause the showreel">
        {state === "asking" && <Play weight="fill" />}
      </button>
      {!site.showreel.video && here && <p className="showreel__message">{site.showreel.emptyMessage}</p>}
      {state === "failed" && <p className="showreel__message" role="alert">The showreel could not be loaded. The work below is ready to watch.</p>}
      {site.showreel.video && <div className={`showreel__bar ${here ? "is-here" : ""}`}>
        <PlayerBar film={video} full={false} onFull={full} spoken />
      </div>}
      <p className={`showreel__name showreel__name--tall ${here ? "is-here" : ""}`}>{site.showreel.names.tall}</p>
      <p className={`showreel__name showreel__name--wide ${here ? "is-here" : ""}`}>{site.showreel.names.wide}</p>
      <p className={`showreel__role ${here ? "is-here" : ""}`}>{site.hero.role}</p>
      {here && <ScrollHint to={next} />}
    </section>
  );
}
