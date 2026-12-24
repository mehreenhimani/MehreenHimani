# Pain point to brief

Paste a pain point or job description. An AI PM picks one problem, an engineer proposes the AI approach, and a reviewer checks the brief. The reviewer can send it back once. If it still fails, the brief is marked "Not approved".

The reviewer takes the brief's own example through every step. If any step contradicts another or would fail the example, the brief goes back.

Use made-up data only: with a key added, the text you paste is sent to Anthropic's Claude API. On your computer, only you can open the page.

## Start it

You need [Node.js](https://nodejs.org) 22. In a terminal, inside this folder:

```bash
npm install
```

```bash
npm start
```

Open http://localhost:3000. Without a key, you can read the saved example but not start a run.

## Use real AI

**1. Set the limit first,** in the [Claude Console](https://platform.claude.com). This account is separate from a claude.ai subscription.

1. Create a workspace just for this project on the [Workspaces page](https://platform.claude.com/settings/workspaces), so the limit doesn't affect your other apps.
2. On the [Spend limits page](https://platform.claude.com/spending/spend-limits), under **Workspace limits**, choose that workspace, click **Set limit** and enter a low amount, such as $5.
3. If you buy credit, buy a small amount and leave auto-reload off.

**2. Add the key.** Create an API key in that workspace. Open the file `.env` in this folder (`npm start` creates it), paste the key after `ANTHROPIC_API_KEY=`, save, and run `npm start` again.

`.env` is on the ignore list, so Git leaves it out. Never paste the key into the page, the code or a chat.

## Check it

```bash
npm test
```

The tests use a fake AI and a fake database, so they cost nothing. They check the order of work, the send-back rules, access codes, run limits and refusals. They don't check the quality of the AI's answers.

[Reviewer: before and after](evals/reviewer-before-after.md) shows what changed when the reviewer was made stricter.

## Public version

The public version runs on Vercel, with run counts in an Upstash Redis database.

- **Without an access code,** visitors can only read a saved example. It makes no AI call.
- **With a code,** a tester gets 3 real runs. All codes together get 20. A run counts as soon as it starts, even if it fails.
- **If a count can't be read or saved,** the run is refused.
- **A run stops itself after 280 seconds,** because Vercel allows 300.
- **What testers type isn't saved** by this app. It is sent to Anthropic's Claude API.

Vercel's private settings (environment variables) hold everything secret:

| Name | What it is |
|---|---|
| `ANTHROPIC_API_KEY` | The Claude API key |
| `ACCESS_CODES` | Codes as `name:CODE`, separated by commas. Each code needs at least 12 letters or numbers |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Added automatically when Upstash is connected |

The laptop version needs no access code, because only that computer can open it.
