import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { reelSource, site } from "../content";
import { bus } from "../lib/bus";
import { mayStart } from "../lib/motion";
import { PAIR } from "../lib/pair";

/**
 * Both hero films in the page: one video that shows the part it is asked for.
 * On an upright phone the films stand one above the other, so there the short
 * one is painted next to the video, picture by picture, from the same file.
 */
export const PairFilm = forwardRef<HTMLVideoElement, { still?: boolean }>(function PairFilm({ still }, ref) {
  const video = useRef<HTMLVideoElement>(null);
  const second = useRef<HTMLCanvasElement>(null);
  useImperativeHandle(ref, () => video.current!, []);

  useEffect(() => {
    const film = video.current!;
    const pen = second.current!.getContext("2d")!;
    const { width, height } = second.current!;
    const paint = (from: HTMLVideoElement | HTMLImageElement, w: number, h: number) =>
      bus.pair.stacked && w && pen.drawImage(from, 0, 0, (w * PAIR.tall) / PAIR.w, h, 0, 0, width, height);
    let live = true, wait = 0;
    const exact = "requestVideoFrameCallback" in film;
    const next = () => { wait = exact ? film.requestVideoFrameCallback(draw) : requestAnimationFrame(draw); };
    const draw = () => {
      if (!live) return;
      if (film.readyState > 1) paint(film, film.videoWidth, film.videoHeight);
      next();
    };
    next();
    if (still && site.showreel.poster) {
      const image = new Image();
      image.onload = () => live && !film.currentTime && paint(image, image.naturalWidth, image.naturalHeight);
      image.src = site.showreel.poster;
    }
    // Both films end in the dark. Then their first picture comes back, ready to be played again.
    const over = () => { film.currentTime = 0; };
    film.addEventListener("ended", over);
    return () => {
      live = false;
      film.removeEventListener("ended", over);
      if (exact) film.cancelVideoFrameCallback(wait);
      else cancelAnimationFrame(wait);
    };
  }, [still]);

  return (
    <>
      <video
        className="pair__film" ref={video} src={reelSource() || undefined} poster={still ? site.showreel.poster || undefined : undefined}
        muted playsInline preload={location.hash || (still && !mayStart()) ? "none" : "auto"} tabIndex={-1}
      />
      <canvas className="pair__second" ref={second} width={404} height={720} />
    </>
  );
});
