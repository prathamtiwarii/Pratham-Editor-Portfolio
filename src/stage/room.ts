import * as THREE from "three";
import { projects } from "../content";
import { picturesOf } from "./pictures";
import { lightPool, RED, screenFace } from "./shaders";

/** Radius of the stage, and the size of the main screen on the wall. */
export const R = 10.4;
export const MAIN = { w: 11.7, h: 6.58, y: 6.5, z: -13.9 };
export const FLOOR = 0.245;
export const DEEP = new THREE.Color("#030304");
/** Every screen has the same area, so upright and wide films carry the same weight. On a phone they are larger, for a thumb. */
const AREA = 3.7, AREA_UPRIGHT = 5;
const WHITE = new THREE.Color("#dfe4f2");

export type Slab = ReturnType<typeof slab>;

function slab(map: THREE.Texture, w: number, h: number, body: THREE.Material, tall: boolean, main = false, fall = 0.75) {
  const front = screenFace(map, { main, tall });
  const back = screenFace(map, { main, tall, mirror: true, fall });
  const plane = new THREE.PlaneGeometry(w, h);
  const group = new THREE.Group();
  const mirror = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(w + 0.045, h + 0.045, 0.11), body);
  box.position.z = -0.062;
  const face = new THREE.Mesh(plane, front);
  const under = new THREE.Mesh(plane, back);
  under.renderOrder = 1;
  group.add(box, face);
  mirror.add(under);
  return {
    group, mirror, face, w, h,
    place(x: number, y: number, z: number, turn: number, scale = 1) {
      group.position.set(x, y, z);
      group.rotation.y = mirror.rotation.y = turn;
      group.scale.setScalar(scale);
      mirror.position.set(x, -y, z);
      mirror.scale.set(scale, -scale, scale);
    },
    set(name: string, value: unknown) {
      front.uniforms[name].value = value;
      back.uniforms[name].value = value;
    },
    /** How much of the light the floor gives back. */
    light(value: number, echo = 1) {
      front.uniforms.uLight.value = value;
      back.uniforms.uLight.value = value * echo;
    },
    dispose() {
      [plane, box.geometry, front, back].forEach((d) => d.dispose());
    },
  };
}

/** The screening room: ribbed walls, a ring of ceiling, the stage with its ten screens and one red line. */
export function buildRoom(anisotropy: number, upright: boolean) {
  const group = new THREE.Group();
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(thing: T) => (trash.push(thing), thing);
  const matte = (color: string, roughness: number, metalness: number) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  const stone = matte("#101014", 0.5, 0.25), dark = matte("#0b0b0e", 0.42, 0.5), edge = matte("#26262c", 0.35, 0.6);

  const ring = (inner: number, outer: number, half: number, y: number, tall: number, material: THREE.Material) => {
    const shape = new THREE.Shape();
    shape.absarc(0, 0, outer, Math.PI / 2 - half, Math.PI / 2 + half, false);
    shape.absarc(0, 0, inner, Math.PI / 2 + half, Math.PI / 2 - half, true);
    const mesh = new THREE.Mesh(keep(new THREE.ExtrudeGeometry(shape, { depth: tall, bevelEnabled: false, curveSegments: 110 })), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    group.add(mesh);
    return mesh;
  };
  const flat = (w: number, d: number, material: THREE.ShaderMaterial) => {
    const mesh = new THREE.Mesh(keep(new THREE.PlaneGeometry(w, d)), material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = 2;
    group.add(mesh);
    return mesh;
  };

  // Walls: deep fins in bays, with a dark gap between the bays.
  const fins = keep(new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.13, 11.2, 0.42)), matte("#17171c", 0.72, 0.1), 216));
  const one = new THREE.Object3D();
  for (let i = 0; i < 216; i++) {
    const a = -1.75 + (3.5 * i) / 215, r = 16.8 + (i % 18 < 2 ? 0.6 : 0);
    one.position.set(Math.sin(a) * r, 5.6, -Math.cos(a) * r);
    one.rotation.y = -a;
    one.updateMatrix();
    fins.setMatrixAt(i, one.matrix);
  }
  fins.frustumCulled = false;
  group.add(fins);
  ring(17.4, 17.6, 1.8, 0, 11.4, matte("#08080a", 0.9, 0));
  ring(7.6, 18, 1.9, 9.9, 1.6, matte("#0a0a0d", 0.8, 0.1));
  ring(6.9, 7.6, 1.9, 9.55, 2, stone);
  const slot = keep(new THREE.MeshBasicMaterial({ color: "#59606f", toneMapped: false }));
  ring(7.62, 7.68, 1.5, 9.86, 0.03, slot);

  // The stage, and the red line that runs along it.
  const reach = upright ? 1.5 : 1.22;
  ring(R - 0.75, R + 2.6, reach, 0, 0.24, stone);
  ring(R - 1.35, R - 0.75, reach, 0, 0.11, dark);
  const line = keep(new THREE.MeshBasicMaterial({ color: RED.clone(), toneMapped: false }));
  ring(R - 0.775, R - 0.752, reach, 0.06, 0.035, line);
  const glow = keep(lineGlow());
  ring(R - 4, R - 0.76, reach, 0.004, 0.001, glow).renderOrder = 2;
  // One long bench gives the room its size.
  ring(2.6, 3.22, 0.62, 0.3, 0.12, matte("#0d0d10", 0.55, 0.2));
  ring(2.72, 3.1, 0.55, 0, 0.3, matte("#060607", 0.9, 0));

  const key = new THREE.SpotLight("#c8d2ee", 90, 34, 0.75, 1, 1.4);
  key.position.set(0, 12, 7);
  key.target.position.set(0, 0, -9);
  const spill = new THREE.PointLight("#fff", 0, 30, 1.5);
  spill.position.set(0, 6, -11);
  const halo = new THREE.PointLight("#fff", 0, 14, 1.5);
  halo.position.set(0, 6.4, -15.2);
  const red = new THREE.PointLight(RED, 0, 7, 1.7);
  group.add(key, key.target, spill, halo, red);

  const mainPool = flat(20, 9, keep(lightPool(WHITE, 0.1, 2.4)));
  mainPool.position.set(0, 0.006, -6.4);
  const wall = new THREE.Mesh(keep(new THREE.PlaneGeometry(26, 17)), keep(lightPool(WHITE, 0.1, 2.8)));
  wall.position.set(0, 6.4, -14.6);
  group.add(wall);

  const pictures = projects.map((p) => picturesOf(p, anisotropy));
  const first = projects[0];
  const main = keep(slab(pictures[0].poster, MAIN.w, MAIN.h, edge, first.format === "tall", true));
  main.place(0, MAIN.y, MAIN.z, 0);
  main.set("next", pictures[0].poster);
  group.add(main.group, main.mirror);

  // Ten screens along the curve, in the order of content.js.
  const gap = upright ? 0.3 : 0.34;
  const sizes = projects.map((p) => {
    const ratio = p.format === "tall" ? 9 / 16 : 16 / 9;
    const h = Math.sqrt((upright ? AREA_UPRIGHT : AREA) / ratio);
    return [h * ratio, h];
  });
  let at = -(sizes.reduce((sum, [w]) => sum + w, 0) + gap * (sizes.length - 1)) / 2;
  const films = projects.map((project, i) => {
    const [w, h] = sizes[i];
    const angle = (at + w / 2) / R;
    at += w + gap;
    const screen = keep(slab(pictures[i].poster, w, h, edge, false));
    const pool = flat(w * 2.1, 3, keep(lightPool(pictures[i].tint, 0.1, 2.4)));
    pool.rotation.order = "YXZ";
    pool.rotation.y = -angle;
    group.add(screen.group, screen.mirror);
    return { project, screen, pool, angle, w, h, tall: project.format === "tall", tint: pictures[i].tint.clone().lerp(WHITE, 0.55), poster: pictures[i].poster };
  });

  return {
    round: (2 * at - gap) / R, group, films, main, mainPool, wall, slot, line, glow, key, spill, halo, red,
    dispose: () => trash.forEach((d) => d.dispose()),
  };
}

function lineGlow() {
  return new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uPower; varying vec3 vWorld;
      void main() {
        float a = exp(-abs(length(vWorld.xz) - 9.62) * 2.2) * 0.12 * uPower;
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(vec3(1.0, 0.045, 0.028) * a + (grain - 0.5) * 0.002 * step(0.001, a), 1.0);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  });
}
