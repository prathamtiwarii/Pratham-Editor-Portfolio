import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Bus } from "../lib/bus";
import { Follow } from "./follow";
import { matrixOver } from "./quad";
import { buildRoom, DEEP, FLOOR, MAIN, R, type Slab } from "./room";
import { NIGHT, RED } from "./shaders";

const LENS = 42;
const TAN = Math.tan(THREE.MathUtils.degToRad(LENS / 2));
/** Seconds one film takes to roll into the next on the main screen. */
const ROLL = 0.95;
const { damp, lerp, clamp, smootherstep } = THREE.MathUtils;
const corners = [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]] as const;

const eye = new THREE.Vector3();
const aim = new THREE.Vector3();
const point = new THREE.Vector3();
const around = (out: THREE.Vector3, r: number, y: number, angle: number) => out.set(Math.sin(angle) * r, y, -Math.cos(angle) * r);

/**
 * The film archive: a screening room with every film on one curved stage.
 * The camera is always travelling to where the visitor is looking, so a hover
 * leans it in, a click dollies it to the film, and leaving brings it home.
 */
export function Archive({ bus, home }: { bus: Bus; home: number }) {
  const { camera, gl, size, scene } = useThree();
  const upright = size.width / size.height < 1;
  const room = useMemo(() => buildRoom(gl.capabilities.getMaxAnisotropy(), upright), [gl, upright]);
  useEffect(() => () => room.dispose(), [room]);

  const move = useRef({
    on: false, t: 0, lit: 0, still: 0, away: 1, arrived: -1, hero: 0, aimed: 0, goal: 0, thrown: false, px: 0, py: 0, wipe: 0,
    path: new Follow(0), open: new Follow(0), lean: new Follow(0), side: new Follow(0), turn: new Follow(0), dist: new Follow(8),
    out: room.films.map(() => new Follow(0)), near: room.films.map(() => 0), glow: room.films.map(() => 0),
    roll: { from: 0, to: 0, t: -1 },
    tint: new THREE.Color("#fff"),
  });

  // A turned phone gets a newly built room: forget where the old one was.
  useEffect(() => {
    const s = move.current;
    s.roll = { from: bus.main, to: bus.main, t: -1 };
    paint(room.main, "map", bus.main);
    s.turn.jump(room.films[bus.main].angle);
    s.goal = s.turn.at;
    s.aimed = bus.main;
    bus.angles = room.films.map((f) => f.angle);
    bus.round = room.round;
    // eslint-disable-next-line
  }, [room]);

  const paint = (screen: Slab, slot: "map" | "next", i: number) => {
    screen.set(slot, room.films[i].poster);
    screen.set(slot === "map" ? "uTall" : "uTallNext", room.films[i].tall ? 1 : 0);
  };

  useFrame((_, step) => {
    const s = move.current;
    const on = bus.scene === "work";
    const view = camera as THREE.PerspectiveCamera;
    room.group.visible = on;
    if (on !== s.on) {
      s.on = on;
      view.fov = on ? LENS : home;
      if (!on) view.clearViewOffset();
      view.updateProjectionMatrix();
      scene.background = on ? DEEP : NIGHT;
      const fog = scene.fog as THREE.Fog;
      fog.color.copy(on ? DEEP : NIGHT);
      [fog.near, fog.far] = on ? (upright ? [34, 60] : [20, 44]) : [14, 42];
      (scene.getObjectByName("sky") as THREE.HemisphereLight).intensity = on ? 0.2 : 0.32;
    }
    if (!on) return;

    const dt = Math.min(step, 0.05);
    s.t += dt;
    const { films } = room;
    const w = size.width, h = size.height, aspect = w / h;
    const chosen = bus.open;
    if (chosen >= 0) s.hero = chosen;

    /* The lights: the main screen first, then the stage from left to right. */
    s.lit = bus.lit ? s.lit + dt * (upright ? 1.8 : 1) : Math.max(0, s.lit - dt * 4);
    const lights = smootherstep(s.lit, 0.1, 1.3);

    /* Where the camera wants to be. On a phone the film is there sooner. */
    const quick = upright ? 0.56 : 1;
    s.px = damp(s.px, bus.pointer.inside ? bus.pointer.x : 0, 2.6, dt);
    s.py = damp(s.py, bus.pointer.inside ? bus.pointer.y : 0, 2.6, dt);
    const path = s.path.to(bus.work, 0.5, dt);
    const open = s.open.to(chosen >= 0 ? 1 : 0, (chosen >= 0 ? 0.78 : 0.9) * quick, dt);
    const over = chosen < 0 ? bus.over : -1;
    const lean = s.lean.to(over >= 0 ? 1 : 0, 0.75, dt);
    const side = s.side.to(over >= 0 ? films[over].angle : s.side.at, 0.6, dt);

    // One film, held so that it fits the screen above the controls, whatever its shape.
    const hero = films[s.hero];
    const heroSize = upright ? hero.h * (hero.tall ? 1.3 : 1) : 2.74;
    const heroWide = heroSize * (hero.w / hero.h);
    const heroY = upright ? FLOOR + heroSize / 2 : 2.06;
    const heroR = upright ? R - 1 : 5.6;
    const top = upright ? 28 : 30, bottom = bus.desk;
    const fit = Math.max(heroSize / (2 * TAN * (Math.max(h - top - bottom, 160) / h)), heroWide / (2 * TAN * aspect * (upright ? 0.96 : 0.92)));

    const toward = chosen >= 0 ? chosen : upright ? bus.main : s.hero;
    if (upright && toward !== s.aimed) {
      // The row is a circle here, so the stage always turns the short way.
      const off = films[toward].angle - s.turn.at;
      s.goal = s.turn.at + off - Math.round(off / room.round) * room.round;
      s.aimed = toward;
    }
    const goal = upright ? s.goal : films[toward].angle;
    if (chosen >= 0 && open < 0.02 && !upright) {
      // Coming from the wide view there is nothing to swing past.
      s.turn.jump(goal);
      s.dist.jump(fit);
    }
    const swing = goal - (upright && chosen < 0 ? bus.swipe : 0);
    if (bus.dragging) {
      s.turn.hold(damp(s.turn.at, swing, 26, dt), dt);
      s.thrown = true;
    } else if (s.thrown) {
      s.turn.land(swing, 0.36, dt);
      s.thrown = Math.abs(swing - s.turn.at) > 0.0005;
    } else s.turn.to(swing, upright ? 0.5 : 0.85, dt);
    // On a phone the camera stays in front of the wall and the stage turns, so the main screen is always in the picture.
    const turn = upright ? 0 : s.turn.at;
    const spin = upright ? s.turn.at : 0;
    // Between two films the camera backs off, tracks along the stage and moves in again.
    const back = Math.min(Math.abs(goal - s.turn.at) * 9, 2.6);
    const dist = s.dist.to(fit + (chosen >= 0 && !upright ? back : 0), 0.6 * quick, dt);

    let stand = 0;
    const bx = Math.sin(s.t * 0.55) * 0.07 + Math.sin(s.t * 0.23 + 1) * 0.05;
    const by = Math.sin(s.t * 0.43 + 1) * 0.045;
    if (upright) {
      // The whole room, as on a wide screen: the main screen from edge to edge, the stage running out on both sides.
      const ROOM = 12;
      const free = Math.max(h - bus.head - bus.foot, 200);
      const far = Math.max(MAIN.w / (2 * TAN * aspect * 0.93), ROOM / (2 * TAN * (free / h)));
      eye.set(0, 4.2, MAIN.z + far + (1 - path) * 2.4);
      aim.set(0, 4.2, -10);
      // One pixel of the finger is one pixel of the film in front.
      bus.grip = (2 * TAN * (eye.z + R)) / h / R;
      // The lens shifts the room into the space between the title and the name of the film.
      const unit = h / (2 * TAN * far);
      stand = h / 2 - unit * 0.7 - (bus.head + free / 2);
    } else {
      // Far enough back that both ends of the stage are always in the picture.
      const last = films[films.length - 1];
      const endX = Math.sin(last.angle) * (R + 0.25) + (Math.cos(last.angle) * last.w) / 2;
      const endZ = -Math.cos(last.angle) * (R + 0.25) + (Math.sin(last.angle) * last.w) / 2;
      const z = Math.max(endZ + endX / (0.935 * TAN * aspect), 7.5);
      const pull = Math.sin(side);
      eye.set(s.px * 0.95 + pull * 0.8 * lean, lerp(4.5, 3.75, path) + s.py * 0.42 - 0.12 * lean, z + (1 - path) * 3 - 1.15 * lean);
      aim.set(-s.px * 0.3 + pull * 0.7 * lean, lerp(4.15, 4, path) - 0.12 * lean, -10);
    }
    eye.x += bx;
    eye.y += by;
    around(point, heroR - dist, heroY + (upright ? 0 : s.py * 0.05 * (1 - smootherstep(s.wipe, 0, 1))), turn);
    // While a film plays the camera holds perfectly still, so its edges are straight and sharp.
    const hand = 1 - smootherstep(s.wipe, 0, 1);
    point.x += (bx * 0.3 + s.px * 0.1) * hand;
    point.y += by * 0.3 * hand;
    eye.lerp(point, open);
    around(point, heroR + 1, heroY, turn);
    aim.lerp(point, open);
    view.position.copy(eye);
    view.lookAt(aim);
    // The lens shifts instead of tilting, so the film's edges stay straight.
    const shift = lerp(stand, (bottom - top) / 2, open);
    view.setViewOffset(w, h, 0, shift, w, h);
    view.updateMatrixWorld();

    /* The main screen rolls from film to film, one roll at a time. */
    const { roll } = s;
    if (roll.t < 0 && roll.to !== bus.main) {
      s.roll = { from: roll.to, to: bus.main, t: 0 };
      paint(room.main, "next", bus.main);
    } else if (roll.t >= 0) {
      roll.t += dt / ROLL;
      if (roll.t >= 1) {
        paint(room.main, "map", roll.to);
        roll.t = -1;
      }
    }
    const run = s.roll.t < 0 ? 0 : smootherstep(s.roll.t, 0, 1);
    room.main.set("uRun", run);
    room.main.set("uLight", lights * lerp(1, 0.07, open));
    room.main.set("uBlur", open * 3.2);

    /* The room takes its light from the film. */
    const shown = films[s.roll.to];
    s.tint.lerp(shown.tint, 1 - Math.exp(-dt * 3.4));
    const { spill, halo, wall, mainPool, red, key } = room;
    spill.color.copy(s.tint);
    halo.color.copy(s.tint);
    wall.material.uniforms.uColor.value.copy(s.tint);
    mainPool.material.uniforms.uColor.value.copy(s.tint);
    spill.intensity = lights * lerp(46, 7, open);
    halo.intensity = lights * lerp(34, 6, open);
    wall.material.uniforms.uPower.value = lights * lerp(0.07, 0.012, open);
    mainPool.material.uniforms.uPower.value = lights * lerp(0.075, 0.01, open);
    key.intensity = lerp(90, 34, open) * smootherstep(s.lit, 0, 1.6);
    const line = smootherstep(s.lit, 0, 1.8) * lerp(1, 0.55, open);
    room.line.color.copy(RED).multiplyScalar(0.12 + line * 0.88);
    room.glow.uniforms.uPower.value = line;
    room.slot.color.set("#59606f").multiplyScalar(smootherstep(s.lit, 0, 1.8) * lerp(0.7, 0.3, open));

    /* The ten screens. */
    let redAt = -1, redPower = 0;
    films.forEach((f, i) => {
      const off = f.angle - spin;
      const angle = upright ? off - Math.round(off / room.round) * room.round : off;
      const out = s.out[i].to(i === chosen ? 1 : 0, (i === chosen ? 0.66 : 0.6) * quick, dt);
      const near = (s.near[i] = damp(s.near[i], i === over || (upright && i === bus.main && chosen < 0) ? 1 : 0, 6, dt));
      // The film on the main screen stays a little brighter, so the two belong together.
      s.glow[i] = damp(s.glow[i], i === over || (over < 0 && i === bus.main) ? 1 : 0, 5, dt);
      const grown = 1 + 0.1 * near;
      const wide = (upright ? f.h * (f.tall ? 1.3 : 1) : 2.74) / f.h;
      const scale = lerp(grown, wide, out);
      const r = lerp(lerp(R + 0.25, R - 0.7, near), heroR, out) + 1.5 * open * (1 - out) * (upright ? 0.4 : 1);
      // What has turned out of the picture is not drawn.
      f.screen.group.visible = f.screen.mirror.visible = f.pool.visible = !upright || Math.abs(angle) < 1.1;
      const y = lerp(FLOOR + (f.h / 2) * grown, upright ? FLOOR + (f.h * wide) / 2 : 2.06, out) + Math.sin(out * Math.PI) * (upright ? 0.06 : 0.22);
      f.screen.place(Math.sin(angle) * r, y, -Math.cos(angle) * r, -angle, scale);
      const lamp = smootherstep(s.lit, 0.55 + i * 0.1, 1.25 + i * 0.1);
      const rest = lerp(over >= 0 ? 0.6 : 0.74, 1, s.glow[i]);
      f.screen.light(lamp * lerp(lerp(rest, 0.13, open), 1, out), lerp(1, 0.5, out));
      f.screen.set("uBlur", 3.1 * open * (1 - out));
      around(f.pool.position, r - 1.55, 0.008 + i * 0.0004, angle);
      f.pool.rotation.y = -angle;
      f.pool.material.uniforms.uPower.value = lamp * lerp(lerp(0.07, 0.012, open), 0.26, out);
      const power = near * 7 * (1 - open) + out * 2;
      if (power > redPower) [redAt, redPower] = [i, power];
    });
    red.intensity = redPower;
    if (redAt >= 0) around(red.position, R - 1.1, 0.4, upright ? films[redAt].angle - spin - Math.round((films[redAt].angle - spin) / room.round) * room.round : films[redAt].angle);

    /* The page: buttons, name and the playing film lie exactly over the picture. */
    const rise = bus.view ? bus.view.getBoundingClientRect().top : 0;
    const onPage = (points: { x: number; y: number }[]) => points.map((p) => ({ x: p.x, y: p.y - rise }));
    const over2d = (x: number, y: number, z: number) => {
      point.set(x, y, z).project(view);
      return { x: ((point.x + 1) / 2) * w, y: ((1 - point.y) / 2) * h };
    };
    const quad = (screen: Slab, narrow = 1) => {
      screen.group.updateMatrixWorld();
      return corners.map(([u, v]) => {
        point.set(u * screen.w * narrow, v * screen.h, 0.003).applyMatrix4(screen.group.matrixWorld);
        return over2d(point.x, point.y, point.z);
      });
    };
    films.forEach((f, i) => {
      const button = bus.screens[i];
      if (!button) return;
      button.style.visibility = f.screen.group.visible ? "" : "hidden";
      if (f.screen.group.visible) button.style.transform = matrixOver(f.tall ? 90 : 160, f.tall ? 160 : 90, onPage(quad(f.screen)));
    });
    if (bus.mainScreen) bus.mainScreen.style.transform = matrixOver(320, 180, onPage(quad(room.main)));

    // On a phone the style sheet places the name; a turned phone may still carry the wide place.
    if (upright && bus.label?.style.transform) bus.label.style.transform = "";
    if (bus.label && !upright) {
      const f = films[over >= 0 ? over : bus.main];
      around(point, R - 0.78, 0.05, f.angle - f.w / 2 / R);
      const at = over2d(point.x, point.y, point.z);
      const x = clamp(at.x, 24, w - bus.label.offsetWidth - 24);
      bus.label.style.transform = `translate3d(${x.toFixed(1)}px,${Math.min(at.y - rise + 14, h - bus.label.offsetHeight - 12).toFixed(1)}px,0)`;
    }

    // The small silent clip plays only while its screen stands still and is lit.
    const calm = bus.front && chosen < 0 && open < 0.03 && lights > 0.98 && !bus.dragging && s.roll.t < 0 && s.roll.to === bus.main;
    s.still = calm ? s.still + dt : 0;
    const settled = s.still > 0.12 ? bus.main : -1;
    if (settled !== bus.settled) {
      bus.settled = settled;
      bus.onSettled(settled);
    }
    if (bus.film && settled >= 0) {
      const f = films[settled];
      const [cw, ch] = f.tall ? [360, 640] : [640, 360];
      bus.film.style.width = `${cw}px`;
      bus.film.style.height = `${ch}px`;
      bus.film.style.transform = matrixOver(cw, ch, quad(room.main, f.tall ? 81 / 256 : 1));
    }

    // The real film, with sound, takes over once its screen has arrived. Red light wipes it in.
    const here = chosen >= 0 && s.out[chosen].at > (upright ? 0.93 : 0.985) && open > (upright ? 0.9 : 0.97) ? chosen : -1;
    if (here !== s.arrived) {
      s.arrived = here;
      bus.arrived = here;
      if (here >= 0) bus.onArrive(here);
    }
    s.wipe = bus.reveal && here >= 0 ? Math.min(1, s.wipe + dt / (upright ? 0.5 : 0.9)) : Math.max(0, chosen === here ? 0 : s.wipe - dt * 2);
    if (bus.feature && chosen >= 0) {
      const f = films[chosen];
      const [cw, ch] = f.tall ? [720, 1280] : [1280, 720];
      bus.feature.style.width = `${cw}px`;
      bus.feature.style.height = `${ch}px`;
      bus.feature.style.transform = matrixOver(cw, ch, quad(f.screen));
      bus.feature.style.setProperty("--wipe", smootherstep(s.wipe, 0, 1).toFixed(4));
    }
  });

  return <primitive object={room.group} />;
}
