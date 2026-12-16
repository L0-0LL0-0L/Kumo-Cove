// Public reads can only return the latest stored round. Scheduled work lives in job.server.ts.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readIsland } from "./database.server";

const mime: Record<string, string> = {
  js: "text/javascript",
  css: "text/css",
  html: "text/html",
  svg: "image/svg+xml",
  woff2: "font/woff2",
  webp: "image/webp",
};
const port = Number(process.env.PORT ?? 3000);
const epoch = Date.now();
createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end();
    return;
  }
  const path = req.url?.split("?")[0] || "/";
  if (path === "/api/bellwake") {
    res.setHeader("Content-Type", "application/json");
    res.setHeader("Cache-Control", "no-store");
    try {
      const snap =
        process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY
          ? await readIsland()
          : {
              version: 1,
              startedAtMs: epoch,
              serverTimeMs: Date.now(),
              generatedAtMs: 0,
              source: "waiting",
              round: 0,
              intervalSeconds: 60,
              beats: [],
              recent: [],
            };
      res.end(JSON.stringify(snap));
    } catch {
      res.statusCode = 503;
      res.end('{"error":"unavailable"}');
    }
    return;
  }
  const file = path === "/" ? "index.html" : path.slice(1);
  if (file !== "index.html" && !/^assets\/[a-zA-Z0-9_-]+\.(js|css|svg|woff2|webp)$/.test(file)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL("./dist/" + file, import.meta.url));
    res.setHeader("Content-Type", mime[file.split(".").pop()!]!);
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, process.env.HOST ?? "127.0.0.1", () => console.info("Listening on port", port));
