// Access codes, and the run counts kept in an Upstash Redis database.
import { createHash } from "node:crypto";

export const RUNS_PER_CODE = 3;
export const RUNS_IN_TOTAL = 20;

// Codes are only ever compared and stored as fingerprints. Capitals, spaces and dashes don't matter.
const tidy = (code) => (typeof code === "string" ? code.toUpperCase().replace(/[^A-Z0-9]/g, "") : "");
const fingerprint = (code) => createHash("sha256").update(code).digest("hex").slice(0, 32);

// Reads "me:CODE,tester1:CODE". Codes under 12 characters are ignored because they could be guessed.
export function readCodes(setting = "") {
  const codes = setting.split(/[\s,]+/).map((entry) => tidy(entry.split(":").at(-1))).filter((code) => code.length >= 12);
  return new Set(codes.map(fingerprint));
}

// Returns the code's fingerprint if it is on the list, otherwise null.
export function checkCode(codes, typed) {
  const code = tidy(typed);
  const id = code && fingerprint(code);
  return id && codes.has(id) ? id : null;
}

// Sends one command to Upstash. Anything unexpected is an error, so the run is refused.
export function upstash({ url, token }) {
  if (!url?.startsWith("https://") || !token) return null;
  return async (...command) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(5000),
    });
    const reply = await response.json();
    if (!response.ok || reply.error || !("result" in reply)) throw new Error("The run count could not be read or saved.");
    return reply.result;
  };
}

const TOTAL_KEY = "brief:runs:total";
const codeKey = (id) => `brief:runs:code:${id}`;

export function createCounter(redis) {
  const add = async (key) => {
    const count = await redis("INCR", key);
    if (!Number.isInteger(count) || count < 1) throw new Error("The run count is damaged.");
    return count;
  };
  const read = async (key) => {
    const count = Number((await redis("GET", key)) ?? 0);
    if (!Number.isInteger(count) || count < 0) throw new Error("The run count is damaged.");
    return count;
  };
  return {
    // Counts a run before it starts. INCR is one indivisible step, so runs started at once can't slip past.
    async take(id) {
      if ((await add(codeKey(id))) > RUNS_PER_CODE) {
        await redis("DECR", codeKey(id));
        return "code";
      }
      if ((await add(TOTAL_KEY)) > RUNS_IN_TOTAL) {
        await redis("DECR", TOTAL_KEY);
        await redis("DECR", codeKey(id));
        return "total";
      }
      return "ok";
    },
    async left(id) {
      const [used, total] = await Promise.all([read(codeKey(id)), read(TOTAL_KEY)]);
      return Math.max(0, Math.min(RUNS_PER_CODE - used, RUNS_IN_TOTAL - total));
    },
  };
}
