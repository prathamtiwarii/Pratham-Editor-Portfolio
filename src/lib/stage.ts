import * as React from "react";
import * as jsx from "react/jsx-runtime";
import type { ComponentType } from "react";
import { prefersReduced } from "./motion";
import { bus } from "./bus";

/**
 * The 3D scene is a second script, added after the page is readable. A plain
 * script tag, because the site must also work when index.html is opened from disk.
 */
type StageProps = { letters: string; shots: string[] };
declare global {
  interface Window {
    PRATHAM: { React: typeof React; jsx: typeof jsx; bus: typeof bus; Stage?: ComponentType<StageProps> };
    STILLS?: Record<string, { poster: string; tint: number[] }>;
  }
}
window.PRATHAM = { React, jsx, bus };

/** ?flat shows the version without 3D. */
export function wants3D() {
  if (/[?&]flat\b/.test(location.search) || prefersReduced()) return false;
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return false;
  const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: !/[?&]force3d\b/.test(location.search) });
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return !!gl;
}

const addScript = (src: string) =>
  new Promise<void>((done, fail) => {
    const tag = document.createElement("script");
    tag.src = src;
    tag.onload = () => done();
    tag.onerror = () => fail(new Error(src));
    document.head.append(tag);
  });

export async function loadStage() {
  await Promise.all([addScript("./assets/stage.js"), addScript("./stills.js").catch(() => {})]);
  if (!window.PRATHAM.Stage) throw new Error("stage");
  return window.PRATHAM.Stage;
}
