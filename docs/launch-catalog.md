# SkillHarbor launch catalog

What skillharbor.dev should feature first, and which pages ("reports") to build around them.
Researched 29 Dec 2026. The full list with metadata is in [../data/skills.seed.json](../data/skills.seed.json).

**Sources**
- **Stars:** GitHub API, 29 Dec 2026.
- **Candidates:** Anthropic's official repo, four big awesome lists and GitHub search.
- **Search demand:** Ahrefs, average global monthly searches over the last 12 months.

---

## 1. Skills to feature at launch

### Engineering workflow (~16K searches/mo)
| Skill | Stars | Why developers want it |
|---|---|---|
| [mattpocock/skills](https://github.com/mattpocock/skills) | 360K | Contains grill-me (4.4K searches/mo) and other engineering skills |
| [obra/superpowers](https://github.com/obra/superpowers) | 345K | Full method: planning, TDD, debugging, review. Listed in all 5 curated lists |
| [affaan-m/ECC](https://github.com/affaan-m/ECC) | 331K | Agent harness: skills, memory, security |
| [multica-ai/andrej-karpathy-skills](https://github.com/multica-ai/andrej-karpathy-skills) | 244K | One CLAUDE.md file that improves coding behaviour |
| [wshobson/agents](https://github.com/wshobson/agents) | 44K | Ready-made plugin marketplace |

### Design & frontend (~40K searches/mo, the largest category)
| Skill | Stars | |
|---|---|---|
| [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | 175K | UI/UX design intelligence |
| [Leonxlnx/taste-skill](https://github.com/Leonxlnx/taste-skill) | 135K | "taste skill" gets 8.6K searches/mo |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | 133K | "impeccable" gets ~9.5K searches/mo |
| [anthropics/skills → frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | official | ~13K searches/mo across variants |

### Writing (~16K searches/mo)
| Skill | Stars | |
|---|---|---|
| [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | 129K | Short answers that use fewer tokens |
| [blader/humanizer](https://github.com/blader/humanizer) | 86K | "humanizer" gets ~10K searches/mo |

### Codebase understanding
| Skill | Stars | |
|---|---|---|
| [Graphify-Labs/graphify](https://github.com/Graphify-Labs/graphify) | 166K | Codebase → knowledge graph |
| [tt-a1i/archify](https://github.com/tt-a1i/archify) | 115K | Interactive architecture diagrams |

### Marketing & SEO (~16K searches/mo)
| Skill | Stars | |
|---|---|---|
| [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) | 69K | CRO, copy, SEO, analytics |
| [AgriciDaniel/claude-seo](https://github.com/AgriciDaniel/claude-seo) | 37K | 30 SEO sub-skills |

### Official platform skills (badge these as "Official")
Vercel (37K stars) · Google (28K) · Hugging Face (12K) · Remotion (11K) · Trail of Bits (9K) · Expo · Cloudflare · Supabase · Stripe · Sentry · HashiCorp · Firecrawl · Qdrant · Neon · Better Auth.
VoltAgent's list names about 35 vendors that publish official skills. That's your growth list.

### Others worth including
- **Documents:** Anthropic's docx / pdf / pptx / xlsx, the same skills Claude itself uses.
- **Testing:** playwright-skill, Anthropic webapp-testing, ios-simulator-skill.
- **Science:** K-Dense-AI/scientific-agent-skills (62K).
- **Infra:** terraform-skill, hashicorp, aws-skills.
- **Building skills:** Anthropic skill-creator, Skill_Seekers (16K; turns docs into skills).

---

## 2. Reports / pages to build (ranked by value)

| # | Page | Search demand it targets | Why |
|---|---|---|---|
| 1 | **Best Claude Skills** (ranked, refreshed monthly) | "best claude skills" 6.3K, KD **7** | Easiest high-volume keyword. Your flagship page |
| 2 | **Category hubs**: Design, Writing, Marketing & SEO, Engineering, Official, Testing, Security, Docs | 9–40K per category | Matches how people search |
| 3 | **Install guide**: Claude Code, Claude.ai, API and other agents | "how to add skills to claude code", "how to use claude skills" | Your "how to connect" promise. Include the cross-agent path table (Claude Code `.claude/skills/`, Codex, Cursor, Copilot, Gemini CLI…) |
| 4 | **One page per skill** with an install command | taste, impeccable, grill-me, humanizer, caveman… 1–10K each | People search skills by name. Each page catches that traffic |
| 5 | **Trending / State of Claude Skills report** (monthly) | — | **Your unique data**: star growth, new entries, top movers. Nobody else publishes it, and it earns links |
| 6 | **Official Skills directory** | "anthropic claude skills", vendor + skill searches | Trust signal. Developers prefer vendor-maintained skills |
| 7 | **Skills vs MCP vs commands vs subagents** explainer | ~1.5K combined | Common confusion; good for ranking |
| 8 | **Build your own skill** guide | ~15K combined | Link to skill-creator, the spec at agentskills.io and the template |
| 9 | **Security & trust report** | — | Skills can carry prompt injection or malware. Show licence, last update, official/unverified status |

---

## 3. Things to get right
- **Link out; don't copy.** Several top repos have no licence file at the root (anthropics/skills, vercel-labs, remotion, the awesome lists). Show metadata and install steps, and link to the source.
- **Store a few fields per skill:** stars, last push date, licence, official flag. Refresh them daily with an authenticated GitHub token. The anonymous API limit (60/hr) ran out during this research.
- **Competitors already exist:** skills.sh, officialskills.sh and the awesome lists. What sets SkillHarbor apart is **ranking + install guides + trust signals + a monthly trends report**, not just another list.
- **Search for "claude skills":** 101K/mo, but the keyword is hard to rank for (KD 56). Earn it over time through the long-tail pages above.
