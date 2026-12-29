function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(url) {
  const s = String(url || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(s)) return s;
  return "";
}

function openSafeEmbedAttachment(cacheKey) {
  const raw = (window._embedAttachCache || {})[cacheKey];
  if (!raw) return;
  const s = String(raw).trim();
  if (/^data:text\/plain/i.test(s) && s.includes(";base64,")) {
    const b64 = s.split(";base64,", 2)[1];
    const bin = atob(b64.replace(/\s+/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type: "text/plain;charset=utf-8" }));
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    return;
  }
  if (/^https?:\/\//i.test(s)) {
    window.open(s, "_blank", "noopener,noreferrer");
  }
}
window.openSafeEmbedAttachment = openSafeEmbedAttachment;

const params = new URLSearchParams(window.location.search);
if ((params.get("brand") || "").toLowerCase() === "nami") {
  document.body.classList.add("brand-nami");
}
const pathParts = window.location.pathname.replace(/\/+$/, "").split("/");
const spaceIdFromPath = (pathParts[1] === "embed" && pathParts[2] === "space" && /^\d+$/.test(pathParts[3] || ""))
  ? Number(pathParts[3])
  : null;
const SPACE_ID = spaceIdFromPath || Number(params.get("space_id") || 6);
const EMBED_ID = params.get("embed_id") || `gd-embed-${SPACE_ID}`;
const LOCK_VIEW = params.get("lock_view") === "1";
const HIDE_TABS = params.get("hide_tabs") === "1";
const HIDE_SEARCH = params.get("hide_search") === "1";
const HIDE_HEADER = params.get("hide_header") === "1";

const rawView = (params.get("view") || "posts").toLowerCase();
let activeTab = ["posts", "events", "resources", "volunteers", "kudos"].includes(rawView) ? rawView : "posts";
let postSubFilter = rawView === "events" ? "EVENT" : "ALL";
let volunteerCatFilter = "ALL";

let embedGroup = null;
let embedFeedItems = [];
let embedVolunteers = [];
let embedVolunteersRequiresAuth = false;
window._embedAttachCache = {};

function notifyParentHeight() {
  try {
    const root = document.getElementById("embed-root");
    const h = root ? Math.ceil(root.getBoundingClientRect().height + 8) : document.body.scrollHeight;
    window.parent.postMessage({ type: "gooddeeds:embed:resize", id: EMBED_ID, height: h }, "*");
  } catch (_) {}
}

function updateTabButtons() {
  const displayTab = activeTab === "events" ? "posts" : activeTab;
  document.querySelectorAll("#embed-tabs .embed-tab-btn").forEach(btn => {
    const active = btn.dataset.tab === displayTab;
    btn.className = active
      ? "embed-tab-btn embed-btn-primary px-3 py-1.5 rounded-lg text-xs font-extrabold shadow-xs transition whitespace-nowrap"
      : "embed-tab-btn px-3 py-1.5 rounded-lg text-xs font-extrabold bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 transition whitespace-nowrap";
  });
}

function switchEmbedTab(tab) {
  if (LOCK_VIEW) return;
  activeTab = tab;
  if (tab === "posts") postSubFilter = "ALL";
  updateTabButtons();
  renderEmbedContent();
  notifyParentHeight();
}
window.switchEmbedTab = switchEmbedTab;

function setEmbedPostFilter(sub) {
  postSubFilter = sub;
  renderEmbedContent();
  notifyParentHeight();
}
window.setEmbedPostFilter = setEmbedPostFilter;

function setEmbedVolunteerCategory(cat) {
  volunteerCatFilter = cat;
  renderEmbedContent();
  notifyParentHeight();
}
window.setEmbedVolunteerCategory = setEmbedVolunteerCategory;

function renderEmbedContent() {
  const bodyEl = document.getElementById("embed-body");
  if (!bodyEl) return;

  if (activeTab === "posts" || activeTab === "events") {
    const allPosts = embedFeedItems.filter(it => it.item_type === "POST");
    const filtered = allPosts.filter(p => {
      const st = String(p.post_subtype || "GENERAL").toUpperCase();
      if (postSubFilter === "EVENT") return st.includes("EVENT");
      if (postSubFilter === "RESOURCE") return st.includes("RESOURCE");
      return true;
    });
    const subFiltersHtml = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div class="flex flex-wrap items-center gap-1.5">
          ${[
            { k: "ALL", lbl: `All Posts (${allPosts.length})` },
            { k: "EVENT", lbl: "📅 Classes & Events" },
            { k: "RESOURCE", lbl: "📚 Resource Guides" },
          ].map(f => `
            <button type="button" onclick="setEmbedPostFilter('${f.k}')" class="embed-action-btn px-2.5 py-1 rounded-full text-[11px] font-extrabold transition ${postSubFilter === f.k ? "embed-btn-primary" : "bg-stone-100 hover:bg-stone-200 text-stone-700"}">${f.lbl}</button>
          `).join("")}
        </div>
        <a href="/#/create-post?group_id=${SPACE_ID}" target="_blank" rel="noopener noreferrer" class="embed-action-btn px-3 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[11px] font-extrabold transition">✍️ Share Post / Event ↗</a>
      </div>
    `;
    if (filtered.length === 0) {
      bodyEl.innerHTML = subFiltersHtml + `<p class="text-sm text-stone-500 text-center py-4">No posts match this filter yet.</p>`;
      return;
    }
    bodyEl.innerHTML = subFiltersHtml + `<div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">${filtered.slice(0, 6).map(ev => {
      const st = String(ev.post_subtype || "").toUpperCase();
      const isEvent = st.includes("EVENT");
      const isRes = st.includes("RESOURCE");
      const badge = isEvent
        ? `<span class="px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 border border-rose-200 text-[10px] font-extrabold uppercase">📅 ${escapeHtml(ev.event_date || "Upcoming")}${ev.event_time ? ` · ${escapeHtml(ev.event_time)}` : ""}</span>`
        : isRes
          ? `<span class="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-extrabold uppercase">📚 Resource Guide</span>`
          : `<span class="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-extrabold uppercase">📝 Community Post</span>`;
      return `
        <div class="rounded-xl border border-stone-200/90 bg-white p-4 hover:border-sky-300 transition flex flex-col justify-between gap-2.5">
          <div class="space-y-1.5">
            <div class="flex flex-wrap items-center gap-1.5">${badge}</div>
            <h3 class="embed-heading text-sm font-extrabold text-stone-900 leading-snug">
              <a href="/#/post/${Number(ev.id)}" target="_blank" rel="noopener noreferrer" class="hover:text-sky-800 hover:underline">${escapeHtml(ev.title || "Community Post")}</a>
            </h3>
            <p class="text-xs font-medium text-stone-600 line-clamp-2">${escapeHtml(ev.content || "")}</p>
          </div>
          <div class="pt-2 border-t border-stone-100 flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500">
            <span class="truncate">📍 ${escapeHtml(ev.target_geography || "Eastside & Virtual")}</span>
            <a href="/#/post/${Number(ev.id)}" target="_blank" rel="noopener noreferrer" class="font-extrabold text-sky-800 hover:underline shrink-0">Read More ↗</a>
          </div>
        </div>
      `;
    }).join("")}</div>`;
  } else if (activeTab === "resources") {
    const resources = (embedGroup && embedGroup.resources) ? embedGroup.resources : [];
    if (resources.length === 0) {
      bodyEl.innerHTML = `<p class="text-sm text-stone-500 text-center py-4">No guides published yet.</p>`;
      return;
    }
    bodyEl.innerHTML = `<div class="space-y-2.5">${resources.map((r, idx) => {
      const key = `res_${idx}`;
      window._embedAttachCache[key] = r.url || "";
      return `
        <div class="rounded-xl border border-stone-200/90 bg-stone-50/60 hover:bg-white p-3.5 flex flex-wrap items-center justify-between gap-3 transition">
          <div class="min-w-0 space-y-0.5">
            <div class="text-sm font-extrabold text-stone-900">${escapeHtml(r.title || "Community Guide")}</div>
            <div class="text-[11px] font-semibold text-stone-500">${escapeHtml(r.theme || "Wellbeing & Care")}${r.event_date ? ` · Scheduled ${escapeHtml(r.event_date)}` : ""}</div>
          </div>
          <button type="button" onclick="openSafeEmbedAttachment('${key}')" class="embed-action-btn embed-btn-primary px-3 py-1.5 rounded-lg text-xs font-extrabold transition shrink-0">📄 Open Guide ↗</button>
        </div>
      `;
    }).join("")}</div>`;
  } else if (activeTab === "volunteers") {
    if (embedVolunteersRequiresAuth) {
      bodyEl.innerHTML = `
        <div class="rounded-2xl border border-sky-200/90 bg-sky-50/50 p-6 text-center space-y-3">
          <div class="text-3xl" aria-hidden="true">🔒</div>
          <div class="space-y-1">
            <h3 class="embed-heading text-base font-extrabold text-stone-900">Member-Only Volunteer Directory</h3>
            <p class="text-xs sm:text-sm font-medium text-stone-600 max-w-md mx-auto">To protect community member privacy, browsing volunteers and connecting with helpers requires signing in on GoodDeeds.space.</p>
          </div>
          <div class="flex flex-wrap justify-center gap-2 pt-1">
            <a href="/#/volunteers" target="_blank" rel="noopener noreferrer" class="embed-action-btn embed-btn-primary px-4 py-2 rounded-xl text-xs font-extrabold transition inline-flex items-center gap-1.5">🤝 Sign In &amp; Browse Volunteers ↗</a>
          </div>
        </div>
      `;
      notifyParentHeight();
      return;
    }
    const allCats = Array.from(new Set(embedVolunteers.flatMap(v => v.help_categories || []))).slice(0, 5);
    const filteredVols = volunteerCatFilter === "ALL"
      ? embedVolunteers
      : embedVolunteers.filter(v => (v.help_categories || []).includes(volunteerCatFilter));
    const volFilterBar = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" onclick="setEmbedVolunteerCategory('ALL')" class="embed-action-btn px-2.5 py-1 rounded-full text-[11px] font-extrabold transition ${volunteerCatFilter === 'ALL' ? 'embed-btn-primary' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}">All (${embedVolunteers.length})</button>
          ${allCats.map(c => `
            <button type="button" data-vcat="${escapeHtml(c)}" onclick="setEmbedVolunteerCategory(this.dataset.vcat)" class="embed-action-btn px-2.5 py-1 rounded-full text-[11px] font-extrabold transition ${volunteerCatFilter === c ? 'embed-btn-primary' : 'bg-stone-100 hover:bg-stone-200 text-stone-700'}">${escapeHtml(c)}</button>
          `).join("")}
        </div>
        <a href="/#/volunteers" target="_blank" rel="noopener noreferrer" class="embed-action-btn px-3 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-extrabold transition">🙋 List Yourself as a Volunteer ↗</a>
      </div>
    `;
    if (filteredVols.length === 0) {
      bodyEl.innerHTML = volFilterBar + `<p class="text-sm text-stone-500 text-center py-4">No active volunteers match this category yet.</p>`;
      return;
    }
    bodyEl.innerHTML = volFilterBar + `<div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">${filteredVols.slice(0, 6).map(v => {
      const av = safeHttpUrl(v.avatar_url) || "/assets/avatars/avatar-1.svg";
      const cats = (v.help_categories || []).slice(0, 2).map(c =>
        `<span class="px-2 py-0.5 rounded-full bg-sky-50 text-sky-900 border border-sky-200/80 text-[10px] font-bold">${escapeHtml(c)}</span>`
      ).join("");
      return `
        <div class="rounded-xl border border-stone-200/90 bg-white p-4 flex flex-col justify-between gap-2.5 hover:border-sky-300 transition">
          <div class="space-y-2">
            <div class="flex items-center gap-2.5">
              <img src="${escapeHtml(av)}" alt="${escapeHtml(v.username)}" class="w-10 h-10 rounded-full object-cover border border-sky-200 shrink-0">
              <div class="min-w-0">
                <div class="text-sm font-black text-stone-900 truncate">${escapeHtml(v.username)}</div>
                <div class="text-xs font-bold text-sky-900 truncate">${escapeHtml(v.headline || "Community Volunteer")}</div>
              </div>
            </div>
            <p class="text-xs text-stone-600 line-clamp-2">${escapeHtml(v.skills_summary || "")}</p>
            <div class="flex flex-wrap gap-1">${cats}</div>
          </div>
          <div class="pt-2 border-t border-stone-100 flex items-center justify-between gap-2 text-[11px] font-semibold text-stone-500">
            <span class="truncate">📍 ${escapeHtml(v.location_area || "Eastside & Remote")}</span>
            <a href="/#/volunteers" target="_blank" rel="noopener noreferrer" class="embed-action-btn embed-btn-primary px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0">🤝 Connect ↗</a>
          </div>
        </div>
      `;
    }).join("")}</div>`;
  } else if (activeTab === "kudos") {
    const kudos = embedFeedItems.filter(it => it.item_type === "KUDOS");
    const kudosTop = `
      <div class="flex flex-wrap items-center justify-between gap-2 pb-1">
        <span class="text-xs font-bold text-stone-600">Celebrating NAMI Eastside facilitators, Youth Ambassadors &amp; helpers</span>
        <a href="/#/give-kudos?group_id=${SPACE_ID}" target="_blank" rel="noopener noreferrer" class="embed-action-btn px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-extrabold transition">🌟 Give Public Kudos ↗</a>
      </div>
    `;
    if (kudos.length === 0) {
      bodyEl.innerHTML = kudosTop + `<p class="text-sm text-stone-500 text-center py-4">Be the first to celebrate a volunteer with public Kudos!</p>`;
      return;
    }
    bodyEl.innerHTML = kudosTop + `<div class="space-y-3">${kudos.slice(0, 5).map(k => `
      <div class="rounded-xl border border-amber-200/90 bg-gradient-to-r from-amber-50/70 to-white p-4 space-y-1.5">
        <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div class="font-extrabold text-stone-900">
            🌟 <span class="text-amber-900">${escapeHtml(k.recipient_name || "Volunteer")}</span>
            <span class="font-semibold text-stone-500">received Kudos from</span>
            <span class="text-stone-800">${escapeHtml(k.author_name || "Neighbor")}</span>
          </div>
          <a href="/#/kudos/${Number(k.id)}" target="_blank" rel="noopener noreferrer" class="text-[11px] font-bold text-amber-800 hover:underline">View ↗</a>
        </div>
        <p class="text-xs sm:text-sm font-medium text-stone-700 leading-relaxed">“${escapeHtml(k.content || "")}”</p>
      </div>
    `).join("")}</div>`;
  }
  notifyParentHeight();
}

async function runEmbedSmartSearch(event) {
  event.preventDefault();
  const input = document.getElementById("embed-search-input");
  const box = document.getElementById("embed-search-results");
  const q = (input ? input.value : "").trim();
  if (!q) {
    if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
    notifyParentHeight();
    return;
  }
  box.classList.remove("hidden");
  box.innerHTML = `<div class="text-xs font-bold text-sky-900">🔎 Searching guides, classes, and resources for “${escapeHtml(q)}”...</div>`;
  notifyParentHeight();
  try {
    const res = await fetch("/api/chat_search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "GoodDeedsSPA"
      },
      body: JSON.stringify({ query: q, group_id: SPACE_ID })
    });
    const data = await res.json();
    const items = data.matched_items || [];
    const headerHtml = `
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-sky-950">✨ Found ${items.length} matching item${items.length === 1 ? "" : "s"} for “${escapeHtml(q)}”</span>
        <button type="button" onclick="clearEmbedSearch()" class="embed-action-btn px-2 py-0.5 rounded bg-white border border-sky-200 text-[11px] font-bold text-sky-800">Clear</button>
      </div>
    `;
    if (items.length === 0) {
      box.innerHTML = headerHtml + `<p class="text-xs text-stone-600">No direct matches yet. Try searching “Spanish”, “Family-to-Family”, “Youth”, or “988”.</p>`;
    } else {
      box.innerHTML = headerHtml + `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${items.slice(0, 4).map(it => `
        <a href="/#/${it.item_type === "KUDOS" ? "kudos" : "post"}/${Number(it.id)}" target="_blank" rel="noopener noreferrer" class="block rounded-lg bg-white border border-sky-200/80 hover:border-sky-500 p-2.5 transition">
          <div class="text-xs font-extrabold text-stone-900 truncate">${escapeHtml(it.title || `Kudos to ${it.recipient_name || "Member"}`)}</div>
          <div class="text-[11px] text-stone-500 line-clamp-1 mt-0.5">${escapeHtml(it.content || "")}</div>
        </a>
      `).join("")}</div>`;
    }
  } catch (err) {
    box.innerHTML = `<p class="text-xs font-bold text-rose-700">Could not run search right now.</p>`;
  }
  notifyParentHeight();
}
window.runEmbedSmartSearch = runEmbedSmartSearch;

function clearEmbedSearch() {
  const input = document.getElementById("embed-search-input");
  const box = document.getElementById("embed-search-results");
  if (input) input.value = "";
  if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
  notifyParentHeight();
}
window.clearEmbedSearch = clearEmbedSearch;

async function initEmbed() {
  if (HIDE_HEADER) {
    const h = document.getElementById("embed-header");
    if (h) h.classList.add("hidden");
  }
  if (HIDE_TABS && HIDE_SEARCH) {
    const c = document.getElementById("embed-controls");
    if (c) c.classList.add("hidden");
  } else {
    if (HIDE_TABS) {
      const t = document.getElementById("embed-tabs");
      if (t) t.classList.add("hidden");
    }
    if (HIDE_SEARCH) {
      const f = document.querySelector("#embed-controls form");
      if (f) f.classList.add("hidden");
    }
  }

  const fullLink = document.getElementById("embed-full-space-link");
  if (fullLink) fullLink.href = `/#/group/${SPACE_ID}`;

  try {
    const [gRes, fRes, vResp] = await Promise.all([
      fetch(`/api/groups/${SPACE_ID}`).then(r => r.json()),
      fetch(`/api/feed?group_id=${SPACE_ID}&limit=25`).then(r => r.json()),
      fetch(`/api/volunteers?space_id=${SPACE_ID}`, { credentials: "same-origin" }),
    ]);
    embedGroup = gRes.group || null;
    embedFeedItems = fRes.items || [];
    if (vResp && vResp.status === 401) {
      embedVolunteersRequiresAuth = true;
      embedVolunteers = [];
    } else if (vResp && vResp.ok) {
      const vRes = await vResp.json();
      embedVolunteers = vRes.volunteers || [];
      embedVolunteersRequiresAuth = false;
    }

    if (embedGroup) {
      const titleEl = document.getElementById("embed-space-title");
      const subEl = document.getElementById("embed-space-subtitle");
      const iconEl = document.getElementById("embed-space-icon");
      if (titleEl) titleEl.textContent = embedGroup.name || `Space #${SPACE_ID}`;
      if (subEl) subEl.textContent = (embedGroup.description || "").slice(0, 115) + ((embedGroup.description || "").length > 115 ? "…" : "");
      const safeIcon = safeHttpUrl(embedGroup.icon_url);
      if (iconEl && safeIcon) {
        iconEl.src = safeIcon;
        iconEl.alt = embedGroup.name || "";
        iconEl.classList.remove("hidden");
      }

      const actionsEl = document.getElementById("embed-header-actions");
      if (actionsEl) {
        actionsEl.innerHTML = `
          <a href="/#/give-kudos?group_id=${SPACE_ID}" target="_blank" rel="noopener noreferrer" class="embed-action-btn px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold transition">🌟 Give Kudos</a>
          <a href="/#/volunteers" target="_blank" rel="noopener noreferrer" class="embed-action-btn embed-btn-primary px-3 py-1.5 rounded-lg text-xs font-extrabold transition">🙋 Volunteer</a>
          <a href="/#/group/${SPACE_ID}" target="_blank" rel="noopener noreferrer" class="embed-action-btn px-3 py-1.5 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 text-stone-700 text-xs font-extrabold transition">Full Space ↗</a>
        `;
      }

      const showCrisis = params.get("crisis") !== "0" && /\bnami\b|mental\s*health|crisis/i.test(`${embedGroup.name || ""} ${embedGroup.description || ""}`);
      const crisisEl = document.getElementById("embed-crisis-bar");
      if (crisisEl && showCrisis) crisisEl.classList.remove("hidden");
    }

    // Record privacy-safe embed view
    fetch("/api/metrics/event", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", "X-Requested-With": "GoodDeedsSPA" },
      body: JSON.stringify({
        event_type: "page_view",
        route: `/embed/space/${SPACE_ID}`,
        referrer: document.referrer || "",
        metadata: { group_id: SPACE_ID, mode: activeTab }
      })
    }).catch(() => {});

    updateTabButtons();
    renderEmbedContent();
    const initialQuery = (params.get("q") || "").trim();
    if (initialQuery) {
      const sEl = document.getElementById("embed-search-input");
      if (sEl) sEl.value = initialQuery;
      runEmbedSmartSearch({ preventDefault: () => {} });
    }
  } catch (err) {
    const bodyEl = document.getElementById("embed-body");
    if (bodyEl) bodyEl.innerHTML = `<p class="text-sm font-bold text-rose-700 text-center py-6">Could not load embedded Space right now.</p>`;
  }
  setTimeout(notifyParentHeight, 120);
}

window.addEventListener("resize", notifyParentHeight);
initEmbed();
