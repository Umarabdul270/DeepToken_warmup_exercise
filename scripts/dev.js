#!/usr/bin/env node
// Local development server: serves public/ and proxies /api/* to the backend,
// mirroring vercel.json (Origin removed only for requests the browser marks
// same-origin) so sign-in, sign-up and the session cookie work without a
// deployment.
//
//   node scripts/dev.js                      # frontend :8080 → backend :3000
//   BACKEND_URL=https://atf-warmup-daylist.vercel.app node scripts/dev.js
const http = require("http");
const https = require("https");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT || 8080);
const BACKEND = new URL(process.env.BACKEND_URL || "http://127.0.0.1:3000");
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

function proxy(req, res) {
  const headers = { ...req.headers, host: BACKEND.host };
  // Same rule as vercel.json: drop Origin only when the browser marks the
  // request same-origin; anything else reaches the backend unchanged and is
  // refused there.
  if (req.headers["sec-fetch-site"] === "same-origin") delete headers.origin;
  const client = BACKEND.protocol === "https:" ? https : http;
  const upstream = client.request(
    {
      hostname: BACKEND.hostname,
      port: BACKEND.port || (BACKEND.protocol === "https:" ? 443 : 80),
      path: req.url,
      method: req.method,
      headers,
    },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    }
  );
  upstream.on("error", () => {
    res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(
      `Backend unreachable at ${BACKEND.origin}. Start it first: npm start in the backend repo (atf-warmup-exc).`
    );
  });
  req.pipe(upstream);
}

function serveStatic(req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400);
    return res.end("Bad request");
  }
  if (pathname === "/") pathname = "/index.html";
  const file = path.join(PUBLIC_DIR, pathname);
  if (!file.startsWith(PUBLIC_DIR + path.sep)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not found");
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(file).toLowerCase()] || "application/octet-stream",
    });
    res.end(data);
  });
}

http
  .createServer((req, res) => {
    if (req.url.startsWith("/api/")) return proxy(req, res);
    if (!["GET", "HEAD"].includes(req.method)) {
      res.writeHead(405);
      return res.end();
    }
    serveStatic(req, res);
  })
  .listen(PORT, "0.0.0.0", () => {
    console.log(`Daylist frontend on http://localhost:${PORT} → API on ${BACKEND.origin}`);
  });
