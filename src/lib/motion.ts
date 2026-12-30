import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useLayoutEffect, type RefObject } from "react";

gsap.registerPlugin(ScrollTrigger, SplitText);

export { gsap, ScrollTrigger, SplitText };

export const EASE_OUT = "expo.out";
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";
export const prefersReduced = () => !window.matchMedia(MOTION_OK).matches;

/**
 * Runs a GSAP setup for one section, only when the visitor accepts motion.
 * Everything it creates is reverted on unmount or when the preference changes.
 */
export function useMotion(
  scope: RefObject<HTMLElement | null>,
  setup: (root: HTMLElement) => void | (() => void),
) {
  useLayoutEffect(() => {
    const root = scope.current;
    if (!root) return;
    const mm = gsap.matchMedia(root);
    // Text is split into lines, so wait until the real font is measured.
    let live = true;
    document.fonts.ready.then(() => {
      if (live) mm.add(MOTION_OK, () => setup(root));
    });
    return () => {
      live = false;
      mm.revert();
    };
    // The setup only reads the DOM of its own section.
    // eslint-disable-next-line
  }, []);
}

/** Headline lines rise out of a mask, once. */
export function riseLines(target: Element, vars: gsap.TweenVars = {}) {
  SplitText.create(target, {
    type: "lines",
    mask: "lines",
    linesClass: "line",
    autoSplit: true,
    onSplit: (self) =>
      gsap.from(self.lines, {
        yPercent: 110,
        duration: 1.1,
        ease: EASE_OUT,
        stagger: 0.09,
        scrollTrigger: { trigger: target, start: "top 88%", once: true },
        ...vars,
      }),
  });
}

/** Data saver and reduced motion both mean: nothing starts by itself. */
export const mayStart = () => !prefersReduced() && !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
