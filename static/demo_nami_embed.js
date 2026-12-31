let currentDemoMode = "home";

const PAGE_CONFIG = {
  kudos: {
    nav: "kudos",
    breadcrumb: "Kudos",
    title: "Community Kudos & Appreciation",
    desc: "Celebrating NAMI Eastside support group facilitators, Youth Ambassadors, bilingual navigators, and neighbors making a difference.",
    url: "https://nami-eastside.org/kudos/",
    iframeSrc: () => "/embed/space/6?view=kudos&brand=nami&embed_id=nami-active-embed-iframe&hide_tabs=1&hide_search=1&crisis=0",
    prodSnippet: `<iframe src="https://gooddeeds.space/embed/space/6?view=kudos&brand=nami&hide_tabs=1&hide_search=1&crisis=0"\n        title="NAMI Eastside Community Kudos" width="100%" height="540"\n        style="border:0;border-radius:16px;" loading="lazy"></iframe>`
  },
  posts: {
    nav: "posts",
    breadcrumb: "Posts & Classes",
    title: "Community Posts, Classes & Resource Guides",
    desc: "Live upcoming Eastside classes (Family-to-Family, Peer-to-Peer, safeTALK, NAMI En Español, Youth Ambassadors) and searchable local mental health guides.",
    url: "https://nami-eastside.org/posts/",
    iframeSrc: (sub, q) => {
      const viewParam = sub === "EVENT" ? "events" : (sub === "RESOURCE" ? "resources" : "posts");
      const qPart = q ? `&q=${encodeURIComponent(q)}` : "";
      return `/embed/space/6?view=${viewParam}&brand=nami&embed_id=nami-active-embed-iframe&hide_tabs=1${qPart}`;
    },
    prodSnippet: `<iframe src="https://gooddeeds.space/embed/space/6?view=posts&brand=nami&hide_tabs=1"\n        title="NAMI Eastside Posts & Classes" width="100%" height="620"\n        style="border:0;border-radius:16px;" loading="lazy"></iframe>`
  },
  volunteers: {
    nav: "volunteers",
    breadcrumb: "Volunteers",
    title: "Eastside Community Volunteers",
    desc: "Browse active NAMI Eastside peer listeners, bilingual Spanish/English navigators, Youth Ambassadors, and outreach volunteers—or list how you can help.",
    url: "https://nami-eastside.org/volunteers/",
    iframeSrc: () => "/embed/space/6?view=volunteers&brand=nami&embed_id=nami-active-embed-iframe&hide_tabs=1&hide_search=1",
    prodSnippet: `<iframe src="https://gooddeeds.space/embed/space/6?view=volunteers&brand=nami&hide_tabs=1&hide_search=1"\n        title="NAMI Eastside Volunteers" width="100%" height="600"\n        style="border:0;border-radius:16px;" loading="lazy"></iframe>`
  }
};

function setActiveNavItem(navKey) {
  document.querySelectorAll(".nami-menu-item[data-nav]").forEach(el => {
    el.classList.toggle("is-active", el.dataset.nav === navKey);
  });
}

function navigateNamiPage(mode, subFilter = "ALL", searchQuery = "") {
  currentDemoMode = mode;
  const homeEl = document.getElementById("nami-view-home");
  const embEl = document.getElementById("nami-view-embedded");
  const preEl = document.getElementById("embed-snippet-pre");

  if (mode === "home" || !PAGE_CONFIG[mode]) {
    if (homeEl) homeEl.classList.remove("hidden");
    if (embEl) embEl.classList.add("hidden");
    setActiveNavItem("calendar");
    if (preEl) preEl.textContent = PAGE_CONFIG.kudos.prodSnippet;
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }

  const cfg = PAGE_CONFIG[mode];
  if (homeEl) homeEl.classList.add("hidden");
  if (embEl) embEl.classList.remove("hidden");
  setActiveNavItem(cfg.nav);

  const bcEl = document.getElementById("subpage-breadcrumb");
  const tEl = document.getElementById("subpage-title");
  const dEl = document.getElementById("subpage-desc");
  const uEl = document.getElementById("subpage-url");
  const iframeEl = document.getElementById("nami-active-embed-iframe");

  if (bcEl) bcEl.textContent = cfg.breadcrumb;
  if (tEl) tEl.textContent = searchQuery ? `Search Results: “${searchQuery}”` : cfg.title;
  if (dEl) dEl.textContent = cfg.desc;
  if (uEl) uEl.textContent = cfg.url;
  if (preEl) preEl.textContent = cfg.prodSnippet;
  if (iframeEl) {
    iframeEl.style.height = "580px";
    iframeEl.src = cfg.iframeSrc(subFilter, searchQuery);
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}
window.navigateNamiPage = navigateNamiPage;

function handleNamiHeaderSearch(event) {
  event.preventDefault();
  const input = document.getElementById("nami-header-search");
  const q = (input ? input.value : "").trim();
  navigateNamiPage("posts", "ALL", q);
}
window.handleNamiHeaderSearch = handleNamiHeaderSearch;

function toggleEmbedCodeModal() {
  const pop = document.getElementById("embed-code-popover");
  if (pop) pop.classList.toggle("hidden");
}
window.toggleEmbedCodeModal = toggleEmbedCodeModal;

function copyCurrentEmbedSnippet() {
  const txt = document.getElementById("embed-snippet-pre")?.textContent || "";
  if (navigator.clipboard && txt) {
    navigator.clipboard.writeText(txt).then(() => alert("Copied 2-line embed snippet!")).catch(() => {});
  }
}
window.copyCurrentEmbedSnippet = copyCurrentEmbedSnippet;

// Auto-resize active GoodDeeds.space iframe seamlessly (same-origin verified)
window.addEventListener("message", function (event) {
  if (event.origin !== window.location.origin) return;
  const msg = event.data;
  if (msg && msg.type === "gooddeeds:embed:resize" && msg.id && Number(msg.height) > 120) {
    const frame = document.getElementById(String(msg.id));
    if (frame && frame.tagName === "IFRAME") {
      frame.style.height = Math.min(1400, Math.max(300, Number(msg.height))) + "px";
    }
  }
});

// Initialize default snippet and deep-link query param: /demo/nami-eastside?page=kudos|posts|volunteers
(function initNamiDemoPage() {
  const preInit = document.getElementById("embed-snippet-pre");
  if (preInit) preInit.textContent = PAGE_CONFIG.kudos.prodSnippet;

  const initParams = new URLSearchParams(window.location.search);
  const initPage = (initParams.get("page") || "").toLowerCase();
  if (["kudos", "posts", "volunteers"].includes(initPage)) {
    navigateNamiPage(initPage);
  }
})();
