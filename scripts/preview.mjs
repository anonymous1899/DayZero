import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
const root = path.resolve(process.env.PREVIEW_DIR || "dist"),
  port = Number(process.env.PORT || 4173);
const types = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
};
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const pathname = decodeURIComponent(url.pathname),
        file = path.resolve(root, "." + pathname);
      if (file !== root && !file.startsWith(root + path.sep)) {
        res.writeHead(403).end();
        return;
      }
      let target = file;
      try {
        if (!(await stat(target)).isFile())
          target = path.join(root, "index.html");
      } catch {
        if (path.extname(pathname)) {
          res.writeHead(404).end();
          return;
        }
        target = path.join(root, "index.html");
      }
      res.setHeader(
        "Content-Type",
        types[path.extname(target)] || "application/octet-stream",
      );
      res.setHeader("Cache-Control", "no-store");
      res.end(await readFile(target));
    } catch {
      res
        .writeHead(500)
        .end("Build the web app first with npm run export:web.");
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log(`DayZero preview: http://127.0.0.1:${port}`),
  );
