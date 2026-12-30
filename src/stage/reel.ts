import * as THREE from "three";
import { site } from "../content";
import type { Bus } from "../lib/bus";
import { PAIR, type Rect } from "../lib/pair";
import { neon, screenFace } from "./shaders";

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
/** A browser does not let files from disk into WebGL, so there the room only gets the still. */
const FROM_DISK = location.protocol === "file:";
const SMALL = { w: 80, h: 32 };
/** How far the neon's glow reaches past its tube, in pixels of the window. */
const GLOW = 90;

/** The place in front of the films: how far the camera stands, its height, and the pixels of one unit there. */
export type Seat = { away: number; y: number; z: number; ppu: number };

/** A flat screen of one by one that shows its own part of the shared picture. */
function windowOf(from: number, to: number) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, lerp((from + 1) / PAIR.w, (to - 1) / PAIR.w, uv.getX(i)));
  return plane;
}

/**
 * The two hero screens: slabs in the room that carry the short and the long
 * film, throw the films' own light on the floor and mirror in it, with a neon
 * line between them. At rest the page's own film lies exactly on top.
 */
export function buildReel(anisotropy: number) {
  const group = new THREE.Group();
  const image = new Image();
  const still = new THREE.Texture(image);
  still.colorSpace = THREE.SRGBColorSpace;
  still.anisotropy = anisotropy;

  // A tiny copy of whatever is on the screens: the floor's reflection and the colour of the light.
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

  const back = new THREE.BoxGeometry(1, 1, 0.12);
  const flat = new THREE.PlaneGeometry(1, 1);
  const lines = new THREE.EdgesGeometry(flat);
  const front = screenFace(still, {});
  // Laid over the still. The still is the films' own first picture, so the change is quick and goes unseen.
  const live = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, fog: false, toneMapped: false });
  const shell = new THREE.MeshStandardMaterial({ color: "#0b0b0d", roughness: 0.5, metalness: 0.4 });
  const wire = new THREE.LineBasicMaterial({ color: "#6d7484", transparent: true, opacity: 0.5, fog: false });
  const under = screenFace(soft, { mirror: true, fall: 0.62 });
  // It lies below the floor, which would hide it; it is only shown while nothing stands in front of it.
  under.depthTest = false;

  const flip = new THREE.Group();
  flip.scale.y = -1;
  const light = new THREE.PointLight("#fff", 0, 16, 1.7);
  group.add(flip, light);

  const screens = [{ from: 0, to: PAIR.tall, side: -1 }, { from: PAIR.wide, to: PAIR.w, side: 1 }].map(({ from, to, side }) => {
    const face = windowOf(from, to);
    const body = new THREE.Group();
    const picture = new THREE.Mesh(face, front);
    const moving = new THREE.Mesh(face, live);
    const box = new THREE.Mesh(back, shell);
    const edge = new THREE.LineSegments(lines, wire);
    const mirror = new THREE.Mesh(face, under);
    box.position.z = -0.066;
    picture.position.z = 0.001;
    moving.position.z = 0.006;
    moving.renderOrder = 1;
    edge.position.z = 0.01;
    mirror.renderOrder = 2;
    body.add(box, picture, moving, edge);
    flip.add(mirror);
    group.add(body);
    return { face, body, box, moving, mirror, side };
  });

  // The neon line and its reflection.
  const tube = neon();
  const line = new THREE.Mesh(flat, tube);
  line.renderOrder = 3;
  const tubeUnder = neon(true);
  tubeUnder.depthTest = false;
  const lineUnder = new THREE.Mesh(flat, tubeUnder);
  lineUnder.renderOrder = 3;
  flip.add(lineUnder);
  group.add(line);

  const points = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const s = { live: 0, small: 0 };

  return {
    group,
    tint,
    /** How much of the page's own film is to be seen, 0 to 1. */
    shown: 0,
    /** The corners of the whole window, on the plane the films stand on. */
    corners(frame: { width: number; height: number }, seat: Seat) {
      return points.map((p, i) => p.set(((i === 1 || i === 2 ? 0.5 : -0.5) * frame.width) / seat.ppu, seat.y + ((i < 2 ? 0.5 : -0.5) * frame.height) / seat.ppu, seat.z));
    },
    update(bus: Bus, path: number, dt: number, seat: Seat, frame: { w: number; h: number }, upright: boolean) {
      const k = bus.fly;
      const togo = 1 - k;
      const { tall, wide, line: at, stacked } = bus.pair;
      const place = (r: Rect) => ({ x: (r.x + r.w / 2 - frame.w / 2) / seat.ppu, y: seat.y - (r.y + r.h / 2 - frame.h / 2) / seat.ppu, w: r.w / seat.ppu, h: r.h / seat.ppu });
      /* Both come out of the far dark together, fast, a little past their place, and back into it, like two doors that close. */
      const near = 1 - Math.min(1, togo / 0.94) ** 3.1;
      const past = Math.sin(smoothstep(k, 0.42, 1) * Math.PI);
      [tall, wide].forEach((r, i) => {
        const { body, box, mirror, side } = screens[i];
        const p = place(r);
        const apart = side * Math.sin(k * Math.PI) * togo;
        body.position.set(p.x + apart * (stacked ? 1.1 : 2.6), p.y + Math.sin(k * Math.PI) * togo * (stacked ? -side * 1.2 : 0.35), seat.z - 46 * (1 - near) + past * 0.42);
        body.rotation.set(0.16 * togo ** 1.4, -side * (1.05 * togo ** 1.35 - 0.05 * Math.sin(smoothstep(k, 0.6, 1) * Math.PI)), -side * 0.12 * togo ** 1.5);
        body.scale.set(p.w, p.h, 1);
        box.scale.set(1 + 0.06 / p.w, 1 + 0.06 / p.h, 1);
        body.visible = k > 0.001;
        mirror.position.copy(body.position);
        mirror.rotation.copy(body.rotation);
        mirror.scale.copy(body.scale);
      });

      const video = bus.reelVideo;
      const ready = !!video && video.readyState >= 2 && video.currentTime > 0.02;
      s.live = damp(s.live, ready && k >= 1 ? 1 : 0, 40, dt);
      if (s.live > 0.995) s.live = 1;

      // In front of the films the page shows them. As soon as the camera leaves, the room's own copy takes over.
      const page = FROM_DISK ? smoothstep(path, 0.91, 0.97) : path > 0.985 ? 1 : 0;
      this.shown = FROM_DISK ? s.live * page : damp(this.shown, s.live * page, page ? 12 : 26, dt);
      if (video && ready && !FROM_DISK && !film) {
        film = new THREE.VideoTexture(video);
        film.colorSpace = THREE.SRGBColorSpace;
        live.map = film;
        live.needsUpdate = true;
      }
      live.opacity = film ? s.live : 0;
      const seen = live.opacity > 0.001 && (this.shown < 0.995 || path < 0.998);
      screens.forEach((one) => { one.moving.visible = seen; });

      const on = smoothstep(k, 0.0, 0.2);
      // On a phone the letters are smaller, so the screens behind them go a little darker, and sooner.
      const calm = smoothstep(path, upright ? 0.36 : 0.12, 0.9);
      const power = on * lerp(upright ? 0.022 : 0.045, 1, calm);
      front.uniforms.uLight.value = power;
      live.color.setScalar(power);
      wire.opacity = 0.5 * on;

      // The neon strikes as the screens come to rest: a flicker, then it grows to its full length.
      const strike = clamp((k - 0.8) / 0.2, 0, 1);
      const flicker = strike < 0.3 ? 0.55 : strike < 0.4 ? 0.1 : strike < 0.62 ? 0.8 : strike < 0.68 ? 0.3 : 1;
      const glow = strike > 0 ? flicker * lerp(0.05, 1, calm) : 0;
      const l = place(at);
      const reach = GLOW / seat.ppu;
      line.position.set(l.x, l.y, seat.z + 0.02);
      line.scale.set(l.w + reach * 2, l.h + reach * 2, 1);
      line.visible = glow > 0;
      tube.uniforms.uSize.value.set(at.w + GLOW * 2, at.h + GLOW * 2);
      tube.uniforms.uTube.value.set(at.w, at.h);
      tube.uniforms.uGrow.value = 0.25 + 0.75 * smoothstep(strike, 0.1, 1);
      tube.uniforms.uPower.value = glow;
      lineUnder.position.copy(line.position);
      lineUnder.scale.copy(line.scale);
      for (const u of ["uSize", "uTube"]) tubeUnder.uniforms[u].value.copy(tube.uniforms[u].value);
      tubeUnder.uniforms.uGrow.value = tube.uniforms.uGrow.value;

      if (video && ready && (s.small += dt) > (upright ? 0.2 : 0.09) && !video.paused && path > 0.4) {
        s.small = 0;
        copy(video);
      }
      tint.lerp(goal, 1 - Math.exp(-dt * 5));
      light.color.copy(tint);
      light.position.set(0, seat.y - 0.6, screens[1].body.position.z + 2.6);
      light.intensity = on * lerp(4, 46, calm);
      const mirrored = clamp((path - 0.72) / 0.2, 0, 1);
      under.uniforms.uLight.value = on * 3.4 * mirrored;
      tubeUnder.uniforms.uPower.value = glow * mirrored * 0.5;
      lineUnder.visible = !stacked && tubeUnder.uniforms.uPower.value > 0.01;
      screens.forEach((one) => { one.mirror.visible = under.uniforms.uLight.value > 0.01; });
    },
    dispose() {
      [still, soft, back, flat, lines, front, live, shell, wire, under, tube, tubeUnder, ...screens.map((one) => one.face)].forEach((d) => d.dispose());
      film?.dispose();
    },
  };
}
