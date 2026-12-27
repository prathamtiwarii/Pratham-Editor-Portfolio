import * as THREE from "three";
import font from "./letters.json";

type Command = [string, ...number[]];
const glyphs = font.glyphs as unknown as Record<string, { w: number; d: Command[] }>;

export const CAP = 1.5;
const SCALE = CAP / font.cap;
const TRACKING = -0.012 * SCALE;
export const DEPTH = 0.62;

export type Letter = { solid: THREE.BufferGeometry; face: THREE.BufferGeometry; x: number; y: number; from: number; to: number };

/** The name as solid letters, cut from the outlines of the site's own typeface. */
export function buildLetters(rows: string[]): Letter[] {
  return rows.flatMap((row, i) => buildRow(row, (rows.length - 1 - i) * CAP * 1.05));
}

function buildRow(word: string, y: number): Letter[] {
  const list = [...word].filter((c) => glyphs[c]);
  const width = list.reduce((sum, c) => sum + glyphs[c].w * SCALE + TRACKING, -TRACKING);
  let x = -width / 2;
  return list.map((c) => {
    const path = new THREE.ShapePath();
    for (const [op, ...v] of glyphs[c].d) {
      const n = v.map((k) => k * SCALE);
      if (op === "M") path.moveTo(n[0], n[1]);
      else if (op === "L") path.lineTo(n[0], n[1]);
      else if (op === "Q") path.quadraticCurveTo(n[0], n[1], n[2], n[3]);
      else if (op === "C") path.bezierCurveTo(n[0], n[1], n[2], n[3], n[4], n[5]);
    }
    const shapes = path.toShapes();
    const solid = new THREE.ExtrudeGeometry(shapes, {
      depth: DEPTH, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.014, bevelOffset: -0.014, bevelSegments: 2,
    });
    solid.translate(0, 0, -DEPTH - 0.018);
    const face = new THREE.ShapeGeometry(shapes, 14);
    face.computeBoundingBox();
    const box = face.boundingBox!;
    // Pictures fill the letter's own box, 0 to 1 both ways.
    const at = face.attributes.position;
    const uv = face.attributes.uv;
    for (let i = 0; i < at.count; i++) {
      uv.setXY(i, (at.getX(i) - box.min.x) / (box.max.x - box.min.x), (at.getY(i) - box.min.y) / (box.max.y - box.min.y));
    }
    face.translate(0, 0, 0.004);
    const letter = { solid, face, x, y, from: x + box.min.x, to: x + box.max.x };
    x += glyphs[c].w * SCALE + TRACKING;
    return letter;
  });
}
