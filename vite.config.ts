import { createReadStream, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const PORTFOLIO = resolve(__dirname, "../Pratham Portfolio");

/** Lets the dev and preview servers play the original clips without copying them. */
function originals(): Plugin {
  const serve = (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = decodeURIComponent((req.url ?? "").split("?")[0]);
    if (!url.startsWith("/Pratham Portfolio/")) return next();
    const file = join(PORTFOLIO, url.slice("/Pratham Portfolio/".length));
    if (!file.startsWith(PORTFOLIO) || !existsSync(file)) {
      res.statusCode = 404;
      return res.end();
    }
    const size = statSync(file).size;
    const range = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "");
    const start = range ? Number(range[1]) : 0;
    const end = range && range[2] ? Number(range[2]) : size - 1;
    res.writeHead(range ? 206 : 200, {
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      ...(range && { "Content-Range": `bytes ${start}-${end}/${size}` }),
    });
    const stream = createReadStream(file, { start, end });
    stream.on("error", () => res.destroy());
    res.on("close", () => stream.destroy());
    stream.pipe(res);
  };
  return {
    name: "original-clips",
    configureServer: (s) => void s.middlewares.use(serve),
    configurePreviewServer: (s) => void s.middlewares.use(serve),
  };
}

/** Plain deferred script instead of a module, so index.html also opens with a double click. */
function openFromDisk(): Plugin {
  return {
    name: "open-from-disk",
    enforce: "post",
    apply: "build",
    transformIndexHtml: (html) =>
      html
        .replace(/<script type="module" crossorigin/g, "<script defer")
        .replace(/<link rel="stylesheet" crossorigin/g, '<link rel="stylesheet"'),
  };
}

export default defineConfig({
  base: "./",
  // `site` is the finished website: content.js and media live there once, the build adds the rest.
  publicDir: "site",
  plugins: [react(), originals(), openFromDisk()],
  build: {
    outDir: "site",
    emptyOutDir: false,
    copyPublicDir: false,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: "iife",
        entryFileNames: "assets/site.js",
        assetFileNames: "assets/[name][extname]",
      },
    },
  },
});
