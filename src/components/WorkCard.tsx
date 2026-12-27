import { Play } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { posterOf, previewOf, type Project } from "../content";
import { prefersReduced } from "../lib/motion";

type Props = { project: Project; onOpen: (p: Project, el: HTMLElement) => void };

/**
 * Hover plays a short silent preview. Sliding across the frame skims it, the
 * way an editor skims a clip in a bin. Nothing is downloaded before the hover.
 */
export function WorkCard({ project, onOpen }: Props) {
  const button = useRef<HTMLButtonElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const idle = useRef(0);
  const wanted = useRef(-1);
  const [loaded, setLoaded] = useState(false);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (!hover) return;
    const film = video.current!;
    film.play().catch(() => {});
    let frame = requestAnimationFrame(function paint() {
      if (film.duration) button.current?.style.setProperty("--at", String(film.currentTime / film.duration));
      frame = requestAnimationFrame(paint);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(idle.current);
      film.pause();
    };
  }, [hover]);

  const seek = () => {
    const film = video.current;
    if (!film || wanted.current < 0 || film.seeking) return;
    film.currentTime = wanted.current;
    wanted.current = -1;
  };

  const enter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || prefersReduced()) return;
    setLoaded(true);
    setHover(true);
  };
  const skim = (e: PointerEvent) => {
    const film = video.current;
    if (!hover || !film?.duration || Math.abs(e.movementX) < 1) return;
    const box = button.current!.getBoundingClientRect();
    film.pause();
    wanted.current = Math.min(Math.max((e.clientX - box.left) / box.width, 0), 0.99) * film.duration;
    seek();
    clearTimeout(idle.current);
    idle.current = window.setTimeout(() => film.play().catch(() => {}), 320);
  };

  return (
    <article className={`card card--${project.size} card--${project.format}`}>
      <button
        ref={button}
        className={`card__frame ${hover ? "is-live" : ""}`}
        data-frame={project.slug}
        data-cursor="play"
        onClick={() => onOpen(project, button.current!)}
        onPointerEnter={enter}
        onPointerMove={skim}
        onPointerLeave={() => setHover(false)}
        aria-label={`Watch ${project.title}`}
      >
        <span className="card__media">
          <img src={posterOf(project)} alt="" loading="lazy" decoding="async" />
          {loaded && <video ref={video} src={previewOf(project)} muted loop playsInline preload="auto" onSeeked={seek} />}
        </span>
        <span className="card__head" aria-hidden="true" />
        <span className="card__play" aria-hidden="true"><Play weight="fill" /></span>
      </button>
      <div className="card__text">
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        <p className="card__meta"><span>{project.category}</span><span>{project.duration}</span></p>
      </div>
    </article>
  );
}
