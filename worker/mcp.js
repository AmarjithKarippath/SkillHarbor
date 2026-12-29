// SkillHarbor MCP server: a stateless, read-only MCP endpoint over Streamable HTTP (JSON responses).
// It answers JSON-RPC at POST /mcp from the directory the build writes to dist/picks.json.
// Connect: claude mcp add --transport http skillharbor https://skillharbor.dev/mcp

const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
const SERVER_INFO = { name: "skillharbor", title: "SkillHarbor", version: "1.0.0", websiteUrl: "https://skillharbor.dev" };

const INSTRUCTIONS = `SkillHarbor is a hand-picked directory of free Claude Code skills, plugins, MCP tools, prompts and courses, each with setup commands taken from the project's own README.
Use search_skills to find picks for a task, get_skill for one pick's details, and get_install_commands to turn chosen picks into setup steps.
Commands that start with "/" are typed inside Claude Code; every other command runs in a terminal. Show the user the commands and get their OK before running any of them, and read the project's README when in doubt.`;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, Mcp-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

const TOOLS = [
  {
    name: "search_skills",
    title: "Search SkillHarbor",
    description:
      "Search SkillHarbor's hand-picked Claude Code skills, plugins, MCP servers, tools, prompts and courses by keyword. Returns matching picks with a one-line description, link and setup commands. Use it to find tools for a task (for example \"code review\", \"save tokens\", \"obsidian memory\", \"video\").",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Keywords for what the user wants to do or find." },
        category: { type: "string", description: "Optional category or group id from list_categories, such as \"security\", \"skills\" or \"courses\"." },
        include_plugins: { type: "boolean", description: "Also search the plugin lists of the big plugin collections. Default true.", default: true },
        limit: { type: "integer", minimum: 1, maximum: 25, default: 8, description: "Most results to return." },
      },
      required: ["query"],
      additionalProperties: false,
    },
    annotations: { title: "Search SkillHarbor", ...RO },
  },
  {
    name: "get_skill",
    title: "Get a pick",
    description: "Get one SkillHarbor pick by its id (for example \"automazeio/ccpm\"), GitHub owner/name, or name: description, notes, link, category and setup commands.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "The pick's id, GitHub owner/name or name." } },
      required: ["id"],
      additionalProperties: false,
    },
    annotations: { title: "Get a pick", ...RO },
  },
  {
    name: "get_install_commands",
    title: "Get setup steps",
    description:
      "Turn one or more SkillHarbor picks into ordered setup steps, split into terminal commands and commands to type inside Claude Code. Show these to the user and get their OK before running any of them.",
    inputSchema: {
      type: "object",
      properties: {
        ids: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 20, description: "Pick ids, GitHub owner/name or names." },
      },
      required: ["ids"],
      additionalProperties: false,
    },
    annotations: { title: "Get setup steps", ...RO },
  },
  {
    name: "list_categories",
    title: "List categories",
    description: "List SkillHarbor's groups and categories with how many picks each holds. Use the ids to narrow search_skills.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "List categories", ...RO },
  },
  {
    name: "start_here",
    title: "Start with 3 picks",
    description: "The three picks SkillHarbor recommends installing first, with their setup commands.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    annotations: { title: "Start with 3 picks", ...RO },
  },
];

const PROMPTS = [
  {
    name: "find-skills",
    title: "Find Claude Code skills for a task",
    description: "Search SkillHarbor for skills and tools that fit a task, compare them and suggest what to install.",
    arguments: [{ name: "task", description: "What you want Claude Code to help with.", required: true }],
  },
  {
    name: "starter-pack",
    title: "Set up the SkillHarbor starter pack",
    description: "Walk through installing SkillHarbor's three recommended first picks.",
    arguments: [],
  },
];

// ---------- data ----------

let cache = null;
async function loadData(request, env) {
  if (cache) return cache;
  const res = await env.ASSETS.fetch(new Request(new URL("/picks.json", request.url)));
  if (!res.ok) throw new Error(`Directory data unavailable (${res.status})`);
  const d = await res.json();
  const cats = Object.fromEntries(d.categories.map((c) => [c.id, c]));
  const groups = {};
  for (const c of d.categories) groups[c.group] = c.groupTitle;
  const plugins = d.plugins.map((p) => {
    const m = /^\/plugin install (\S+)/.exec(p.cmd || "");
    return { ...p, id: "plugin:" + (m ? m[1] : p.name).toLowerCase(), kind: "plugin" };
  });
  const byKey = new Map();
  for (const p of d.picks) {
    for (const k of [p.id, p.repo, p.name, p.url]) if (k && !byKey.has(k.toLowerCase())) byKey.set(k.toLowerCase(), p);
  }
  for (const p of plugins) for (const k of [p.id, p.id.slice(7)]) if (!byKey.has(k)) byKey.set(k, p);
  cache = { ...d, cats, groups, pluginsIdx: plugins, byKey };
  return cache;
}

const norm = (s) => String(s || "").toLowerCase();
const tokens = (q) => norm(q).split(/[^a-z0-9.+#-]+/).filter((t) => t.length > 1);

const fields = (p, cats, groups) => ({
  name: norm(p.name), repo: norm(p.repo), desc: norm(p.desc) + " " + norm(p.note),
  cat: norm(cats[p.category]?.title) + " " + norm(p.category) + " " + norm(groups[cats[p.category]?.group]),
});

// Words that appear in fewer picks count for more (so "obsidian" outweighs "memory").
function weights(pool, toks, cats, groups) {
  const w = {};
  for (const t of toks) {
    let df = 0;
    for (const x of pool) { const f = fields(x.p, cats, groups); if ((f.name + " " + f.repo + " " + f.desc + " " + f.cat).includes(t)) df++; }
    w[t] = 1 + Math.log((pool.length + 1) / (df + 1));
  }
  return w;
}

function score(p, q, toks, cats, groups, w) {
  const { name, repo, desc, cat } = fields(p, cats, groups);
  let s = 0, hit = 0;
  if (name === q || repo === q) s += 100;
  else if (q.length > 2 && (name.includes(q) || repo.includes(q))) s += 40;
  else if (q.length > 3 && desc.includes(q)) s += 15;
  for (const t of toks) {
    let h = 0;
    if (name.includes(t)) h += 10;
    if (repo.includes(t)) h += 6;
    if (cat.includes(t)) h += 4;
    if (desc.includes(t)) h += 3;
    if (h) hit++;
    s += h * (w[t] || 1);
  }
  return { s, all: toks.length > 0 && hit === toks.length, any: hit > 0 };
}

function search(data, args) {
  const q = norm(args.query).trim();
  const toks = tokens(q);
  const limit = Math.min(Math.max(parseInt(args.limit ?? 8, 10) || 8, 1), 25);
  const f = norm(args.category).trim();
  const inCat = (p) => !f || p.category === f || data.cats[p.category]?.group === f;
  let pool = data.picks.filter(inCat).map((p) => ({ p, kind: "pick" }));
  if (args.include_plugins !== false) pool = pool.concat(data.pluginsIdx.filter(inCat).map((p) => ({ p, kind: "plugin" })));
  const w = weights(pool, toks, data.cats, data.groups);
  const scored = pool.map((x) => ({ ...x, ...score(x.p, q, toks, data.cats, data.groups, w) }));
  let hits = scored.filter((x) => x.all || (toks.length === 0 && x.s > 0));
  if (!hits.length) hits = scored.filter((x) => x.any);
  hits.sort((a, b) => b.s - a.s || (a.kind === b.kind ? 0 : a.kind === "pick" ? -1 : 1) || (b.p.stars || 0) - (a.p.stars || 0));
  return { total: hits.length, results: hits.slice(0, limit).map((x) => x.p) };
}

function find(data, key) {
  const k = norm(key).trim().replace(/^https?:\/\/(www\.)?github\.com\//, "").replace(/\/$/, "");
  return data.byKey.get(k) || data.byKey.get("plugin:" + k) || null;
}

// ---------- formatting ----------

const where = (cmd) => (cmd.trim().startsWith("/") ? "Claude Code" : "terminal");
const fmtStars = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : String(n));

function pickToJson(p, data) {
  if (p.kind === "plugin") return { id: p.id, type: "plugin", name: p.name, desc: p.desc, category: p.category, setup: [{ where: where(p.cmd), cmd: p.cmd }] };
  return {
    id: p.id, type: "pick", name: p.name, desc: p.desc, url: p.url,
    category: p.category, categoryTitle: data.cats[p.category]?.title,
    ...(p.stars && { stars: p.stars }), ...(p.official && { official: true }), ...(p.note && { note: p.note }),
    setup: p.cmds.map((c) => ({ where: where(c), cmd: c })),
  };
}

function pickToText(p, data) {
  if (p.kind === "plugin") {
    return `### ${p.name}  \`${p.id}\`\n${p.desc}\nPlugin in: ${data.cats[p.category]?.title || p.category}\nSetup (${where(p.cmd)}): \`${p.cmd}\``;
  }
  const meta = [data.cats[p.category]?.title, p.stars && `★ ${fmtStars(p.stars)}`, p.official && "Official"].filter(Boolean).join(" · ");
  const lines = [`### ${p.name}  \`${p.id}\``, p.desc, meta, p.url];
  if (p.note) lines.push(`Note: ${p.note}`);
  if (p.cmds.length) lines.push("Setup:", ...p.cmds.map((c) => `- (${where(c)}) \`${c}\``));
  else lines.push("Setup: nothing to install. Open the link to read or enrol.");
  return lines.join("\n");
}

function installSteps(found) {
  const terminal = [], claude = [], read = [];
  for (const p of found) {
    const cmds = p.kind === "plugin" ? [p.cmd] : p.cmds;
    if (!cmds.length) { read.push(p); continue; }
    for (const c of cmds) (where(c) === "terminal" ? terminal : claude).push({ id: p.id, name: p.name, cmd: c });
  }
  return { terminal, claude, read };
}

// ---------- tool calls ----------

const ok = (text, structured) => ({ content: [{ type: "text", text }], ...(structured && { structuredContent: structured }) });
const fail = (text) => ({ content: [{ type: "text", text }], isError: true });

async function callTool(name, args, request, env) {
  const data = await loadData(request, env);
  args = args || {};
  switch (name) {
    case "search_skills": {
      if (!String(args.query || "").trim()) return fail("Give a query, such as \"code review\" or \"save tokens\".");
      const { total, results } = search(data, args);
      if (!results.length) return ok(`No SkillHarbor picks match "${args.query}". Try fewer or broader words, or call list_categories.`, { total: 0, results: [] });
      const head = `${total} match${total === 1 ? "" : "es"} for "${args.query}"${total > results.length ? `, showing the top ${results.length}` : ""}. Commands marked (Claude Code) are typed inside Claude Code; (terminal) ones run in a shell. Get the user's OK before running any.`;
      return ok([head, ...results.map((p) => pickToText(p, data))].join("\n\n"), { total, results: results.map((p) => pickToJson(p, data)) });
    }
    case "get_skill": {
      const p = find(data, args.id || "");
      if (!p) {
        const { results } = search(data, { query: args.id || "", limit: 5 });
        return fail(`No pick with id "${args.id}".${results.length ? ` Did you mean: ${results.map((r) => `\`${r.id}\``).join(", ")}?` : ""}`);
      }
      return ok(pickToText(p, data), pickToJson(p, data));
    }
    case "get_install_commands": {
      const ids = Array.isArray(args.ids) ? args.ids.slice(0, 20) : [];
      if (!ids.length) return fail("Give at least one pick id.");
      const found = [], missing = [];
      for (const id of ids) { const p = find(data, id); p ? found.push(p) : missing.push(id); }
      const { terminal, claude, read } = installSteps(found);
      const out = [`Setup steps for ${found.map((p) => p.name).join(", ") || "nothing"}. Show these to the user and get their OK before running them.`];
      if (terminal.length) out.push("**1. Run in a terminal** (from the project folder unless the command says otherwise):\n```bash\n" + terminal.map((s) => `# ${s.name}\n${s.cmd}`).join("\n") + "\n```");
      if (claude.length) out.push(`**${terminal.length ? 2 : 1}. Type inside Claude Code:**\n` + claude.map((s) => `- \`${s.cmd}\`  (${s.name})`).join("\n") + "\n\nIf a new skill or plugin doesn't show up, restart Claude Code.");
      if (read.length) out.push("**Nothing to install** (read or enrol at the link): " + read.map((p) => `${p.name} ${p.url || ""}`.trim()).join("; "));
      if (missing.length) out.push(`Not found: ${missing.join(", ")}. Use search_skills to find the right id.`);
      return ok(out.join("\n\n"), { terminal, claudeCode: claude, nothingToInstall: read.map((p) => p.id), notFound: missing });
    }
    case "list_categories": {
      const byGroup = {};
      for (const c of data.categories.filter((c) => c.picks || c.plugins)) (byGroup[c.group] ||= { id: c.group, title: c.groupTitle, categories: [] }).categories.push({ id: c.id, title: c.title, picks: c.picks, plugins: c.plugins });
      const groups = Object.values(byGroup);
      const text = groups.map((g) => `**${g.title}** \`${g.id}\`\n` + g.categories.map((c) => `- ${c.title} \`${c.id}\`: ${c.picks} picks${c.plugins ? `, ${c.plugins} plugins` : ""}`).join("\n")).join("\n\n");
      return ok(`SkillHarbor directory, updated ${data.updated}: ${data.picks.length} picks and ${data.pluginsIdx.length} plugins.\n\n${text}`, { updated: data.updated, groups });
    }
    case "start_here": {
      const found = data.startHere.map((id) => find(data, id)).filter(Boolean);
      return ok(["SkillHarbor's three picks to install first: plan with ccpm, stay safe with hooks, watch usage with powerline.", ...found.map((p) => pickToText(p, data))].join("\n\n"), { results: found.map((p) => pickToJson(p, data)) });
    }
    default:
      return null;
  }
}

function getPrompt(name, args) {
  if (name === "find-skills") {
    const task = String(args?.task || "").trim();
    if (!task) return null;
    return {
      description: "Find Claude Code skills for a task",
      messages: [{ role: "user", content: { type: "text", text: `I want Claude Code to help with: ${task}\n\nSearch SkillHarbor with search_skills (try two or three phrasings), pick the 3 best fits, and for each say in one line what it does and why it fits. Then show the setup steps from get_install_commands for the ones I choose. Don't run any command until I say so.` } }],
    };
  }
  if (name === "starter-pack") {
    return {
      description: "Set up the SkillHarbor starter pack",
      messages: [{ role: "user", content: { type: "text", text: "Call start_here, explain each of the three picks in one line, then call get_install_commands for them and walk me through the steps one at a time. Ask before running each command." } }],
    };
  }
  return null;
}

// ---------- JSON-RPC over HTTP ----------

const rpcResult = (id, result) => ({ jsonrpc: "2.0", id, result });
const rpcError = (id, code, message) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

async function handleMessage(msg, request, env) {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return msg && "id" in msg && !("method" in msg) ? null : rpcError(msg?.id, -32600, "Invalid request");
  }
  const isNotification = !("id" in msg);
  const { id, method, params } = msg;
  if (isNotification) return null;
  try {
    switch (method) {
      case "initialize": {
        const asked = params?.protocolVersion;
        return rpcResult(id, {
          protocolVersion: SUPPORTED_VERSIONS.includes(asked) ? asked : SUPPORTED_VERSIONS[0],
          capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        });
      }
      case "ping":
        return rpcResult(id, {});
      case "tools/list":
        return rpcResult(id, { tools: TOOLS });
      case "tools/call": {
        const r = await callTool(params?.name, params?.arguments, request, env);
        return r ? rpcResult(id, r) : rpcError(id, -32602, `Unknown tool: ${params?.name}`);
      }
      case "prompts/list":
        return rpcResult(id, { prompts: PROMPTS });
      case "prompts/get": {
        const p = getPrompt(params?.name, params?.arguments);
        return p ? rpcResult(id, p) : rpcError(id, -32602, `Unknown prompt or missing argument: ${params?.name}`);
      }
      case "resources/list":
        return rpcResult(id, { resources: [] });
      case "resources/templates/list":
        return rpcResult(id, { resourceTemplates: [] });
      default:
        return rpcError(id, -32601, `Method not found: ${method}`);
    }
  } catch (e) {
    return rpcError(id, -32603, String(e?.message || e));
  }
}

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...CORS, ...extra } });

const HELP = `SkillHarbor MCP server

This address speaks the Model Context Protocol (Streamable HTTP). Add it to Claude:

  Claude Code:  claude mcp add --transport http skillharbor https://skillharbor.dev/mcp
  Claude apps:  Settings > Connectors > Add custom connector > https://skillharbor.dev/mcp

Tools: search_skills, get_skill, get_install_commands, list_categories, start_here.
More: https://skillharbor.dev/#mcp
`;

export async function handleMcp(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method === "GET") {
    // No server-to-client stream: this server only answers requests.
    return new Response(HELP, { status: 405, headers: { "content-type": "text/plain; charset=utf-8", Allow: "POST, OPTIONS", ...CORS } });
  }
  if (request.method === "DELETE") return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS } });
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST, OPTIONS", ...CORS } });

  let body;
  try {
    body = await request.json();
  } catch {
    return json(rpcError(null, -32700, "Parse error"), 400);
  }
  if (Array.isArray(body)) {
    if (!body.length) return json(rpcError(null, -32600, "Empty batch"), 400);
    const out = (await Promise.all(body.map((m) => handleMessage(m, request, env)))).filter(Boolean);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const out = await handleMessage(body, request, env);
  return out ? json(out) : new Response(null, { status: 202, headers: CORS });
}
