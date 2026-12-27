import { posterOf, type Project } from "../content";
import type { Box } from "./bus";

let proxy: HTMLElement | null = null;

/**
 * A film inside the 3D scene is not an element, so the player has nothing to
 * grow out of. This stands in for it, seen only while the picture is moving.
 */
export function proxyFor(project: Project, box: Box) {
  if (!proxy) {
    proxy = document.createElement("div");
    proxy.className = "stand-in";
    proxy.setAttribute("aria-hidden", "true");
    document.body.append(proxy);
  }
  Object.assign(proxy.style, {
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    backgroundImage: `url("${posterOf(project)}")`,
  });
  return proxy;
}
