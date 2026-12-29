// SkillHarbor client: copy buttons, search, theme toggle.
(() => {
  const root = document.documentElement;

  // Theme
  const toggleTheme = () => {
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
  };
  document.querySelectorAll("#theme-toggle, [data-theme-toggle]").forEach((b) => b.addEventListener("click", toggleTheme));

  // Copy
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest(".copy");
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(btn.dataset.cmd);
    } catch {
      const ta = Object.assign(document.createElement("textarea"), { value: btn.dataset.cmd });
      document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove();
    }
    btn.textContent = "Copied";
    btn.classList.add("done");
    setTimeout(() => { btn.textContent = "Copy"; btn.classList.remove("done"); }, 1400);
  });

  // Search
  const q = document.getElementById("q");
  const cards = [...document.querySelectorAll("main .group .card, main .group .row-item")];
  const sections = [...document.querySelectorAll("main .group .section")];
  const groups = [...document.querySelectorAll("main .group")];
  const empty = document.getElementById("empty");

  const apply = () => {
    const terms = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const c of cards) {
      const ok = terms.every((t) => c.dataset.search.includes(t));
      c.classList.toggle("is-hidden", !ok);
      if (ok) shown++;
    }
    for (const s of sections) s.classList.toggle("is-hidden", !s.querySelector(".card:not(.is-hidden), .row-item:not(.is-hidden)"));
    for (const g of groups) g.classList.toggle("is-hidden", !g.querySelector(".section:not(.is-hidden)"));
    empty.style.display = shown ? "none" : "block";
  };
  q.addEventListener("input", apply);

  const focusSearch = () => {
    document.querySelector(".filterbar").scrollIntoView({ block: "start" });
    q.focus({ preventScroll: true });
  };
  document.querySelectorAll("[data-focus-search]").forEach((b) => b.addEventListener("click", () => { closeDrawer(); focusSearch(); }));
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) {
      e.preventDefault();
      focusSearch();
    } else if (e.key === "Escape" && document.activeElement === q) {
      q.value = ""; apply(); q.blur();
    }
  });

  // Side nav
  function closeDrawer() {
    document.body.classList.remove("side-open");
    const scrim = document.getElementById("side-scrim");
    if (scrim) scrim.hidden = true;
    document.getElementById("menu-btn")?.setAttribute("aria-expanded", "false");
  }
  const body = document.body;
  const small = matchMedia("(max-width: 1023px)");
  try { if (localStorage.getItem("side") === "collapsed") body.classList.add("side-collapsed"); } catch (e) {}
  document.getElementById("side-toggle")?.addEventListener("click", () => {
    if (small.matches) return closeDrawer();
    const c = body.classList.toggle("side-collapsed");
    try { localStorage.setItem("side", c ? "collapsed" : "open"); } catch (e) {}
  });
  document.getElementById("menu-btn")?.addEventListener("click", (e) => {
    body.classList.add("side-open");
    document.getElementById("side-scrim").hidden = false;
    e.currentTarget.setAttribute("aria-expanded", "true");
  });
  document.getElementById("side-scrim")?.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDrawer(); });
  document.querySelectorAll(".sidebar a[href^='#']").forEach((a) => a.addEventListener("click", () => small.matches && closeDrawer()));

  for (const cat of document.querySelectorAll(".nav-cat")) {
    cat.addEventListener("click", () => {
      if (body.classList.contains("side-collapsed") && !small.matches) {
        location.hash = cat.closest(".nav-group").dataset.group;
        return;
      }
      const g = cat.closest(".nav-group");
      const open = g.classList.toggle("open");
      cat.setAttribute("aria-expanded", String(open));
    });
  }

  // Highlight where you are
  const links = [...document.querySelectorAll(".sidebar [data-spy]")];
  const navGroups = Object.fromEntries([...document.querySelectorAll(".nav-group")].map((g) => [g.dataset.group, g]));
  const subLinks = Object.fromEntries([...document.querySelectorAll(".nav-sub a:not(.nav-all)")].map((a) => [a.getAttribute("href").slice(1), a]));
  const targets = [
    ...links.map((l) => document.getElementById(l.dataset.spy)),
    ...Object.keys(navGroups).map((id) => document.getElementById(id)),
    ...Object.keys(subLinks).map((id) => document.getElementById(id)),
  ].filter(Boolean);
  let ticking = false;
  const spy = () => {
    ticking = false;
    const y = 150;
    let topId = "top", groupId = null, secId = null;
    for (const t of targets) {
      const r = t.getBoundingClientRect();
      if (r.top > y) continue;
      if (t.classList.contains("group")) { if (r.bottom > y) groupId = t.id; }
      else if (t.classList.contains("section")) { if (r.bottom > y) secId = t.id; }
      else if (r.bottom > y) topId = t.id;
    }
    links.forEach((l) => l.classList.toggle("is-active", !groupId && l.dataset.spy === topId));
    for (const [id, g] of Object.entries(navGroups)) {
      const cur = id === groupId;
      if (cur && !g.classList.contains("is-current")) g.scrollIntoView({ block: "nearest" });
      g.classList.toggle("is-current", cur);
    }
    for (const [id, a] of Object.entries(subLinks)) a.classList.toggle("is-active", id === secId);
  };
  addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
  spy();
})();
