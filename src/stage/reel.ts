import * as THREE from "three";
import { site } from "../content";
import type { Bus } from "../lib/bus";
import { screenFace } from "./shaders";

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
/** A browser does not let files from disk into WebGL, so there the room only gets the still. */
const FROM_DISK = location.protocol === "file:";
const SMALL = { w: 64, h: 36 };

/**
 * The showreel's screen: a real slab in the room that carries the film, throws
 * the film's own light on the floor, and mirrors in it. The sharp picture in the
 * rest position is the page's video, which lies exactly on top.
 */
export function buildReel(w: number, h: number, anisotropy: number) {
  const group = new THREE.Group();
  const image = new Image();
  const still = new THREE.Texture(image);
  still.colorSpace = THREE.SRGBColorSpace;
  still.anisotropy = anisotropy;

  // A tiny copy of whatever is on the screen: the floor's reflection and the colour of the light.
  const small = document.createElement("canvas");
  small.width = SMALL.w;
  small.height = SMALL.h;
  const pen = small.getContext("2d", { willReadFrequently: true })!;
  pen.fillRect(0, 0, SMALL.w, SMALL.h);
  const soft = new THREE.CanvasTexture(small);
  soft.colorSpace = THREE.SRGBColorSpace;
  soft.generateMipmaps = false;
  soft.minFilter = THREE.LinearFilter;
  const tint = new THREE.Color("#6a6472");
  const goal = tint.clone();
  const copy = (from: CanvasImageSource) => {
    try {
      pen.drawImage(from, 0, 0, SMALL.w, SMALL.h);
      const { data } = pen.getImageData(0, 0, SMALL.w, SMALL.h);
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < data.length; i += 16) [r, g, b] = [r + data[i], g + data[i + 1], b + data[i + 2]];
      const n = (data.length / 16) * 255;
      goal.setRGB(r / n, g / n, b / n, THREE.SRGBColorSpace);
      soft.needsUpdate = true;
      return true;
    } catch {
      return false;
    }
  };
  image.src = window.STILLS?.showreel?.poster ?? site.showreel.poster;
  image.decode().then(() => {
    still.needsUpdate = true;
    copy(image);
  }, () => {});

  // Only made when it is needed, and only sent to the graphics card while the room's copy can be seen.
  let film: THREE.VideoTexture | null = null;

  const plane = new THREE.PlaneGeometry(w, h);
  const back = new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.12);
  const lines = new THREE.EdgesGeometry(plane);
  const front = screenFace(still, {});
  // Laid over the still. The still is the film's own first frame, so the change is quick and goes unseen.
  const live = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, fog: false, toneMapped: false });
  const shell = new THREE.MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.5, metalness: 0.4 });
  const wire = new THREE.LineBasicMaterial({ color: "#6d7484", transparent: true, opacity: 0.5, fog: false });
  const under = screenFace(soft, { mirror: true, fall: 0.62 });
  // It lies below the floor, which would hide it; it is only shown while nothing stands in front of it.
  under.depthTest = false;

  const body = new THREE.Group();
  const picture = new THREE.Mesh(plane, front);
  const moving = new THREE.Mesh(plane, live);
  const box = new THREE.Mesh(back, shell);
  const edge = new THREE.LineSegments(lines, wire);
  box.position.z = -0.066;
  picture.position.z = 0.001;
  moving.position.z = 0.006;
  moving.renderOrder = 1;
  edge.position.z = 0.01;
  body.add(box, picture, moving, edge);
  const flip = new THREE.Group();
  flip.scale.y = -1;
  const mirror = new THREE.Mesh(plane, under);
  mirror.renderOrder = 2;
  flip.add(mirror);
  const light = new THREE.PointLight("#fff", 0, 16, 1.7);
  group.add(body, flip, light);

  const points = ([[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]] as const).map(([x, y]) => ({ x: x * w, y: y * h, v: new THREE.Vector3() }));
  const s = { live: 0, small: 0 };

  return {
    group,
    tint,
    /** How much of the page's own video is to be seen, 0 to 1. */
    shown: 0,
    corners() {
      body.updateMatrixWorld();
      return points.map((p) => p.v.set(p.x, p.y, 0.006).applyMatrix4(body.matrixWorld));
    },
    update(bus: Bus, path: number, dt: number, rest: { y: number; z: number }, upright: boolean) {
      const k = bus.fly;
      const togo = 1 - k;
      /* Out of the far dark, fast, a little past its place, and back into it. */
      const near = 1 - Math.min(1, togo / 0.94) ** 3.1;
      const past = Math.sin(smoothstep(k, 0.42, 1) * Math.PI) * 0.42;
      body.position.set(-Math.sin(k * Math.PI) * 1.5 * togo, rest.y + Math.sin(k * Math.PI) * 0.35 * togo, rest.z - 46 * (1 - near) + past);
      body.rotation.set(0.16 * togo ** 1.4, -1.05 * togo ** 1.35 + 0.05 * Math.sin(smoothstep(k, 0.6, 1) * Math.PI), -0.17 * togo ** 1.5);
      mirror.position.copy(body.position);
      mirror.rotation.copy(body.rotation);
      body.visible = k > 0.001;

      const video = bus.reelVideo;
      const ready = !!video && video.readyState >= 2 && video.currentTime > 0.02;
      s.live = damp(s.live, ready && k >= 1 ? 1 : 0, 40, dt);
      if (s.live > 0.995) s.live = 1;

      // In front of the film the page shows it. As soon as the camera leaves, the room's own copy takes over.
      const page = FROM_DISK ? smoothstep(path, 0.91, 0.97) : path > 0.985 ? 1 : 0;
      this.shown = FROM_DISK ? s.live * page : damp(this.shown, s.live * page, page ? 12 : 26, dt);
      if (video && ready && !FROM_DISK && !film) {
        film = new THREE.VideoTexture(video);
        film.colorSpace = THREE.SRGBColorSpace;
        live.map = film;
        live.needsUpdate = true;
      }
      live.opacity = film ? s.live : 0;
      moving.visible = live.opacity > 0.001 && (this.shown < 0.995 || path < 0.998);

      const on = smoothstep(k, 0.0, 0.2);
      // On a phone the letters are smaller, so the screen behind them goes a little darker, and sooner.
      const calm = smoothstep(path, upright ? 0.36 : 0.12, 0.9);
      const power = on * lerp(upright ? 0.022 : 0.045, 1, calm);
      front.uniforms.uLight.value = power;
      live.color.setScalar(power);
      wire.opacity = 0.5 * on;

      if (video && ready && (s.small += dt) > (upright ? 0.2 : 0.09) && !video.paused && path > 0.4) {
        s.small = 0;
        copy(video);
      }
      tint.lerp(goal, 1 - Math.exp(-dt * 5));
      light.color.copy(tint);
      light.position.set(body.position.x, rest.y - 0.6, body.position.z + 2.6);
      light.intensity = on * lerp(4, 46, calm);
      under.uniforms.uLight.value = on * 3.4 * clamp((path - 0.72) / 0.2, 0, 1);
      mirror.visible = under.uniforms.uLight.value > 0.01;
    },
    dispose() {
      [still, soft, plane, back, lines, front, live, shell, wire, under].forEach((d) => d.dispose());
      film?.dispose();
    },
  };
}
