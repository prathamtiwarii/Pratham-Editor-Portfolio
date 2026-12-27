import { useLayoutEffect, useRef, type PointerEvent } from "react";
import { site } from "../content";
import { gsap, EASE_OUT, prefersReduced } from "../lib/motion";
import "../styles/hero.css";

const letters = [...site.name.toUpperCase()];
const tall = () => window.matchMedia("(max-aspect-ratio: 1/1)").matches;

/**
 * The name is the timeline. The hero film holds one shot per letter, so the
 * playhead crossing a letter is also the cut to the next shot. It plays once,
 * then rests, and the pointer can scrub it at any time.
 */
export function Hero() {
  const root = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const scrub = useRef<{ to(clientX: number): void; release(): void }>(null);

  useLayoutEffect(() => {
    const el = root.current!;
    const film = video.current!;
    const lit = el.querySelector<HTMLElement>(".hero__lit")!;
    const head = el.querySelector<HTMLElement>(".hero__head")!;
    const tag = el.querySelector<HTMLElement>(".hero__shot")!;
    const glyphs = [...lit.querySelectorAll<HTMLElement>("span")];

    let edges: number[] = [];
    let nameLeft = 0;
    let nameWidth = 1;
    let frame = 0;
    let wanted = -1;
    let shot = -1;

    const measure = () => {
      const box = lit.getBoundingClientRect();
      nameLeft = box.left;
      nameWidth = box.width;
      const starts = glyphs.map((g) => g.offsetLeft);
      edges = [0, ...starts.slice(1), nameWidth];
    };

    const place = (x: number) => {
      head.style.transform = `translate3d(${nameLeft + x}px,0,0)`;
      lit.style.clipPath = `inset(-20% ${nameWidth - x}px -20% -5%)`;
      let i = edges.findIndex((e) => e > x) - 1;
      if (i < 0) i = letters.length - 1;
      if (i !== shot) {
        shot = i;
        tag.textContent = site.hero.shots[i] ?? "";
      }
      head.classList.toggle("is-flipped", nameLeft + x > window.innerWidth - 190);
    };

    const perShot = () => (film.duration || letters.length) / letters.length;
    const xAt = (time: number) => {
      const at = Math.min(time / perShot(), letters.length - 0.0001);
      const i = Math.floor(at);
      return edges[i] + (at - i) * (edges[i + 1] - edges[i]);
    };
    const timeAt = (x: number) => {
      let i = edges.findIndex((e) => e > x) - 1;
      if (i < 0) i = letters.length - 1;
      return (i + (x - edges[i]) / (edges[i + 1] - edges[i])) * perShot();
    };

    const follow = () => {
      place(xAt(film.currentTime));
      frame = requestAnimationFrame(follow);
    };
    const stop = () => cancelAnimationFrame(frame);
    const rest = () => {
      stop();
      place(nameWidth);
      el.classList.add("is-resting");
    };
    const play = () => {
      stop();
      wanted = -1;
      film.play().then(() => {
        el.classList.remove("is-resting");
        follow();
      }, () => film.paused && rest());
    };
    const seek = () => {
      if (wanted < 0 || film.seeking) return;
      const next = wanted;
      wanted = -1;
      film.currentTime = next;
    };

    measure();
    const reduced = prefersReduced();
    if (reduced) {
      rest();
    } else {
      place(0);
      film.src = `media/hero/hero-${tall() ? "tall" : "wide"}.mp4`;
      film.addEventListener("ended", rest);
      film.addEventListener("seeked", seek);
      film.addEventListener("error", rest);
    }

    const intro = gsap.context(() => {
      if (reduced) return;
      // The showreel stands above this, so the name waits until it is really on the screen.
      gsap.timeline({ scrollTrigger: { trigger: el, start: "top 55%", once: true } })
        .from(".hero__dim span", { yPercent: 105, duration: 1.2, ease: EASE_OUT, stagger: 0.05 }, 0)
        .from(".hero__head", { opacity: 0, duration: 0.4, onStart: play }, 0.5)
        .from(".hero__foot > *", { y: 24, opacity: 0, duration: 1, ease: EASE_OUT, stagger: 0.08 }, 0.5);
      gsap.to(".hero__film", {
        yPercent: 14,
        ease: "none",
        scrollTrigger: { trigger: el, start: "top top", end: "bottom top", scrub: true },
      });
    }, el);

    scrub.current = {
      to(clientX) {
        if (reduced || !film.duration) return;
        stop();
        film.pause();
        el.classList.remove("is-resting");
        const x = Math.min(Math.max(clientX - nameLeft, 0), nameWidth - 1);
        place(x);
        wanted = Math.min(timeAt(x), film.duration - 0.05);
        seek();
      },
      release() {
        if (!reduced && film.duration && film.paused && !film.ended) play();
      },
    };

    const resize = new ResizeObserver(() => {
      measure();
      place(el.classList.contains("is-resting") ? nameWidth : xAt(film.currentTime));
    });
    document.fonts.ready.then(() => resize.observe(lit));

    // No decoding for a hero nobody is looking at.
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !film.paused) {
        film.pause();
        rest();
      }
    });
    seen.observe(el);

    return () => {
      stop();
      intro.revert();
      resize.disconnect();
      seen.disconnect();
      film.removeEventListener("ended", rest);
      film.removeEventListener("seeked", seek);
      film.removeEventListener("error", rest);
    };
  }, []);

  const onMove = (e: PointerEvent) => scrub.current?.to(e.clientX);
  const onLeave = () => scrub.current?.release();

  return (
    <section className="hero" ref={root}>
      <div className="hero__film" aria-hidden="true">
        <picture>
          <source media="(prefers-reduced-motion: reduce) and (max-aspect-ratio: 1/1)" srcSet="media/hero/last-tall.webp" />
          <source media="(prefers-reduced-motion: reduce)" srcSet="media/hero/last-wide.webp" />
          <source media="(max-aspect-ratio: 1/1)" srcSet="media/hero/first-tall.webp" />
          <img src="media/hero/first-wide.webp" alt="" />
        </picture>
        <video ref={video} muted playsInline preload="auto" tabIndex={-1} />
      </div>
      <div
        className="hero__stage"
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onPointerCancel={onLeave}
        onPointerUp={(e) => e.pointerType !== "mouse" && onLeave()}
      >
        <h1 className="hero__name">
          <span className="sr-only">{site.name}</span>
          <span className="hero__dim" aria-hidden="true">{letters.map((l, i) => <span key={i}>{l}</span>)}</span>
          <span className="hero__lit" aria-hidden="true">{letters.map((l, i) => <span key={i}>{l}</span>)}</span>
        </h1>
      </div>
      <div className="hero__head" aria-hidden="true"><span className="hero__shot" /></div>
      <div className="hero__foot">
        <p className="hero__role">{site.hero.role}</p>
        <p className="hero__intro">{site.hero.intro}</p>
        <a className="button" href="#work">{site.hero.cta}</a>
      </div>
      <div className="hero__scroll" aria-hidden="true" />
    </section>
  );
}
