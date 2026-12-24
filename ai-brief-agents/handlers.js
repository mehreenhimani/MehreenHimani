// What the server does with each request. Vercel (api/) and the laptop version (server.js) both use this.
import Anthropic from "@anthropic-ai/sdk";
import { runBrief } from "./agents.js";
import { RUNS_IN_TOTAL, RUNS_PER_CODE, checkCode } from "./access.js";

const MAX_CHARS = 10_000;
const DEADLINE_MS = 280_000; // Vercel stops everything at 300 seconds, so finish cleanly before that

const MESSAGES = {
  wrong: "That access code isn't right. Check it and try again.",
  code: `This code has used its ${RUNS_PER_CODE} runs. Thank you for testing!`,
  total: `All ${RUNS_IN_TOTAL} test runs have been used, so no more can start. Thank you for your interest!`,
  broken: "New runs are paused because the run count can't be checked. Please try again later.",
};

// A problem we wrote the wording for, so it is safe to show to anyone.
class Friendly extends Error {}

function explain(error, onLaptop) {
  if (error instanceof Friendly) return error.message;
  if (!onLaptop) {
    // Testers can't fix account problems, and shouldn't see details of them.
    if (error instanceof Anthropic.RateLimitError) return "The AI is busy. Wait a minute and try again.";
    return "The AI couldn't finish this run. Please try again later.";
  }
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

const json = (data, status = 200) => Response.json(data, { status, headers: { "cache-control": "no-store" } });

// Returns the request's data, or a refusal if it is malformed or comes from another website.
async function readBody(request) {
  const origin = request.headers.get("origin");
  if (origin && URL.parse(origin)?.host !== request.headers.get("host")) return json({ message: "Not allowed." }, 403);
  if (request.headers.get("content-type") !== "application/json") return json({ message: "Not allowed." }, 415);
  const raw = await request.text();
  if (raw.length > MAX_CHARS * 6) return json({ message: "That is too long." }, 413);
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === "object") return body;
  } catch { /* refused just below */ }
  return json({ message: "Not allowed." }, 400);
}

// call: makes real AI calls, or null when there is no key.
// gate: { codes, counter } for the public version. Leave it out only on your own laptop.
export function createHandlers({ call, gate, deadline = DEADLINE_MS, log = console.error }) {
  const onLaptop = gate === undefined;

  // Tells the page whether to show the form or only the saved example. Never starts a run.
  async function access(request) {
    const body = await readBody(request);
    if (body instanceof Response) return body;
    if (onLaptop) return json({ open: Boolean(call), onLaptop });
    if (!body.code) return json({ open: false });
    const id = checkCode(gate.codes, body.code);
    if (!id) return json({ open: false, message: MESSAGES.wrong });
    try {
      return json({ open: true, left: await gate.counter.left(id), each: RUNS_PER_CODE });
    } catch {
      log("Run count could not be read.");
      return json({ open: false, message: MESSAGES.broken });
    }
  }

  // Every check happens before the first AI call, and the run is counted before it starts.
  async function check(body) {
    const id = onLaptop ? null : checkCode(gate.codes, body.code);
    if (!onLaptop && !id) throw new Friendly(MESSAGES.wrong);
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text) throw new Friendly("Paste a pain point or job description first.");
    if (text.length > MAX_CHARS) throw new Friendly(`That is too long. Keep it under ${MAX_CHARS.toLocaleString("en")} characters.`);
    if (!call) throw new Friendly(onLaptop ? "Add your API key to the .env file and restart to use real AI." : "Real AI is switched off right now. Please try again later.");
    if (!onLaptop) {
      const result = await gate.counter.take(id).catch(() => { log("Run count could not be saved."); return "broken"; });
      if (result !== "ok") throw new Friendly(MESSAGES[result]);
    }
    return text;
  }

  async function run(request) {
    const body = await readBody(request);
    if (body instanceof Response) return body;

    // Closing the page stops the run, so no further calls are paid for.
    const left = new AbortController();
    const outOfTime = AbortSignal.timeout(deadline);
    const signal = AbortSignal.any([left.signal, request.signal, outOfTime]);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const emit = (event) => { if (!left.signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n")); };
        try {
          const text = await check(body);
          emit({ type: "start" });
          await runBrief(text, call, emit, signal);
        } catch (error) {
          // The log says what kind of problem it was, never what was typed or which code was used.
          if (!(error instanceof Friendly)) log(`Run failed: ${outOfTime.aborted ? "out of time" : `${error.constructor.name} ${error.status ?? ""}`.trim()}`);
          emit({ type: "error", message: outOfTime.aborted ? "This run took too long, so it was stopped. Please try again." : explain(error, onLaptop) });
        }
        if (!left.signal.aborted) controller.close();
      },
      cancel() { left.abort(); },
    });
    return new Response(stream, { headers: { "content-type": "application/x-ndjson", "cache-control": "no-store" } });
  }

  return { access, run };
}
