/**
 * The intro's own pixel world: letters that land as rough blocks, the pointing
 * hand, and the ragged edge of the portal. Nothing outside the intro uses it.
 */

/** Index finger down. X is the outline, a dot is the hand, a space is nothing. */
const HAND = [
  "    XXXXXXXXXX  ", "    X........X  ", "    X........X  ", "   X.........X  ", "   X..........X ",
  "  X...........X ", "  X............X", " X.............X", "X...X..........X", "X..XX........X.X",
  " XX X..X..X..X.X", "    X..X..X..XX ", "    X..X..XXX   ", "    X..XXX      ", "    X..X        ",
  "    X..X        ", "    X..X        ", "    X..X        ", "     XX         ",
];
export const HAND_SIZE = { w: 16, h: 21, tipX: 6, tipY: 21 };

/** The order in which the hand's cells appear: shuffled once, the same on every visit. */
const cells = (() => {
  const list: { x: number; y: number; red: boolean }[] = [];
  for (let x = 5; x < 13; x++) for (const y of [0, 1]) list.push({ x, y, red: true });
  HAND.forEach((row, y) => [...row].forEach((c, x) => c === "." && list.push({ x, y: y + 3, red: false })));
  let seed = 11;
  for (let i = list.length - 1; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
})();

export function drawHand(canvas: HTMLCanvasElement, part: number) {
  canvas.width = HAND_SIZE.w;
  canvas.height = HAND_SIZE.h;
  const g = canvas.getContext("2d")!;
  const count = Math.round(cells.length * part);
  for (let i = 0; i < count; i++) {
    g.fillStyle = cells[i].red ? "#ff3b2f" : "#f0f0f2";
    g.fillRect(cells[i].x, cells[i].y, 1, 1);
  }
}

/** One line of type. Every letter arrives as blocks, twice, and then as itself. */
export class PixelLine {
  private letters: HTMLElement[];
  private paint: HTMLCanvasElement;
  private small = document.createElement("canvas");
  count = 0;
  constructor(private el: HTMLElement, private coarse: number[]) {
    this.letters = [...el.querySelectorAll<HTMLElement>("i")];
    this.paint = el.querySelector("canvas")!;
  }
  get length() {
    return this.letters.length;
  }
  /** Where the next letter goes, in the line's own pixels. */
  get end() {
    const last = this.letters[this.count - 1];
    return last ? last.offsetLeft + last.offsetWidth : 0;
  }
  get width() {
    return this.el.offsetWidth;
  }
  /** at is the number of letters typed; its fraction is how far the newest has sharpened. */
  show(at: number) {
    const whole = Math.floor(at);
    this.count = Math.min(Math.ceil(at - 1e-4), this.length);
    this.letters.forEach((l, i) => { l.style.opacity = i < whole || whole >= this.length ? "1" : "0"; });
    const g = this.paint.getContext("2d")!;
    const newest = this.letters[whole];
    if (!newest || at - whole < 1e-3) {
      if (this.paint.width) this.paint.width = 0;
      return;
    }
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const style = getComputedStyle(this.el);
    const font = parseFloat(style.fontSize);
    const h = this.el.offsetHeight;
    this.paint.width = Math.ceil(this.width * ratio);
    this.paint.height = Math.ceil(h * ratio);
    const block = Math.max(2, font * this.coarse[Math.min(this.coarse.length - 1, Math.floor((at - whole) * this.coarse.length))]);
    const w = newest.offsetWidth;
    const s = this.small;
    s.width = Math.ceil(w / block) + 1;
    s.height = Math.ceil(h / block);
    const k = s.getContext("2d")!;
    k.scale(1 / block, 1 / block);
    k.font = `${style.fontWeight} expanded ${font}px "Mona Sans Variable", "Helvetica Neue", Arial, sans-serif`;
    k.fillStyle = style.color;
    k.textBaseline = "alphabetic";
    const m = k.measureText("H");
    // The line box is centred on the font's own box, exactly like the browser does it.
    k.fillText(newest.textContent!, 0, (h + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2);
    g.imageSmoothingEnabled = false;
    g.drawImage(s, newest.offsetLeft * ratio, 0, s.width * block * ratio, s.height * block * ratio);
  }
}

/** The whole window with a round hole in it. A large cell gives the hole a stepped, pixel edge. */
export function portal(w: number, h: number, cx: number, cy: number, r: number, cell: number) {
  const n = (v: number) => v.toFixed(1);
  const hole = rim(cx, cy, r, cell);
  return { mask: `path(evenodd,"M-2 -2H${n(w + 2)}V${n(h + 2)}H-2Z${hole}")`, rim: hole };
}
function rim(cx: number, cy: number, r: number, cell: number) {
  const n = (v: number) => v.toFixed(1);
  if (r <= 0) return "";
  if (cell < 1.5) return `M${n(cx - r)} ${n(cy)}a${n(r)} ${n(r)} 0 1 0 ${n(r * 2)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-r * 2)} 0Z`;
  const rows = Math.max(1, Math.round(r / cell));
  const half: number[] = [];
  for (let i = 0; i < rows; i++) half.push(Math.max(1, Math.round(Math.sqrt(Math.max(0, rows * rows - (i + 0.5) ** 2)))) * cell);
  let d = `M${n(cx + half[rows - 1])} ${n(cy - rows * cell)}`;
  for (let i = rows - 1; i >= 0; i--) d += `H${n(cx + half[i])}V${n(cy - i * cell)}`;
  for (let i = 0; i < rows; i++) d += `H${n(cx + half[i])}V${n(cy + (i + 1) * cell)}`;
  for (let i = rows - 1; i >= 0; i--) d += `H${n(cx - half[i])}V${n(cy + i * cell)}`;
  for (let i = 0; i < rows; i++) d += `H${n(cx - half[i])}V${n(cy - (i + 1) * cell)}`;
  return `${d}Z`;
}
