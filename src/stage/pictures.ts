import * as THREE from "three";
import type { Project } from "../content";

export type Pictures = { poster: THREE.Texture; tint: THREE.Color };

const blank = () => {
  const t = new THREE.DataTexture(new Uint8Array([28, 28, 32, 255]), 1, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
};

/**
 * Pictures come from stills.js as data, because a browser will not hand files
 * from disk to WebGL. A new film without stills falls back to its poster online.
 */
const made = new Map<string, Pictures>();

export function picturesOf(p: Project | undefined, anisotropy: number): Pictures {
  const known = p && made.get(p.slug);
  if (known) return known;
  const still = p && window.STILLS?.[p.slug];
  const load = (src: string | undefined) => {
    if (!src) return blank();
    const image = new Image();
    const texture = new THREE.Texture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    // Decoded off the main thread first, so the upload never stalls a frame for long.
    image.src = src;
    image.decode().then(() => (texture.needsUpdate = true), () => {});
    return texture;
  };
  const online = p && location.protocol !== "file:" ? `media/posters/${p.slug}.webp` : undefined;
  const tint = new THREE.Color().setRGB(...((still?.tint ?? [120, 120, 130]).map((v) => v / 255) as [number, number, number]), THREE.SRGBColorSpace);
  const hsl = { h: 0, s: 0, l: 0 };
  tint.getHSL(hsl);
  tint.setHSL(hsl.h, Math.min(1, hsl.s * 1.7), 0.5);
  const pictures = { poster: load(still?.poster ?? online), tint };
  if (p) made.set(p.slug, pictures);
  return pictures;
}
