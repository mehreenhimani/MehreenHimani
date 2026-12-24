// The public version on Vercel. Real AI always needs an access code here.
import { liveCaller } from "./agents.js";
import { createCounter, readCodes, upstash } from "./access.js";
import { createHandlers } from "./handlers.js";

const env = process.env;
// Upstash's Vercel add-on uses one of these two sets of names.
const redis = upstash({
  url: env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL,
  token: env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN,
}) ?? (async () => { throw new Error("No database is connected."); });

export const { access, run } = createHandlers({
  call: env.ANTHROPIC_API_KEY?.trim() ? liveCaller() : null,
  gate: { codes: readCodes(env.ACCESS_CODES), counter: createCounter(redis) },
});
