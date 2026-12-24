# Pain point to brief

Paste a pain point or job description. An AI PM picks one problem, an engineer proposes the AI approach, and a reviewer checks the brief. The reviewer can send it back once. If it still fails, the brief is marked "Not approved".

It runs only on your computer. Use made-up data only: with a key added, the text you paste is sent to Anthropic's Claude API.

## Start it

You need [Node.js](https://nodejs.org) 20.12 or newer. In a terminal, inside this folder:

```bash
npm install
```

```bash
npm start
```

Open http://localhost:3000. Without a key, only the example works, using scripted replies.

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

The tests use scripted replies. They check the order of work and the one-time send-back, not the quality of the AI's answers.
