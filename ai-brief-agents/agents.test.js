import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runBrief, scriptedCaller } from "./agents.js";

const load = () => JSON.parse(readFileSync(new URL("./sample-run.json", import.meta.url), "utf8"));
const run = async (replies) => {
  const events = [];
  await runBrief("text", scriptedCaller(replies), (e) => events.push(e));
  return { events, order: events.filter((e) => e.type === "message").map((e) => e.agent), done: events.at(-1) };
};

test("a generic brief is sent back once, then approved", async () => {
  const { events, order, done } = await run(load().replies);
  assert.deepEqual(order, ["pm", "engineer", "reviewer", "pm", "engineer", "reviewer"]);
  assert.equal(events.filter((e) => e.sentBack).length, 1);
  assert.equal(done.approved, true);
  assert.match(done.brief.workflow, /invoice.*bank statement/i);
  assert.match(done.brief.signoff.who, /auditor/i);
  assert.match(done.brief.signoff.where, /step 4/i);
});

test("a good brief is approved without being sent back", async () => {
  const { order, done } = await run(load().replies.slice(3));
  assert.deepEqual(order, ["pm", "engineer", "reviewer"]);
  assert.equal(done.approved, true);
});

test("a brief that is still generic stops after one send-back, marked not approved", async () => {
  const generic = load().replies.slice(0, 3);
  const { order, done } = await run([...generic, ...generic]);
  assert.equal(order.length, 6);
  assert.equal(done.approved, false);
});

test("a blank sign-off is sent back even if the reviewer passes it", async () => {
  const good = load().replies.slice(3);
  const blank = structuredClone(good);
  blank[1].output.signoff.who = " ";
  const { events, done } = await run([...blank, ...good]);
  assert.equal(events.filter((e) => e.sentBack).length, 1);
  assert.equal(done.approved, true);
});
