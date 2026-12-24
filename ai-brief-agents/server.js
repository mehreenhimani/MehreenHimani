// A small web server that only this computer can reach.
import http from "node:http";
import { copyFileSync, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import { liveCaller, runBrief, scriptedCaller } from "./agents.js";

const file = (name) => fileURLToPath(new URL(name, import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const MAX_CHARS = 10_000;

if (!existsSync(file(".env"))) copyFileSync(file(".env.example"), file(".env"));
process.loadEnvFile(file(".env"));
const hasKey = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
const sample = JSON.parse(readFileSync(file("sample-run.json"), "utf8"));

function explain(error) {
  if (error instanceof Anthropic.AuthenticationError) return "The API key was not accepted. Check the key in your .env file, then restart.";
  if (error instanceof Anthropic.APIConnectionError) return "Could not reach the AI service. Check your internet connection and try again.";
  if (error instanceof Anthropic.APIError) {
    if (/usage limits/i.test(error.message)) return "Your spending limit has been reached, so the run stopped. You can change it in the Claude Console.";
    if (/credit balance/i.test(error.message)) return "Your Claude API account has no credit left. Add credit in the Claude Console.";
    if (error instanceof Anthropic.RateLimitError) return "The AI service is asking us to slow down. Wait a minute and try again.";
    return `The AI service returned an error (${error.status}). Please try again.`;
  }
  return error instanceof SyntaxError ? "An agent's answer was cut short. Please try again." : error.message;
}

async function run(req, res) {
  let body = "";
  for await (const chunk of req.setEncoding("utf8")) {
    body += chunk;
    if (body.length > MAX_CHARS * 6) return res.writeHead(413).end();
  }
  let text;
  try { text = JSON.parse(body).text; } catch { /* handled just below */ }
  if (typeof text !== "string") return res.writeHead(400).end();
  text = text.trim();

  // Closing the page stops the run, so no further calls are paid for.
  const stop = new AbortController();
  res.on("close", () => stop.abort());
  res.writeHead(200, { "content-type": "application/x-ndjson", "cache-control": "no-store" });
  const emit = (event) => res.write(JSON.stringify(event) + "\n");
  try {
    if (!text) throw new Error("Paste a pain point or job description first.");
    if (text.length > MAX_CHARS) throw new Error(`That is too long. Keep it under ${MAX_CHARS.toLocaleString("en")} characters.`);
    if (!hasKey && text !== sample.input) throw new Error("Without an API key, only the example sentence works. Add your key to the .env file and restart to use your own text.");
    emit({ type: "start", live: hasKey });
    await runBrief(text, hasKey ? liveCaller() : scriptedCaller(sample.replies), emit, stop.signal);
  } catch (error) {
    if (!stop.signal.aborted) emit({ type: "error", message: explain(error) });
  }
  res.end();
}

http.createServer((req, res) => {
  // Refuse requests that other websites might try to send to this page.
  const trusted = [`localhost:${PORT}`, `127.0.0.1:${PORT}`].includes(req.headers.host);
  if (!trusted) return res.writeHead(403).end();
  if (req.method === "GET" && req.url === "/") {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end(readFileSync(file("public/index.html")));
  }
  if (req.method === "GET" && req.url === "/status") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ live: hasKey, example: sample.input }));
  }
  if (req.method === "POST" && req.url === "/run" && req.headers["content-type"] === "application/json") {
    return run(req, res).catch(() => res.destroy());
  }
  res.writeHead(404).end();
}).listen(PORT, "127.0.0.1", () => {
  console.log(`\nOpen http://localhost:${PORT} in your browser. Press Ctrl+C here to stop.`);
  console.log(hasKey ? "API key found: runs use real AI and cost money.\n" : `No API key yet: scripted example only.\nTo use real AI, put your key in ${file(".env")} and restart.\n`);
}).on("error", (error) => {
  console.error(error.code === "EADDRINUSE" ? `Port ${PORT} is already in use. The page may already be running in another window.` : error.message);
  process.exit(1);
});
