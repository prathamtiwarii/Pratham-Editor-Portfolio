import { ArrowsHorizontal, Play } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";
import { gsap, prefersReduced } from "../lib/motion";
import "../styles/cursor.css";

const PRESS = "a, button, [role=button], label, summary, input";

/**
 * A dot that sits exactly on the pointer and a ring that follows it. Only for a
 * real mouse: touch, keyboard and reduced motion keep what the system gives.
 */
export function Cursor() {
  const root = useRef<HTMLDivElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || prefersReduced() || !el.showPopover) return;

    const page = document.documentElement;
    const at = { x: 0, y: 0 };
    const lag = { x: 0, y: 0 };
    const slow = { x: 0, y: 0 };
    let under: Element | null = null;
    let magnet: HTMLElement | null = null;
    let state = "";
    let shown = false;
    let pressed = false;
    let looked = 0;

    // The top layer, so the cursor also covers the film player and the menu.
    const lift = () => {
      if (el.matches(":popover-open")) el.hidePopover();
      el.showPopover();
    };
    const release = () => {
      if (magnet) gsap.to(magnet, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1, 0.45)", overwrite: "auto", clearProps: "transform" });
      magnet = null;
    };
    const read = () => {
      const zone = under?.closest<HTMLElement>("[data-cursor]");
      const press = under?.closest(PRESS);
      // The nearest of the two decides: a button on the track is a button, not a place to drag.
      const next = zone && (!press || press === zone || press.contains(zone)) ? zone.dataset.cursor! : press ? "link" : "";
      if (next !== state) el.dataset.state = state = next;
    };
    const move = (e: globalThis.PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      at.x = e.clientX;
      at.y = e.clientY;
      if (!shown) {
        shown = true;
        lag.x = slow.x = at.x;
        lag.y = slow.y = at.y;
        page.classList.add("has-cursor");
        lift();
        el.classList.add("is-on");
      }
      under = e.target as Element;
      const next = under.closest<HTMLElement>("[data-magnet]");
      if (next !== magnet) release();
      magnet = next;
      if (magnet) {
        const box = magnet.getBoundingClientRect();
        const shift = gsap.getProperty(magnet) as (name: string) => number;
        gsap.to(magnet, {
          x: (at.x - (box.left - shift("x") + box.width / 2)) * 0.28,
          y: (at.y - (box.top - shift("y") + box.height / 2)) * 0.34,
          duration: 0.45, ease: "power3.out", overwrite: "auto",
        });
      }
    };
    const paint = (_: number, ms: number) => {
      if (!shown) return;
      // Scrolling moves the page under a resting pointer, so look again now and then.
      if ((looked += ms) > 140) {
        looked = 0;
        under = document.elementFromPoint(at.x, at.y) ?? under;
      }
      read();
      const step = Math.min(ms, 50) / 1000;
      const ease = 1 - Math.exp(-step * 17);
      const before = { ...lag };
      lag.x += (at.x - lag.x) * ease;
      lag.y += (at.y - lag.y) * ease;
      const drag = 1 - Math.exp(-step * 10);
      slow.x += (at.x - slow.x) * drag;
      slow.y += (at.y - slow.y) * drag;
      const vx = (lag.x - before.x) / Math.max(step, 0.001), vy = (lag.y - before.y) / Math.max(step, 0.001);
      const pace = Math.min(Math.hypot(vx, vy) / 5200, 0.32);
      const turn = pace > 0.01 ? Math.atan2(vy, vx) : 0;
      dot.current!.style.transform = `translate3d(${at.x}px,${at.y}px,0)`;
      ring.current!.style.transform = `translate3d(${lag.x}px,${lag.y}px,0) rotate(${turn}rad) scale(${1 + pace},${1 - pace})`;
      disc.current!.style.transform = `translate3d(${slow.x}px,${slow.y}px,0) scale(${pressed ? 0.92 : 1})`;
    };
    const press = (e: globalThis.PointerEvent) => {
      pressed = e.type === "pointerdown";
      el.classList.toggle("is-pressed", pressed);
    };
    const away = () => {
      shown = false;
      el.classList.remove("is-on");
      page.classList.remove("has-cursor");
      release();
    };
    const dialogs = new MutationObserver(() => shown && lift());
    dialogs.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"], childList: false });
    const added = new MutationObserver((list) => {
      if (shown && list.some((m) => [...m.addedNodes].some((n) => n instanceof Element && (n.matches("dialog") || n.querySelector("dialog"))))) requestAnimationFrame(lift);
    });
    added.observe(document.getElementById("root")!, { childList: true });

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", press, { passive: true });
    window.addEventListener("pointerup", press, { passive: true });
    page.addEventListener("pointerleave", away);
    gsap.ticker.add(paint);
    return () => {
      gsap.ticker.remove(paint);
      dialogs.disconnect();
      added.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", press);
      window.removeEventListener("pointerup", press);
      page.removeEventListener("pointerleave", away);
      away();
    };
  }, []);

  return (
    <div className="cursor" ref={root} popover="manual" aria-hidden="true">
      <div className="cursor__ring" ref={ring}><i /></div>
      <div className="cursor__disc" ref={disc}>
        <i />
        <span className="cursor__play"><Play weight="fill" size={13} />Play</span>
        <span className="cursor__drag"><ArrowsHorizontal size={22} weight="light" /></span>
      </div>
      <div className="cursor__dot" ref={dot}><i /></div>
    </div>
  );
}
