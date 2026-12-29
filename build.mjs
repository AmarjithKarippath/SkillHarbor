// Builds the static site into dist/. No dependencies: `node build.mjs`.
import { readFile, writeFile, mkdir, copyFile, cp } from "node:fs/promises";

const SITE = "https://skillharbor.dev";
const data = JSON.parse(await readFile("src/data/directory.json", "utf8"));

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmtStars = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + "k" : String(n));
const repoUrl = (it) =>
  it.url || `https://github.com/${it.repo}${it.path ? `/tree/main/${it.path}` : ""}`;
const slug = (it) => it.repo || new URL(it.url).hostname.replace(/^www\./, "");
const cardId = (it) => "c-" + (it.repo + (it.path || "")).toLowerCase().replace(/[^a-z0-9]+/g, "-");

const REPO = "https://github.com/AmarjithKarippath/SkillHarbor";
const X_URL = "https://x.com/AKarippath";
const ext = 'target="_blank" rel="noopener noreferrer"';
const icon = {
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.9 2h6.4l4.4 5.9zm-1.1 18h1.7L8.3 3.9H6.5z"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path d="M7 17L17 7M8 7h9v9"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>',
  github: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 00-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 015.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A11.5 11.5 0 0012 .5z"/></svg>',
};

function cmdBlock(c, label) {
  const inClaude = c.startsWith("/");
  if (label) return `<div class="cmd"><span class="cmd-where cc" title="${esc(label[1])}">${esc(label[0])}</span><code>${esc(c)}</code><button class="copy" type="button" data-cmd="${esc(c)}" aria-label="Copy">Copy</button></div>`;
  return `<div class="cmd"><span class="cmd-where${inClaude ? " cc" : ""}" title="${
    inClaude ? "Type inside Claude Code" : "Run in your terminal"
  }">${inClaude ? "CC" : "$"}</span><code>${esc(c)}</code><button class="copy" type="button" data-cmd="${esc(
    c
  )}" aria-label="Copy command">Copy</button></div>`;
}

const picks = new Set(data.startHere);

function refCard(it, num) {
  const target = findItem(it.ref, it.refPath);
  if (!target) throw new Error(`ref not found: ${it.ref}`);
  const search = [target.name, target.repo, target.desc].join(" ").toLowerCase();
  return `<article class="card ref" data-search="${esc(search)}">
  <div class="card-top"><span class="card-num">${String(num).padStart(2, "0")}</span><span class="badge">Listed above</span></div>
  <h4 class="card-name">${esc(target.name)}</h4>
  <p class="card-desc">${esc(it.why || target.desc)}</p>
  <div class="card-foot"><a class="card-link" href="#${cardId(target)}">Jump to card ↓</a><span class="repo-slug">${esc(slug(target))}</span></div>
</article>`;
}

function rowItem(r) {
  const search = [r.name, r.desc].join(" ").toLowerCase();
  return `<div class="row-item" data-search="${esc(search)}"><div class="row-text"><span class="row-name">${esc(r.name)}</span><span class="row-desc">${esc(r.desc)}</span></div>${cmdBlock(r.cmd)}</div>`;
}

function card(it, num) {
  if (it.ref) return refCard(it, num);
  const search = [it.name, it.repo || it.url, it.desc].join(" ").toLowerCase();
  return `<article class="card" id="${cardId(it)}" data-search="${esc(search)}">
  <div class="card-top">
    <span class="card-num">${String(num).padStart(2, "0")}</span>
    ${it.official ? '<span class="badge official">Official</span>' : ""}
    ${picks.has(it.repo) ? '<span class="badge pick">Start here</span>' : ""}
    ${it.stars ? `<span class="stars" title="${it.stars.toLocaleString("en-US")} GitHub stars">${icon.star}${fmtStars(it.stars)}</span>` : ""}
  </div>
  <h4 class="card-name">${esc(it.name)}</h4>
  <p class="card-desc">${esc(it.desc)}</p>
  ${it.cmds.length ? `<div class="cmds">${it.cmds.map(cmdBlock).join("")}</div>` : ""}
  ${it.note ? `<p class="note">${esc(it.note)}</p>` : ""}
  <div class="card-foot">
    <a class="card-link" href="${repoUrl(it)}" target="_blank" rel="noopener">Details ${icon.arrow}</a>
    <span class="repo-slug">${esc(slug(it))}</span>
  </div>
</article>`;
}

const all = data.groups.flatMap((g) => g.sections.flatMap((s) => s.items)).filter((i) => !i.ref);
const rowCount = data.groups.reduce((n, g) => n + g.sections.reduce((m, s) => m + (s.rows || []).length, 0), 0);
const totalSections = data.groups.reduce((n, g) => n + g.sections.length, 0);
const officialCount = all.filter((i) => i.official).length;
const findItem = (repo, path) => all.find((i) => i.repo === repo && (path === undefined || (i.path || "") === path));

const startCards = data.startHere
  .map((r) => findItem(r))
  .map(
    (it, i) => `<div class="start-card">
  <span class="card-num">PICK ${i + 1}</span>
  <h4 class="card-name">${esc(it.name)}</h4>
  <p>${esc(it.desc)}</p>
  <div class="cmds">${it.cmds.map(cmdBlock).join("")}</div>
  <div class="card-foot"><a class="card-link" href="${repoUrl(it)}" target="_blank" rel="noopener">Details ${icon.arrow}</a></div>
</div>`
  )
  .join("");

const chips = data.groups.map((g) => `<a class="chip" href="#${g.id}">${esc(g.title)}</a>`).join("");
const sv = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const navIcon = {
  home: sv('<path d="M3 10.5L12 3l9 7.5V21h-6v-6H9v6H3z"/>'),
  start: sv('<path d="M12 2l3 6.5 7 1-5 4.8 1.2 7L12 18l-6.2 3.3L7 14.3 2 9.5l7-1z"/>'),
  install: sv('<path d="M4 17l6-6-6-6M12 19h8"/>'),
  panel: sv('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 9l-3 3 3 3"/>'),
  chev: sv('<path d="M9 6l6 6-6 6"/>'),
  tools: sv('<path d="M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>'),
  "claude-codex": sv('<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 9v3a3 3 0 003 3h6M18 15v-3a3 3 0 00-3-3H9"/>'),
  "plan-build": sv('<path d="M5 15c-1.5 1.5-2 5-2 5s3.5-.5 5-2M14 4c3-1 6-1 6-1s0 3-1 6l-7 7-5-5z"/><circle cx="15" cy="9" r="1.5"/>'),
  skills: sv('<path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2 2.2.8-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>'),
  creators: sv('<path d="M12 3a9 9 0 100 18c1.1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s.8-1.5 2-1.5H17a4 4 0 004-4c0-4.7-4-8.5-9-8.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>'),
  google: sv('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>'),
  collections: sv('<path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.8-1 3 15.5-3.8 1z"/>'),
  learn: sv('<path d="M2 9l10-5 10 5-10 5zM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5M22 9v6"/>'),
  prompts: sv('<path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z"/>'),
  commands: sv('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M13 15h4"/>'),
  courses: sv('<path d="M4 19.5V5a2 2 0 012-2h14v16H6a2 2 0 00-2 2.5zM20 19v3H6.5"/>'),
};
const navAccent = { tools: "yellow", "claude-codex": "lavender", "plan-build": "orange", skills: "mint", creators: "pink", google: "sky", collections: "coral", learn: "lime", prompts: "yellow", commands: "lavender", courses: "mint" };
const LEARN_IDS = ["learn", "prompts", "commands", "courses"];
const navName = { tools: "Toolkit", "plan-build": "Research", google: "Google", collections: "Collections", commands: "Commands" };
const groupCount = (g) => g.sections.reduce((a, s) => a + s.items.filter((i) => !i.ref).length + (s.rows || []).length, 0);
const navGroup = (g) => `<div class="nav-group" data-group="${g.id}">
      <button class="nav-cat" type="button" aria-expanded="false" title="${esc(g.title)}">
        <span class="nav-icon accent-${navAccent[g.id] || "yellow"}">${navIcon[g.id] || navIcon.skills}</span>
        <span class="nav-label">${esc(navName[g.id] || g.title)}</span>
        <span class="nav-count">${groupCount(g)}</span>
        <span class="nav-chev">${navIcon.chev}</span>
      </button>
      <div class="nav-sub">
        ${g.sections.map((s) => `<a href="#${s.id}">${esc(s.title)}</a>`).join("")}
        <a class="nav-all" href="#${g.id}">All ${groupCount(g)} →</a>
      </div>
    </div>`;
const sidebar = `<aside class="sidebar" id="sidebar" aria-label="Site navigation">
  <div class="side-head">
    <a class="brand" href="#top"><span class="brand-mark">⚓</span><span class="nav-label">SkillHarbor</span></a>
    <button class="side-toggle" type="button" id="side-toggle" aria-label="Collapse sidebar">${navIcon.panel}</button>
  </div>
  <div class="side-scroll">
    <button class="side-search" type="button" data-focus-search>${icon.search}<span class="nav-label">Search</span><span class="kbds"><span class="kbd">⌘</span><span class="kbd">K</span></span></button>
    <a class="nav-link is-active" href="#top" data-spy="top">${navIcon.home}<span class="nav-label">Home</span></a>
    <a class="nav-link" href="#start-here" data-spy="start-here">${navIcon.start}<span class="nav-label">Start here</span></a>
    <a class="nav-link" href="#connect" data-spy="connect">${navIcon.install}<span class="nav-label">How to install</span></a>
    <div class="nav-heading"><span class="nav-label">Directory</span></div>
    ${data.groups.filter((g) => !LEARN_IDS.includes(g.id)).map(navGroup).join("\n    ")}
    <div class="nav-heading"><span class="nav-label">Learn</span></div>
    ${data.groups.filter((g) => LEARN_IDS.includes(g.id)).map(navGroup).join("\n    ")}
  </div>
  <div class="side-foot">
    <a class="side-cta" href="${X_URL}" ${ext} title="Follow me on X">${icon.x}<span class="nav-label">Follow me on X</span></a>
    <a class="nav-mini" href="${REPO}" ${ext} title="Contribute on GitHub">${icon.github}<span class="nav-label">Contribute on GitHub</span></a>
    <button class="nav-mini" type="button" data-theme-toggle>${icon.moon}<span class="nav-label">Dark mode</span></button>
    <span class="nav-mini muted"><span class="nav-label">Not affiliated with Anthropic</span></span>
  </div>
</aside>
<div class="side-scrim" id="side-scrim" hidden></div>`;


const groupsHtml = data.groups
  .map((g) => {
    let n = 0;
    const count = g.sections.reduce((a, s) => a + s.items.length + (s.rows || []).length, 0);
    return `<section class="group" id="${g.id}">
  <h2 class="group-title">${esc(g.title)} <span class="group-count">${count} picks</span></h2>
  ${g.sections
    .map(
      (s) => `<div class="section" id="${s.id}">
    <div class="section-head">
      <h3 class="section-badge accent-${s.accent}">${esc(s.title)}</h3>
      <span class="section-line"></span>
      <span class="section-count">${s.items.length + (s.rows || []).length}</span>
    </div>
    ${s.intro ? `<p class="section-intro">${esc(s.intro)}</p>` : ""}
    <div class="grid">${s.items.map((it) => card(it, ++n)).join("\n")}</div>
    ${s.rows ? `<div class="rows">${s.rows.map(rowItem).join("")}</div>` : ""}
  </div>`
    )
    .join("\n")}
</section>`;
  })
  .join("\n");

const LEARN_GROUPS = ["learn", "prompts", "commands", "courses"];
const countIn = (ids) => data.groups.filter((g) => ids.includes(g.id)).flatMap((g) => g.sections.flatMap((s) => s.items)).filter((i) => !i.ref).length;
const courseCount = countIn(["courses"]);
const toolCount = all.length - countIn(LEARN_GROUPS);
const promptCount = countIn(["prompts"]);
const title = "SkillHarbor: free Claude Code skills, tools, prompts and courses";
const description = `${toolCount} hand-picked Claude Code skills, plugins and MCP tools with copy-paste setup commands, plus ${courseCount} courses on AI, Python and Azure, ${promptCount} prompt guides and a built-in commands cheat sheet.`;

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "SkillHarbor: free Claude Code skills, tools, prompts and courses",
  numberOfItems: all.length,
  itemListElement: all.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: repoUrl(it) })),
};

const html = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}/">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="SkillHarbor">
<meta property="og:locale" content="en_US">
<meta property="og:image" content="${SITE}/og-image.png">
<meta property="og:image:secure_url" content="${SITE}/og-image.png">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="SkillHarbor: free Claude Code skills, tools and courses, one command away">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="@AKarippath">
<meta name="twitter:creator" content="@AKarippath">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}/og-image.png">
<meta name="twitter:image:alt" content="SkillHarbor: free Claude Code skills, tools and courses, one command away">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#faf3e8" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#15131b" media="(prefers-color-scheme: dark)">
<link rel="alternate" type="text/plain" href="/llms.txt" title="LLM-friendly summary">
<link rel="author" href="/humans.txt">
<script>try{var t=localStorage.getItem("theme")||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=t}catch(e){}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400..800&family=Space+Grotesk:wght@400..700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="styles.css">
<script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
${sidebar}
<div class="shell">
<header class="topbar">
  <div class="wrap">
    <button class="icon-btn menu-btn" type="button" id="menu-btn" aria-label="Open navigation" aria-controls="sidebar" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
    <a class="brand top-brand" href="#top"><span class="brand-mark">⚓</span>SkillHarbor</a>
    <span class="divider"></span>
    <button class="search-trigger" type="button" data-focus-search><span class="kbd">⌘</span><span class="kbd">K</span><span class="label">search</span></button>
    <span class="spacer"></span>
    <span class="pill"><span class="dot"></span>${all.length} picks</span>
    <a class="icon-btn" href="${REPO}" ${ext} aria-label="SkillHarbor on GitHub" title="Contribute on GitHub">${icon.github}</a>
    <a class="icon-btn" href="${X_URL}" ${ext} aria-label="Follow @AKarippath on X" title="Follow me on X">${icon.x}</a>
    <button class="icon-btn" type="button" id="theme-toggle" aria-label="Toggle color theme">${icon.moon}</button>
  </div>
</header>

<main id="top">
  <div class="wrap">
    <section class="hero">
      <div class="hero-main">
      <span class="eyebrow"><span class="dot"></span>SkillHarbor · curated for Claude</span>
      <h1>The best free Claude Code skills, tools, prompts &amp; courses, <span class="highlight">one command away</span></h1>
      <p class="lede">${toolCount} tools hand-picked from GitHub, each with a <b>one-line description and copy-paste setup commands.</b> Plus ${courseCount} courses on AI, Python and Azure (most of them free), ${promptCount} prompt guides and a cheat sheet of built-in commands.</p>
      <div class="btn-row">
        <a class="btn primary" href="#start-here">Start with 3 picks</a>
        <a class="btn" href="#mcp">Connect to Claude</a>
        <a class="btn" href="#skills">Browse skills</a>
        <a class="btn" href="#prompts">Prompts</a>
        <a class="btn" href="#learn">Learn</a>
        <a class="btn" href="#courses">Free courses</a>
      </div>
      <div class="stats">
        <div class="stat"><div class="stat-label">Picks</div><div class="stat-value">${all.length}</div></div>
        <div class="stat"><div class="stat-label">Categories</div><div class="stat-value">${totalSections}</div></div>
        <div class="stat"><div class="stat-label">Plugins listed</div><div class="stat-value">${rowCount}</div></div>
        <div class="stat"><div class="stat-label">Official</div><div class="stat-value">${officialCount}</div></div>
      </div>
      </div>
      <aside class="sponsor" aria-label="Sponsor">
        <span class="sponsor-label">Sponsored by</span>
        <a class="sponsor-card" href="https://stred.store" target="_blank" rel="sponsored noopener noreferrer">
          <span class="sponsor-mark" aria-hidden="true">S</span>
          <span class="sponsor-text"><span class="sponsor-name">stred.store</span><span class="sponsor-url">stred.store</span></span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
        </a>
      </aside>
    </section>

    <section class="panel striped" id="start-here">
      <span class="panel-tag">New here?</span>
      <h2>Only install 3 today</h2>
      <p class="panel-sub">Plan with ccpm, stay safe with hooks, watch usage with powerline.</p>
      <div class="start-grid">${startCards}</div>
    </section>

    <section class="panel" id="connect">
      <span class="panel-tag">How to connect</span>
      <h2>Three ways to install</h2>
      <p class="panel-sub">Every card shows where to run each command.</p>
      <div class="connect-grid">
        <div class="connect-step"><span class="step-num">1</span><h3>Plugin marketplace</h3><p>Inside Claude Code, add the repo as a marketplace, then install its plugin.</p>${cmdBlock("/plugin marketplace add owner/repo")}</div>
        <div class="connect-step"><span class="step-num">2</span><h3>skills CLI</h3><p>One terminal command copies skills into Claude Code, Cursor, Codex and more.</p>${cmdBlock("npx skills add owner/repo")}</div>
        <div class="connect-step"><span class="step-num">3</span><h3>Copy the folder</h3><p>Any folder with a SKILL.md works. Put it in your project or home skills folder.</p>${cmdBlock("cp -r my-skill ~/.claude/skills/")}</div>
      </div>
      <div class="legend"><span><span class="cmd-where cc badge">CC</span> type inside Claude Code</span><span><span class="cmd-where badge">$</span> run in your terminal</span></div>
    </section>

    <section class="panel" id="mcp">
      <span class="panel-tag">New · MCP server</span>
      <h2>Use SkillHarbor inside Claude</h2>
      <p class="panel-sub">Connect once, then ask Claude to find picks for a task and set them up. Free, read-only, no sign-in.</p>
      <div class="connect-grid">
        <div class="connect-step"><span class="step-num">1</span><h3>Claude Code</h3><p>Run this once in your terminal. It adds SkillHarbor to every project.</p>${cmdBlock(`claude mcp add --transport http --scope user skillharbor ${SITE}/mcp`)}</div>
        <div class="connect-step"><span class="step-num">2</span><h3>Claude apps</h3><p>In Claude on the web or desktop, open Settings, then Connectors, choose Add custom connector and paste this URL.</p>${cmdBlock(`${SITE}/mcp`, ["URL", "Connector URL"])}</div>
        <div class="connect-step"><span class="step-num">3</span><h3>Ask Claude</h3><p>Claude searches the directory and shows each setup command, so you can check them before anything runs.</p>${cmdBlock("Find me SkillHarbor skills for code review and set up the best one", ["Ask", "Type this to Claude"])}</div>
      </div>
      <p class="mcp-tools">Tools: <code>search_skills</code> <code>get_skill</code> <code>get_install_commands</code> <code>list_categories</code> <code>start_here</code></p>
    </section>
  </div>

  <nav class="filterbar" aria-label="Filter">
    <div class="wrap">
      <label class="search-box">${icon.search}<span class="sr-only">Search</span><input id="q" type="search" placeholder="Search ${all.length} picks…" autocomplete="off"><span class="kbd">/</span></label>
      <div class="chips">${chips}</div>
    </div>
  </nav>

  <div class="wrap">
    ${groupsHtml}
    <p class="empty" id="empty">Nothing matches. Try another word.</p>
  </div>
</main>

<footer>
  <div class="wrap">
    <span><b>SkillHarbor</b> · skillharbor.dev · open source: know a great skill? <a href="${REPO}" ${ext}>Contribute on GitHub</a> · <a href="${X_URL}" ${ext}>Follow @AKarippath on X</a></span>
    <span>Updated ${esc(data.updated)}. Stars from GitHub.</span>
    <span>Not affiliated with Anthropic. Check any skill's code before you install it.</span>
  </div>
</footer>
</div>
<script src="app.js" defer></script>
</body>
</html>
`;

await mkdir("dist", { recursive: true });
await writeFile("dist/index.html", html);
await copyFile("src/styles.css", "dist/styles.css");
await copyFile("src/app.js", "dist/app.js");
// Files in public/ are copied as they are (for example, search engine verification files).
await cp("public", "dist", { recursive: true }).catch((e) => { if (e.code !== "ENOENT") throw e; });
// ---------- crawler, AI and app files ----------
const linkOf = (it) => repoUrl(it);
const byRef = (r) => all.find((i) => i.repo === r.ref && (r.refPath === undefined || (i.path || "") === r.refPath));
const plain = (t) => String(t || "").replace(/\s+/g, " ").trim();
const nextYear = new Date(Date.parse(data.updated) + 365 * 864e5).toISOString().slice(0, 10);

await writeFile(
  "dist/robots.txt",
  `# ${title}
# Everything here is public. Crawlers and AI agents are welcome.
# AI-friendly summary: ${SITE}/llms.txt  (full version: ${SITE}/llms-full.txt)

User-agent: *
Allow: /

User-agent: GPTBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${SITE}/sitemap.xml
`
);

await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE}/</loc><lastmod>${data.updated}</lastmod><changefreq>weekly</changefreq><priority>1.0</priority></url>
</urlset>
`
);

// llms.txt (https://llmstxt.org): a short map of the site for language models
const llmsLines = [
  `# SkillHarbor`,
  ``,
  `> ${description}`,
  ``,
  `SkillHarbor (${SITE}) is a free, open-source directory for people who use Claude Code. Each pick links to its GitHub repo or official page and lists setup commands copied from that project's own README. Commands starting with "/" are typed inside Claude Code; everything else runs in a terminal. Source and contributions: ${REPO}`,
  ``,
  `For every pick with its setup commands in one file, read ${SITE}/llms-full.txt`,
];
for (const g of data.groups) {
  llmsLines.push(``, `## ${g.title}`, ``);
  for (const sec of g.sections) {
    for (const it of sec.items) {
      if (it.ref) continue;
      llmsLines.push(`- [${plain(it.name)}](${linkOf(it)}): ${plain(it.desc)}`);
    }
    for (const r of sec.rows || []) llmsLines.push(`- ${plain(r.name)} (${sec.title}): ${plain(r.desc)}`);
  }
}
llmsLines.push(``, `## MCP server`, ``, `- [SkillHarbor MCP](${SITE}/mcp): read-only Streamable HTTP MCP server with search_skills, get_skill, get_install_commands, list_categories and start_here. Add it with \`claude mcp add --transport http skillharbor ${SITE}/mcp\`.`, `- [Directory as JSON](${SITE}/picks.json)`);
llmsLines.push(``, `## Optional`, ``, `- [Full directory with setup commands](${SITE}/llms-full.txt)`, `- [Source on GitHub](${REPO})`, `- [Author on X](${X_URL})`, ``);
await writeFile("dist/llms.txt", llmsLines.join("\n"));

// llms-full.txt: every section, pick, command and note
const full = [
  `# SkillHarbor: full directory`,
  ``,
  `> ${description}`,
  ``,
  `Source: ${SITE} · Updated ${data.updated} · Contribute: ${REPO}`,
  `Commands starting with "/" are typed inside Claude Code. Others run in a terminal. Check any project's code before you install it.`,
];
for (const g of data.groups) {
  full.push(``, `## ${g.title}`);
  for (const sec of g.sections) {
    full.push(``, `### ${sec.title}`);
    if (sec.intro) full.push(``, plain(sec.intro));
    for (const it of sec.items) {
      if (it.ref) {
        const t = byRef(it);
        if (t) full.push(``, `- ${plain(t.name)}: see above (${linkOf(t)})${it.why ? `. ${plain(it.why)}` : ""}`);
        continue;
      }
      full.push(``, `#### ${plain(it.name)}${it.official ? " (official)" : ""}`, ``, plain(it.desc), `Link: ${linkOf(it)}`);
      if (it.cmds?.length) full.push(`Setup:`, "```", ...it.cmds, "```");
      if (it.note) full.push(`Note: ${plain(it.note)}`);
    }
    if (sec.rows?.length) {
      full.push(``);
      for (const r of sec.rows) full.push(`- ${plain(r.name)}: ${plain(r.desc)}${r.cmd ? ` · \`${r.cmd}\`` : ""}`);
    }
  }
}
full.push(``);
await writeFile("dist/llms-full.txt", full.join("\n"));

// Machine-readable directory. The MCP server at /mcp (worker/index.js) reads this file.
const picksJson = { updated: data.updated, site: SITE, startHere: data.startHere, categories: [], picks: [], plugins: [] };
for (const g of data.groups) {
  for (const s of g.sections) {
    const items = s.items.filter((i) => !i.ref);
    picksJson.categories.push({ id: s.id, title: s.title, group: g.id, groupTitle: g.title, picks: items.length, plugins: (s.rows || []).length });
    for (const it of items) {
      picksJson.picks.push({
        id: (it.repo ? it.repo + (it.path ? "/" + it.path : "") : it.url.replace(/^https?:\/\/(www\.)?/, "").replace(/[?#].*$/, "").replace(/\/$/, "")).toLowerCase(),
        name: it.name, desc: it.desc, category: s.id, group: g.id, url: repoUrl(it),
        ...(it.repo && { repo: it.repo }), ...(it.stars && { stars: it.stars }), ...(it.official && { official: true }),
        ...(it.note && { note: it.note }), cmds: it.cmds || [],
      });
    }
    for (const r of s.rows || []) picksJson.plugins.push({ name: r.name, desc: r.desc, cmd: r.cmd, category: s.id });
  }
}
{
  // Picks that share a page (for example, several built-in commands on one docs page) get the name added to their id.
  const seen = {};
  for (const p of picksJson.picks) seen[p.id] = (seen[p.id] || 0) + 1;
  for (const p of picksJson.picks) if (seen[p.id] > 1) p.id += "#" + p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
await writeFile("dist/picks.json", JSON.stringify(picksJson));

// Icons and web app manifest
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="2" y="2" width="28" height="28" rx="6" fill="#ffef00" stroke="#111" stroke-width="3"/><text x="16" y="22" font-family="monospace" font-weight="900" font-size="15" text-anchor="middle" fill="#111">SH</text></svg>\n`;
await writeFile("dist/favicon.svg", faviconSvg);
await writeFile(
  "dist/site.webmanifest",
  JSON.stringify(
    {
      name: "SkillHarbor",
      short_name: "SkillHarbor",
      description,
      start_url: "/",
      display: "standalone",
      background_color: "#faf3e8",
      theme_color: "#ffef00",
      icons: [{ src: "/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
    },
    null,
    2
  ) + "\n"
);

await writeFile(
  "dist/humans.txt",
  `/* TEAM */
Creator: @AKarippath
X: ${X_URL}
GitHub: ${REPO}

/* THANKS */
Every open-source project listed on SkillHarbor.
Theme inspired by https://www.chilloutfox.com

/* SITE */
Last update: ${data.updated}
Standards: HTML5, CSS3
Software: plain Node.js build script, no framework
`
);

await mkdir("dist/.well-known", { recursive: true });
await writeFile(
  "dist/.well-known/security.txt",
  `Contact: ${REPO}/issues
Expires: ${nextYear}T00:00:00.000Z
Preferred-Languages: en
Canonical: ${SITE}/.well-known/security.txt
`
);

await writeFile(
  "dist/404.html",
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Page not found · SkillHarbor</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
</head>
<body style="display:grid;place-items:center;min-height:100vh;text-align:center">
<main class="wrap">
<h1>Page not found</h1>
<p class="lede" style="margin:0 auto 24px">That page isn't here. Everything on SkillHarbor lives on one page.</p>
<a class="btn primary" href="/">Back to SkillHarbor</a>
</main>
</body>
</html>
`
);

console.log(`Built dist/ with ${all.length} picks in ${totalSections} categories.`);
