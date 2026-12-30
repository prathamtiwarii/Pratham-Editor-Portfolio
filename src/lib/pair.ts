/**
 * The hero is two films in one file: the upright one on the left, a gap, the
 * wide one on the right. One file means one sound and pictures that never drift apart.
 */
export const PAIR = { w: 2658, h: 1080, tall: 606, wide: 738 };

export type Rect = { x: number; y: number; w: number; h: number };
/** Where everything stands in the window, in pixels from its top left corner. */
export type Places = { w: number; h: number; stacked: boolean; tall: Rect; wide: Rect; line: Rect };

/** Room under a film for its name. */
const NAME = 38;

/** Side by side in a wide window, one above the other on an upright phone. */
export function places(w: number, h: number): Places {
  const head = w <= 800 ? 64 : 72;
  if (w / h < 0.95) {
    const line = 18, foot = 108;
    const room = h - head - foot - NAME * 2 - line;
    const wide = Math.min((w * 9) / 16, room * 0.5);
    const tall = Math.min(room - wide, w * 0.95);
    const top = head + (room - wide - tall) / 2;
    const pad = Math.max(20, w * 0.034);
    const low = top + wide + NAME + line;
    return {
      w, h, stacked: true,
      wide: { x: (w - (wide * 16) / 9) / 2, y: top, w: (wide * 16) / 9, h: wide },
      line: { x: pad, y: top + wide + NAME + 2, w: w - pad * 2, h: 3 },
      tall: { x: pad, y: low, w: (tall * PAIR.tall) / PAIR.h, h: tall },
    };
  }
  const pad = Math.min(Math.max(w * 0.034, 20), 56);
  const room = Math.max(80, h - head - 8 - NAME - 104);
  const high = Math.min(room, ((w - pad * 2) * PAIR.h) / PAIR.w);
  const k = high / PAIR.h;
  const x = (w - PAIR.w * k) / 2, y = head + 8 + (room - high) / 2;
  const thick = Math.max(3, k * 7);
  return {
    w, h, stacked: false,
    tall: { x, y, w: PAIR.tall * k, h: high },
    wide: { x: x + PAIR.wide * k, y, w: (PAIR.w - PAIR.wide) * k, h: high },
    line: { x: x + ((PAIR.tall + PAIR.wide) / 2) * k - thick / 2, y, w: thick, h: high },
  };
}

/** The same places for the style sheet. */
export function tell(el: HTMLElement, p: Places) {
  el.classList.toggle("is-stacked", p.stacked);
  for (const name of ["tall", "wide", "line"] as const)
    for (const side of ["x", "y", "w", "h"] as const) el.style.setProperty(`--${name}-${side}`, `${p[name][side].toFixed(2)}px`);
}
