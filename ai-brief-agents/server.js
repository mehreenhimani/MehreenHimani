// Runs the app privately on your own computer. Only this computer can reach it, so it needs no access code.
import http from "node:http";
import { Readable } from "node:stream";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { liveCaller } from "./agents.js";
import { createHandlers } from "./handlers.js";

const file = (name) => fileURLToPath(new URL(name, import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

if (!existsSync(file(".env"))) copyFileSync(file(".env.example"), file(".env"));
process.loadEnvFile(file(".env"));
const hasKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim());

const { access, run } = createHandlers({ call: hasKey ? liveCaller() : null });
const actions = { "/api/access": access, "/api/run": run };
const pages = { "/": ["public/index.html", "text/html"], "/example.json": ["public/example.json", "application/json"] };
const headers = JSON.parse(readFileSync(file("vercel.json"), "utf8")).headers[0].headers; // same protections as the public version

http.createServer(async (req, res) => {
  for (const { key, value } of headers) res.setHeader(key, value);
  // Refuse other addresses, so another website can't reach this page by pretending to be it.
  if (![`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host)) return res.writeHead(403).end();
  if (req.method === "GET" && pages[req.url]) {
    const [name, type] = pages[req.url];
    return res.writeHead(200, { "content-type": `${type}; charset=utf-8` }).end(readFileSync(file(name)));
  }
  if (req.method !== "POST" || !actions[req.url]) return res.writeHead(404).end();
  try {
    const request = new Request(`http://${req.headers.host}${req.url}`, { method: "POST", headers: req.headers, body: Readable.toWeb(req), duplex: "half" });
    const response = await actions[req.url](request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    const body = Readable.fromWeb(response.body).on("error", () => res.destroy());
    res.on("close", () => body.destroy()); // closing the page stops the run
    body.pipe(res);
  } catch { res.destroy(); }
}).listen(PORT, "127.0.0.1", () => {
  console.log(`\nOpen http://localhost:${PORT} in your browser. Press Ctrl+C here to stop.`);
  console.log(hasKey ? "API key found: runs use real AI and cost money.\n" : `No API key yet, so only the saved example shows.\nTo use real AI, put your key in ${file(".env")} and restart.\n`);
}).on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${PORT} is already in use. The page may already be running in another window.` : error.message);
  process.exit(1);
});
