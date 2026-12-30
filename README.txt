Close Calls: starter for the API keys mission
=============================================

Open this folder in your AI coding agent (Claude Code, Codex, Cursor or similar)
and follow the mission's build steps. You need Node.js 18 or newer.

  npm run dev        runs the app at http://localhost:3000

What's here:
  public/        the page visitors load (everything in it is public)
  api/           your server: each file answers at /api/<name>
  lib/trace.js   lets the Request Inspector see your server's API calls
  .env.example   copy it to .env.local and put your keys there
  my-app.md      your plan for your own app
  APIS.md        free APIs to start from

The Request Inspector button sits in the bottom-right corner of the page.
