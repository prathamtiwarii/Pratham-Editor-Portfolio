import { places, type Places } from "./pair";

/**
 * What the page and the 3D scene tell each other. Plain values, read once per
 * frame, so scrolling and pointer moves never re-render React.
 */
export type Box = { left: number; top: number; width: number; height: number };
export type SceneName = "opening" | "work" | "contact" | null;

export type Bus = {
  scene: SceneName;
  /** The film player is open, or the page covers the scene. */
  paused: boolean;
  /** 1 is in front of the showreel, 0 in front of the name. */
  opening: number;
  /** The showreel screen on its way from the back of the room: 0 far away, 1 in place. */
  fly: number;
  work: number;
  /** Screen x of the playhead in the closing headline. */
  contactX: number;
  pointer: { x: number; y: number; inside: boolean };
  dragging: boolean;
  /** Elements the scene moves itself, once per frame. */
  shot: HTMLElement | null;
  /** The silent clip, and the real film with sound. */
  film: HTMLElement | null;
  feature: HTMLElement | null;
  video: HTMLVideoElement | null;
  /** Where the two hero films stand in the window. */
  pair: Places;
  /** The hero films, laid exactly over their screens. */
  reel: HTMLElement | null;
  reelVideo: HTMLVideoElement | null;
  /** The part of the page that lies over the room. */
  view: HTMLElement | null;
  screens: (HTMLElement | null)[];
  mainScreen: HTMLElement | null;
  label: HTMLElement | null;
  /** Under the pointer: a letter of the name, or a film on the stage. */
  over: number;
  /** The archive: lights on, the film on the main screen, and the film that is open or -1. */
  lit: boolean;
  /** Most of the window shows the room, so its clip may play. */
  front: boolean;
  main: number;
  open: number;
  /** Height of the controls under an open film, in pixels. */
  desk: number;
  /** On a phone: where the title over the room ends, from the top. */
  head: number;
  /** On a phone: height of the name and its arrows under the room, with the space below them. */
  foot: number;
  /** How far a finger has pulled the stage along, as an angle. */
  swipe: number;
  /** The angle one pixel of a finger is worth, and the place of every film on the stage. */
  grip: number;
  angles: number[];
  /** On a phone the row of films is a circle: after this angle it starts again. */
  round: number;
  /** The screen whose silent clip can play, or -1. */
  settled: number;
  /** The open film stands in front of the camera, or -1. */
  arrived: number;
  /** The open film is really playing, so the still can go. */
  reveal: boolean;
  box: Box | null;
  onOver(index: number): void;
  onShot(index: number): void;
  onSettled(index: number): void;
  onArrive(index: number): void;
  /** A silent clip is over. Answers true when another film takes its place. */
  onEnded(): boolean;
  onReady(): void;
  onTooSlow(): void;
  wake(): void;
  stats: { fps: number; tier: number };
};

/** The short way round the circle of films. */
export const around = (angle: number) => angle - Math.round(angle / bus.round) * bus.round;

const nothing = () => {};
export const bus: Bus = {
  scene: "opening",
  paused: false,
  opening: 1,
  fly: 1,
  work: 0,
  contactX: 0,
  pointer: { x: 0, y: 0, inside: false },
  dragging: false,
  shot: null,
  film: null,
  feature: null,
  video: null,
  pair: places(window.innerWidth, window.innerHeight),
  reel: null,
  reelVideo: null,
  view: null,
  screens: [],
  mainScreen: null,
  label: null,
  over: -1,
  lit: false,
  front: false,
  main: 0,
  open: -1,
  desk: 116,
  head: 172,
  foot: 150,
  swipe: 0,
  grip: 0.0026,
  angles: [],
  round: 2.6,
  settled: -1,
  arrived: -1,
  reveal: false,
  box: null,
  onOver: nothing,
  onShot: nothing,
  onSettled: nothing,
  onArrive: nothing,
  onEnded: () => false,
  onReady: nothing,
  onTooSlow: nothing,
  wake: nothing,
  stats: { fps: 0, tier: 0 },
};

export const setScene = (name: SceneName, on: boolean) => {
  if (on) bus.scene = name;
  else if (bus.scene === name) bus.scene = null;
  // The scene may already have stopped drawing, so the film is put away from here.
  if (bus.scene !== "work" && bus.settled >= 0) {
    bus.settled = -1;
    bus.onSettled(-1);
  }
  bus.wake();
};
