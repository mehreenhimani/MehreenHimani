// These use a fake AI and a fake database, so they cost nothing.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import { AGENTS, scriptedCaller } from "./agents.js";
import { checkCode, createCounter, readCodes, upstash } from "./access.js";
import { createHandlers } from "./handlers.js";

const { replies } = JSON.parse(readFileSync(new URL("./sample-run.json", import.meta.url), "utf8"));
const CODES = Array.from({ length: 8 }, (_, i) => `TEST-CODE-000${i}`);

function fakeRedis(data = new Map()) {
  const redis = async (command, key) => {
    await new Promise((done) => setTimeout(done, Math.random() * 3)); // real databases answer out of order
    if (command === "GET") return data.has(key) ? String(data.get(key)) : null;
    data.set(key, (data.get(key) ?? 0) + (command === "INCR" ? 1 : -1));
    return data.get(key);
  };
  return Object.assign(redis, { data });
}

function setup({ redis = fakeRedis(), ...options } = {}) {
  const seen = { calls: 0, logs: [] };
  const call = async (agent) => { seen.calls++; return scriptedCaller([replies.slice(3).find((r) => r.agent === agent)])(agent); };
  const { access, run } = createHandlers({ call, gate: { codes: readCodes(CODES.join(",")), counter: createCounter(redis) }, log: (m) => seen.logs.push(m), ...options });
  const ask = (body, headers) => new Request("https://brief.example/api", { method: "POST", headers: { host: "brief.example", "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  const start = async (code, text = "x") => (await (await run(ask({ code, text }))).text()).trim().split("\n").map((l) => JSON.parse(l));
  return { seen, ask, access, run, start, last: async (...a) => (await start(...a)).at(-1), look: async (body) => (await access(ask(body))).json() };
}

test("no code or a wrong code: no AI call and nothing counted", async () => {
  const redis = fakeRedis();
  const { last, look, seen } = setup({ redis });
  for (const code of [undefined, "", "WRONG-CODE-123", ["TEST-CODE-0001"], { a: 1 }]) assert.match((await last(code)).message, /access code isn't right/);
  assert.deepEqual(await look({}), { open: false });
  assert.match((await look({ code: "WRONG-CODE-123" })).message, /isn't right/);
  assert.equal(seen.calls, 0);
  assert.equal(redis.data.size, 0);
});

test("a code gets 3 runs, then is refused without an AI call", async () => {
  const { last, look, seen } = setup();
  assert.deepEqual(await look({ code: "test code 0001" }), { open: true, left: 3, each: 3 });
  for (let i = 0; i < 3; i++) assert.equal((await last(CODES[1])).type, "done");
  assert.equal((await look({ code: CODES[1] })).left, 0);
  const { calls } = seen;
  assert.match((await last(CODES[1])).message, /used its 3 runs/);
  assert.equal(seen.calls, calls);
  assert.equal((await last(CODES[2])).type, "done");
});

test("runs started at once can't pass 3 per code or 20 in total", async () => {
  const one = setup();
  const same = await Promise.all(Array.from({ length: 10 }, () => one.last(CODES[0])));
  assert.equal(same.filter((e) => e.type === "done").length, 3);
  const all = setup();
  const every = await Promise.all(CODES.flatMap((code) => [1, 2, 3].map(() => all.last(code)))); // 24 tries
  assert.equal(every.filter((e) => e.type === "done").length, 20);
  assert.match(every.find((e) => e.type === "error").message, /All 20 test runs/);
});

test("counts are kept when the app restarts", async () => {
  const redis = fakeRedis();
  for (let i = 0; i < 3; i++) assert.equal((await setup({ redis }).last(CODES[0])).type, "done");
  assert.match((await setup({ redis }).last(CODES[0])).message, /used its 3 runs/);
});

test("runs are refused if the count can't be read, saved or trusted", async () => {
  const down = async () => { throw new Error("offline"); };
  for (const redis of [down, async () => null, async () => "abc", async () => 0]) {
    const { last, seen } = setup({ redis });
    assert.match((await last(CODES[0])).message, /run count can't be checked/);
    assert.equal(seen.calls, 0);
  }
  assert.equal((await setup({ redis: down }).look({ code: CODES[0] })).open, false);
  // Saving the code's count works, but saving the total fails.
  const half = fakeRedis();
  const { last, seen } = setup({ redis: async (c, k) => { if (k.includes("total")) throw new Error("offline"); return half(c, k); } });
  assert.match((await last(CODES[0])).message, /run count can't be checked/);
  assert.equal(seen.calls, 0);
});

test("the database connection treats errors and odd replies as failures", async (t) => {
  assert.equal(upstash({}), null);
  assert.equal(upstash({ url: "http://not-secure.example", token: "t" }), null);
  const redis = upstash({ url: "https://db.example", token: "t" });
  const reply = (body, status = 200) => t.mock.method(globalThis, "fetch", async () => Response.json(body, { status }));
  reply({ result: 1 }); assert.equal(await redis("INCR", "k"), 1);
  for (const [body, status] of [[{ error: "WRONGPASS" }, 401], [{ error: "x" }, 200], [{}, 200], [{ result: 1 }, 500]]) { reply(body, status); await assert.rejects(redis("INCR", "k")); }
});

test("short codes are ignored, and codes are never stored as typed", async () => {
  assert.equal(readCodes("me:SHORT,").size, 0);
  assert.equal(checkCode(readCodes(""), ""), null);
  const redis = fakeRedis();
  await setup({ redis }).last(CODES[0]);
  assert.doesNotMatch([...redis.data.keys()].join(), /TEST/i);
});

test("other websites, wrong formats and empty or long text are refused before counting", async () => {
  const redis = fakeRedis();
  const { run, ask, last, seen } = setup({ redis });
  const body = { code: CODES[0], text: "x" };
  assert.equal((await run(ask(body, { origin: "https://evil.example" }))).status, 403);
  assert.equal((await run(ask(body, { origin: "null" }))).status, 403);
  assert.equal((await run(ask(body, { "content-type": "text/plain" }))).status, 415);
  assert.equal((await run(ask({ text: "x".repeat(70_000) }))).status, 413);
  assert.match((await last(CODES[0], "  ")).message, /Paste a pain point/);
  assert.match((await last(CODES[0], "x".repeat(10_001))).message, /too long/);
  assert.equal(seen.calls, 0);
  assert.equal(redis.data.size, 0);
});

test("a run that takes too long is stopped with a clear message", async (t) => {
  const awake = setInterval(() => {}, 1000); // a real server stays awake by itself
  t.after(() => clearInterval(awake));
  const slow = (agent, prompt, signal) => new Promise((_, fail) => signal.addEventListener("abort", () => fail(signal.reason)));
  const { last } = setup({ call: slow, deadline: 50 });
  assert.match((await last(CODES[0])).message, /took too long/);
});

test("closing the page stops the run before the next AI call", async () => {
  let calls = 0;
  const call = (agent, prompt, signal) => { calls++; return new Promise((done, fail) => { signal.addEventListener("abort", () => fail(signal.reason)); }); };
  const { run, ask, seen } = setup({ call });
  const reader = (await run(ask({ code: CODES[0], text: "x" }))).body.getReader();
  await reader.read(); // the run has started
  await new Promise((done) => setTimeout(done, 20));
  await reader.cancel();
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(calls, 1);
});

test("account problems are hidden from testers, and logs hold no text or codes", async () => {
  const failure = Anthropic.APIError.generate(401, { error: { message: "invalid SECRET" } }, "SECRET", new Headers());
  const { last, seen } = setup({ call: async () => { throw failure; } });
  assert.equal((await last(CODES[0], "private words")).message, "The AI couldn't finish this run. Please try again later.");
  assert.deepEqual(seen.logs, ["Run failed: AuthenticationError 401"]);
});

test("the saved example matches what the agents produce", () => {
  const saved = JSON.parse(readFileSync(new URL("./public/example.json", import.meta.url), "utf8"));
  const messages = saved.events.filter((e) => e.type === "message");
  assert.deepEqual(messages.map((e) => e.agent), ["pm", "engineer", "reviewer", "pm", "engineer", "reviewer"]);
  // The example was recorded before the reviewer also gave the problem in plain words.
  for (const e of messages) AGENTS[e.agent].schema.parse(e.agent === "reviewer" ? { problem_in_plain_words: "", ...e.output } : e.output);
  assert.equal(messages[2].sentBack, true);
  assert.equal(saved.events.at(-1).approved, true);
});
