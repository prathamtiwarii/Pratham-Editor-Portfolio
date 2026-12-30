import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Project } from "../content";
import type { Bus } from "../lib/bus";
import { boxOf, matrixOver } from "./quad";
import { buildLetters, CAP, DEPTH } from "./letters";
import { Follow } from "./follow";
import { picturesOf } from "./pictures";
import type { Places } from "../lib/pair";
import { buildReel, type Seat } from "./reel";
import { dust, letterFace, lightPool, lightSheet, NIGHT, RED } from "./shaders";

const { damp, clamp, lerp } = THREE.MathUtils;
const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);

export const FOV = 32;
const SPREAD = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
/** The two hero films stand here, at the back of the room. */
const BACK = -9;
const SWEEP = 6.4;

const DARK = new THREE.Color("#4c4c54");
const WALL = new THREE.Color("#5b6474");
const CLAY = new THREE.Color("#e4e4e8");

const eye = new THREE.Vector3();
const aim = new THREE.Vector3();
const point = new THREE.Vector3();

type Key = [at: number, eye: [number, number, number], aim: [number, number, number]];

/** In front of the films. The page says where they stand in the window. They hang just high enough that their reflection stays out from behind the controls, and the floor begins below their names. */
function seatFor(pair: Places, height: number): Seat {
  const away = pair.stacked ? 20 : 10.4;
  const ppu = height / (SPREAD * away);
  const low = Math.max(pair.tall.y + pair.tall.h, pair.wide.y + pair.wide.h);
  const mirror = (low - height / 2 + (height - low) / 2 + 6) / ppu;
  const names = ((low + 52) / height - 0.5) * SPREAD * (away + 3);
  return { away, z: BACK, ppu, y: Math.max(mirror, names) };
}

/** Camera path for the opening, from the name (0) back to the place in front of the films (1). */
function pathFor(aspect: number, at: Seat, name: number): Key[] {
  const upright = aspect < 0.95;
  const seat: Key = [1, [0, at.y, at.z + at.away], [0, at.y, at.z - 4]];
  if (upright) {
    // The name stands on one line here too, from edge to edge, high enough to leave room for the words below.
    const far = (name * 1.075) / (SPREAD * aspect);
    return [
      [0, [-1.6, 2.5, far], [0, 1.9 - far * SPREAD * 0.05, 0]],
      [0.5, [6.4, 4.4, lerp(far, seat[1][2], 0.46)], [0.3, 2.3, -4]],
      seat,
    ];
  }
  const back = 14.1 / (SPREAD * Math.min(aspect, 2.1));
  return [
    [0, [-0.9, 1.35, back], [0, 1.72, 0]],
    [0.36, [8.4, 2.15, 9.2], [0.9, 0.95, -0.6]],
    [0.7, [2.2, 3.75, 3.6], [0, 2.5, BACK]],
    seat,
  ];
}

/** One unbroken curve through three points of the camera path, without a stop at the middle one. */
const arc = (a: number, b: number, c: number, middle: number, t: number) => {
  const u = t * t * (3 - 2 * t);
  const m = middle * middle * (3 - 2 * middle);
  // The bend that makes the curve meet b at the middle key.
  const bend = (b - lerp(a, c, m)) / (m * (1 - m));
  return lerp(a, c, u) + bend * u * (1 - u);
};

export function Opening({ bus, word, projects, light }: { bus: Bus; word: string; projects: (Project | undefined)[]; light: boolean }) {
  const { camera, gl, scene, size } = useThree();
  const upright = size.width / size.height < 0.95;
  const group = useRef<THREE.Group>(null);
  const red = useRef<THREE.PointLight>(null);
  const spill = useRef<THREE.PointLight>(null);
  const sheet = useRef<THREE.Mesh>(null);
  const pool = useRef<THREE.Mesh>(null);
  const name = useRef<THREE.Group>(null);

  const set = useMemo(() => {
    const head = { value: -20 };
    const letters = buildLetters([word]).map((letter, i) => {
      const pictures = picturesOf(projects[i], gl.capabilities.getMaxAnisotropy());
      const box = letter.face.boundingBox!;
      const aspect = (box.max.x - box.min.x) / (box.max.y - box.min.y);
      const still = projects[i]?.format === "tall" ? 9 / 16 : 16 / 9;
      return {
        ...letter,
        tint: pictures.tint,
        clay: new THREE.MeshStandardMaterial({ color: DARK.clone(), roughness: 0.42, metalness: 0.05, fog: !upright }),
        front: letterFace(pictures.poster, still / aspect, head),
        mirror: letterFace(pictures.poster, still / aspect, head, true),
        show: 0,
        lit: 0,
      };
    });
    const points = new Float32Array(260 * 3);
    // A fixed spread, so the dust looks the same on every visit.
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) points.set([(random() - 0.5) * 17, random() * 4.2, (random() - 0.5) * 6.5], i * 3);
    const specks = new THREE.BufferGeometry();
    specks.setAttribute("position", new THREE.BufferAttribute(points, 3));
    // Worn, uneven polish for the floor.
    const grain = new Uint8Array(128 * 128 * 4);
    for (let i = 0; i < 128 * 128; i++) grain.fill(150 + random() * 105, i * 4, i * 4 + 4);
    const wear = new THREE.DataTexture(grain, 128, 128);
    wear.wrapS = wear.wrapT = THREE.RepeatWrapping;
    wear.magFilter = THREE.LinearFilter;
    wear.minFilter = THREE.LinearMipmapLinearFilter;
    wear.generateMipmaps = true;
    wear.repeat.set(22, 32);
    wear.needsUpdate = true;
    return {
      head, letters, specks, wear,
      sheet: lightSheet(),
      dust: dust(head),
      floorRed: lightPool(RED, 0.5, 4),
      wall: lightPool(WALL, 0.34, 3.2),
      left: Math.min(...letters.map((l) => l.from)),
      right: Math.max(...letters.map((l) => l.to)),
    };
  }, [word, projects, gl, upright]);

  useEffect(() => () => {
    set.letters.forEach((l) => [l.solid, l.face, l.clay, l.front, l.mirror].forEach((d) => d.dispose()));
    [set.specks, set.wear, set.sheet, set.dust, set.floorRed, set.wall].forEach((d) => d.dispose());
  }, [set]);

  const reel = useMemo(() => buildReel(gl.capabilities.getMaxAnisotropy()), [gl]);
  useEffect(() => () => reel.dispose(), [reel]);

  const glide = useRef(new Follow(1));
  const now = useRef({ t: 0, name: 0, path: NaN, px: 0, py: 0, over: -1, shot: -2, moved: false, startX: NaN });

  useFrame((_, step) => {
    const on = bus.scene === "opening";
    group.current!.visible = on;
    const s = now.current;
    if (!on) {
      // A jump to another section skips the flight: put the film away and start fresh on return.
      if (upright && !Number.isNaN(s.path)) [(scene.fog as THREE.Fog).near, (scene.fog as THREE.Fog).far] = [14, 42];
      s.path = NaN;
      reel.shown = 0;
      return;
    }
    const dt = Math.min(step, 0.05);
    s.t += dt;
    const view = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;

    // Camera. The scroll is eased here, so a wheel's hard steps never reach the picture.
    // A finger flings the page, so there the camera also takes its time to get going.
    if (Number.isNaN(s.path)) glide.current.jump(s.path = bus.opening);
    else if (upright) s.path = glide.current.to(bus.opening, 0.3, dt);
    else s.path = damp(s.path, bus.opening, 5.5, dt);
    if (s.path < 0.3) s.name += dt;
    s.px = damp(s.px, bus.pointer.inside ? bus.pointer.x : 0, 3, dt);
    s.py = damp(s.py, bus.pointer.inside ? bus.pointer.y : 0, 3, dt);
    const seat = seatFor(bus.pair, size.height);
    const keys = pathFor(aspect, seat, set.right - set.left);
    let i = 0;
    while (i < keys.length - 2 && s.path > keys[i + 1][0]) i++;
    const [from, to] = [keys[i], keys[i + 1]];
    const k = smooth(0, 1, (s.path - from[0]) / (to[0] - from[0]));
    const free = 1 - smooth(0.6, 0.95, s.path);
    eye.fromArray(from[1]).lerp(point.fromArray(to[1]), k);
    aim.fromArray(from[2]).lerp(point.fromArray(to[2]), k);
    if (upright) {
      const [a, b, c] = keys;
      const at = clamp(s.path, 0, 1);
      eye.set(arc(a[1][0], b[1][0], c[1][0], b[0], at), arc(a[1][1], b[1][1], c[1][1], b[0], at), arc(a[1][2], b[1][2], c[1][2], b[0], at));
      aim.set(arc(a[2][0], b[2][0], c[2][0], b[0], at), arc(a[2][1], b[2][1], c[2][1], b[0], at), arc(a[2][2], b[2][2], c[2][2], b[0], at));
      // The haze belongs to the room, not to the longer way a narrow picture needs.
      const fog = scene.fog as THREE.Fog;
      const more = Math.max(0, eye.z - 17);
      [fog.near, fog.far] = [14 + more, 42 + more];
    }
    eye.x += s.px * 0.75 * free;
    eye.y += s.py * 0.3 * free;
    // While the screen flies in, the camera comes to meet it.
    const left = (1 - Math.min(1, bus.fly * 1.05)) ** 2;
    eye.z += left * 2.4;
    eye.y -= left * 0.7;
    view.position.copy(eye);
    view.lookAt(aim);
    view.updateMatrixWorld();

    // The letters are under the floor while the film has the room, and rise as the camera leaves it.
    name.current!.position.y = -1.8 * smooth(upright ? 0.28 : 0.46, upright ? 0.86 : 0.84, s.path);

    reel.update(bus, s.path, dt, seat, { w: size.width, h: size.height }, upright);
    // In front of the film the wall only holds the film's own light. For the name it is the grey studio again.
    const alone = smooth(0.35, 0.92, s.path);
    set.wall.uniforms.uColor.value.copy(WALL).lerp(reel.tint, alone);
    set.wall.uniforms.uPower.value = 0.34 * lerp(1, 0.42 * smooth(0.55, 1, bus.fly), alone);
    if (bus.reel) {
      const show = reel.shown;
      if (show > 0.001) {
        bus.reel.style.transform = matrixOver(size.width, size.height, reel.corners(size, seat).map((p) => {
          p.project(view);
          return { x: ((p.x + 1) / 2) * size.width, y: ((1 - p.y) / 2) * size.height };
        }));
      }
      bus.reel.style.opacity = show.toFixed(3);
    }

    // Pointer, on the plane of the letters' faces.
    const span = set.right - set.left;
    let px = NaN, py = NaN;
    if (bus.pointer.inside && s.path < 0.55) {
      point.set(bus.pointer.x, bus.pointer.y, 0.5).unproject(view).sub(view.position);
      const reach = -view.position.z / point.z;
      if (reach > 0) {
        px = view.position.x + point.x * reach;
        py = view.position.y + point.y * reach;
      }
      if (Number.isNaN(s.startX)) s.startX = bus.pointer.x;
      else if (Math.abs(bus.pointer.x - s.startX) > 0.015) s.moved = true;
    } else {
      s.startX = NaN;
    }

    // Playhead: one pass over the name on its own, then it belongs to the pointer.
    const run = clamp((s.name - 0.7) / SWEEP, 0, 1);
    const own = set.left - 0.7 + (span + 1.3) * (run < 1 ? run : 1);
    const wants = s.moved && !Number.isNaN(px) ? clamp(px, set.left - 0.6, set.right + 0.6) : run < 1 && !s.moved ? own : set.right + 0.6;
    set.head.value = s.name < 0.1 ? set.left - 0.7 : damp(set.head.value, wants, run < 1 && !s.moved ? 30 : 9, dt);
    const head = set.head.value;
    sheet.current!.position.x = head;
    red.current!.position.x = head;
    pool.current!.position.x = head;
    const power = smooth(0.4, 1.1, s.name) * (0.75 + 0.25 * free) * (1 - smooth(0.3, 0.6, s.path));
    set.sheet.uniforms.uPower.value = power * 2.1;
    set.sheet.uniforms.uTime.value = set.dust.uniforms.uTime.value = s.t;
    set.dust.uniforms.uSize.value = gl.getPixelRatio() * (size.height / 900);
    set.floorRed.uniforms.uPower.value = power * 0.42;
    red.current!.intensity = power * 15;

    // Letters light up as the playhead passes; the one it is on shows its film.
    const over = Number.isNaN(px) ? -1 : set.letters.findIndex((l) => px >= l.from - 0.04 && px <= l.to + 0.04 && py > l.y - 0.06 && py < l.y + CAP + 0.1);
    const under = (l: (typeof set.letters)[number]) => head >= l.from && head <= l.to + 0.02;
    const crossing = set.letters.findIndex(under);
    const active = over >= 0 ? over : crossing;
    let glow = -1;
    set.letters.forEach((l, n) => {
      if (head > l.from + (l.to - l.from) * 0.35 || (s.moved && s.name > 1.4)) l.lit = damp(l.lit, 1, 5, dt);
      // On a phone the name is in the light as soon as it stands there. The playhead still shows the films in it.
      else if (upright && s.path < 0.45) l.lit = Math.max(l.lit, damp(l.lit, 0.86, 3.4, dt));
      const on = over >= 0 ? n === over : under(l);
      l.show = damp(l.show, on ? 1 : 0, on ? 16 : 3.4, dt);
      l.clay.color.copy(DARK).lerp(CLAY, l.lit * (1 - l.show * 0.55));
      for (const m of [l.front, l.mirror]) {
        m.uniforms.uShow.value = l.show;
        m.uniforms.uAll.value = damp(m.uniforms.uAll.value, n === over ? 1 : on ? 0 : m.uniforms.uAll.value, 12, dt);
      }
      if (l.show > (glow < 0 ? 0.02 : set.letters[glow].show)) glow = n;
    });
    if (glow >= 0) {
      const l = set.letters[glow];
      spill.current!.position.set((l.from + l.to) / 2, l.y + 0.55, 1.5);
      spill.current!.color.copy(l.tint);
    }
    spill.current!.intensity = glow >= 0 ? set.letters[glow].show * 9 * free : 0;

    // Tell the page.
    if (over !== s.over) {
      s.over = over;
      bus.over = over;
      bus.onOver(over);
    }
    if (over >= 0) {
      const l = set.letters[over];
      bus.box = boxOf(
        [[l.from, l.y + CAP], [l.to, l.y + CAP], [l.to, l.y], [l.from, l.y]].map(([x, y]) => {
          point.set(x, y, 0).project(view);
          return { x: ((point.x + 1) / 2) * size.width, y: ((1 - point.y) / 2) * size.height };
        }),
      );
    }
    if (active !== s.shot) {
      s.shot = active;
      bus.onShot(active);
    }
    if (bus.shot) {
      point.set(head, set.letters[0].y + CAP + 0.42, 0).project(view);
      const x = ((point.x + 1) / 2) * size.width, y = ((1 - point.y) / 2) * size.height - (upright ? 16 : 0);
      bus.shot.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      bus.shot.style.opacity = String(clamp((power * free * 1.4 - 0.2) * (1 - smooth(0.3, 0.42, s.path)), 0, 1).toFixed(3));
      bus.shot.classList.toggle("is-flipped", x > size.width - 170);
    }
  });

  return (
    <group ref={group}>
      <spotLight
        position={[-6.5, 9.5, 11]} angle={0.5} penumbra={0.9} intensity={light ? 520 : 620} decay={2} color="#f3f5ff"
        castShadow={!light} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} shadow-normalBias={0.02} shadow-camera-near={4} shadow-camera-far={28}
      />
      <spotLight position={[9, 4.5, -7]} angle={0.7} penumbra={1} intensity={90} color="#93a4c4" />
      <pointLight ref={red} position={[0, 0.9, 1]} color={RED} distance={7} decay={2} />
      <pointLight ref={spill} distance={6} decay={2} />

      <group ref={name}>{set.letters.map((l, i) => (
        <group key={i}>
          <mesh geometry={l.solid} material={l.clay} position={[l.x, l.y, 0]} castShadow receiveShadow />
          <mesh geometry={l.face} material={l.front} position={[l.x, l.y, 0]} />
          <mesh geometry={l.face} material={l.mirror} position={[l.x, -l.y, 0]} scale-y={-1} renderOrder={2} />
        </group>
      ))}</group>

      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -24]} receiveShadow>
        <planeGeometry args={[60, upright ? 150 : 88]} />
        <meshStandardMaterial color="#131316" roughness={0.62} metalness={0.25} roughnessMap={set.wear} />
      </mesh>
      <mesh ref={pool} rotation-x={-Math.PI / 2} position={[0, 0.006, 0.6]} material={set.floorRed} renderOrder={1}>
        <planeGeometry args={[5.5, 7]} />
      </mesh>
      <mesh ref={sheet} position={[0, 1.35, 0.25]} rotation-y={Math.PI / 2} material={set.sheet} renderOrder={3}>
        <planeGeometry args={[3.1, 2.7]} />
      </mesh>
      <points geometry={set.specks} material={set.dust} renderOrder={4} />

      <mesh position={[0, 2.95, BACK - 3]} material={set.wall}>
        <planeGeometry args={[28, 15]} />
      </mesh>
      <primitive object={reel.group} />
    </group>
  );
}

export { SPREAD, DEPTH, NIGHT, smooth, lerp };
