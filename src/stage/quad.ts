type Point = { x: number; y: number };

/** The CSS matrix that lays a w by h element exactly over four screen points: top left, top right, bottom right, bottom left. */
export function matrixOver(w: number, h: number, [a, b, c, d]: Point[]) {
  const dx1 = b.x - c.x, dx2 = d.x - c.x, sx = a.x - b.x + c.x - d.x;
  const dy1 = b.y - c.y, dy2 = d.y - c.y, sy = a.y - b.y + c.y - d.y;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const k = (dx1 * sy - sx * dy1) / den;
  const m = [
    (b.x - a.x + g * b.x) / w, (b.y - a.y + g * b.y) / w, 0, g / w,
    (d.x - a.x + k * d.x) / h, (d.y - a.y + k * d.y) / h, 0, k / h,
    0, 0, 1, 0,
    a.x, a.y, 0, 1,
  ];
  return `matrix3d(${m.map((v) => v.toFixed(8)).join(",")})`;
}

export function boxOf(points: Point[]) {
  const x = points.map((p) => p.x), y = points.map((p) => p.y);
  const left = Math.min(...x), top = Math.min(...y);
  return { left, top, width: Math.max(...x) - left, height: Math.max(...y) - top };
}
