// Makes site/media/films/phone/<slug>.mp4: a lighter copy of every shown film, for phones.
// Reads your originals in "Pratham Portfolio" and never changes them.
// Run "npm run phone" after adding or replacing a film. Existing copies are kept; add a slug to make one again.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, statSync } from "node:fs";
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
const again = process.argv.slice(2);
const folder = join(root, "site/media/films/phone");
mkdirSync(folder, { recursive: true });

const list = site.projects.filter((p) => p.show && (again.includes(p.slug) || !existsSync(join(folder, `${p.slug}.mp4`))));
const make = async (p) => {
  const from = [join(root, "../Pratham Portfolio", p.file), join(root, "site", site.videoBase, p.file)].find(existsSync);
  if (!from) return console.log(`skipped ${p.slug}: no film`);
  const { stdout } = await run(tool("ffprobe"), ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", from]);
  const [a, b] = stdout.trim().replace(/,$/, "").split("/").map(Number);
  const half = a / b > 40 ? `fps=${a}/${b * 2},` : "";
  const to = join(folder, `${p.slug}.mp4`), part = join(folder, `${p.slug}.part.mp4`);
  await run(tool("ffmpeg"), [
    "-v", "error", "-y", "-i", from, "-map", "0:v:0", "-map", "0:a:0?",
    "-vf", `${half}scale=${p.format === "wide" ? "1280:720" : "720:1280"}:flags=lanczos,setsar=1,format=yuv420p`,
    "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-maxrate", "2200k", "-bufsize", "3300k", "-g", "60",
    "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", part,
  ]);
  renameSync(part, to);
  console.log(`${p.slug}: ${(statSync(to).size / 1e6).toFixed(1)} MB`);
};
// Two at a time, so the computer stays usable.
await Promise.all([0, 1].map(async () => { while (list.length) await make(list.shift()); }));
