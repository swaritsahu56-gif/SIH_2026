import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { handleApiRequest } from "./apiHandler.js";

const DIST_DIR = path.resolve(import.meta.dirname, "..", "client", "dist");
const PORT = Number(process.env.PORT) || 5000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (urlPath.startsWith("/api/")) {
    handleApiRequest(req, res);
    return;
  }

  if (!fs.existsSync(DIST_DIR)) {
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ ok: true, service: "agricopilot-api" }));
    return;
  }

  let target = path.join(DIST_DIR, urlPath === "/" ? "index.html" : urlPath);
  if (!target.startsWith(DIST_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(DIST_DIR, "index.html");
  }

  const ext = path.extname(target);
  res.setHeader("Content-Type", MIME_TYPES[ext] || "application/octet-stream");
  fs.createReadStream(target).pipe(res);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`AgriCopilot server running at http://0.0.0.0:${PORT}`);
});
