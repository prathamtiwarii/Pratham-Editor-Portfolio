import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Bus } from "../lib/bus";
import { dust, lightPool, lightSheet, RED } from "./shaders";

const { damp } = THREE.MathUtils;
const point = new THREE.Vector3();

/** The end of the track: only the playhead is left, standing exactly where the headline's playhead is. */
export function Closing({ bus }: { bus: Bus }) {
  const { camera, gl, size } = useThree();
  const group = useRef<THREE.Group>(null);
  const sheet = useRef<THREE.Group>(null);
  const set = useMemo(() => {
    const head = { value: 0 };
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const points = new Float32Array(220 * 3);
    for (let i = 0; i < 220; i++) points.set([(random() - 0.5) * 18, random() * 6 - 0.4, random() * -9 + 2], i * 3);
    const specks = new THREE.BufferGeometry();
    specks.setAttribute("position", new THREE.BufferAttribute(points, 3));
    return { head, specks, dust: dust(head), sheet: lightSheet(), red: lightPool(RED, 0.4, 3.4) };
  }, []);
  useEffect(() => () => [set.specks, set.dust, set.sheet, set.red].forEach((d) => d.dispose()), [set]);
  const now = useRef({ t: 0, px: 0 });

  useFrame((_, step) => {
    const on = bus.scene === "contact";
    group.current!.visible = on;
    if (!on) return;
    const s = now.current;
    const dt = Math.min(step, 0.05);
    s.t += dt;
    const view = camera as THREE.PerspectiveCamera;
    s.px = damp(s.px, bus.pointer.inside ? bus.pointer.x : 0, 3, dt);
    view.position.set(s.px * 0.8, 1.5, 11);
    view.lookAt(s.px * 0.3, 2, -4);
    view.updateMatrixWorld();
    // Under the headline's own playhead, whatever the camera does.
    point.set((bus.contactX / size.width) * 2 - 1, 0, 0.5).unproject(view).sub(view.position);
    const x = view.position.x + point.x * (-view.position.z / point.z);
    set.head.value = x;
    sheet.current!.position.x = x;
    set.sheet.uniforms.uPower.value = size.width < size.height ? 0.42 : 0.6;
    set.red.uniforms.uPower.value = size.width < size.height ? 0.14 : 0.22;
    set.sheet.uniforms.uTime.value = set.dust.uniforms.uTime.value = s.t;
    set.dust.uniforms.uSize.value = gl.getPixelRatio() * (size.height / 900);
  });

  return (
    <group ref={group}>
      <group ref={sheet}>
        <mesh position={[0, 3.2, -9]} rotation-y={Math.PI / 2} material={set.sheet} renderOrder={1}>
          <planeGeometry args={[18, 6.8]} />
        </mesh>
        <mesh position={[0, -0.2, -5]} rotation-x={-Math.PI / 2} material={set.red}>
          <planeGeometry args={[9, 22]} />
        </mesh>
      </group>
      <points geometry={set.specks} material={set.dust} renderOrder={2} />
    </group>
  );
}
