import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Project } from "../content";
import type { Bus } from "../lib/bus";
import { boxOf } from "./quad";
import { buildLetters, CAP, DEPTH } from "./letters";
import { picturesOf } from "./pictures";
import { dust, letterFace, lightPool, lightSheet, NIGHT, RED } from "./shaders";

const { damp, clamp, lerp } = THREE.MathUtils;
const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);

export const FOV = 32;
const SPREAD = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
const SCREEN = { w: 8, h: 4.5, y: 2.75, z: -9 };
const SWEEP = 6.4;

const DARK = new THREE.Color("#4c4c54");
const CLAY = new THREE.Color("#e4e4e8");

const eye = new THREE.Vector3();
const aim = new THREE.Vector3();
const point = new THREE.Vector3();

type Key = [at: number, eye: [number, number, number], aim: [number, number, number]];

/** Camera path for the opening: the name, round its side, over the top, into the black screen. */
function pathFor(aspect: number): Key[] {
  const fill = Math.min(SCREEN.h / SPREAD, SCREEN.w / (SPREAD * aspect)) * 0.9;
  const inside: Key = [1, [0, SCREEN.y, SCREEN.z + fill], [0, SCREEN.y, SCREEN.z - 4]];
  if (aspect < 0.95) {
    // Upright screens hold the name in two rows, high enough to leave room for the words below.
    const far = 7.3 / (SPREAD * aspect);
    return [
      [0, [-1.8, 2.3, far], [0, 1.6 - far * SPREAD * 0.07, 0]],
      [0.4, [4.6, 3.2, far * 0.5], [0.3, 1.6, -0.6]],
      [0.7, [0.8, 5.7, 4], [0, 2.6, SCREEN.z]],
      inside,
    ];
  }
  const back = 14.1 / (SPREAD * Math.min(aspect, 2.1));
  return [
    [0, [-0.9, 1.35, back], [0, 1.72, 0]],
    [0.36, [8.4, 2.15, 9.2], [0.9, 0.95, -0.6]],
    [0.68, [2.2, 3.75, 3.6], [0, 2.5, SCREEN.z]],
    inside,
  ];
}

export function Opening({ bus, word, projects, light }: { bus: Bus; word: string; projects: (Project | undefined)[]; light: boolean }) {
  const { camera, gl, size } = useThree();
  const upright = size.width / size.height < 0.95;
  const group = useRef<THREE.Group>(null);
  const red = useRef<THREE.PointLight>(null);
  const spill = useRef<THREE.PointLight>(null);
  const sheet = useRef<THREE.Mesh>(null);
  const pool = useRef<THREE.Mesh>(null);

  const set = useMemo(() => {
    const head = { value: -20 };
    const half = Math.floor(word.length / 2);
    const letters = buildLetters(upright ? [word.slice(0, half), word.slice(half)] : [word]).map((letter, i) => {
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
    wear.repeat.set(22, 16);
    wear.needsUpdate = true;
    const frame = new THREE.EdgesGeometry(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h));
    return {
      head, letters, specks, wear, frame,
      sheet: lightSheet(),
      dust: dust(head),
      floorRed: lightPool(RED, 0.5, 4),
      wall: lightPool(new THREE.Color("#5b6474"), 0.34, 3.2),
      left: Math.min(...letters.map((l) => l.from)),
      right: Math.max(...letters.map((l) => l.to)),
    };
  }, [word, projects, gl, upright]);

  useEffect(() => () => {
    set.letters.forEach((l) => [l.solid, l.face, l.clay, l.front, l.mirror].forEach((d) => d.dispose()));
    [set.specks, set.wear, set.frame, set.sheet, set.dust, set.floorRed, set.wall].forEach((d) => d.dispose());
  }, [set]);

  const now = useRef({ t: 0, path: 0, px: 0, py: 0, over: -1, shot: -2, moved: false, startX: NaN });

  useFrame((_, step) => {
    const on = bus.scene === "opening";
    group.current!.visible = on;
    if (!on) return;
    const s = now.current;
    const dt = Math.min(step, 0.05);
    s.t += dt;
    const view = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;

    // Camera. The scroll is eased here, so a wheel's hard steps never reach the picture.
    s.path = damp(s.path, bus.opening, 5.5, dt);
    s.px = damp(s.px, bus.pointer.inside ? bus.pointer.x : 0, 3, dt);
    s.py = damp(s.py, bus.pointer.inside ? bus.pointer.y : 0, 3, dt);
    const keys = pathFor(aspect);
    let i = 0;
    while (i < keys.length - 2 && s.path > keys[i + 1][0]) i++;
    const [from, to] = [keys[i], keys[i + 1]];
    const k = smooth(0, 1, (s.path - from[0]) / (to[0] - from[0]));
    const free = 1 - smooth(0.6, 0.95, s.path);
    eye.fromArray(from[1]).lerp(point.fromArray(to[1]), k);
    aim.fromArray(from[2]).lerp(point.fromArray(to[2]), k);
    eye.x += s.px * 0.75 * free;
    eye.y += s.py * 0.3 * free + (1 - Math.min(1, s.t / 2.4)) ** 3 * 0.5;
    view.position.copy(eye);
    view.lookAt(aim);
    view.updateMatrixWorld();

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
    const run = clamp((s.t - 0.7) / SWEEP, 0, 1);
    const own = set.left - 0.7 + (span + 1.3) * (run < 1 ? run : 1);
    const wants = s.moved && !Number.isNaN(px) ? clamp(px, set.left - 0.6, set.right + 0.6) : run < 1 && !s.moved ? own : set.right + 0.6;
    set.head.value = s.t < 0.1 ? set.left - 0.7 : damp(set.head.value, wants, run < 1 && !s.moved ? 30 : 9, dt);
    const head = set.head.value;
    sheet.current!.position.x = head;
    red.current!.position.x = head;
    pool.current!.position.x = head;
    const power = smooth(0.4, 1.1, s.t) * (0.75 + 0.25 * free) * (1 - smooth(0.7, 0.92, s.path));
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
      if (head > l.from + (l.to - l.from) * 0.35 || (s.moved && s.t > 1.4)) l.lit = damp(l.lit, 1, 5, dt);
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
      const x = ((point.x + 1) / 2) * size.width, y = ((1 - point.y) / 2) * size.height;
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

      {set.letters.map((l, i) => (
        <group key={i}>
          <mesh geometry={l.solid} material={l.clay} position={[l.x, l.y, 0]} castShadow receiveShadow />
          <mesh geometry={l.face} material={l.front} position={[l.x, l.y, 0]} />
          <mesh geometry={l.face} material={l.mirror} position={[l.x, -l.y, 0]} scale-y={-1} renderOrder={2} />
        </group>
      ))}

      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -2]} receiveShadow>
        <planeGeometry args={[60, 44]} />
        <meshStandardMaterial color="#131316" roughness={0.62} metalness={0.25} roughnessMap={set.wear} />
      </mesh>
      <mesh ref={pool} rotation-x={-Math.PI / 2} position={[0, 0.006, 0.6]} material={set.floorRed} renderOrder={1}>
        <planeGeometry args={[5.5, 7]} />
      </mesh>
      <mesh ref={sheet} position={[0, upright ? 2.1 : 1.35, 0.25]} scale-y={upright ? 1.55 : 1} rotation-y={Math.PI / 2} material={set.sheet} renderOrder={3}>
        <planeGeometry args={[3.1, 2.7]} />
      </mesh>
      <points geometry={set.specks} material={set.dust} renderOrder={4} />

      {/* The showreel screen: black and empty, only its edge and the wall behind it catch light. */}
      <group position={[0, SCREEN.y, SCREEN.z]}>
        <mesh>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
          <meshBasicMaterial color="#000" fog={false} toneMapped={false} />
        </mesh>
        <lineSegments geometry={set.frame} position-z={0.005}>
          <lineBasicMaterial color="#6d7484" transparent opacity={0.5} fog={false} />
        </lineSegments>
        <mesh position={[0, 0.2, -3]} material={set.wall}>
          <planeGeometry args={[28, 15]} />
        </mesh>
      </group>
    </group>
  );
}

export { SPREAD, DEPTH, NIGHT, smooth, lerp };
