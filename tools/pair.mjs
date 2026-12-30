// Makes the hero's web film: the short and the long film side by side in one file, with one sound.
// npm run pair "short film.mp4" "long film.mp4"     The originals are only read.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const local = join(root, "../tools/ffmpeg.exe");
const ffmpeg = (args) => execFileSync(existsSync(local) ? local : "ffmpeg", ["-v", "error", "-y", ...args], { stdio: "inherit" });
const [short, long] = process.argv.slice(2);
if (!short || !long) throw new Error('Usage: npm run pair "short film.mp4" "long film.mp4"');

const out = join(root, "site/media/hero-reels");
mkdirSync(out, { recursive: true });
// The sizes are the ones in src/lib/pair.ts. The red line is only seen in full screen; on the page the 3D room draws it.
const together =
  "[0:v]scale=606:1080:flags=lanczos,setsar=1,pad=2658:1080:0:0:black[a];[a][1:v]overlay=738:0:shortest=1," +
  "drawbox=x=666:y=0:w=12:h=1080:color=0xff3b2f@0.25:t=fill,drawbox=x=670:y=0:w=4:h=1080:color=0xff3b2f:t=fill,format=yuv420p," +
  "split[d][e];[e]scale=1772:720:flags=lanczos[p]";
const film = (crf, rate) => ["-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", crf, "-maxrate", rate, "-bufsize", rate, "-g", "60",
  "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart"];
ffmpeg(["-i", short, "-i", long, "-filter_complex", together,
  "-map", "[d]", ...film("19", "14M"), "-c:a", "copy", join(out, "pair.mp4"),
  "-map", "[p]", ...film("23", "3500k"), "-c:a", "aac", "-b:a", "128k", join(out, "pair-phone.mp4")]);
ffmpeg(["-i", join(out, "pair.mp4"), "-frames:v", "1", "-c:v", "libwebp", "-quality", "84", join(out, "pair.webp")]);
console.log('Done. Now raise the "?v=" numbers in site/content.js and run: npm run stills');
