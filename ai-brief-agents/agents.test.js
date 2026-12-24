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
  assert.equal("problem" in done, false);
});

test("a brief that is still generic stops after one send-back, marked not approved", async () => {
  const generic = load().replies.slice(0, 3);
  const { order, done } = await run([...generic, ...generic]);
  assert.equal(order.length, 6);
  assert.equal(done.approved, false);
  assert.equal(done.problem, "The brief doesn't say which task it covers or who checks the result.");
});

test("a blank sign-off is sent back even if the reviewer passes it", async () => {
  const good = load().replies.slice(3);
  const blank = structuredClone(good);
  blank[1].output.signoff.who = " ";
  const { events, done } = await run([...blank, ...good]);
  assert.equal(events.filter((e) => e.sentBack).length, 1);
  assert.equal(done.approved, true);
});

// Taken from a real run: the reviewer spotted this but called it "optional" and approved the brief.
const contradiction = "Step 4 blocks any payment from being used twice, but the example has one payment covering two invoices.";

test("a contradiction is sent back even if the reviewer calls it optional and passes every check", async () => {
  const good = load().replies.slice(3);
  const flawed = structuredClone(good);
  flawed[2].output.message = "All checks pass. One optional tidy-up on step 4.";
  flawed[2].output.contradictions = [contradiction];
  const { events, order, done } = await run([...flawed, ...good]);
  const review = events.find((e) => e.agent === "reviewer" && e.type === "message");
  assert.deepEqual(order, ["pm", "engineer", "reviewer", "pm", "engineer", "reviewer"]);
  assert.equal(review.sentBack, true);
  assert.equal(review.output.consistent.pass, false);
  assert.match(review.output.fix_request, /used twice/);
  assert.equal(done.approved, true);
});

test("a contradiction that is still there after one send-back is not approved", async () => {
  const flawed = load().replies.slice(3);
  flawed[2].output.contradictions = [contradiction];
  const { order, done } = await run([...flawed, ...flawed]);
  assert.equal(order.length, 6);
  assert.equal(done.approved, false);
  assert.equal(done.problem, contradiction); // no plain wording given, so the first problem is shown
});
