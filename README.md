# SkillHarbor

The best free Claude Code skills, tools, prompts and courses, one command away.
Live at **[skillharbor.dev](https://skillharbor.dev)**.

Every pick has a one-line description and copy-paste setup commands, with a link to the full docs.

## Run it locally

No dependencies, just Node 18+ and Python 3:

```bash
npm run preview
```

Then open http://localhost:4321. `npm run build` writes the site to `dist/`.

## Add or fix a pick

Everything on the site comes from one file: [`src/data/directory.json`](src/data/directory.json).
Find the section that fits and add an item:

```json
{
  "name": "my-skill",
  "repo": "owner/my-skill",
  "desc": "One line on what it does for you.",
  "cmds": ["/plugin marketplace add owner/my-skill", "/plugin install my-skill@my-skill"],
  "note": "Optional: anything people should know first."
}
```

- `repo` is the GitHub `owner/name`. For a page that isn't on GitHub, use `"url"` instead.
- `cmds` must come from the project's own README or docs. Commands starting with `/` are shown as "type inside Claude Code"; everything else as "run in your terminal".
- Leave `cmds` empty for things you read or download rather than install.
- If a pick is already listed elsewhere, add `{ "ref": "owner/repo", "why": "..." }` instead of a second copy. It shows as a "Listed above" card that jumps to the original.

Run `npm run build` to check it builds, then open a pull request.

## MCP server

`worker/mcp.js` serves a read-only MCP server at `https://skillharbor.dev/mcp` (Streamable HTTP, no sign-in). It reads `dist/picks.json`, which the build writes. Tools: `search_skills`, `get_skill`, `get_install_commands`, `list_categories`, `start_here`.

```bash
claude mcp add --transport http --scope user skillharbor https://skillharbor.dev/mcp
```

To try it locally, run `npm run build && npx wrangler dev` and point a client at `http://localhost:8787/mcp`.

## Deploy

The site runs on Cloudflare Workers as static assets, set up in [`wrangler.jsonc`](wrangler.jsonc) (custom domains included):

```bash
npm run build && npx wrangler deploy
```

## Rules for picks

- Free to use, or clearly marked as paid in `note`.
- Setup commands taken from the project's README, not guessed.
- Archived or deprecated projects get a `note` saying so.
- No affiliate links.

## Star counts

```bash
GITHUB_TOKEN=... npm run stars
```

Works without a token too, but GitHub allows only 60 requests an hour.

## Credits

Made by [@AKarippath](https://x.com/AKarippath). Theme from [chilloutfox.com](https://www.chilloutfox.com).
Not affiliated with Anthropic. Check any skill's code before you install it.
