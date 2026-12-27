// Makes site/stills.js: the pictures the 3D scene uses, taken from the posters.
// Run "npm run stills" after adding or changing a project.
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import vm from "node:vm";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const local = resolve(root, "../tools");
const tool = (name) => (existsSync(join(local, `${name}.exe`)) ? join(local, `${name}.exe`) : name);
const run = promisify(execFile);
const window = {};
vm.runInNewContext(readFileSync(join(root, "site/content.js"), "utf8"), { window });
const site = window.SITE;

const grab = async (args) =>
  (await run(tool("ffmpeg"), ["-v", "error", ...args], { encoding: "buffer", maxBuffer: 1 << 28 })).stdout;
const webp = (q) => ["-frames:v", "1", "-c:v", "libwebp", "-quality", String(q), "-f", "image2pipe", "-"];
const data = (buffer) => `data:image/webp;base64,${buffer.toString("base64")}`;

const out = {};
await Promise.all(site.projects.filter((p) => p.show).map(async (p) => {
  const poster = join(root, "site/media/posters", `${p.slug}.webp`);
  if (!existsSync(poster)) return console.log(`skipped ${p.slug}: no poster`);
  const size = p.format === "wide" ? "1280:720" : "720:1280";
  const still = await grab(["-i", poster, "-vf", `scale=${size}:force_original_aspect_ratio=increase,crop=${size}`, ...webp(76)]);
  const tint = await grab(["-i", poster, "-vf", "scale=1:1:flags=area", "-pix_fmt", "rgb24", "-frames:v", "1", "-f", "rawvideo", "-"]);
  out[p.slug] = { poster: data(still), tint: [...tint] };
}));
if (site.showreel.poster) {
  const poster = join(root, "site", site.showreel.poster.split("?")[0]);
  out.showreel = { poster: data(await grab(["-i", poster, "-vf", "scale=1600:-2", ...webp(80)])), tint: [90, 80, 120] };
}
writeFileSync(join(root, "site/stills.js"), `window.STILLS=${JSON.stringify(out)};\n`);
console.log(`site/stills.js: ${Object.keys(out).length} pictures, ${(readFileSync(join(root, "site/stills.js")).length / 1e6).toFixed(2)} MB`);
