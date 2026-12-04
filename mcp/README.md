# Angel 96.1 FM newsroom MCP server

Lets Claude draft news stories straight into the website's admin, so staff do not have to type everything by hand. Give Claude the raw material (reporter's notes, a press release, an interview transcript) and ask it to write the story; it saves the result as a **draft**. A person then opens **Admin → News**, checks the draft, adds a photo and presses **Publish**.

## What it can and cannot do

| Can | Cannot |
|---|---|
| List categories, stories and uploaded images | **Publish** a story |
| Check whether a similar story already exists | **Delete** anything |
| Save a new story as a draft | Change a story that is already published |
| Edit an existing draft (text, category, byline, image, SEO) | Upload photos (do that in Admin → Media) |

Every story's HTML goes through the same clean-up the website uses (no scripts, only https images). Each draft is recorded in the admin's audit log as created "via MCP".

Claude is also told the newsroom rules: write only from the material it is given, never invent facts or quotes, attribute sources, don't copy other outlets' articles, and list anything it is unsure about for the editor.

## Setup (once, on the editor's computer)

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. In this folder run `npm install`.
3. Get two values (the same ones the website uses): `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Supabase → Project Settings → API Keys).
4. Add the server to Claude Desktop: **Settings → Developer → Edit Config**, and add this inside `"mcpServers"` (use the real folder path; on Windows use `\\` in paths):

```json
{
  "mcpServers": {
    "angelfm-newsroom": {
      "command": "node",
      "args": ["/full/path/to/angelfm/mcp/src/server.mjs"],
      "env": {
        "NEXT_PUBLIC_SUPABASE_URL": "https://YOUR-PROJECT.supabase.co",
        "SUPABASE_SECRET_KEY": "paste-the-secret-key-here"
      }
    }
  }
}
```

5. Restart Claude Desktop. The tools appear under the tools (plug) icon. For Claude Code, run
   `claude mcp add angelfm-newsroom -e NEXT_PUBLIC_SUPABASE_URL=... -e SUPABASE_SECRET_KEY=... -- node /full/path/to/angelfm/mcp/src/server.mjs`.

Local MCP servers may depend on your Claude plan and app version; check Claude's current documentation if the Developer settings are missing.

## Picture upload (optional)

Lets Claude add a picture from the editor's computer to the media library ("upload `~/Downloads/knust.png` and use it for the story"). It can only **add** pictures, never delete or replace them, and the website checks and shrinks each one exactly as Admin → Media does.

One-time setup:

1. Make a random token of 24 or more characters (for example run `openssl rand -hex 24`).
2. On Vercel, add it as `NEWSROOM_UPLOAD_TOKEN` and redeploy.
3. In the connection settings on the editor's computer, add two more values next to the Supabase ones: `SITE_URL` (your website address, like `https://angel-fm.vercel.app`) and `NEWSROOM_UPLOAD_TOKEN` (the same token). Restart Claude.

The token only allows picture uploads. If it leaks, change it on Vercel and in the connection settings; nothing else is affected. Pictures must be JPG, PNG, WebP, GIF or AVIF and under 4 MB. Attach a picture while the story is still a draft, because published stories can't be changed from here.

## Using it

Examples:

> Here are my notes from today's assembly meeting: *(paste notes)*. Write a short local news story, check it isn't already on the site, and save it as a draft.

> Turn this press release into a 4-paragraph story in our style and save it as a draft under Business. Use the photo called "market" from the media library.

> List my drafts, then tighten the second one to under 150 words.

### Sports desk

Two ready-made prompts appear in Claude's prompt picker (the **+** menu in Claude Desktop):

The site already publishes a short factual result report by itself for finished Ghana league and Black Stars matches and for the big clubs. The prompts are for the stories only a person can add:

- **Match story**: paste your notes from the game. Claude writes how the game went, key moments, reaction and what is next, and saves it as a draft.
- **Post-match interview**: paste a transcript or notes, say who spoke and where. Claude writes a short reaction story that quotes only the exact words you gave it.

Claude is told never to invent scorers, minutes or quotes. Anything it was unsure about is listed at the end so the editor can check it.

Then open **Admin → News**, review, add or check the photo, set the category if needed, and publish.

## ⚠ Security: read before sharing

`SUPABASE_SECRET_KEY` is the website's master database key. Anyone who has it can read and change **everything**, not only news. So:

- Keep it only in Claude's config on the computer of the owner or one trusted editor. Never paste it in chat, email or a shared document.
- Do not put it on shared or public computers.
- If it might have leaked, rotate it in Supabase straight away and update the website's settings.
- The "drafts only" limits are built into this server, but they are only as strong as the person holding the key. For several reporters, the safer next step is a hosted version where each person signs in with their own admin login and the master key never leaves the server. That is a bigger build; ask for it when the team grows.

## Tests

`npm test` runs the sanitiser/slug tests and an end-to-end test over the real MCP protocol against a fake database. It checks that stories are saved as drafts, that scripts are stripped, that published stories cannot be edited, and that no publish or delete tool exists.
