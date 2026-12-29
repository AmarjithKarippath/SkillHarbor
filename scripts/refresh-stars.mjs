// Updates "stars" for every entry in src/data/directory.json.
// Usage: GITHUB_TOKEN=... npm run stars   (works without a token, but only 60 requests/hour)
import { readFile, writeFile } from "node:fs/promises";

const file = "src/data/directory.json";
const data = JSON.parse(await readFile(file, "utf8"));
const headers = { Accept: "application/vnd.github+json", "User-Agent": "skillharbor-build" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const cache = new Map();
for (const g of data.groups) for (const s of g.sections) for (const it of s.items) {
  if (!cache.has(it.repo)) {
    const r = await fetch(`https://api.github.com/repos/${it.repo}`, { headers });
    if (!r.ok) { console.warn(`skip ${it.repo}: ${r.status}`); cache.set(it.repo, null); continue; }
    cache.set(it.repo, (await r.json()).stargazers_count);
  }
  const stars = cache.get(it.repo);
  if (stars != null && !it.path) it.stars = stars; // sub-skills of a big repo don't show the repo's stars
}
data.updated = new Date().toISOString().slice(0, 10);
await writeFile(file, JSON.stringify(data, null, 2) + "\n");
console.log(`Updated stars for ${[...cache.values()].filter((v) => v != null).length} repos.`);
