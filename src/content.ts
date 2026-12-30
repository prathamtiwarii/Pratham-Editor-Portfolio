export type Project = {
  slug: string;
  title: string;
  category: string;
  description: string;
  file: string;
  duration: string;
  format: "wide" | "tall";
  size: "full" | "large" | "half" | "small" | "quarter";
  show: boolean;
  focus?: string;
};

export type Site = {
  name: string;
  fullName: string;
  contact: { headline: string[]; text: string; links: { label: string; name: string; logo: string; url: string }[] };
  showreel: { label: string; video: string; videoPhone?: string; poster: string; names: { tall: string; wide: string }; down: string; emptyMessage: string };
  intro: { name: string; line: string; click: string; tap: string; skip: string };
  hero: { role: string; intro: string; cta: string; shots: string[] };
  videoBase: string;
  phoneBase?: string;
  work: { title: string; text: string; hint: string; hintTouch: string; back: string };
  projects: Project[];
  services: { title: string; items: { name: string; text: string; project: string }[] };
  edit: {
    title: string; text: string; project: string; layers: string[]; sounds: string[];
    listen: string; mute: string; together: string; apart: string; watch: string;
  };
  approach: { title: string; feature: { project: string; title: string; text: string; watch: string }; steps: { name: string; text: string }[] };
  about: { title: string; statement: string; facts: { label: string; value: string }[]; portrait: string };
};

declare global {
  interface Window {
    SITE: Site;
  }
}

/** Loaded by index.html from site/content.js, so text can change without a rebuild. */
export const site = window.SITE;

export const projects = site.projects.filter((p) => p.show);
export const projectBySlug = (slug: string) => site.projects.find((p) => p.slug === slug);

export const posterOf = (p: Project) => `media/posters/${p.slug}.webp`;
export const previewOf = (p: Project) => `media/previews/${p.slug}.mp4`;
/** Small enough that a lighter film looks the same. */
const small = () => window.matchMedia("(max-width: 600px), (max-height: 500px) and (pointer: coarse)").matches;
const full = (p: Project) => encodeURI(site.videoBase + p.file);
export const videoOf = (p: Project) => (site.phoneBase && small() ? `${site.phoneBase}${p.slug}.mp4` : full(p));
/** A film without a phone copy plays its full one. Answers false when that was already the one that failed. */
export function heavier(el: HTMLVideoElement) {
  const src = el.getAttribute("src");
  const film = site.phoneBase && src?.startsWith(site.phoneBase) && projects.find((p) => src === `${site.phoneBase}${p.slug}.mp4`);
  if (!film) return false;
  el.src = full(film);
  el.play().catch(() => {});
  return true;
}

/** A phone gets its own lighter copy of the showreel. */
export const reelSource = () =>
  (window.matchMedia("(pointer: coarse), (max-width: 800px)").matches && site.showreel.videoPhone) || site.showreel.video;

export const nav = [
  { label: "Work", href: "#work" },
  { label: "What I do", href: "#services" },
  { label: "Approach", href: "#approach" },
  { label: "About", href: "#about" },
  { label: "Contact", href: "#contact" },
];
