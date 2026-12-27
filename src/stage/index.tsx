import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Bus } from "../lib/bus";
import { projects as shown, projectBySlug, site } from "../content";
import { Archive } from "./Archive";
import { Closing } from "./Closing";
import { FOV, Opening } from "./Opening";
import { NIGHT } from "./shaders";

const bus = (window as unknown as { PRATHAM: { bus: Bus } }).PRATHAM.bus;

/** Sharpness steps down on slower machines, and never back up, so it cannot flicker. */
function Pace({ steps }: { steps: number[] }) {
  const setDpr = useThree((s) => s.setDpr);
  const tier = useRef(0);
  const count = useRef({ frames: 0, time: 0, rest: 1.2, slow: 0 });
  useFrame((_, step) => {
    const c = count.current;
    // A long gap is a hidden tab or a pause, not a slow machine.
    if (step > 0.25) return void (c.rest = 0.6);
    if ((c.rest -= step) > 0) return;
    c.frames++;
    c.time += step;
    if (c.time < 1.2) return;
    const fps = (bus.stats.fps = c.frames / c.time);
    c.frames = c.time = 0;
    if (fps < 48 && tier.current < steps.length - 1) {
      bus.stats.tier = ++tier.current;
      setDpr(steps[tier.current]);
      c.rest = 0.5;
    } else if (fps < 18 && ++c.slow > 2) bus.onTooSlow();
  });
  return null;
}

function Ready() {
  const told = useRef(0);
  // Two drawn frames: the shaders are compiled and the picture is really there.
  useFrame(() => void (++told.current === 3 && bus.onReady()));
  return null;
}

/** Sends every picture and shader to the graphics card early, a little per frame, so no section stalls when it arrives. */
function Warm() {
  const { gl, scene, camera } = useThree();
  const list = useRef<THREE.Texture[] | null>(null);
  const beat = useRef(0);
  useFrame(() => {
    if (++beat.current % 5 || beat.current < 20) return;
    if (!list.current) {
      const found = new Set<THREE.Texture>();
      scene.traverse((o) => {
        const map = ((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.uniforms?.map?.value;
        if (map) found.add(map);
      });
      // Each scene has its own lights, so each is prepared the way it will be seen: alone.
      const sets = scene.children.filter((o) => (o as THREE.Group).isGroup);
      const was = sets.map((o) => o.visible);
      sets.forEach((only) => {
        sets.forEach((o) => (o.visible = o === only));
        gl.compile(scene, camera);
      });
      sets.forEach((o, i) => (o.visible = was[i]));
      list.current = [...found];
      return;
    }
    const at = list.current.findIndex((t) => t.version > 0);
    if (at >= 0) gl.initTexture(list.current.splice(at, 1)[0]);
  });
  return null;
}

export function Stage({ letters }: { letters: string }) {
  const [awake, setAwake] = useState(true);
  const phone = useMemo(() => window.matchMedia("(pointer: coarse), (max-width: 800px)").matches, []);
  const steps = useMemo(() => {
    const own = window.devicePixelRatio || 1;
    return (phone ? [1.5, 1.1, 0.8] : [2, 1.5, 1.1, 0.8, 0.6]).map((v) => Math.min(own, v)).filter((v, i, all) => i === 0 || v < all[i - 1]);
  }, [phone]);
  const nameProjects = useMemo(
    () => site.hero.shots.map((title) => shown.find((p) => p.title === title) ?? projectBySlug(title)),
    [],
  );
  useEffect(() => {
    bus.wake = () => setAwake(bus.scene !== null && !bus.paused);
    bus.wake();
    return () => { bus.wake = () => {}; };
  }, []);

  return (
    <Canvas
      frameloop={awake ? "always" : "never"}
      dpr={steps[0]}
      shadows={phone ? false : "percentage"}
      camera={{ fov: FOV, near: 0.1, far: 90, position: [0, 1.4, 16] }}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1 }}
      onCreated={({ scene, gl }) => {
        scene.background = NIGHT;
        gl.domElement.addEventListener("webglcontextlost", () => bus.onTooSlow());
      }}
      style={{ pointerEvents: "none" }}
    >
      <fog attach="fog" args={[NIGHT, 14, 42]} />
      <hemisphereLight name="sky" args={["#8d94a6", "#0a0a0b", 0.32]} />
      <Opening bus={bus} word={letters.toUpperCase()} projects={nameProjects} light={phone} />
      <Archive bus={bus} home={FOV} />
      <Closing bus={bus} />
      <Pace steps={steps} />
      <Ready />
      <Warm />
    </Canvas>
  );
}

(window as unknown as { PRATHAM: { Stage: unknown } }).PRATHAM.Stage = Stage;
