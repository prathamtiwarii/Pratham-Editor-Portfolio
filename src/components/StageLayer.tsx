import { useEffect, useLayoutEffect, useRef, type ComponentType } from "react";
import { previewOf, projects, reelSource, site, type Project } from "../content";
import { bus } from "../lib/bus";

/**
 * The fixed picture behind the page: the 3D scene, a small silent clip for the
 * main screen and the real film for the screen that is open. Never both at once.
 */
export function StageLayer({ Stage, open, ready }: { Stage: ComponentType<{ letters: string; shots: string[] }>; open: Project | null; ready: boolean }) {
  const film = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const feature = useRef<HTMLDivElement>(null);
  const reel = useRef<HTMLVideoElement>(null);
  const show = useRef<HTMLDivElement>(null);
  const showVideo = useRef<HTMLVideoElement>(null);

  // Before the page's own effects, which look for the video.
  useLayoutEffect(() => {
    bus.film = film.current;
    bus.feature = feature.current;
    bus.video = reel.current;
    bus.reel = show.current;
    bus.reelVideo = showVideo.current;
    return () => { bus.film = bus.feature = bus.video = bus.reel = bus.reelVideo = null; };
  }, []);

  useEffect(() => {
    const el = video.current!;
    const big = reel.current!;
    const seen = () => film.current?.classList.add("is-on");
    const again = () => {
      if (!bus.onEnded()) el.play().catch(() => {});
    };
    el.addEventListener("playing", seen);
    el.addEventListener("ended", again);
    // Over a letter of the name the cursor offers to play it, next to it to scrub.
    bus.onOver = (over) => {
      const name = document.querySelector<HTMLElement>("[data-stage=name]");
      if (name) name.dataset.cursor = over >= 0 && bus.scene === "opening" ? "play" : "scrub";
    };
    bus.onSettled = (i) => {
      film.current?.classList.remove("is-on");
      if (i < 0) return el.pause();
      const src = previewOf(projects[i]);
      if (el.getAttribute("src") !== src) el.src = src;
      el.currentTime = 0;
      el.play().catch(() => {});
    };

    // The film starts when its screen stands in front of the camera, and the still goes when it really plays.
    const reveal = () => {
      if (bus.arrived < 0) return;
      feature.current!.classList.add("is-on");
      bus.reveal = true;
      clearTimeout(done);
      done = window.setTimeout(() => feature.current?.classList.add("is-done"), 1000);
    };
    let done = 0;
    const hide = () => {
      clearTimeout(done);
      feature.current!.classList.remove("is-on", "is-done");
    };
    const native = () => [big, showVideo.current!].forEach((v) => { v.controls = document.fullscreenElement === v; });
    bus.onArrive = () => {
      if (big.paused) big.play().catch(() => {});
      else reveal();
    };
    big.addEventListener("playing", reveal);
    big.addEventListener("emptied", hide);
    document.addEventListener("fullscreenchange", native);

    const point = (e: globalThis.PointerEvent) => {
      const on = e.target instanceof Element && !!e.target.closest("[data-stage]") && !e.target.closest(".archive__desk, a");
      bus.pointer.inside = on && (e.pointerType === "mouse" || e.type !== "pointerup");
      bus.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      bus.pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
      // A finger leaves no pointer behind once its tap has been read.
      if (e.type === "pointerup" && e.pointerType !== "mouse") {
        bus.pointer.inside = on;
        setTimeout(() => (bus.pointer.inside = false), 90);
      }
    };
    // A finger also leaves when it lifts; only a mouse really goes away.
    const leave = (e: globalThis.PointerEvent) => {
      if (e.pointerType === "mouse") bus.pointer.inside = false;
    };
    window.addEventListener("pointermove", point, { passive: true });
    window.addEventListener("pointerdown", point, { passive: true });
    window.addEventListener("pointerup", point, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      bus.onOver = bus.onSettled = bus.onArrive = () => {};
      clearTimeout(done);
      el.removeEventListener("playing", seen);
      el.removeEventListener("ended", again);
      big.removeEventListener("playing", reveal);
      big.removeEventListener("emptied", hide);
      document.removeEventListener("fullscreenchange", native);
      window.removeEventListener("pointermove", point);
      window.removeEventListener("pointerdown", point);
      window.removeEventListener("pointerup", point);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);

  useEffect(() => {
    bus.paused = !!open;
    bus.wake();
    const el = video.current!;
    if (open) el.pause();
    else if (film.current?.classList.contains("is-on")) el.play().catch(() => {});
  }, [open]);

  return (
    <div className={`stage ${ready ? "is-ready" : ""}`} aria-hidden="true">
      <Stage letters={site.name} shots={site.hero.shots} />
      <div className="stage__reel" ref={show}><video ref={showVideo} src={reelSource() || undefined} muted playsInline preload={location.hash ? "none" : "auto"} tabIndex={-1} /></div>
      <div className="stage__film" ref={film}><video ref={video} muted playsInline preload="auto" tabIndex={-1} /></div>
      <div className="stage__feature" ref={feature}><video ref={reel} playsInline preload="auto" tabIndex={-1} /><i /></div>
    </div>
  );
}
