/* gooddeeds.space Client-Side Vanilla JS SPA Controller */

function escapeHtml(unsafeStr) {
  if (unsafeStr === null || unsafeStr === undefined) return "";
  return String(unsafeStr)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
window.escapeHtml = escapeHtml;

function decodeEscapedEntities(str) {
  return String(str || "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function sanitizeLinkHref(rawOrEscapedUrl) {
  if (!rawOrEscapedUrl) return null;
  let decoded = decodeEscapedEntities(rawOrEscapedUrl)
    .replace(/[\x00-\x1f\x7f]/g, "")
    .trim();
  if (!decoded) return null;
  if (/^www\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/i.test(decoded)) {
    decoded = "https://" + decoded;
  }
  if (/^https?:\/\/[^\s<>"']+/i.test(decoded)) {
    return escapeHtml(decoded);
  }
  if (/^mailto:[^\s<>"']+@[^\s<>"']+\.[^\s<>"']+/i.test(decoded)) {
    return escapeHtml(decoded);
  }
  return null;
}
window.sanitizeLinkHref = sanitizeLinkHref;

function applyBasicInlineStyles(escapedText) {
  return String(escapedText || "")
    .replace(/\*\*([^*\n]+?)\*\*/g, '<strong class="font-bold text-slate-900">$1</strong>')
    .replace(/__([^_\n]+?)__/g, '<u class="underline decoration-slate-400 underline-offset-2">$1</u>')
    .replace(/\*([^*\n]+?)\*/g, '<em class="italic">$1</em>')
    .replace(/(^|[^a-zA-Z0-9<])_([^_\n]+?)_(?![a-zA-Z0-9])/g, '$1<em class="italic">$2</em>');
}

function formatInlineEscapedText(escapedLine, allowFormatting = true) {
  if (!escapedLine) return "";
  const tokens = [];
  const stash = (html) => {
    const key = `\x01T${tokens.length}E\x01`;
    tokens.push(html);
    return key;
  };

  let work = String(escapedLine);

  // 1. Inline code spans
  if (allowFormatting) {
    work = work.replace(/`([^`\n]+)`/g, (_, codeBody) => {
      return stash(`<code class="px-1.5 py-0.5 rounded-md bg-slate-100 text-indigo-900 font-mono text-[0.9em] border border-slate-200/80">${codeBody}</code>`);
    });
  }

  // 2. Markdown hyperlinks: [label](url)
  work = work.replace(/\[([^\[\]\n]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g, (fullMatch, label, rawUrl) => {
    const safeHref = sanitizeLinkHref(rawUrl);
    if (!safeHref) return fullMatch;
    const renderedLabel = allowFormatting ? applyBasicInlineStyles(label) : label;
    const isMailto = safeHref.toLowerCase().startsWith("mailto:");
    const targetAttrs = isMailto ? "" : ' target="_blank" rel="noopener noreferrer"';
    return stash(`<a href="${safeHref}"${targetAttrs} onclick="event.stopPropagation()" class="rich-link text-indigo-600 hover:text-indigo-800 underline decoration-indigo-300 hover:decoration-indigo-600 font-semibold break-words">${renderedLabel}</a>`);
  });

  // 3. Auto-linked bare URLs: https://..., http://..., www....
  work = work.replace(/(^|[^a-zA-Z0-9/@])((?:https?:\/\/|www\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)[^\s<\x01]*)/gi, (fullMatch, prefix, urlCandidate) => {
    let cleanCandidate = urlCandidate;
    let trailing = "";
    while (cleanCandidate.length > 0) {
      const entityTail = cleanCandidate.match(/(&quot;|&#039;|&gt;|&lt;)$/);
      if (entityTail) {
        trailing = entityTail[0] + trailing;
        cleanCandidate = cleanCandidate.slice(0, -entityTail[0].length);
        continue;
      }
      const lastChar = cleanCandidate[cleanCandidate.length - 1];
      if (/[.,;:!?]/.test(lastChar)) {
        trailing = lastChar + trailing;
        cleanCandidate = cleanCandidate.slice(0, -1);
        continue;
      }
      if (lastChar === ")") {
        const opens = (cleanCandidate.match(/\(/g) || []).length;
        const closes = (cleanCandidate.match(/\)/g) || []).length;
        if (closes > opens) {
          trailing = ")" + trailing;
          cleanCandidate = cleanCandidate.slice(0, -1);
          continue;
        }
      }
      if (lastChar === "]") {
        const opens = (cleanCandidate.match(/\[/g) || []).length;
        const closes = (cleanCandidate.match(/\]/g) || []).length;
        if (closes > opens) {
          trailing = "]" + trailing;
          cleanCandidate = cleanCandidate.slice(0, -1);
          continue;
        }
      }
      break;
    }
    const safeHref = sanitizeLinkHref(cleanCandidate);
    if (!safeHref) return fullMatch;
    const linkHtml = stash(`<a href="${safeHref}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="rich-link text-indigo-600 hover:text-indigo-800 underline decoration-indigo-300 hover:decoration-indigo-600 font-semibold break-all">${cleanCandidate}</a>`);
    return prefix + linkHtml + trailing;
  });

  // 4. Plain email addresses / mailto: links
  work = work.replace(/(^|[^a-zA-Z0-9._%+-/:])(?:mailto:)?([a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)/g, (fullMatch, prefix, emailAddr) => {
    const safeHref = sanitizeLinkHref("mailto:" + emailAddr);
    if (!safeHref) return fullMatch;
    const displayLabel = fullMatch.slice(prefix.length);
    const linkHtml = stash(`<a href="${safeHref}" onclick="event.stopPropagation()" class="rich-link text-indigo-600 hover:text-indigo-800 underline decoration-indigo-300 hover:decoration-indigo-600 font-semibold break-words">${displayLabel}</a>`);
    return prefix + linkHtml;
  });

  // 5. Inline styles (bold, underline, italic)
  if (allowFormatting) {
    work = applyBasicInlineStyles(work);
  }

  // 6. Restore stashed links & code spans
  return work.replace(/\x01T(\d+)E\x01/g, (_, idx) => tokens[Number(idx)] || "");
}

function linkifyEscapedHtml(escapedStr) {
  if (!escapedStr) return "";
  return String(escapedStr)
    .split(/\r?\n/)
    .map(line => formatInlineEscapedText(line, false))
    .join("\n");
}
window.linkifyEscapedHtml = linkifyEscapedHtml;

function renderFormattedPostContent(escapedStr) {
  if (!escapedStr) return "";
  const cleaned = String(escapedStr).replace(/^📅\s*Event Date:[^\n]*\n+/i, "");
  const lines = cleaned.split(/\r?\n/);
  const blocks = [];
  let currentType = null;
  let currentItems = [];

  const flushBlock = () => {
    if (!currentType || currentItems.length === 0) {
      currentType = null;
      currentItems = [];
      return;
    }
    if (currentType === "ul") {
      blocks.push(`<ul class="list-disc pl-6 space-y-1">${currentItems.map(li => `<li>${li}</li>`).join("")}</ul>`);
    } else if (currentType === "ol") {
      blocks.push(`<ol class="list-decimal pl-6 space-y-1">${currentItems.map(li => `<li>${li}</li>`).join("")}</ol>`);
    } else if (currentType === "blockquote") {
      blocks.push(`<blockquote class="border-l-4 border-indigo-300 bg-indigo-50/40 pl-3.5 py-1.5 pr-3 rounded-r-xl italic text-slate-700">${currentItems.join("<br>")}</blockquote>`);
    } else if (currentType === "p") {
      blocks.push(`<p>${currentItems.join("<br>")}</p>`);
    }
    currentType = null;
    currentItems = [];
  };

  for (const rawLine of lines) {
    if (rawLine.trim() === "") {
      flushBlock();
      continue;
    }
    const headingMatch = rawLine.match(/^#{1,3}\s+(.+)$/);
    if (headingMatch) {
      flushBlock();
      blocks.push(`<h4 class="font-extrabold text-slate-900 text-lg sm:text-xl pt-1">${formatInlineEscapedText(headingMatch[1], true)}</h4>`);
      continue;
    }
    const bulletMatch = rawLine.match(/^\s*(?:[-*•])\s+(.+)$/);
    if (bulletMatch) {
      if (currentType !== "ul") flushBlock();
      currentType = "ul";
      currentItems.push(formatInlineEscapedText(bulletMatch[1], true));
      continue;
    }
    const numMatch = rawLine.match(/^\s*\d+\.\s+(.+)$/);
    if (numMatch) {
      if (currentType !== "ol") flushBlock();
      currentType = "ol";
      currentItems.push(formatInlineEscapedText(numMatch[1], true));
      continue;
    }
    const quoteMatch = rawLine.match(/^\s*&gt;\s?(.*)$/);
    if (quoteMatch) {
      if (currentType !== "blockquote") flushBlock();
      currentType = "blockquote";
      currentItems.push(formatInlineEscapedText(quoteMatch[1], true));
      continue;
    }
    if (currentType !== "p") flushBlock();
    currentType = "p";
    currentItems.push(formatInlineEscapedText(rawLine, true));
  }
  flushBlock();
  return blocks.join("");
}
window.renderFormattedPostContent = renderFormattedPostContent;

function stripFormattingSyntax(rawText) {
  if (!rawText) return "";
  return String(rawText)
    .replace(/\[([^\[\]\n]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g, "$1 ($2)")
    .replace(/\*\*([^*\n]+?)\*\*/g, "$1")
    .replace(/__([^_\n]+?)__/g, "$1")
    .replace(/\*([^*\n]+?)\*/g, "$1")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "");
}

/* Consistent Lucide-style 1.75px stroke SVG line-icon set (emoji reserved for reaction buttons only) */
const GD_ICON_PATHS = {
  star: '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>',
  pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  calendar: '<rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
  message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
  contact: '<rect width="18" height="18" x="3" y="4" rx="2"/><circle cx="12" cy="10" r="2"/><path d="M8 18c.8-2 2.2-3 4-3s3.2 1 4 3"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  paperclip: '<path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  circle: '<circle cx="12" cy="12" r="9"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  laptop: '<rect width="18" height="12" x="3" y="4" rx="2"/><line x1="2" x2="22" y1="20" y2="20"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" x2="9.01" y1="9" y2="9"/><line x1="15" x2="15.01" y1="9" y2="9"/>'
};

function gdIcon(name, cls = "w-4 h-4") {
  const inner = GD_ICON_PATHS[name] || GD_ICON_PATHS.circle;
  return `<svg class="gd-icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}
window.gdIcon = gdIcon;

/* Warm-paper editorial monogram avatars when a member hasn't uploaded a real photo yet */
function computeAvatarInitials(name) {
  const raw = String(name || "").trim().replace(/^@/, "");
  if (!raw) return "M";
  const parts = raw.split(/[\s._-]+/).filter(Boolean);
  const meaningful = parts.filter(p => !/^(dr|mr|mrs|ms|prof)$/i.test(p));
  const useParts = meaningful.length > 0 ? meaningful : parts;
  if (useParts.length >= 2) {
    return (useParts[0][0] + useParts[1][0]).toUpperCase();
  }
  return useParts[0].slice(0, 2).toUpperCase();
}
window.computeAvatarInitials = computeAvatarInitials;

function isDefaultSilhouetteAvatar(url) {
  const s = String(url || "").trim();
  if (!s) return true;
  return /^\/?assets\/avatars\/avatar-\d+\.svg$/i.test(s);
}
window.isDefaultSilhouetteAvatar = isDefaultSilhouetteAvatar;

function renderMemberAvatar(avatarUrl, name, sizeClass = "w-10 h-10 text-sm") {
  const displayName = String(name || "Member").trim() || "Member";
  const safeName = escapeHtml(displayName);
  const tones = [
    "bg-[#edf5f3] text-teal-900 border border-teal-800/20",
    "bg-[#f7efe2] text-amber-950 border border-amber-800/20",
    "bg-[#efece5] text-stone-900 border border-stone-400/35",
    "bg-[#e8f0ed] text-[#114842] border border-teal-900/20"
  ];
  let hash = 0;
  for (let i = 0; i < displayName.length; i++) {
    hash = ((hash << 5) - hash + displayName.charCodeAt(i)) | 0;
  }
  const toneClass = tones[Math.abs(hash) % tones.length];
  const initials = escapeHtml(computeAvatarInitials(displayName));

  if (isDefaultSilhouetteAvatar(avatarUrl)) {
    return `<span role="img" aria-label="${safeName}" class="gd-avatar-initials ${sizeClass} ${toneClass}">${initials}</span>`;
  }
  const safeUrl = escapeHtml(sanitizeSafeHttpUrl(avatarUrl, ""));
  if (!safeUrl) {
    return `<span role="img" aria-label="${safeName}" class="gd-avatar-initials ${sizeClass} ${toneClass}">${initials}</span>`;
  }
  return `<img src="${safeUrl}" alt="${safeName}" class="${sizeClass} rounded-full object-cover border border-stone-200 shrink-0">`;
}
window.renderMemberAvatar = renderMemberAvatar;

function parseEditorialEventDate(rawDate) {
  const s = String(rawDate || "").trim();
  if (!s) return null;
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const monthsTitle = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const mIdx = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    if (mIdx >= 0 && mIdx < 12 && day >= 1 && day <= 31) {
      const localDt = new Date(y, mIdx, day);
      const wd = weekdays[localDt.getDay()];
      return {
        month: months[mIdx],
        day: String(day),
        year: String(y),
        label: `${wd}, ${monthsTitle[mIdx]} ${day}, ${y}`
      };
    }
  }
  const dt = new Date(s);
  if (!isNaN(dt.getTime())) {
    return {
      month: months[dt.getMonth()],
      day: String(dt.getDate()),
      year: String(dt.getFullYear()),
      label: `${weekdays[dt.getDay()]}, ${monthsTitle[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`
    };
  }
  return null;
}
window.parseEditorialEventDate = parseEditorialEventDate;

function toggleReactionPicker(itemId, event) {
  if (event) event.stopPropagation();
  const numId = Number(itemId);
  const picker = document.getElementById(`reaction-picker-${numId}`);
  const trigger = document.getElementById(`btn-react-picker-${numId}`);
  if (!picker) return;
  const willOpen = picker.classList.contains("hidden");
  document.querySelectorAll(".gd-reaction-picker").forEach(el => {
    if (el !== picker) el.classList.add("hidden");
  });
  document.querySelectorAll(".gd-reaction-trigger").forEach(btn => {
    if (btn !== trigger) btn.setAttribute("aria-expanded", "false");
  });
  picker.classList.toggle("hidden", !willOpen);
  if (trigger) trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
}
window.toggleReactionPicker = toggleReactionPicker;

document.addEventListener("click", (e) => {
  if (e.target && e.target.closest && e.target.closest(".gd-reaction-wrap")) return;
  document.querySelectorAll(".gd-reaction-picker").forEach(el => el.classList.add("hidden"));
  document.querySelectorAll(".gd-reaction-trigger").forEach(btn => btn.setAttribute("aria-expanded", "false"));
});

function renderEditorialEmptyState(title, subtitle, ctaHtml = "") {
  return `
    <div class="bg-white px-6 py-10 sm:py-12 rounded-xl border border-stone-200 text-center space-y-3 col-span-full">
      <div class="flex justify-center" aria-hidden="true">
        <svg class="w-24 h-20" viewBox="0 0 120 92" fill="none">
          <rect x="22" y="16" width="76" height="58" rx="8" fill="#faf8f4" stroke="#d6d2c7" stroke-width="1.6"/>
          <path d="M36 33H84" stroke="#0f766e" stroke-width="1.75" stroke-linecap="round" opacity="0.75"/>
          <path d="M36 45H74" stroke="#d6d2c7" stroke-width="1.6" stroke-linecap="round"/>
          <path d="M36 56H62" stroke="#d6d2c7" stroke-width="1.6" stroke-linecap="round"/>
          <circle cx="88" cy="60" r="10" fill="#fdf8ef" stroke="#b45309" stroke-width="1.6"/>
          <path d="M88 56V64M84 60H92" stroke="#b45309" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      </div>
      <h3 class="text-xl font-semibold text-stone-900 font-heading">${title}</h3>
      <p class="text-sm text-stone-600 max-w-md mx-auto leading-relaxed">${subtitle}</p>
      ${ctaHtml ? `<div class="pt-1 flex flex-wrap justify-center gap-2.5">${ctaHtml}</div>` : ""}
    </div>
  `;
}
window.renderEditorialEmptyState = renderEditorialEmptyState;

const API_BASE = "/api";
let currentUser = null;
// Purge any legacy bearer token left in localStorage before HttpOnly cookie migration
try { localStorage.removeItem("gd_token"); } catch (_) {}
window._attachmentCache = window._attachmentCache || {};

// First-party privacy-safe analytics state (declared before initApp to avoid TDZ)
let analyticsSelectedDays = 7;
let analyticsRecentFilter = "all";
let analyticsLatestPayload = null;
let lastRecordedPageViewRoute = "";
let lastRecordedPageViewTs = 0;

// Direct messages & blocking state (declared before initApp to avoid TDZ)
let dmThreadsCache = [];
let dmInboxTab = "all";
let activeDmThreadId = null;
let activeDmThreadMeta = null;
let activeDmLastMsgId = 0;
let dmPollTimer = null;
let dmMemberDirectoryCache = [];
let volunteerProfileReturnRoute = "/volunteer-details";

// Discussion thread & long post expansion state persistence
const expandedThreads = new Set();
const expandedLongPosts = new Set();
const LONG_POST_CHAR_THRESHOLD = 185;
const LONG_POST_LINE_THRESHOLD = 3;

// Synchronized startup sequence promise
let sessionPromise = null;

// Feed filters state
let currentTheme = "";
let currentFormatFilter = "";
let currentCategoryFilter = "";
let currentGroupFilter = "";
let currentSortMode = "smart";
let currentSearch = "";
let currentTypeFilter = "";
let currentMyKudosMode = "";
let currentMyPostsMode = "";
let currentFilterUserId = null;

// Feed pagination state
let feedLimit = 4;
let feedOffset = 0;
let feedHasMore = false;
let isLoadingMoreFeed = false;
let displayedFeedLimit = 4;

// Landing preview pagination state
let landingPreviewLimit = 4;
let landingPreviewOffset = 0;
let landingPreviewHasMore = false;
let isLoadingMoreLandingPreview = false;

let landingGroupFilter = "";
let landingTypeFilter = "";
let landingThemeFilter = "";
let landingFormatFilter = "";
let landingCategoryFilter = "";
let landingSearchFilter = "";
let allGroupsCache = [];

// Wizard temporary draft storage
let draftPost = null;
let draftCurateResources = null;

// Active Group Detail State
let activeGroupId = null;
let activeGroupData = null;

// Active Profile User State
let activeProfileData = null;
let currentProfileTab = "posts";

// Autocomplete Users Cache
let allUsersCache = [];

// Real-Time In-App Notifications State (declared before startup to prevent TDZ errors)
let notificationsPollTimer = null;
let lastSeenNotifId = 0;

// Conversational Chat Search State (declared before startup to prevent TDZ errors)
let feedSearchMode = "filters";
let landingSearchMode = "filters";
let feedChatHistory = [];
let landingChatHistory = [];
let chatFilterActive = { feed: false, landing: false };
let isChatSubmitting = { feed: false, landing: false };
let feedSearchDebounceTimer = null;
let landingSearchDebounceTimer = null;

// Email Workflows & Outbox Preview State (declared before startup to prevent TDZ errors)
let pendingPasswordResetToken = "";
let currentOutboxMode = "logs";
let emailTemplatesCache = [];
let adminTestEmailPanelOpen = false;
let lastEmailTransportStatus = null;
window._outboxHtmlCache = {};

// Full-Page Post Composer, Give Kudos & Sign-Up State (declared before startup to prevent TDZ errors)
let postComposerReturnHash = "#/feed";
let postComposerOriginGroupId = null;
let kudosComposerReturnHash = "#/feed";

// Community Volunteer Directory State (declared before startup to prevent TDZ errors)
let volunteerDirectoryCache = [];
let volunteerCategoriesCache = [
  "Tutoring & Mentoring",
  "Mental Health & Peer Support",
  "Career & Resume Coaching",
  "Event & Cleanup Crew",
  "Food & Supply Delivery",
  "Senior Companion & Tech Help",
  "Home & Yard Assistance",
  "Translation & Navigation",
  "Legal / Financial Guidance",
  "Other"
];

function setPageTitle(pageTitle) {
  const base = "GoodDeeds.space";
  if (pageTitle && String(pageTitle).trim()) {
    document.title = `${String(pageTitle).trim()} — ${base}`;
  } else {
    document.title = `${base} — Where Kindness Connects People to the Support They Deserve`;
  }
}
window.setPageTitle = setPageTitle;

function formatRelativeTimestamp(rawTs) {
  if (!rawTs) return "";
  const raw = String(rawTs).trim();
  if (!raw) return "";
  let parsed = null;
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    parsed = new Date(raw.replace(" ", "T") + "Z");
  } else {
    parsed = new Date(raw);
  }
  if (!parsed || isNaN(parsed.getTime())) return raw;

  const now = new Date();
  const diffSec = Math.floor((now.getTime() - parsed.getTime()) / 1000);
  if (diffSec >= 0 && diffSec < 60) return "Just now";
  if (diffSec >= 60 && diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec >= 3600 && diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec >= 86400 && diffSec < 7 * 86400) {
    const days = Math.floor(diffSec / 86400);
    return days === 1 ? "Yesterday" : `${days} days ago`;
  }
  const sameYear = parsed.getFullYear() === now.getFullYear();
  try {
    return parsed.toLocaleDateString(undefined, sameYear
      ? { month: "short", day: "numeric" }
      : { month: "short", day: "numeric", year: "numeric" });
  } catch (_) {
    return raw.slice(0, 10);
  }
}
window.formatRelativeTimestamp = formatRelativeTimestamp;

function renderFormattedTimeTag(rawTs) {
  const label = formatRelativeTimestamp(rawTs);
  if (!label) return "";
  let tooltip = String(rawTs || "");
  try {
    const d = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(tooltip)
      ? new Date(tooltip.replace(" ", "T") + "Z")
      : new Date(tooltip);
    if (!isNaN(d.getTime())) {
      tooltip = d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
    }
  } catch (_) {}
  return `<time datetime="${escapeHtml(String(rawTs || ""))}" title="${escapeHtml(tooltip)}">${escapeHtml(label)}</time>`;
}
window.renderFormattedTimeTag = renderFormattedTimeTag;

const _headerDropdownCloseTimers = new WeakMap();

function _setHeaderDropdownOpen(groupEl, isOpen) {
  if (!groupEl) return;
  const existingTimer = _headerDropdownCloseTimers.get(groupEl);
  if (existingTimer) {
    clearTimeout(existingTimer);
    _headerDropdownCloseTimers.delete(groupEl);
  }
  const panel = groupEl.querySelector(".nav-dropdown-panel");
  const btn = groupEl.querySelector("button[aria-haspopup='true']");
  groupEl.classList.toggle("nav-dropdown-open", isOpen);
  if (panel) {
    if (isOpen) {
      panel.style.display = "";
      panel.classList.remove("hidden");
    } else {
      panel.classList.add("hidden");
      panel.style.display = "";
    }
  }
  if (btn) btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
}

function initHeaderDropdownHoverIntent() {
  const groups = Array.from(document.querySelectorAll(".nav-dropdown-group"));
  groups.forEach(groupEl => {
    groupEl.addEventListener("mouseenter", () => {
      const t = _headerDropdownCloseTimers.get(groupEl);
      if (t) {
        clearTimeout(t);
        _headerDropdownCloseTimers.delete(groupEl);
      }
      groups.forEach(other => {
        if (other !== groupEl) _setHeaderDropdownOpen(other, false);
      });
      _setHeaderDropdownOpen(groupEl, true);
    });
    groupEl.addEventListener("mouseleave", () => {
      const existing = _headerDropdownCloseTimers.get(groupEl);
      if (existing) clearTimeout(existing);
      const timer = setTimeout(() => {
        _headerDropdownCloseTimers.delete(groupEl);
        if (!groupEl.matches(":hover")) {
          _setHeaderDropdownOpen(groupEl, false);
        }
      }, 180);
      _headerDropdownCloseTimers.set(groupEl, timer);
    });
  });

  [["kudos-hub-container", "kudos-menu-btn"], ["posts-hub-container", "posts-menu-btn"]].forEach(([cId, bId]) => {
    const cEl = document.getElementById(cId);
    const bEl = document.getElementById(bId);
    if (cEl && bEl) {
      bEl.addEventListener("click", (e) => {
        e.stopPropagation();
        const willOpen = !cEl.classList.contains("nav-dropdown-open");
        groups.forEach(other => {
          if (other !== cEl) _setHeaderDropdownOpen(other, false);
        });
        _setHeaderDropdownOpen(cEl, willOpen);
      });
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeAllHeaderDropdowns();
  });
}

function closeAllHeaderDropdowns() {
  document.querySelectorAll(".nav-dropdown-group").forEach(groupEl => {
    const t = _headerDropdownCloseTimers.get(groupEl);
    if (t) {
      clearTimeout(t);
      _headerDropdownCloseTimers.delete(groupEl);
    }
    groupEl.classList.remove("nav-dropdown-open");
    const panel = groupEl.querySelector(".nav-dropdown-panel");
    const btn = groupEl.querySelector("button[aria-haspopup='true']");
    if (panel) {
      panel.classList.add("hidden");
      panel.style.display = "none";
      setTimeout(() => {
        if (!groupEl.classList.contains("nav-dropdown-open")) panel.style.display = "";
      }, 220);
    }
    if (btn) btn.setAttribute("aria-expanded", "false");
  });
  closeProfileDropdown();
  closeMobileMenu();
}
window.closeAllHeaderDropdowns = closeAllHeaderDropdowns;
let myVolunteerProfileCache = null;
let volunteerActiveCategory = "All";
let volunteerActiveMode = "all";
let volunteerSearchDebounceTimer = null;
let kudosComposerOriginGroupId = null;
let pendingKudosRecipient = null;
let signupReturnHash = "#/";
let signupInviteGroupId = null;
let pendingAfterAuthRoute = null;
let pendingGroupTab = null;
let _kudosSavedLinkSelection = { start: 0, end: 0 };
let chatMentionMatches = [];
let chatMentionActiveIndex = 0;

// Service Hours Logging & Verification State (declared before startup to prevent TDZ errors)
let serviceHoursCache = [];
let serviceHoursMeta = {};
let serviceHoursStatusFilter = "all";
let activeGroupServiceHours = [];
let pendingReviewServiceHour = null;

/* ================= INITIALIZATION & ROUTING ================= */

async function initApp() {
  setupEventListeners();
  if (!sessionPromise) {
    sessionPromise = checkSession().catch(err => {
      console.error("Session init error:", err);
    });
  }
  try {
    await sessionPromise;
  } catch (err) {
    console.error("Session init error:", err);
  }
  try {
    loadQuickNavGroups();
  } catch (err) {
    console.error("QuickNav init error:", err);
  }
  try {
    loadPlatformStats();
  } catch (err) {
    console.error("Platform stats init error:", err);
  }
  await handleRoute();
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", initApp);
} else {
  Promise.resolve().then(initApp);
}

window.addEventListener("hashchange", async () => {
  await handleRoute();
});

function setupEventListeners() {
  const feedSearch = document.getElementById("feed-search-input");
  const feedSearchClearBtn = document.getElementById("feed-search-clear-btn");

  function updateSearchClearBtn() {
    if (!feedSearch || !feedSearchClearBtn) return;
    if (feedSearch.value.trim().length > 0) {
      feedSearchClearBtn.classList.remove("hidden");
    } else {
      feedSearchClearBtn.classList.add("hidden");
    }
  }

  if (feedSearch) {
    feedSearch.addEventListener("input", (e) => {
      updateSearchClearBtn();
      clearTimeout(feedSearchDebounceTimer);
      feedSearchDebounceTimer = setTimeout(() => {
        currentSearch = e.target.value.trim();
        if (!currentSearch || !currentSearch.toLowerCase().includes("author:")) {
          currentFilterUserId = null;
          currentMyPostsMode = "";
          currentMyKudosMode = "";
        }
        loadFeed();
      }, 300);
    });
    feedSearch.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        triggerFeedSearchNow();
      }
    });
  }

  const landingSearch = document.getElementById("landing-search-input");
  const landingSearchClearBtn = document.getElementById("landing-search-clear-btn");

  function updateLandingSearchClearBtn() {
    if (!landingSearch || !landingSearchClearBtn) return;
    if (landingSearch.value.trim().length > 0) {
      landingSearchClearBtn.classList.remove("hidden");
    } else {
      landingSearchClearBtn.classList.add("hidden");
    }
  }

  if (landingSearch) {
    landingSearch.addEventListener("input", (e) => {
      updateLandingSearchClearBtn();
      clearTimeout(landingSearchDebounceTimer);
      landingSearchDebounceTimer = setTimeout(() => {
        landingSearchFilter = e.target.value.trim();
        loadLandingPreview();
      }, 300);
    });
    landingSearch.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        triggerLandingSearchNow();
      }
    });
  }

  let gSearchTimeout;
  const grpSearch = document.getElementById("group-search-input");
  if (grpSearch) {
    grpSearch.addEventListener("input", (e) => {
      clearTimeout(gSearchTimeout);
      gSearchTimeout = setTimeout(() => {
        loadGroups(e.target.value.trim());
      }, 300);
    });
  }

  // Close header dropdowns when clicking outside
  document.addEventListener("click", (e) => {
    document.querySelectorAll(".nav-dropdown-group").forEach(groupEl => {
      if (!groupEl.contains(e.target)) {
        _setHeaderDropdownOpen(groupEl, false);
      }
    });
  });

  initHeaderDropdownHoverIntent();

  const quickBtn = document.getElementById("spaces-menu-btn") || document.querySelector("#quick-nav-container button");
  if (quickBtn) {
    quickBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const quickGroup = document.getElementById("quick-nav-container");
      const willOpen = quickGroup ? !quickGroup.classList.contains("nav-dropdown-open") : false;
      document.querySelectorAll(".nav-dropdown-group").forEach(other => {
        if (other !== quickGroup) _setHeaderDropdownOpen(other, false);
      });
      _setHeaderDropdownOpen(quickGroup, willOpen);
    });
  }

  const profileMenuBtn = document.getElementById("profile-menu-btn");
  if (profileMenuBtn) {
    profileMenuBtn.addEventListener("click", (e) => {
      toggleProfileDropdown(e);
    });
  }

  // Passkey Event Listeners
  const regBtn = document.getElementById("btn-register-passkey");
  if (regBtn) {
    regBtn.addEventListener("click", registerPasskey);
  }

  document.querySelectorAll(".btn-passkey-login").forEach(btn => {
    btn.addEventListener("click", loginWithPasskey);
  });

  initPostRichEditor();
  initKudosRichEditor();
}

let demoLoginEnabled = false;
let demoLoginStatusChecked = false;
let turnstileSiteKey = "";
let turnstileConfigLoaded = false;
let turnstileScriptPromise = null;
const turnstileWidgetIds = {};
const turnstileTokens = {};

async function loadTurnstileConfig() {
  if (turnstileConfigLoaded) return turnstileSiteKey;
  try {
    const res = await apiFetch("/auth/captcha_config");
    if (res && res.success) {
      turnstileSiteKey = (res.enabled && res.site_key) ? String(res.site_key).trim() : "";
      turnstileConfigLoaded = true;
    }
  } catch (_) {}
  return turnstileSiteKey;
}

function ensureTurnstileScript() {
  if (typeof window !== "undefined" && window.turnstile && typeof window.turnstile.render === "function") {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileScriptPromise) return turnstileScriptPromise;
  turnstileScriptPromise = new Promise((resolve) => {
    const existing = document.getElementById("cf-turnstile-script");
    if (existing) {
      existing.addEventListener("load", () => resolve(window.turnstile || null), { once: true });
      existing.addEventListener("error", () => resolve(null), { once: true });
      return;
    }
    const s = document.createElement("script");
    s.id = "cf-turnstile-script";
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.defer = true;
    s.onload = () => resolve(window.turnstile || null);
    s.onerror = () => {
      turnstileScriptPromise = null;
      resolve(null);
    };
    document.head.appendChild(s);
  });
  return turnstileScriptPromise;
}

async function mountTurnstileWidget(slotKey, containerId, wrapId, actionName) {
  const wrapEl = document.getElementById(wrapId);
  const containerEl = document.getElementById(containerId);
  if (!wrapEl || !containerEl) return;
  const siteKey = await loadTurnstileConfig();
  if (!siteKey) {
    wrapEl.classList.add("hidden");
    return;
  }
  wrapEl.classList.remove("hidden");
  const api = await ensureTurnstileScript();
  if (!api || typeof api.render !== "function") return;
  if (turnstileWidgetIds[slotKey] !== undefined) {
    try {
      turnstileTokens[slotKey] = "";
      api.reset(turnstileWidgetIds[slotKey]);
      return;
    } catch (_) {
      delete turnstileWidgetIds[slotKey];
    }
  }
  containerEl.innerHTML = "";
  turnstileTokens[slotKey] = "";
  turnstileWidgetIds[slotKey] = api.render(containerEl, {
    sitekey: siteKey,
    action: actionName || slotKey,
    theme: "light",
    callback: (token) => { turnstileTokens[slotKey] = String(token || ""); },
    "expired-callback": () => { turnstileTokens[slotKey] = ""; },
    "error-callback": () => { turnstileTokens[slotKey] = ""; }
  });
}

function getTurnstileToken(slotKey) {
  if (turnstileTokens[slotKey]) return turnstileTokens[slotKey];
  if (typeof window !== "undefined" && window.turnstile && turnstileWidgetIds[slotKey] !== undefined) {
    try {
      return String(window.turnstile.getResponse(turnstileWidgetIds[slotKey]) || "");
    } catch (_) {}
  }
  return "";
}

function resetTurnstileWidget(slotKey) {
  turnstileTokens[slotKey] = "";
  if (typeof window !== "undefined" && window.turnstile && turnstileWidgetIds[slotKey] !== undefined) {
    try {
      window.turnstile.reset(turnstileWidgetIds[slotKey]);
    } catch (_) {}
  }
}
window.mountTurnstileWidget = mountTurnstileWidget;
window.resetTurnstileWidget = resetTurnstileWidget;

function isLocalDevHostname() {
  const loc = (typeof window !== "undefined" && window.location) || {};
  const h = String(loc.hostname || "").toLowerCase();
  if (!h || h === "gooddeeds.space" || h.endsWith(".gooddeeds.space") || h.endsWith(".onrender.com")) {
    return false;
  }
  return true;
}

function syncDemoLoginBanner() {
  const banner = document.getElementById("demo-login-banner");
  if (!banner) return;
  const shouldShow = Boolean(demoLoginEnabled && isLocalDevHostname());
  banner.hidden = !shouldShow;
  banner.classList.toggle("hidden", !shouldShow);
}
window.isLocalDevHostname = isLocalDevHostname;
window.syncDemoLoginBanner = syncDemoLoginBanner;

async function handleRoute() {
  if (sessionPromise) {
    try { await sessionPromise; } catch (_) {}
  }
  const rawPathname = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
  if ((!window.location.hash || window.location.hash === "#" || window.location.hash === "#/") &&
      (rawPathname === "/signup" || rawPathname === "/join" || rawPathname === "/register" || rawPathname === "/guidelines" ||
       rawPathname === "/give-kudos" || rawPathname === "/send-kudos" || rawPathname === "/volunteers" ||
       rawPathname === "/messages" || rawPathname.startsWith("/messages/") ||
       rawPathname === "/analytics" || rawPathname === "/service-hours" || rawPathname === "/volunteer-details" ||
       rawPathname === "/volunteer-listing" || rawPathname === "/volunteer-profile" ||
       rawPathname === "/edit-profile" || rawPathname === "/settings" || rawPathname.startsWith("/verify-hours/"))) {
    const routeBase = rawPathname === "/guidelines"
      ? "/guidelines"
      : rawPathname === "/volunteers"
      ? "/volunteers"
      : (rawPathname === "/messages" || rawPathname.startsWith("/messages/")
          ? rawPathname
          : (rawPathname === "/analytics"
              ? "/analytics"
              : ((rawPathname === "/service-hours" || rawPathname === "/volunteer-details" || rawPathname === "/volunteer-listing" || rawPathname === "/volunteer-profile" || rawPathname === "/edit-profile" || rawPathname === "/settings")
                  ? rawPathname
                  : (rawPathname.startsWith("/verify-hours/")
                      ? rawPathname
                      : ((rawPathname === "/give-kudos" || rawPathname === "/send-kudos") ? "/give-kudos" : "/signup")))));
    const searchQs = (window.location.search || "").replace(/^\?/, "");
    const normalizedHash = searchQs ? `#${routeBase}?${searchQs}` : `#${routeBase}`;
    try {
      window.history.replaceState(null, "", "/" + normalizedHash);
    } catch (_) {
      window.location.hash = normalizedHash;
    }
  }
  const hash = window.location.hash || "#/";
  const rawRoute = hash.replace(/^#/, "");
  const qIdx = rawRoute.indexOf("?");
  const path = qIdx === -1 ? rawRoute : rawRoute.slice(0, qIdx);
  const hashParams = new URLSearchParams(qIdx === -1 ? "" : rawRoute.slice(qIdx + 1));

  // Shareable link (also used in moderation emails): load home/feed behind the guidelines dialog.
  if (path === "/guidelines") {
    try { window.history.replaceState(null, "", "/#/"); } catch (_) { window.location.hash = "#/"; }
    await handleRoute();
    openModal("modal-guidelines");
    return;
  }
  if (path === "/privacy" || path === "/terms" || path === "/tos") {
    const legalModal = path === "/privacy" ? "modal-privacy" : "modal-tos";
    try { window.history.replaceState(null, "", "/#/"); } catch (_) { window.location.hash = "#/"; }
    await handleRoute();
    openModal(legalModal);
    return;
  }

  closeAllHeaderDropdowns();
  hideAllViews();

  if (path === "" || path === "/") {
    if (currentUser) {
      if (window.location.hash !== "#/feed") {
        window.location.hash = "#/feed";
        return;
      }
      recordSitePageView("/feed");
      setPageTitle("Community Feed");
      showView("view-feed");
      loadFeed();
      populateGroupFilterDropdown();
      return;
    }
    recordSitePageView("/");
    setPageTitle("");
    showView("view-landing");
    loadLandingPreview();
    populateGroupFilterDropdown();
    loadPlatformStats();
  } else {
    recordSitePageView(path || "/");
    if (path === "/feed") {
      setPageTitle("Community Feed");
      showView("view-feed");
      loadFeed();
      populateGroupFilterDropdown();
    } else if (path.startsWith("/kudos/") || path.startsWith("/post/") || path.startsWith("/posts/")) {
      setPageTitle(path.startsWith("/kudos/") ? "Community Kudos" : "Community Post");
      showView("view-single-item");
      const id = path.split("/")[2];
      loadSingleItemView(id);
    } else if (path === "/groups") {
      setPageTitle("Community Spaces");
      showView("view-groups");
      loadGroups();
    } else if (path === "/volunteers") {
      setPageTitle("Community Volunteers");
      showView("view-volunteers");
      loadVolunteersDirectory();
    } else if (path === "/messages" || path.startsWith("/messages/")) {
      if (!currentUser) {
        pendingAfterAuthRoute = rawRoute || "/messages";
        showToast("Please log in to view your private messages.");
        showView("view-landing");
        loadLandingPreview();
        populateGroupFilterDropdown();
        loadPlatformStats();
        openModal("modal-login");
        return;
      }
      setPageTitle("Direct Messages");
      showView("view-messages");
      const seg = path.startsWith("/messages/") ? path.split("/")[2] : "";
      const targetTid = (seg && /^\d+$/.test(seg)) ? Number(seg) : null;
      const toUid = hashParams.get("to");
      loadDmInbox(targetTid, toUid && /^\d+$/.test(toUid) ? Number(toUid) : null);
    } else if (path === "/service-hours" || path === "/volunteer-details") {
      if (!currentUser) {
        pendingAfterAuthRoute = path;
        showToast("Please log in to view your volunteer details and service hours.");
        showView("view-landing");
        loadLandingPreview();
        populateGroupFilterDropdown();
        loadPlatformStats();
        openModal("modal-login");
        return;
      }
      setPageTitle("My Volunteer Details");
      showView("view-service-hours");
      loadMyVolunteerListingCard();
      loadMyServiceHours();
    } else if (path === "/volunteer-listing" || path === "/volunteer-profile") {
      if (!currentUser) {
        pendingAfterAuthRoute = "/volunteer-listing";
        showToast("Please log in or sign up to list yourself as a volunteer.");
        showView("view-landing");
        loadLandingPreview();
        populateGroupFilterDropdown();
        loadPlatformStats();
        openModal("modal-login");
        return;
      }
      setPageTitle("My Volunteer Listing");
      showView("view-volunteer-profile");
      populateVolunteerProfilePage();
    } else if (path === "/edit-profile" || path === "/settings") {
      if (!currentUser) {
        pendingAfterAuthRoute = "/edit-profile";
        showToast("Please log in to update your profile settings.");
        showView("view-landing");
        loadLandingPreview();
        populateGroupFilterDropdown();
        loadPlatformStats();
        openModal("modal-login");
        return;
      }
      setPageTitle("Update Profile");
      showView("view-edit-profile");
      populateEditProfileModal();
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (path.startsWith("/verify-hours/")) {
      const verifyTok = path.slice("/verify-hours/".length).trim();
      setPageTitle("Verified Service Hours Transcript");
      showView("view-verify-hours");
      loadPublicVerifyHours(verifyTok);
    } else if (path.startsWith("/group/")) {
      setPageTitle("Community Space");
      showView("view-group-detail");
      activeGroupId = path.split("/")[2];
      const reqGroupTab = (hashParams.get("tab") || "").trim().toLowerCase();
      if (reqGroupTab && ["chat", "kudos", "posts", "events", "roster", "resources", "hours"].includes(reqGroupTab)) {
        pendingGroupTab = reqGroupTab;
      }
      window.isCalendarCollapsed = true;
      if (typeof updateCalendarCollapseUI === "function") updateCalendarCollapseUI();
      loadGroupDetail(activeGroupId);
    } else if (path === "/profile") {
      if (!currentUser) {
        showToast("Please log in to view your profile.");
        navigateTo("/");
        openModal("modal-login");
        return;
      }
      setPageTitle("My Profile");
      showView("view-profile");
      loadUserProfile(currentUser.id);
    } else if (path.startsWith("/user/")) {
      setPageTitle("Member Profile");
      showView("view-profile");
      const targetId = path.split("/")[2];
      loadUserProfile(targetId);
    } else if (path === "/outbox") {
      setPageTitle("Email Outbox");
      showView("view-outbox");
      const reqTab = hashParams.get("tab");
      switchOutboxMode(reqTab === "templates" ? "templates" : currentOutboxMode);
    } else if (path === "/reset-password") {
      setPageTitle("Reset Password");
      pendingPasswordResetToken = (hashParams.get("token") || "").trim();
      if (currentUser) {
        showView("view-feed");
        loadFeed();
      } else {
        showView("view-landing");
        loadLandingPreview();
      }
      if (pendingPasswordResetToken) {
        openModal("modal-reset-password");
      } else {
        showToast("❌ Missing password reset token. Please request a fresh link.");
        openModal("modal-forgot-password");
      }
    } else if (path === "/verify-email") {
      setPageTitle("Verify Email");
      const vTok = (hashParams.get("token") || "").trim();
      await processEmailVerificationRoute(vTok);
    } else if (path === "/unsubscribe") {
      setPageTitle("Email Preferences");
      const uTok = (hashParams.get("token") || "").trim();
      const uCat = (hashParams.get("category") || "all").trim();
      await processUnsubscribeRoute(uTok, uCat);
    } else if (path === "/create-post") {
      if (!currentUser) {
        showToast("Please log in to share posts.");
        navigateTo("/");
        openModal("modal-login");
        return;
      }
      setPageTitle("Create New Post");
      const qGroupId = hashParams.get("group_id");
      postComposerOriginGroupId = (qGroupId && !isNaN(parseInt(qGroupId))) ? parseInt(qGroupId) : null;
      const qSubtype = (hashParams.get("subtype") || "").trim().toUpperCase();
      showView("view-create-post");
      populatePostModal(qSubtype || null, postComposerOriginGroupId);
    } else if (path === "/give-kudos" || path === "/send-kudos") {
      if (!currentUser) {
        pendingAfterAuthRoute = rawRoute || "/give-kudos";
        showToast("Please log in or sign up to give Kudos.");
        showView("view-landing");
        loadLandingPreview();
        populateGroupFilterDropdown();
        loadPlatformStats();
        openModal("modal-login");
        return;
      }
      setPageTitle("Give Public Kudos");
      const qGroupId = hashParams.get("group_id") || hashParams.get("space");
      kudosComposerOriginGroupId = (qGroupId && !isNaN(parseInt(qGroupId, 10))) ? parseInt(qGroupId, 10) : null;
      showView("view-give-kudos");
      await populateKudosModal(hashParams, kudosComposerOriginGroupId);
    } else if (path === "/signup" || path === "/join" || path === "/register") {
      const qGroupId = hashParams.get("group_id") || hashParams.get("space");
      const parsedGroupId = (qGroupId && !isNaN(parseInt(qGroupId, 10))) ? parseInt(qGroupId, 10) : null;
      signupInviteGroupId = parsedGroupId;
      if (currentUser) {
        if (parsedGroupId) {
          navigateTo(`/group/${parsedGroupId}?invite=yes`);
        } else {
          navigateTo("/feed");
        }
        return;
      }
      setPageTitle("Create Your Account");
      showView("view-signup");
      populateSignupPage(hashParams);
    } else if (path === "/moderation") {
      setPageTitle("Moderation Queue");
      showView("view-moderation");
      loadModerationQueue();
    } else if (path === "/analytics") {
      if (!currentUser || currentUser.is_site_admin !== 1) {
        showToast("🔒 Site Admin access required for Community Analytics.");
        navigateTo(currentUser ? "/feed" : "/");
        return;
      }
      setPageTitle("Community Analytics");
      showView("view-analytics");
      loadAnalyticsDashboard();
    } else if (path === "/code" || path === "/source" || path === "/browse") {
      setPageTitle("Source Code Browser");
      showView("view-code");
      browseSourceFile("server.py");
    } else if (path === "/spotlight" || path === "/gamification" || path === "/halloffame") {
      // Hall of fame / spotlight view is hidden for now; redirect to feed
      window.location.hash = "#/feed";
    } else {
      setPageTitle("Page Not Found");
      showView("view-not-found");
      const hint = document.getElementById("not-found-route-hint");
      if (hint) {
        hint.textContent = `We couldn't find "${path}". Explore the community using one of the links below.`;
      }
    }
  }
}

function navigateTo(route) {
  const newHash = route.startsWith("#") ? route : `#${route}`;
  if (window.location.hash === newHash) {
    handleRoute();
  } else {
    window.location.hash = newHash;
  }
}

function hideAllViews() {
  stopDmPolling();
  const views = ["view-landing", "view-feed", "view-single-item", "view-groups", "view-group-detail", "view-profile", "view-edit-profile", "view-volunteers", "view-messages", "view-service-hours", "view-volunteer-profile", "view-verify-hours", "view-outbox", "view-moderation", "view-analytics", "view-code", "view-spotlight", "view-create-post", "view-signup", "view-give-kudos", "view-not-found"];
  views.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add("hidden");
  });
}

async function browseSourceFile(filename) {
  const viewerTitle = document.getElementById("code-viewer-title");
  const viewerPre = document.getElementById("code-viewer-pre");
  const viewerLines = document.getElementById("code-viewer-lines");
  if (viewerTitle) viewerTitle.textContent = `📄 ${filename}`;
  if (viewerPre) viewerPre.textContent = "Loading source code...";
  if (viewerLines) viewerLines.textContent = "";
  try {
    const data = await apiFetch(`/source?file=${encodeURIComponent(filename)}`);
    if (data && data.content) {
      viewerPre.textContent = data.content;
      const cnt = data.content.split("\n").length;
      if (viewerLines) viewerLines.textContent = `${cnt} lines | ${data.content.length} bytes`;
    } else {
      viewerPre.textContent = "// Error loading file content.";
    }
  } catch(e) {
    if (viewerPre) viewerPre.textContent = "// Could not fetch file from server.";
  }
}

function showView(viewId) {
  if (viewId !== "view-landing") {
    const landingFeed = document.getElementById("landing-preview-feed");
    if (landingFeed) landingFeed.innerHTML = "";
  }
  const el = document.getElementById(viewId);
  if (el) el.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function getAllDomElementsById(id) {
  if (!id) return [];
  const all = Array.from(document.querySelectorAll(`[id="${id}"]`));
  if (all.length > 0) return all;
  const single = document.getElementById(id);
  return single ? [single] : [];
}

function getActiveDomElementById(id) {
  const all = getAllDomElementsById(id);
  if (all.length === 0) return null;
  if (all.length === 1) return all[0];
  for (let i = all.length - 1; i >= 0; i--) {
    const el = all[i];
    const hiddenAncestor = el.parentElement ? el.parentElement.closest(".hidden") : null;
    if (!hiddenAncestor) return el;
  }
  return all[all.length - 1];
}
window.getAllDomElementsById = getAllDomElementsById;
window.getActiveDomElementById = getActiveDomElementById;

function openCreatePostPage(options = {}) {
  if (!currentUser) {
    showToast("Please log in to share posts.");
    openModal("modal-login");
    return;
  }
  const curHash = window.location.hash || "#/feed";
  if (!curHash.startsWith("#/create-post")) {
    postComposerReturnHash = curHash;
  }
  let groupId = options.groupId !== undefined ? options.groupId : null;
  if (!groupId && curHash.startsWith("#/group/")) {
    const parsed = parseInt(curHash.replace("#/group/", "").split("/")[0].split("?")[0]);
    if (!isNaN(parsed)) groupId = parsed;
  }
  const subtype = (options.subtype || window._pendingPostSubtype || "").trim().toUpperCase();
  window._pendingPostSubtype = null;
  const params = new URLSearchParams();
  if (groupId) params.set("group_id", String(groupId));
  if (subtype && subtype !== "GENERAL") params.set("subtype", subtype);
  const qs = params.toString();
  navigateTo(qs ? `/create-post?${qs}` : "/create-post");
}
window.openCreatePostPage = openCreatePostPage;

function cancelCreatePost() {
  const fallback = postComposerOriginGroupId ? `/group/${postComposerOriginGroupId}` : "/feed";
  const target = (postComposerReturnHash && !postComposerReturnHash.startsWith("#/create-post"))
    ? postComposerReturnHash
    : fallback;
  navigateTo(target);
}
window.cancelCreatePost = cancelCreatePost;

function openGiveKudosPage(options = {}) {
  const params = new URLSearchParams();
  const curHash = window.location.hash || "#/feed";
  let groupId = options.groupId !== undefined ? options.groupId : null;
  if (!groupId && curHash.startsWith("#/group/")) {
    const parsed = parseInt(curHash.replace("#/group/", "").split("/")[0].split("?")[0], 10);
    if (!isNaN(parsed)) groupId = parsed;
  }
  if (groupId) params.set("group_id", String(groupId));
  if (options.recipientId) params.set("recipient_id", String(options.recipientId));
  if (options.recipient) params.set("recipient", String(options.recipient).trim());
  const qs = params.toString();
  const targetRoute = qs ? `/give-kudos?${qs}` : "/give-kudos";

  if (!currentUser) {
    pendingAfterAuthRoute = targetRoute;
    showToast("Please log in to give Kudos.");
    openModal("modal-login");
    return;
  }
  pendingKudosRecipient = null;
  if (!curHash.startsWith("#/give-kudos") && !curHash.startsWith("#/send-kudos")) {
    kudosComposerReturnHash = curHash;
  }
  navigateTo(targetRoute);
}
window.openGiveKudosPage = openGiveKudosPage;

function cancelGiveKudos() {
  pendingKudosRecipient = null;
  const fallback = kudosComposerOriginGroupId ? `/group/${kudosComposerOriginGroupId}` : "/feed";
  const target = (kudosComposerReturnHash && !kudosComposerReturnHash.startsWith("#/give-kudos") && !kudosComposerReturnHash.startsWith("#/send-kudos"))
    ? kudosComposerReturnHash
    : fallback;
  navigateTo(target);
}
window.cancelGiveKudos = cancelGiveKudos;

async function copyGiveKudosShareUrl() {
  const params = new URLSearchParams();
  const currentSpaceId = getCurrentSpaceContextId();
  if (currentSpaceId) params.set("group_id", String(currentSpaceId));
  const recipIdEl = document.getElementById("kudos-recipient-id");
  const recipInpEl = document.getElementById("kudos-recipient-input");
  if (recipIdEl && recipIdEl.value) {
    params.set("recipient_id", String(recipIdEl.value));
    if (recipInpEl && recipInpEl.value.trim()) {
      params.set("recipient", recipInpEl.value.trim());
    }
  }
  const qs = params.toString();
  const shareUrl = qs ? `${window.location.origin}/give-kudos?${qs}` : `${window.location.origin}/give-kudos`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
    } else {
      const tmp = document.createElement("input");
      tmp.value = shareUrl;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      tmp.remove();
    }
    showToast(`🔗 Copied Give Kudos URL: ${shareUrl}`);
  } catch (_) {
    showToast(`🔗 Share Give Kudos URL: ${shareUrl}`);
  }
}
window.copyGiveKudosShareUrl = copyGiveKudosShareUrl;

function populateSignupPage(hashParams) {
  if (typeof resetSignupOtpStep === "function") resetSignupOtpStep();
  const params = hashParams || new URLSearchParams();
  const invitedEmail = (params.get("email") || "").trim();
  const invitedBy = (params.get("invited_by") || "").trim();
  const groupIdParam = (params.get("group_id") || params.get("space") || "").trim();

  const emailEl = document.getElementById("sup-email");
  if (emailEl && invitedEmail) {
    emailEl.value = invitedEmail;
  }

  const bannerEl = document.getElementById("signup-invite-banner");
  const bannerTxtEl = document.getElementById("signup-invite-banner-text");
  if (bannerEl && bannerTxtEl) {
    if (invitedBy || groupIdParam || invitedEmail) {
      let msg = "Welcome! Complete your account below to join GoodDeeds Community.";
      if (invitedBy && groupIdParam) {
        msg = `@${invitedBy} invited you to join a Community Space! Create your account below and you'll go straight to your Space.`;
      } else if (invitedBy) {
        msg = `@${invitedBy} invited you to join GoodDeeds Community! Complete your account below to jump right in.`;
      } else if (groupIdParam) {
        msg = "Create your account below and you'll be taken straight to your invited Space!";
      }
      bannerTxtEl.textContent = msg;
      bannerEl.classList.remove("hidden");
    } else {
      bannerEl.classList.add("hidden");
    }
  }
  adjustPasskeyButtonsSupport();
  mountTurnstileWidget("signup", "signup-turnstile-widget", "signup-turnstile-wrap", "signup");
}
window.populateSignupPage = populateSignupPage;

function openSignupPage(options = {}) {
  const loginDlg = document.getElementById("modal-login");
  if (loginDlg && loginDlg.open) loginDlg.close();
  if (currentUser) {
    navigateTo("/feed");
    return;
  }
  const curHash = window.location.hash || "#/";
  if (!curHash.startsWith("#/signup")) {
    signupReturnHash = curHash;
  }
  const params = new URLSearchParams();
  if (options.email) params.set("email", String(options.email).trim());
  let groupId = options.groupId !== undefined ? options.groupId : null;
  if (!groupId && curHash.startsWith("#/group/")) {
    const parsed = parseInt(curHash.replace("#/group/", "").split("/")[0].split("?")[0], 10);
    if (!isNaN(parsed)) groupId = parsed;
  }
  if (groupId) params.set("group_id", String(groupId));
  const qs = params.toString();
  navigateTo(qs ? `/signup?${qs}` : "/signup");
}
window.openSignupPage = openSignupPage;

function cancelSignupPage() {
  const target = (signupReturnHash && !signupReturnHash.startsWith("#/signup"))
    ? signupReturnHash
    : "/";
  navigateTo(target);
}
window.cancelSignupPage = cancelSignupPage;

async function copySignupShareUrl() {
  const shareUrl = `${window.location.origin}/signup`;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
    } else {
      const tmp = document.createElement("input");
      tmp.value = shareUrl;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      tmp.remove();
    }
    showToast(`🔗 Copied Sign-Up URL: ${shareUrl}`);
  } catch (_) {
    showToast(`🔗 Share Sign-Up URL: ${shareUrl}`);
  }
}
window.copySignupShareUrl = copySignupShareUrl;

function openModal(modalId) {
  if (modalId === "modal-signup") {
    openSignupPage();
    return;
  }
  if (modalId === "modal-kudos") {
    openGiveKudosPage();
    return;
  }
  if (modalId === "modal-post") {
    openCreatePostPage();
    return;
  }
  if (modalId === "modal-create-group" && !currentUser) {
    showToast("Please log in to create a group.");
    openModal("modal-login");
    return;
  }

  if (modalId === "modal-edit-profile") {
    openEditProfileModal();
    return;
  }

  const dlg = document.getElementById(modalId);
  if (dlg) {
    if (modalId === "modal-support") {
      const guestFields = document.getElementById("supp-guest-fields");
      const suppEmail = document.getElementById("supp-email");
      if (guestFields) guestFields.classList.toggle("hidden", Boolean(currentUser));
      if (suppEmail) suppEmail.required = !currentUser;
      if (!currentUser) {
        mountTurnstileWidget("support", "support-turnstile-widget", "support-turnstile-wrap", "support");
      }
    }
    if (modalId === "modal-forgot-password") {
      const loginEmailEl = document.getElementById("login-email");
      const forgotEmailEl = document.getElementById("forgot-pw-email");
      const sentBannerEl = document.getElementById("forgot-pw-sent-banner");
      if (sentBannerEl) sentBannerEl.classList.add("hidden");
      if (loginEmailEl && forgotEmailEl && loginEmailEl.value.includes("@") && !forgotEmailEl.value) {
        forgotEmailEl.value = loginEmailEl.value.trim();
      }
      mountTurnstileWidget("forgot_password", "forgot-pw-turnstile-widget", "forgot-pw-turnstile-wrap", "forgot_password");
    }
    if (modalId === "modal-login" || modalId === "modal-signup") {
      adjustPasskeyButtonsSupport();
    }
    if (modalId === "modal-login") {
      syncDemoLoginBanner();
      if (!demoLoginStatusChecked && isLocalDevHostname()) {
        loadPlatformStats();
      }
    }
    dlg.showModal();
  }
}

function closeModal(modalId) {
  if (modalId === "modal-post") {
    cancelCreatePost();
    return;
  }
  if (modalId === "modal-kudos") {
    cancelGiveKudos();
    return;
  }
  if (modalId === "modal-signup") {
    cancelSignupPage();
    return;
  }
  const dlg = document.getElementById(modalId);
  if (dlg) dlg.close();
}

function switchModal(fromId, toId) {
  closeModal(fromId);
  openModal(toId);
}

function showToast(msg) {
  const durationMs = arguments.length > 1 && arguments[1] ? arguments[1] : 3500;
  const toast = document.getElementById("toast-popup");
  if (!toast) return;
  
  const activeDialog = document.querySelector("dialog[open]");
  if (activeDialog) {
    activeDialog.appendChild(toast);
  } else {
    document.body.appendChild(toast);
  }

  if (window._gdToastTimer) {
    clearTimeout(window._gdToastTimer);
  }
  toast.textContent = msg;
  toast.classList.remove("hidden");
  window._gdToastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, durationMs);
}

/* ================= AUTHENTICATION & SESSION ================= */

async function apiFetch(endpoint, options = {}) {
  let url;
  if (endpoint.startsWith("http")) {
    url = endpoint;
  } else if (endpoint.startsWith("/api/")) {
    url = endpoint;
  } else {
    url = API_BASE + (endpoint.startsWith("/") ? endpoint : "/" + endpoint);
  }
  const headers = Object.assign({}, options.headers || {});
  headers["X-Requested-With"] = "GoodDeedsSPA";
  headers["X-GoodDeeds-Session-Mode"] = "cookie";
  if (!headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  options.headers = headers;
  if (!options.credentials) {
    options.credentials = "same-origin";
  }

  if (options.body && typeof options.body === 'object' && !(options.body instanceof Blob) && !(options.body instanceof FormData)) {
    options.body = JSON.stringify(options.body);
  }

  const res = await fetch(url, options);
  let data = {};
  try {
    data = await res.json();
  } catch (err) {}

  if (!res.ok) {
    if (res.status === 401 && currentUser) {
      currentUser = null;
      updateAuthUI(null);
    }
    throw new Error(data.error || "Request failed");
  }
  return data;
}

async function checkSession() {
  const timeoutPromise = new Promise(resolve => setTimeout(resolve, 2500));
  try {
    const fetchPromise = apiFetch("/auth/me?optional=1").then(data => {
      currentUser = (data && data.authenticated && data.user) ? data.user : null;
      updateAuthUI(currentUser);
    });
    await Promise.race([fetchPromise, timeoutPromise]);
  } catch (err) {
    currentUser = null;
    updateAuthUI(null);
  }
}

function updateAuthUI(user) {
  const guestBox = document.getElementById("nav-auth-guest");
  const userBox = document.getElementById("nav-auth-user");
  const mobileGuestActions = document.getElementById("mobile-guest-actions");
  const mobileActions = document.getElementById("mobile-auth-actions");
  const mobileMenuActions = document.getElementById("mobile-menu-auth-actions");
  if (!guestBox || !userBox) return;

  // Hide the guest-oriented "Join Today" hero CTA, trust note, and closing Join CTA once signed in
  const landingSignupCta = document.getElementById("landing-signup-link");
  if (landingSignupCta) {
    landingSignupCta.hidden = Boolean(user);
    landingSignupCta.classList.toggle("hidden", Boolean(user));
  }
  const landingTrustNote = document.getElementById("landing-signup-trust-note");
  if (landingTrustNote) {
    landingTrustNote.hidden = Boolean(user);
    landingTrustNote.classList.toggle("hidden", Boolean(user));
  }
  const closingSignupBtn = document.getElementById("landing-closing-signup-btn");
  const closingMemberBtn = document.getElementById("landing-closing-member-btn");
  if (closingSignupBtn) {
    closingSignupBtn.hidden = Boolean(user);
    closingSignupBtn.classList.toggle("hidden", Boolean(user));
  }
  if (closingMemberBtn) {
    closingMemberBtn.hidden = !user;
    closingMemberBtn.classList.toggle("hidden", !user);
    closingMemberBtn.classList.toggle("inline-flex", Boolean(user));
  }

  const modLink = document.getElementById("nav-moderation-link");
  const analyticsLink = document.getElementById("nav-analytics-link");
  const mobileAnalyticsLink = document.getElementById("mobile-nav-analytics-link");
  const mobileServiceHoursLink = document.getElementById("mobile-nav-service-hours-link");
  const mobileMessagesLink = document.getElementById("mobile-nav-messages-link");
  if (user) {
    guestBox.classList.add("hidden");
    userBox.classList.remove("hidden");
    if (mobileGuestActions) mobileGuestActions.classList.add("hidden");
    if (mobileActions) mobileActions.classList.remove("hidden");
    if (mobileMenuActions) mobileMenuActions.classList.remove("hidden");
    const isAdmin = user.is_site_admin === 1;
    if (modLink) modLink.classList.toggle("hidden", !isAdmin);
    if (analyticsLink) analyticsLink.classList.toggle("hidden", !isAdmin);
    if (mobileAnalyticsLink) mobileAnalyticsLink.classList.toggle("hidden", !isAdmin);
    if (mobileServiceHoursLink) mobileServiceHoursLink.classList.remove("hidden");
    if (mobileMessagesLink) mobileMessagesLink.classList.remove("hidden");
    document.getElementById("nav-user-name").textContent = user.username;
    document.getElementById("nav-user-avatar").src = user.avatar_url;
    currentGroupFilter = "my_spaces";
    loadNotifications(false);
    startNotificationsPolling();
  } else {
    guestBox.classList.remove("hidden");
    userBox.classList.add("hidden");
    if (mobileGuestActions) mobileGuestActions.classList.remove("hidden");
    if (mobileActions) mobileActions.classList.add("hidden");
    if (mobileMenuActions) mobileMenuActions.classList.add("hidden");
    if (modLink) modLink.classList.add("hidden");
    if (analyticsLink) analyticsLink.classList.add("hidden");
    if (mobileAnalyticsLink) mobileAnalyticsLink.classList.add("hidden");
    if (mobileServiceHoursLink) mobileServiceHoursLink.classList.add("hidden");
    if (mobileMessagesLink) mobileMessagesLink.classList.add("hidden");
    updateMessagesUnreadBadge(0);
    stopDmPolling();
    currentGroupFilter = "";
    stopNotificationsPolling();
  }
  populateGroupFilterDropdown();
  syncOutboxAdminControls();
  syncSpaceChatAuthUI();
}

function syncSpaceChatAuthUI() {
  const form = document.getElementById("group-chat-form");
  const guestPrompt = document.getElementById("group-chat-guest-prompt");
  if (currentUser) {
    if (form) form.classList.remove("hidden");
    if (guestPrompt) guestPrompt.classList.add("hidden");
  } else {
    if (form) form.classList.add("hidden");
    if (guestPrompt) guestPrompt.classList.remove("hidden");
  }
}
window.syncSpaceChatAuthUI = syncSpaceChatAuthUI;

function consumePostAuthDestination() {
  const afterRoute = pendingAfterAuthRoute;
  pendingAfterAuthRoute = null;
  const destGroup = signupInviteGroupId;
  signupInviteGroupId = null;
  if (afterRoute) return afterRoute;
  if (destGroup) return `/group/${destGroup}?invite=yes`;
  return "/feed";
}

async function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-pw").value;

  try {
    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password })
    });
    if (!data || !data.user) throw new Error((data && data.error) || "Login failed");
    currentUser = data.user;
    sessionPromise = Promise.resolve();
    updateAuthUI(currentUser);
    closeModal("modal-login");
    showToast(`☀️ Welcome back, ${currentUser.username}!`);
    await loadQuickNavGroups();
    navigateTo(consumePostAuthDestination());
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function presetLogin(email) {
  if (!demoLoginEnabled || !isLocalDevHostname()) {
    showToast("❌ Instant Demo Login is disabled outside local development.");
    return;
  }
  document.getElementById("login-email").value = email;
  document.getElementById("login-pw").value = "password123";
  try {
    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password: "password123" })
    });
    if (!data || !data.user) throw new Error((data && data.error) || "Login failed");
    currentUser = data.user;
    sessionPromise = Promise.resolve();
    updateAuthUI(currentUser);
    closeModal("modal-login");
    showToast(`☀️ Welcome back, ${currentUser.username}!`);
    await loadQuickNavGroups();
    navigateTo(consumePostAuthDestination());
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

function selectAvatar(url) {
  const avInput = document.getElementById("sup-avatar");
  if (avInput) avInput.value = url;
  const clickedBtn = arguments.length > 1 ? arguments[1] : null;
  document.querySelectorAll(".signup-avatar-preset").forEach(btn => {
    btn.classList.remove("border-amber-600", "ring-2", "ring-amber-400");
    btn.classList.add("border-stone-300");
  });
  if (clickedBtn && clickedBtn.classList) {
    clickedBtn.classList.remove("border-stone-300");
    clickedBtn.classList.add("border-amber-600", "ring-2", "ring-amber-400");
  }
}

async function triggerGoogleSignIn() {
  if (window.google && google.accounts && google.accounts.id) {
    google.accounts.id.prompt();
  } else {
    const token = prompt("Enter Google ID Token for local testing:");
    if (token) {
      handleGoogleOauthResponse({ credential: token });
    }
  }
}

async function handleGoogleOauthResponse(response) {
  try {
    const tokenStr = response.credential || response.id_token;
    if (!tokenStr) return;
    const data = await apiFetch("/auth/oauth/google", {
      method: "POST",
      body: { credential: tokenStr }
    });
    if (data && data.user) {
      closeModal('modal-login');
      const dlgSignup = document.getElementById("modal-signup");
      if (dlgSignup && dlgSignup.close) dlgSignup.close();
      currentUser = data.user;
      if (typeof sessionPromise !== "undefined") {
        sessionPromise = Promise.resolve();
      }
      updateAuthUI(currentUser);
      showToast("Welcome, " + currentUser.username + "!");
      if (typeof loadQuickNavGroups === "function") {
        await loadQuickNavGroups();
      }
      navigateTo(consumePostAuthDestination());
    }
  } catch (err) {
    showToast("❌ " + (err.message || "Google Sign-In failed"));
  }
}

let signupOtpPendingEmail = "";

function resetSignupOtpStep() {
  signupOtpPendingEmail = "";
  const otpSection = document.getElementById("signup-otp-section");
  if (otpSection) otpSection.classList.add("hidden");
  const otpInput = document.getElementById("sup-otp-code");
  if (otpInput) otpInput.value = "";
  const submitBtn = document.getElementById("btn-signup-submit");
  if (submitBtn) submitBtn.textContent = "Create Account ↗";
  const emailEl = document.getElementById("sup-email");
  if (emailEl) {
    emailEl.readOnly = false;
    try { emailEl.focus(); } catch (_) {}
  }
}
window.resetSignupOtpStep = resetSignupOtpStep;

async function resendSignupOtp() {
  const emailEl = document.getElementById("sup-email");
  const usernameEl = document.getElementById("sup-username");
  const pwEl = document.getElementById("sup-pw");
  const bioEl = document.getElementById("sup-bio");
  const email = emailEl ? emailEl.value.trim() : "";
  const username = usernameEl ? usernameEl.value.trim() : "";
  const password = pwEl ? pwEl.value : "";
  const bio = bioEl ? bioEl.value.trim() : "";
  if (!email) {
    showToast("❌ Please enter your email address first.");
    return;
  }
  const turnstile_token = getTurnstileToken("signup");
  if (turnstileSiteKey && !turnstile_token) {
    showToast("❌ Please complete the human verification check first.");
    return;
  }
  try {
    const res = await apiFetch("/auth/signup/send_otp", {
      method: "POST",
      body: JSON.stringify({ email, username, password, bio, turnstile_token })
    });
    resetTurnstileWidget("signup");
    signupOtpPendingEmail = email;
    const otpInput = document.getElementById("sup-otp-code");
    if (otpInput) {
      otpInput.value = "";
      try { otpInput.focus(); } catch (_) {}
    }
    showToast("📧 " + (res.message || `Sent a fresh 6-digit verification code to ${email}.`));
  } catch (err) {
    resetTurnstileWidget("signup");
    showToast("❌ " + err.message);
  }
}
window.resendSignupOtp = resendSignupOtp;

async function handleSignup(e) {
  e.preventDefault();
  const emailEl = document.getElementById("sup-email");
  const usernameEl = document.getElementById("sup-username");
  const pwEl = document.getElementById("sup-pw");
  const phoneEl = document.getElementById("sup-phone");
  const avatarEl = document.getElementById("sup-avatar");
  const bioEl = document.getElementById("sup-bio");
  const email = emailEl ? emailEl.value.trim() : "";
  const username = usernameEl ? usernameEl.value.trim() : "";
  const password = pwEl ? pwEl.value : "";
  const phone = phoneEl ? phoneEl.value.trim() : "";
  const avatar_url = avatarEl ? avatarEl.value.trim() : "";
  const bio = bioEl ? bioEl.value.trim() : "";
  const ageTermsChk = document.getElementById("sup-age-terms-chk");
  if (ageTermsChk && !ageTermsChk.checked) {
    showToast("❌ Please confirm you are at least 13 years old and agree to the Terms & Privacy Policy.");
    ageTermsChk.focus();
    return;
  }
  const otpSection = document.getElementById("signup-otp-section");
  const otpInput = document.getElementById("sup-otp-code");
  const submitBtn = document.getElementById("btn-signup-submit");

  const isOtpStepVisible = Boolean(
    otpSection &&
    !otpSection.classList.contains("hidden") &&
    signupOtpPendingEmail.toLowerCase() === email.toLowerCase()
  );

  if (!isOtpStepVisible) {
    const turnstile_token = getTurnstileToken("signup");
    if (turnstileSiteKey && !turnstile_token) {
      showToast("❌ Please complete the human verification check below.");
      return;
    }
    try {
      const otpRes = await apiFetch("/auth/signup/send_otp", {
        method: "POST",
        body: JSON.stringify({ email, username, password, bio, turnstile_token })
      });
      resetTurnstileWidget("signup");
      signupOtpPendingEmail = email;
      const emailLabel = document.getElementById("signup-otp-email-label");
      if (emailLabel) emailLabel.textContent = email;
      if (otpSection) otpSection.classList.remove("hidden");
      if (emailEl) emailEl.readOnly = true;
      if (submitBtn) submitBtn.textContent = "Verify Code & Create Account ✓";
      if (otpInput) {
        otpInput.value = "";
        setTimeout(() => {
          try { otpInput.focus(); } catch (_) {}
        }, 30);
      }
      showToast("📧 " + (otpRes.message || `We sent a 6-digit verification code to ${email}.`) + " Check your inbox or Spam folder!", 6500);
    } catch (err) {
      resetTurnstileWidget("signup");
      showToast("❌ " + err.message);
    }
    return;
  }

  const otp_code = (otpInput ? otpInput.value : "").replace(/\s+/g, "").trim();
  if (!/^\d{6}$/.test(otp_code)) {
    showToast("❌ Please enter the 6-digit verification code sent to your email.");
    if (otpInput) {
      try { otpInput.focus(); } catch (_) {}
    }
    return;
  }

  try {
    const data = await apiFetch("/auth/signup", {
      method: "POST",
      body: JSON.stringify({
        email,
        username,
        password,
        phone,
        avatar_url,
        bio,
        otp_code,
        require_otp: true,
        age_confirmed: true
      })
    });
    resetSignupOtpStep();
    if (!data || !data.user) throw new Error((data && data.error) || "Signup failed");
    currentUser = data.user;
    sessionPromise = Promise.resolve();
    updateAuthUI(currentUser);
    const dlgSignup = document.getElementById("modal-signup");
    if (dlgSignup && dlgSignup.close) dlgSignup.close();
    showToast(`☀️ Welcome to gooddeeds.space, ${currentUser.username}! Your email is verified — personalize your profile anytime.`, 6500);
    await loadQuickNavGroups();
    navigateTo(consumePostAuthDestination());
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function logout() {
  try {
    await apiFetch("/auth/logout", { method: "POST" });
  } catch (err) {}
  try { localStorage.removeItem("gd_token"); } catch (_) {}
  currentUser = null;
  updateAuthUI(null);
  showToast("You have logged out safely.");
  await loadQuickNavGroups();
  navigateTo("/");
}

async function handleForgotPassword(e) {
  e.preventDefault();
  const emailEl = document.getElementById("forgot-pw-email");
  const email = emailEl ? emailEl.value.trim() : "";
  if (!email) {
    showToast("❌ Please enter your account email address.");
    return;
  }
  const turnstile_token = getTurnstileToken("forgot_password");
  if (turnstileSiteKey && !turnstile_token) {
    showToast("❌ Please complete the human verification check first.");
    return;
  }
  try {
    const data = await apiFetch("/auth/forgot_password", {
      method: "POST",
      body: JSON.stringify({ email, turnstile_token })
    });
    resetTurnstileWidget("forgot_password");
    if (emailEl) emailEl.value = "";
    const sentBannerEl = document.getElementById("forgot-pw-sent-banner");
    if (sentBannerEl) {
      sentBannerEl.classList.remove("hidden");
    } else {
      closeModal("modal-forgot-password");
    }
    showToast("📧 " + (data.message || "If an account exists, a password reset link has been sent.") + " Check Spam and mark Not spam if needed.", 6500);
  } catch (err) {
    resetTurnstileWidget("forgot_password");
    showToast("❌ " + err.message);
  }
}

async function handleResetPassword(e) {
  e.preventDefault();
  const newPwEl = document.getElementById("reset-pw-new");
  const confirmPwEl = document.getElementById("reset-pw-confirm");
  const newPassword = newPwEl ? newPwEl.value : "";
  const confirmPassword = confirmPwEl ? confirmPwEl.value : "";
  if (newPassword.length < 6) {
    showToast("❌ Password must be at least 6 characters long.");
    return;
  }
  if (newPassword !== confirmPassword) {
    showToast("❌ Passwords do not match.");
    return;
  }
  if (!pendingPasswordResetToken) {
    showToast("❌ Missing reset token. Please request a fresh password reset link.");
    return;
  }
  try {
    const data = await apiFetch("/auth/reset_password", {
      method: "POST",
      body: JSON.stringify({
        token: pendingPasswordResetToken,
        new_password: newPassword
      })
    });
    pendingPasswordResetToken = "";
    if (newPwEl) newPwEl.value = "";
    if (confirmPwEl) confirmPwEl.value = "";
    try { localStorage.removeItem("gd_token"); } catch (_) {}
    currentUser = null;
    updateAuthUI(null);
    closeModal("modal-reset-password");
    navigateTo("/");
    openModal("modal-login");
    showToast("✅ " + (data.message || "Password updated! Please log in with your new password."));
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function processEmailVerificationRoute(token) {
  if (!token) {
    showToast("❌ Missing email verification token.");
    navigateTo(currentUser ? "/feed" : "/");
    return;
  }
  try {
    const data = await apiFetch("/auth/verify_email", {
      method: "POST",
      body: JSON.stringify({ token })
    });
    if (currentUser) {
      await checkSession();
    }
    showToast("✅ " + (data.message || "Email verified successfully!"));
  } catch (err) {
    showToast("❌ " + err.message);
  }
  navigateTo(currentUser ? "/feed" : "/");
}

async function processUnsubscribeRoute(token, category = "all") {
  if (!token) {
    showToast("❌ Invalid unsubscribe link.");
    navigateTo(currentUser ? "/feed" : "/");
    return;
  }
  try {
    const data = await apiFetch("/email/unsubscribe", {
      method: "POST",
      body: JSON.stringify({ token, category })
    });
    if (currentUser && data.email_prefs) {
      currentUser.email_prefs = data.email_prefs;
    }
    showToast("🔕 " + (data.message || "Email notification preferences updated."));
  } catch (err) {
    showToast("❌ " + err.message);
  }
  navigateTo(currentUser ? "/feed" : "/");
}
window.handleForgotPassword = handleForgotPassword;
window.handleResetPassword = handleResetPassword;

/* ================= QUICK NAVIGATION (JOINED SPACES Req #1) ================= */

async function loadQuickNavGroups() {
  const container = document.getElementById("quick-groups-list");
  if (!container) return;
  if (!currentUser) {
    container.innerHTML = `<p class="px-4 py-3 text-slate-500 text-sm font-medium">Log in to see your joined spaces</p>`;
    return;
  }

  try {
    const data = await apiFetch("/groups/joined");
    const groups = data.groups || [];
    if (groups.length === 0) {
      container.innerHTML = `<p class="px-4 py-3 text-slate-500 text-sm font-medium">You haven't joined any spaces yet. Explore above!</p>`;
    } else {
      container.innerHTML = groups.map(g => `
        <a href="/#/group/${Number(g.id)}" onclick="closeAllHeaderDropdowns()" class="flex items-center space-x-3 px-4 py-3 hover:bg-teal-50 transition touch-target border-b border-stone-100 last:border-0">
          <img src="${escapeHtml(sanitizeSafeHttpUrl(g.icon_url))}" alt="${escapeHtml(g.name)}" class="w-8 h-8 rounded-xl object-cover shrink-0">
          <span class="font-black text-stone-800 text-base truncate">${escapeHtml(g.name)}</span>
        </a>
      `).join("");
    }
  } catch (err) {}
}

/* ================= FEED CARDS RENDERER ================= */

let expandedSearchCards = new Set();
let expandAllSearchCards = false;

function isSearchOrTypeFilterActive(isLanding = false) {
  if (isLanding) {
    return Boolean((landingSearchFilter && landingSearchFilter.trim()) || landingFormatFilter || landingCategoryFilter || landingTypeFilter);
  }
  return Boolean((currentSearch && currentSearch.trim()) || currentFormatFilter || currentCategoryFilter || currentTypeFilter);
}

function getSearchTokens(rawQuery) {
  if (!rawQuery || typeof rawQuery !== "string") return [];
  const cleaned = rawQuery.replace(/author:\S+/gi, " ").trim();
  const tokens = cleaned
    .split(/\s+/)
    .map(t => t.replace(/^@/, "").trim())
    .filter(t => t.length >= 2);
  if (tokens.length === 0 && rawQuery.trim().length > 0) {
    const fallback = rawQuery.replace(/^author:/i, "").replace(/^@/, "").trim();
    if (fallback) return [fallback];
  }
  return tokens;
}

function escapeRegExp(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightSearchMatches(text, rawQuery) {
  const safe = escapeHtml(text || "");
  const tokens = getSearchTokens(rawQuery);
  if (!safe || tokens.length === 0) return safe;
  const pattern = tokens.map(t => escapeRegExp(escapeHtml(t))).filter(Boolean).join("|");
  if (!pattern) return safe;
  try {
    const regex = new RegExp(`(${pattern})`, "gi");
    return safe.replace(regex, `<mark class="bg-amber-200/90 text-slate-900 px-1 rounded font-extrabold">$1</mark>`);
  } catch (e) {
    return safe;
  }
}

function extractMatchingSnippet(text, rawQuery, maxLen = 150, preferredToken = "") {
  if (!text) return "";
  const tokens = getSearchTokens(rawQuery);
  if (tokens.length > 0) {
    const clean = stripFormattingSyntax(text).replace(/\s+/g, " ").trim();
    if (!clean) return "";
    const lower = clean.toLowerCase();
    let matchIdx = -1;
    if (preferredToken) {
      matchIdx = lower.indexOf(preferredToken.toLowerCase());
    }
    if (matchIdx === -1) {
      for (const tok of tokens) {
        const idx = lower.indexOf(tok.toLowerCase());
        if (idx !== -1) {
          matchIdx = idx;
          break;
        }
      }
    }
    if (matchIdx !== -1) {
      const start = Math.max(0, matchIdx - 45);
      const end = Math.min(clean.length, start + maxLen);
      const prefix = start > 0 ? "…" : "";
      const suffix = end < clean.length ? "…" : "";
      return prefix + highlightSearchMatches(clean.slice(start, end), rawQuery) + suffix;
    }
    const slice = clean.slice(0, maxLen);
    const suffix = clean.length > maxLen ? "…" : "";
    return highlightSearchMatches(slice, rawQuery) + suffix;
  }
  const cleanPreview = String(text)
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleanPreview) return "";
  const slice = cleanPreview.slice(0, maxLen);
  const suffix = cleanPreview.length > maxLen ? "…" : "";
  return formatInlineEscapedText(escapeHtml(slice), true) + suffix;
}

function buildSearchMatchInfo(item, searchContext) {
  const query = (searchContext && searchContext.query) ? searchContext.query.trim() : "";
  const tokens = getSearchTokens(query);

  const reasons = [];
  let matchedInExtractedFile = false;
  let preferredFileToken = "";
  if (tokens.length > 0) {
    const checkField = (val) => {
      if (!val) return false;
      const lower = String(val).toLowerCase();
      return tokens.some(t => lower.includes(t.toLowerCase()));
    };
    const stripDataPayloads = (val) => {
      if (!val) return "";
      const cleaned = String(val).replace(/;base64,[A-Za-z0-9+/=%\s]+/gi, ";base64,");
      try {
        return decodeURIComponent(cleaned);
      } catch (_) {
        return cleaned;
      }
    };
    const cleanResUrl = stripDataPayloads(item.resource_url);
    if (checkField(item.title)) reasons.push("Matched in title");
    if (checkField(item.category)) reasons.push(`Category: ${escapeHtml(item.category)}`);
    if (checkField(item.target_audience)) reasons.push("Audience");
    if (checkField(item.target_geography)) reasons.push("Area");
    if (checkField(item.contact_info)) reasons.push("Contact");
    if (checkField(cleanResUrl) || checkField(item.extracted_text)) {
      reasons.push("Attached file or link");
      const extLower = String(item.extracted_text || "").toLowerCase();
      const contentLower = String(item.content || "").toLowerCase();
      const fileOnlyTok = tokens.find(t => extLower.includes(t.toLowerCase()) && !contentLower.includes(t.toLowerCase()));
      if (fileOnlyTok) {
        matchedInExtractedFile = true;
        preferredFileToken = fileOnlyTok;
      }
    }
    if (checkField(item.content)) reasons.push("Matched in description");
    if (checkField(item.author_name) || checkField(item.recipient_name) || /^author:/i.test(query)) {
      reasons.push("Member");
    }
    if (checkField(item.event_date) || checkField(item.event_time)) reasons.push("Event date");
    if (Array.isArray(item.groups) && item.groups.some(g => checkField(g && g.name))) {
      reasons.push("Space");
    }
    if (reasons.length === 0) {
      reasons.push("Keyword match");
    }
  }

  const cleanContent = String(item.content || "").replace(/^📅\s*Event Date:[^\n]*\n+/i, "");
  const snippetSource = matchedInExtractedFile ? item.extracted_text : cleanContent;
  const snippetHtml = extractMatchingSnippet(snippetSource, query, 145, preferredFileToken);

  return {
    reasons,
    snippetHtml,
    matchedInExtractedFile,
    query
  };
}

function toggleSearchCardExpand(itemId) {
  const detailsId = `feed-card-details-${itemId}`;
  const compactExtraId = `feed-card-compact-extra-${itemId}`;
  const btnId = `btn-expand-card-${itemId}`;
  const articleId = `feed-card-${itemId}`;
  const detailsEl = getActiveDomElementById(detailsId);
  if (!detailsEl) return;

  const isCurrentlyHidden = detailsEl.classList.contains("hidden");
  if (isCurrentlyHidden) {
    getAllDomElementsById(detailsId).forEach(el => el.classList.remove("hidden"));
    getAllDomElementsById(compactExtraId).forEach(el => el.classList.add("hidden"));
    getAllDomElementsById(btnId).forEach(el => { el.innerHTML = `<span>▲ Collapse Card</span>`; });
    getAllDomElementsById(articleId).forEach(el => {
      el.classList.remove("p-4", "sm:p-5", "space-y-2.5");
      el.classList.add("p-6", "sm:p-8", "space-y-5");
    });
    expandedSearchCards.add(Number(itemId));
  } else {
    getAllDomElementsById(detailsId).forEach(el => el.classList.add("hidden"));
    getAllDomElementsById(compactExtraId).forEach(el => el.classList.remove("hidden"));
    getAllDomElementsById(btnId).forEach(el => { el.innerHTML = `<span>▼ Expand Card</span>`; });
    getAllDomElementsById(articleId).forEach(el => {
      el.classList.remove("p-6", "sm:p-8", "space-y-5");
      el.classList.add("p-4", "sm:p-5", "space-y-2.5");
    });
    expandedSearchCards.delete(Number(itemId));
    expandAllSearchCards = false;
  }
  syncExpandAllToolbarButtonState();
}
window.toggleSearchCardExpand = toggleSearchCardExpand;

function toggleExpandAllSearchCards() {
  const allCards = Array.from(document.querySelectorAll("[data-search-card-id]"));
  if (allCards.length === 0) return;

  const anyCollapsed = allCards.some(card => {
    const id = card.getAttribute("data-search-card-id");
    const detailsEl = document.getElementById(`feed-card-details-${id}`);
    return detailsEl && detailsEl.classList.contains("hidden");
  });

  expandAllSearchCards = anyCollapsed;
  if (!expandAllSearchCards) {
    expandedSearchCards.clear();
  }

  allCards.forEach(card => {
    const itemId = Number(card.getAttribute("data-search-card-id"));
    const detailsEl = document.getElementById(`feed-card-details-${itemId}`);
    const compactExtraEl = document.getElementById(`feed-card-compact-extra-${itemId}`);
    const btnEl = document.getElementById(`btn-expand-card-${itemId}`);
    if (!detailsEl) return;

    if (expandAllSearchCards) {
      detailsEl.classList.remove("hidden");
      if (compactExtraEl) compactExtraEl.classList.add("hidden");
      if (btnEl) btnEl.innerHTML = `<span>▲ Collapse Card</span>`;
      card.classList.remove("p-4", "sm:p-5", "space-y-2.5");
      card.classList.add("p-6", "sm:p-8", "space-y-5");
      expandedSearchCards.add(itemId);
    } else {
      detailsEl.classList.add("hidden");
      if (compactExtraEl) compactExtraEl.classList.remove("hidden");
      if (btnEl) btnEl.innerHTML = `<span>▼ Expand Card</span>`;
      card.classList.remove("p-6", "sm:p-8", "space-y-5");
      card.classList.add("p-4", "sm:p-5", "space-y-2.5");
    }
  });

  syncExpandAllToolbarButtonState();
}
window.toggleExpandAllSearchCards = toggleExpandAllSearchCards;

function syncExpandAllToolbarButtonState() {
  const allCards = Array.from(document.querySelectorAll("[data-search-card-id]"));
  const allExpanded = allCards.length > 0 && allCards.every(card => {
    const id = card.getAttribute("data-search-card-id");
    const detailsEl = document.getElementById(`feed-card-details-${id}`);
    return detailsEl && !detailsEl.classList.contains("hidden");
  });
  ["btn-expand-all-cards", "btn-landing-expand-all-cards"].forEach(btnId => {
    const btn = document.getElementById(btnId);
    if (btn) {
      btn.innerHTML = allExpanded
        ? `<span>▲ Collapse All Cards</span>`
        : `<span>▼ Expand All Cards</span>`;
    }
  });
}

function renderSearchResultsToolbar(count, isLanding = false) {
  const toolbarId = isLanding ? "landing-search-results-toolbar" : "feed-search-results-toolbar";
  const toolbarEl = document.getElementById(toolbarId);
  if (!toolbarEl) return;

  const query = isLanding ? landingSearchFilter : currentSearch;
  const formatFilter = isLanding ? landingFormatFilter : currentFormatFilter;
  const categoryFilter = isLanding ? landingCategoryFilter : currentCategoryFilter;
  const typeFilter = isLanding ? landingTypeFilter : currentTypeFilter;
  const hasTextSearch = Boolean(query && query.trim());

  if ((!hasTextSearch && !categoryFilter) || count === 0) {
    toolbarEl.classList.add("hidden");
    toolbarEl.innerHTML = "";
    return;
  }

  const activeChips = [];
  if (formatFilter === "EVENT") activeChips.push("Events");
  else if (formatFilter === "POSTS" || formatFilter === "GENERAL" || formatFilter === "RESOURCE") activeChips.push("Posts");
  if (categoryFilter) activeChips.push(escapeHtml(categoryFilter));
  if (typeFilter === "KUDOS") activeChips.push("Kudos only");
  else if (typeFilter === "POST" && !formatFilter) activeChips.push("Posts only");
  if (hasTextSearch) activeChips.push(`“${escapeHtml(query.trim())}”`);

  const btnId = isLanding ? "btn-landing-expand-all-cards" : "btn-expand-all-cards";
  const clearFn = isLanding ? "clearLandingSearchInput()" : "clearAllFilters()";

  toolbarEl.classList.remove("hidden");
  toolbarEl.innerHTML = `
    <div class="bg-[#f4f1ea] border border-stone-200 rounded-xl px-4 py-2.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-stone-700">
        <span class="inline-flex items-center gap-1.5 font-semibold text-stone-900">
          ${gdIcon("search", "w-3.5 h-3.5 text-teal-700")}
          <span>${count} matching ${count === 1 ? "result" : "results"}</span>
        </span>
        ${activeChips.map(c => `<span class="px-2.5 py-0.5 rounded-full bg-white border border-stone-300 text-stone-800 font-medium text-xs">${c}</span>`).join("")}
      </div>
      <div class="flex items-center gap-2 shrink-0">
        ${hasTextSearch ? `
          <button type="button" id="${btnId}" onclick="toggleExpandAllSearchCards()" class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white transition touch-target inline-flex items-center gap-1.5">
            <span>${expandAllSearchCards ? "▲ Collapse All Cards" : "▼ Expand All Cards"}</span>
          </button>
        ` : ""}
        <button type="button" onclick="${clearFn}" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 transition touch-target">
          Reset
        </button>
      </div>
    </div>
  `;
}

const CANONICAL_POST_SUBTYPES = ["GENERAL", "EVENT", "RESOURCE"];

function normalizeSingleSubtypeToken(token) {
  const t = String(token || "").trim().toUpperCase();
  if (t === "EVENT" || t === "COMMUNITY EVENT" || t === "COMMUNITY EVENTS") return "EVENT";
  if (t === "RESOURCE" || t === "COMMUNITY RESOURCE" || t === "COMMUNITY RESOURCES") return "RESOURCE";
  if (t === "GENERAL" || t === "GENERAL POST" || t === "GENERAL POSTS") return "GENERAL";
  return "";
}

function getItemSubtypes(item) {
  if (!item || item.item_type === "KUDOS") return [];
  const found = new Set();
  if (Array.isArray(item.post_subtypes) && item.post_subtypes.length > 0) {
    item.post_subtypes.forEach(tok => {
      const norm = normalizeSingleSubtypeToken(tok);
      if (norm) found.add(norm);
    });
  } else if (item.post_subtype && String(item.post_subtype).trim() !== "") {
    String(item.post_subtype).split(",").forEach(tok => {
      const norm = normalizeSingleSubtypeToken(tok);
      if (norm) found.add(norm);
    });
  }
  if (item.event_date && String(item.event_date).trim() !== "") {
    found.add("EVENT");
  }
  if (found.size === 0) {
    const resStr = String(item.resource_url || "").trim();
    if (resStr && resStr !== "[]") {
      found.add("RESOURCE");
    } else {
      found.add("GENERAL");
    }
  }
  return CANONICAL_POST_SUBTYPES.filter(s => found.has(s));
}
window.getItemSubtypes = getItemSubtypes;

function renderSubtypeBadgesHtml(subtypes) {
  const list = (Array.isArray(subtypes) && subtypes.length > 0) ? subtypes : ["GENERAL"];
  if (list.includes("EVENT")) {
    return `<span class="gd-type-pill gd-type-event">${gdIcon("calendar", "w-3.5 h-3.5 text-teal-800")}<span>Event</span></span>`;
  }
  return `<span class="gd-type-pill gd-type-post">${gdIcon("pen", "w-3.5 h-3.5 text-stone-700")}<span>Post</span></span>`;
}
window.renderSubtypeBadgesHtml = renderSubtypeBadgesHtml;

function formatSpaceLinkLabel(name) {
  const raw = String(name || "").trim();
  if (!raw) return "Space";
  return raw.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D]+\s*/u, "").trim() || raw;
}
window.formatSpaceLinkLabel = formatSpaceLinkLabel;

function toggleSearchFilters(prefix) {
  const panel = document.getElementById(`${prefix}-filters-collapsible`);
  const btn = document.getElementById(`btn-${prefix}-filters-toggle`);
  if (!panel || !btn) return;
  const willOpen = panel.getAttribute("data-open") !== "true";
  panel.setAttribute("data-open", willOpen ? "true" : "false");
  btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
  const chev = document.getElementById(`${prefix}-filters-toggle-chevron`);
  if (chev) chev.textContent = willOpen ? "▴" : "▾";
}
window.toggleSearchFilters = toggleSearchFilters;

function syncQuickTypeTabs(prefix) {
  const bar = document.getElementById(`${prefix}-quick-type-tabs`);
  if (!bar) return;
  const typeVal = prefix === "landing" ? landingTypeFilter : currentTypeFilter;
  const fmtVal = prefix === "landing" ? landingFormatFilter : currentFormatFilter;
  let active = "all";
  if (typeVal === "KUDOS") active = "kudos";
  else if (fmtVal === "EVENT") active = "events";
  else if (fmtVal === "POSTS" || fmtVal === "GENERAL" || fmtVal === "RESOURCE" || typeVal === "POST") active = "posts";

  bar.querySelectorAll("[data-feed-tab]").forEach(btn => {
    const isMatch = btn.getAttribute("data-feed-tab") === active;
    btn.setAttribute("aria-pressed", isMatch ? "true" : "false");
  });
}
window.syncQuickTypeTabs = syncQuickTypeTabs;

function selectQuickFeedType(prefix, mode) {
  const cleanMode = String(mode || "all").toLowerCase();
  const isLanding = prefix === "landing";
  if (isLanding) {
    if (cleanMode === "kudos") {
      landingTypeFilter = "KUDOS";
      landingFormatFilter = "";
    } else if (cleanMode === "posts") {
      landingTypeFilter = "POST";
      landingFormatFilter = "POSTS";
    } else if (cleanMode === "events") {
      landingTypeFilter = "POST";
      landingFormatFilter = "EVENT";
    } else {
      landingTypeFilter = "";
      landingFormatFilter = "";
    }
    const tSel = document.getElementById("landing-type-select");
    if (tSel) tSel.value = landingTypeFilter;
    document.querySelectorAll(".landing-format-pill").forEach(el => {
      const onclickAttr = el.getAttribute("onclick") || "";
      if (landingFormatFilter !== "" && onclickAttr.includes(`'${landingFormatFilter}'`)) {
        el.className = "landing-format-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-xs bg-teal-700 text-white transition border border-teal-700 inline-flex items-center gap-1.5";
      } else {
        el.className = "landing-format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
      }
    });
    updateLandingThemePillsCollapseUI();
    syncQuickTypeTabs("landing");
    loadLandingPreview();
  } else {
    currentMyKudosMode = "";
    currentMyPostsMode = "";
    currentFilterUserId = null;
    if (cleanMode === "kudos") {
      currentTypeFilter = "KUDOS";
      currentFormatFilter = "";
    } else if (cleanMode === "posts") {
      currentTypeFilter = "POST";
      currentFormatFilter = "POSTS";
    } else if (cleanMode === "events") {
      currentTypeFilter = "POST";
      currentFormatFilter = "EVENT";
    } else {
      currentTypeFilter = "";
      currentFormatFilter = "";
    }
    const tSel = document.getElementById("feed-type-select");
    if (tSel) tSel.value = currentTypeFilter;
    document.querySelectorAll(".format-pill").forEach(el => {
      const onclickAttr = el.getAttribute("onclick") || "";
      if (currentFormatFilter !== "" && onclickAttr.includes(`'${currentFormatFilter}'`)) {
        el.className = "format-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-xs bg-teal-700 text-white transition border border-teal-700 inline-flex items-center gap-1.5";
      } else {
        el.className = "format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
      }
    });
    updateThemePillsCollapseUI();
    syncQuickTypeTabs("feed");
    loadFeed();
  }
}
window.selectQuickFeedType = selectQuickFeedType;

function syncMobileFiltersBadge(prefix) {
  syncQuickTypeTabs(prefix);
  const badge = document.getElementById(`${prefix}-filters-active-badge`);
  if (!badge) return;
  let count = 0;
  if (prefix === "landing") {
    if (landingCategoryFilter) count += 1;
    if (landingGroupFilter && landingGroupFilter !== "my_spaces") count += 1;
    if (landingThemeFilter) count += 1;
  } else {
    if (currentCategoryFilter) count += 1;
    if (currentGroupFilter && currentGroupFilter !== "my_spaces") count += 1;
    if (currentTheme) count += 1;
  }
  badge.textContent = String(count);
  badge.classList.toggle("hidden", count === 0);
}
window.syncMobileFiltersBadge = syncMobileFiltersBadge;

function isLongPostContent(rawText) {
  const txt = String(rawText || "").trim();
  if (!txt) return false;
  if (txt.length > LONG_POST_CHAR_THRESHOLD) return true;
  if (txt.split(/\r?\n/).length > LONG_POST_LINE_THRESHOLD) return true;
  return false;
}
window.isLongPostContent = isLongPostContent;

function togglePostFullText(itemId) {
  const numId = Number(itemId);
  const bodyId = `post-body-content-${numId}`;
  const kudosBodyId = `kudos-body-content-${numId}`;
  const metaDetailsId = `post-meta-details-${numId}`;
  const metaCompactId = `post-meta-compact-${numId}`;
  const labelId = `post-text-toggle-label-${numId}`;
  const btnId = `btn-toggle-post-text-${numId}`;

  const bodyEls = [...getAllDomElementsById(bodyId), ...getAllDomElementsById(kudosBodyId)];
  const metaDetailsEls = getAllDomElementsById(metaDetailsId);
  const metaCompactEls = getAllDomElementsById(metaCompactId);
  if (bodyEls.length === 0 && metaDetailsEls.length === 0) return;

  const willExpand = !expandedLongPosts.has(numId);
  if (willExpand) {
    expandedLongPosts.add(numId);
    bodyEls.forEach(el => el.classList.remove("post-content-collapsed"));
    metaDetailsEls.forEach(el => el.classList.remove("hidden"));
    metaCompactEls.forEach(el => el.classList.add("hidden"));
    getAllDomElementsById(labelId).forEach(el => { el.textContent = "Show less"; });
    getAllDomElementsById(btnId).forEach(el => el.setAttribute("aria-expanded", "true"));
  } else {
    expandedLongPosts.delete(numId);
    bodyEls.forEach(el => {
      if (el.getAttribute("data-collapsible-body") === "1") {
        el.classList.add("post-content-collapsed");
      }
    });
    metaDetailsEls.forEach(el => el.classList.add("hidden"));
    metaCompactEls.forEach(el => el.classList.remove("hidden"));
    getAllDomElementsById(labelId).forEach(el => { el.textContent = "Read more"; });
    getAllDomElementsById(btnId).forEach(el => el.setAttribute("aria-expanded", "false"));
  }
}
window.togglePostFullText = togglePostFullText;

function renderFeedCard(item, isProfileView = false, searchContext = null) {
  if (!item) return "";
  const authorName = escapeHtml(item.author_name || "Anonymous");
  const recipientName = escapeHtml(item.recipient_name || "Community Member");
  const isKudos = item.item_type === "KUDOS";
  const cardClass = isKudos ? "kudos-card" : "post-card";
  const itemLink = isKudos ? `/#/kudos/${item.id}` : `/#/post/${item.id}`;
  const isCompactSearch = Boolean(searchContext && searchContext.isCompactSearch);
  const isCardExpanded = !isCompactSearch || expandAllSearchCards || expandedSearchCards.has(Number(item.id));
  const forceFullPostContent = Boolean(searchContext && searchContext.forceExpandContent);
  const isLongBody = !forceFullPostContent && isLongPostContent(item.content);
  const hasPostMeta = !isKudos && Boolean(item.target_audience || item.target_geography || item.contact_info);
  const shouldTruncatePost = !forceFullPostContent && (isLongBody || hasPostMeta);
  const isPostTextExpanded = !shouldTruncatePost || expandedLongPosts.has(Number(item.id));
  
  const isSinglePage = Boolean(searchContext && searchContext.isSinglePage);
  // Clean inline "Posted in ..." Space links
  const allGroups = item.groups || [];
  const renderSpaceAnchor = g =>
    `<a href="/#/group/${Number(g.id)}" class="gd-meta-link font-medium text-stone-700 hover:text-teal-800 hover:underline transition">${escapeHtml(formatSpaceLinkLabel(g.name))}</a>`;
  const visibleGroups = allGroups.slice(0, 2);
  const hiddenGroups = allGroups.slice(2);
  const postedInSpacesHtml = allGroups.length > 0 ? `
    <div class="card-spaces-line flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-stone-500 pt-0.5">
      <span class="font-normal text-stone-500">Posted in</span>
      ${visibleGroups.map(renderSpaceAnchor).join('<span class="text-stone-300 select-none" aria-hidden="true">·</span>')}
      ${hiddenGroups.length > 0 ? `
        <span class="hidden inline-flex flex-wrap items-center gap-x-1.5">
          <span class="text-stone-300 select-none" aria-hidden="true">·</span>
          ${hiddenGroups.map(renderSpaceAnchor).join('<span class="text-stone-300 select-none" aria-hidden="true">·</span>')}
        </span>
        <button type="button" onclick="this.classList.add('hidden'); const el=this.previousElementSibling; if(el) el.classList.remove('hidden');" class="card-topic-link gd-meta-link text-xs font-semibold text-teal-800 hover:underline" title="${escapeHtml(hiddenGroups.map(g => formatSpaceLinkLabel(g.name)).join(', '))}">+${hiddenGroups.length} more</button>
      ` : ""}
    </div>
  ` : "";

  // Reactions bar (Option B): clean monochrome ♡ summary count on the feed row + full 6-emoji breakdown popover on click
  const emojis = ["👍", "❤️", "👏", "🌟", "🤗", "🎉"];
  const totalReactions = emojis.reduce((sum, em) => sum + Number((item.reactions || {})[em] || 0), 0);
  const hasUserReacted = (item.user_reactions || []).length > 0;
  const triggerBtnClass = hasUserReacted
    ? "bg-[#f0f8f6] text-teal-900 border-teal-700/40 font-semibold"
    : "bg-white hover:bg-stone-100 text-stone-700 border-stone-300/90 font-medium";
  const heartSvg = hasUserReacted
    ? `<svg class="gd-icon w-3.5 h-3.5 text-teal-700" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`
    : gdIcon("heart", "w-3.5 h-3.5 text-stone-500");

  const pickerButtonsHtml = emojis.map(em => {
    const cnt = Number((item.reactions || {})[em] || 0);
    const isActive = (item.user_reactions || []).includes(em);
    const style = isActive
      ? "bg-teal-700 text-white font-semibold"
      : "hover:bg-stone-100 text-stone-800 font-medium";
    return `<button type="button" onclick="toggleReaction(${item.id}, '${em}')" class="sh-action-btn px-2 py-1 rounded-full text-sm transition inline-flex items-center gap-1 ${style}" title="React with ${em}" aria-label="React with ${em}"><span>${em}</span>${cnt > 0 ? `<span class="text-xs">${cnt}</span>` : ""}</button>`;
  }).join("");

  const reactionsHtml = `
    <div class="gd-reaction-wrap relative inline-flex items-center">
      <button type="button" id="btn-react-picker-${item.id}" onclick="toggleReactionPicker(${item.id}, event)" aria-expanded="false" aria-controls="reaction-picker-${item.id}" class="gd-reaction-trigger sh-action-btn px-2.5 py-0.5 rounded-full text-xs border transition inline-flex items-center gap-1.5 ${triggerBtnClass}" title="${totalReactions > 0 ? `${totalReactions} community reactions — click to react` : "React to this item"}">
        ${heartSvg}
        <span>${totalReactions > 0 ? totalReactions : "React"}</span>
      </button>
      <div id="reaction-picker-${item.id}" class="gd-reaction-picker hidden absolute left-0 bottom-full mb-1.5 z-30 bg-white border border-stone-200 rounded-full shadow-lg px-2 py-1 flex items-center gap-0.5 whitespace-nowrap">
        ${pickerButtonsHtml}
      </div>
    </div>
  `;

  const isItemOwner = Boolean(currentUser && (
    Number(currentUser.id) === Number(item.author_id) ||
    (isKudos && item.recipient_id && Number(currentUser.id) === Number(item.recipient_id))
  ));
  const isSpaceAdminForCard = Boolean(
    item.is_space_admin_for_item ||
    (currentUser && activeGroupData && Number(activeGroupData.is_admin) === 1 && (item.groups || []).some(g => Number(g.id) === Number(activeGroupData.id)))
  );
  const canDeleteItem = Boolean(currentUser && (
    item.can_delete ||
    isItemOwner ||
    Number(currentUser.is_site_admin) === 1 ||
    isSpaceAdminForCard
  ));

  // Comments HTML (flat hairline rows instead of nested rounded boxes)
  const commentsHtml = (item.comments || []).map(c => {
    const canDeleteComment = currentUser && (currentUser.id === c.user_id || currentUser.is_site_admin === 1 || currentUser.id === item.author_id || isSpaceAdminForCard);
    const canReportComment = currentUser && currentUser.id !== c.user_id;
    return `
    <div class="py-3 first:pt-1 flex items-start space-x-3 text-sm sm:text-[15px]">
      ${renderMemberAvatar(c.author_avatar, c.author_name, "w-8 h-8 text-xs mt-0.5")}
      <div class="flex-1 overflow-hidden">
        <div class="flex justify-between items-baseline gap-2">
          <a href="/#/user/${encodeURIComponent(c.author_name || '')}" class="font-semibold text-stone-900 hover:text-teal-800 hover:underline truncate">${escapeHtml(c.author_name)}</a>
          <div class="flex items-center space-x-2 shrink-0 pl-2">
            <span class="text-xs text-stone-500 font-normal">${renderFormattedTimeTag(c.created_at)}</span>
            ${canReportComment ? `<button type="button" onclick="openReportModal('COMMENT', ${c.id})" class="inline-link-btn text-stone-400 hover:text-amber-700 transition" title="Report comment" aria-label="Report comment">${gdIcon("flag", "w-3.5 h-3.5")}</button>` : ""}
            ${canDeleteComment ? `<button type="button" onclick="deleteComment(${c.id}, ${item.id})" class="inline-link-btn text-stone-400 hover:text-red-700 transition" title="Delete comment" aria-label="Delete comment">${gdIcon("trash", "w-3.5 h-3.5")}</button>` : ""}
          </div>
        </div>
        <p class="text-stone-700 pt-0.5 font-normal whitespace-pre-line break-words leading-relaxed">${linkifyEscapedHtml(escapeHtml(c.content))}</p>
      </div>
    </div>
  `;
  }).join("");

  const isExpanded = expandedThreads.has(item.id) || expandedThreads.has(Number(item.id));
  const commentsBoxClass = isExpanded 
    ? "space-y-3 pt-2.5" 
    : "space-y-3 hidden pt-2.5";
  const commentsCount = (item.comments || []).length;
  const toggleIconText = isExpanded 
    ? (commentsCount > 0 ? "Hide thread" : "Hide reply")
    : (commentsCount > 0 ? "Show thread" : "Write reply");

  const itemSubtypes = !isKudos ? getItemSubtypes(item) : [];
  const isEventOrResourceItem = itemSubtypes.includes("EVENT") || itemSubtypes.includes("RESOURCE");

  const postSubtypeBadge = (!isKudos)
    ? renderSubtypeBadgesHtml(itemSubtypes)
    : `<span class="gd-type-pill gd-type-kudos">${gdIcon("star", "w-3.5 h-3.5 text-amber-800")}<span>Kudos</span></span>`;

  const categoryBadge = (!isKudos && item.category)
    ? `<span class="text-stone-300 select-none" aria-hidden="true">·</span><button type="button" data-category="${escapeHtml(item.category)}" onclick="filterByCategory(this.dataset.category)" class="card-topic-link inline-flex items-center text-xs font-medium text-stone-500 hover:text-teal-800 hover:underline transition" title="Filter by topic: ${escapeHtml(item.category)}">${escapeHtml(item.category)}</button>`
    : "";

  // Parse attachments once so both compact summary and full view can render clickable resource buttons
  let urls = [];
  if (item.resource_url) {
    try {
      if (item.resource_url.startsWith("[")) urls = JSON.parse(item.resource_url);
      else urls = item.resource_url.split("\n").filter(Boolean);
    } catch (e) {
      urls = [item.resource_url];
    }
  }
  urls.forEach((u, idx) => {
    window._attachmentCache[`attachment_${item.id}_${idx}`] = u;
  });

  const rawEventTime = String(item.event_time || item.time || ((item.content || "").match(/\[Time:\s*([^\]]+)\]/i) || [])[1] || "").trim();

  const compactSearchHtml = isCompactSearch ? (() => {
    const matchInfo = buildSearchMatchInfo(item, searchContext);
    const q = matchInfo.query;
    const compactAttachments = urls.map((u, idx) => {
      const cacheKey = `attachment_${item.id}_${idx}`;
      return `
        <button type="button" onclick="window.openAttachment(window._attachmentCache['${cacheKey}'], 'attachment_${item.id}_${idx}')" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f4f1ea] hover:bg-stone-200/70 text-stone-800 font-medium text-xs border border-stone-200 transition">
          ${gdIcon("paperclip", "w-3.5 h-3.5 text-teal-700")}
          <span>${formatAttachmentLabel(u, idx, urls.length)}</span>
        </button>
      `;
    }).join("");

    return `
      <div id="feed-card-compact-summary-${item.id}" class="space-y-2">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          ${!isKudos ? `
            <h3 class="text-lg sm:text-xl font-semibold text-stone-900 tracking-tight font-heading">
              <a href="${itemLink}" class="hover:text-teal-800 transition">${highlightSearchMatches(item.title || "Community Post", q)}</a>
            </h3>
          ` : `
            <div class="text-base sm:text-lg font-semibold text-stone-900 flex items-center flex-wrap gap-1.5">
              <a href="/#/user/${item.recipient_id}" class="hover:text-teal-800 transition">${highlightSearchMatches(item.recipient_name || "Community Member", q)}</a>
              <span class="text-stone-500 font-normal text-sm">received Kudos from</span>
              <a href="/#/user/${item.author_id}" class="hover:underline text-stone-800 font-semibold text-sm">${highlightSearchMatches(item.author_name || "Anonymous", q)}</a>
            </div>
          `}
          <span class="text-xs text-stone-500 font-normal shrink-0">
            ${!isKudos ? `by <a href="/#/user/${item.author_id}" class="hover:underline text-stone-700 font-medium">${highlightSearchMatches(item.author_name || "Anonymous", q)}</a> · ` : ""}${renderFormattedTimeTag(item.created_at)}
          </span>
        </div>
        ${postedInSpacesHtml}

        ${q && matchInfo.reasons.length > 0 ? `
        <div id="feed-card-match-reason-${item.id}" class="flex flex-wrap items-center gap-1.5 text-xs">
          <span class="font-medium text-stone-500">Matched in:</span>
          ${matchInfo.reasons.map(r => `<span class="px-2 py-0.5 rounded-md bg-[#f4f1ea] text-stone-700 font-medium border border-stone-200">${r}</span>`).join("")}
        </div>
        ` : ""}

        <div id="feed-card-compact-extra-${item.id}" class="${isCardExpanded ? 'hidden ' : ''}space-y-2 pt-0.5">
          ${matchInfo.snippetHtml ? `
            <p class="text-sm text-stone-600 font-normal line-clamp-2 leading-relaxed">
              ${matchInfo.matchedInExtractedFile ? `<span class="font-semibold text-teal-800 text-xs mr-1">[From attached file]</span>` : ""}${matchInfo.snippetHtml}
            </p>
          ` : ""}
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-600">
            ${!isKudos && (item.event_date || rawEventTime) ? `<span class="inline-flex items-center gap-1 font-medium text-amber-900">${gdIcon("calendar", "w-3.5 h-3.5 text-amber-700")}${item.event_date ? `<span>${escapeHtml(item.event_date)}</span>` : ""}${rawEventTime ? `<span>${item.event_date ? " · " : ""}${escapeHtml(rawEventTime)}</span>` : ""}</span>` : ""}
            ${!isKudos && item.target_audience ? `<span class="inline-flex items-center gap-1">${gdIcon("users", "w-3.5 h-3.5 text-stone-400")}<span>${highlightSearchMatches(item.target_audience, q)}</span></span>` : ""}
            ${!isKudos && item.target_geography ? `<span class="inline-flex items-center gap-1">${gdIcon("pin", "w-3.5 h-3.5 text-stone-400")}<span>${highlightSearchMatches(item.target_geography, q)}</span></span>` : ""}
            ${!isKudos && item.contact_info ? `<span class="inline-flex items-center gap-1">${gdIcon("contact", "w-3.5 h-3.5 text-stone-400")}<span>${highlightSearchMatches(item.contact_info, q)}</span></span>` : ""}
            ${compactAttachments}
          </div>
        </div>
      </div>
    `;
  })() : "";

  // Short, warm editorial gratitude row for Kudos in feed streams (distinct amber-tinted surface, pill, and compact thank-you note layout)
  if (isKudos && !isSinglePage && !isCompactSearch) {
    const inlineSpaceLinks = allGroups.slice(0, 2).map(g =>
      `<a href="/#/group/${Number(g.id)}" class="text-stone-600 hover:text-teal-800 hover:underline transition">${escapeHtml(formatSpaceLinkLabel(g.name))}</a>`
    ).join('<span class="text-stone-300" aria-hidden="true">·</span>');
    const compactReplyLabel = isExpanded
      ? (commentsCount > 0 ? "Hide replies" : "Hide reply")
      : (commentsCount > 0 ? `${commentsCount} ${commentsCount === 1 ? "reply" : "replies"}` : "Reply");
    return `
      <article id="feed-card-${item.id}" class="py-4 px-5 sm:px-6 ${cardClass} kudos-compact-row">
        <div class="flex items-start gap-3.5">
          <a href="/#/user/${item.recipient_id}" class="shrink-0 mt-0.5 rounded-full ring-2 ring-amber-700/25">
            ${renderMemberAvatar(item.recipient_avatar || item.author_avatar, item.recipient_name || "Member", "w-9 h-9 text-xs")}
          </a>
          <div class="flex-1 min-w-0 space-y-1.5">
            <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug">
              <span class="gd-type-pill gd-type-kudos">${gdIcon("star", "w-3 h-3 text-amber-800")}<span>Kudos</span></span>
              <span class="inline-flex flex-wrap items-baseline gap-x-1.5">
                <a href="/#/user/${item.recipient_id}" class="font-semibold text-stone-900 hover:text-teal-800 transition">${recipientName}</a>
                <span class="text-stone-500 text-xs">thanked by</span>
                <a href="/#/user/${item.author_id}" class="font-semibold text-stone-800 hover:text-teal-800 hover:underline transition">${authorName}</a>
              </span>
              <span class="text-stone-300 text-xs" aria-hidden="true">·</span>
              <span class="text-xs text-stone-600">${renderFormattedTimeTag(item.created_at)}</span>
              ${inlineSpaceLinks ? `<span class="text-stone-300 text-xs" aria-hidden="true">·</span><span class="text-xs inline-flex items-center gap-1">${inlineSpaceLinks}</span>` : ""}
            </div>

            <div class="text-[15px] text-stone-900 leading-relaxed break-words">
              <div id="kudos-body-content-${item.id}" data-collapsible-body="${isLongBody ? '1' : '0'}" class="post-rich-content ${isLongBody && !isPostTextExpanded ? 'post-content-collapsed ' : ''}kudos-rich-content min-w-0">${renderFormattedPostContent(escapeHtml(item.content))}</div>
              ${shouldTruncatePost ? `
                <button type="button" id="btn-toggle-post-text-${item.id}" onclick="togglePostFullText(${item.id})" aria-expanded="${isPostTextExpanded ? 'true' : 'false'}" class="post-expand-btn inline-flex items-center mt-0.5 text-teal-800 hover:underline text-xs font-semibold cursor-pointer">
                  <span id="post-text-toggle-label-${item.id}">${isPostTextExpanded ? "Show less" : "Read more"}</span>
                </button>
              ` : ""}
            </div>

            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div class="flex flex-wrap items-center gap-1.5">
                ${reactionsHtml}
                <button type="button" onclick="toggleCommentsStream(${item.id})" class="sh-action-btn px-2 py-0.5 rounded-full text-xs font-medium text-stone-600 hover:text-teal-800 hover:bg-white/70 transition inline-flex items-center gap-1">
                  ${gdIcon("message", "w-3.5 h-3.5 text-stone-500")}
                  <span id="comments-toggle-icon-${item.id}">${compactReplyLabel}</span>
                </button>
                <button type="button" onclick="copyItemShareLink('${itemLink}')" class="sh-action-btn px-2 py-0.5 rounded-full text-xs font-medium text-stone-600 hover:text-teal-800 hover:bg-white/70 transition inline-flex items-center gap-1">
                  ${gdIcon("link", "w-3.5 h-3.5")}<span>Copy link</span>
                </button>
              </div>
              <div class="flex items-center gap-1">
                ${currentUser && Number(currentUser.id) !== Number(item.author_id) ? `
                  <button type="button" onclick="openReportModal('KUDOS', ${item.id})" class="sh-action-btn text-xs font-medium text-stone-500 hover:text-amber-800 px-2 py-0.5 rounded-lg hover:bg-white/70 transition inline-flex items-center gap-1" title="Report content">
                    ${gdIcon("flag", "w-3.5 h-3.5")}<span>Report</span>
                  </button>
                ` : ""}
                ${canDeleteItem ? `
                  <button type="button" id="btn-delete-item-${item.id}" onclick="deleteFeedItem(${item.id}, 'KUDOS', ${(item.groups || []).length})" class="sh-action-btn text-xs font-medium text-stone-500 hover:text-red-700 px-2 py-0.5 rounded-lg hover:bg-red-50 transition inline-flex items-center gap-1" title="Delete Kudos">
                    ${gdIcon("trash", "w-3.5 h-3.5")}<span>Delete</span>
                  </button>
                ` : ""}
              </div>
            </div>

            <div id="comments-stream-box-${item.id}" class="${commentsBoxClass} mt-1 border-t border-amber-900/10">
              ${commentsCount > 0 ? `
                <div class="divide-y divide-amber-900/10">${commentsHtml}</div>
              ` : `
                <p class="text-xs text-stone-500 italic py-0.5">No replies yet. Leave a note below.</p>
              `}
              <form onsubmit="handleCommentSubmit(event, ${item.id})" class="flex gap-2 pt-2">
                <input type="text" placeholder="Add a reply..." required class="flex-1 px-3 py-2 rounded-lg border border-stone-300 font-normal text-sm bg-white focus:border-teal-700 transition">
                <button type="submit" class="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs rounded-lg transition touch-target shrink-0">Reply</button>
              </form>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  // Decluttered editorial feed rows for Events (with left calendar block) & Posts (title-first, 4 clean layers)
  if (!isKudos && !isSinglePage && !isCompactSearch) {
    const isEventRow = itemSubtypes.includes("EVENT") || Boolean(item.event_date);
    const parsedEvDate = isEventRow ? parseEditorialEventDate(item.event_date) : null;
    const compactReplyLabel = isExpanded
      ? (commentsCount > 0 ? "Hide replies" : "Hide reply")
      : (commentsCount > 0 ? `${commentsCount} ${commentsCount === 1 ? "reply" : "replies"}` : "Reply");
    const attachmentsRowHtml = urls.length > 0 ? `
      <div class="pt-1 flex flex-wrap gap-2">
        ${urls.map((u, idx) => {
          const cacheKey = `attachment_${item.id}_${idx}`;
          return `
            <button type="button" onclick="window.openAttachment(window._attachmentCache['${cacheKey}'], 'attachment_${item.id}_${idx}')" class="sh-action-btn inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#f4f1ea] hover:bg-stone-200/70 text-stone-800 font-medium text-xs border border-stone-200 transition">
              ${gdIcon("paperclip", "w-3.5 h-3.5 text-teal-700")}
              <span>${formatAttachmentLabel(u, idx, urls.length)}</span>
            </button>
          `;
        }).join("")}
      </div>
    ` : "";

    const inlineSpacesMeta = allGroups.length > 0 ? `
      <span class="text-stone-300 select-none" aria-hidden="true">·</span>
      <span class="inline-flex flex-wrap items-center gap-x-1">
        <span>in</span>
        ${visibleGroups.map(renderSpaceAnchor).join('<span class="text-stone-300 select-none" aria-hidden="true">·</span>')}
        ${hiddenGroups.length > 0 ? `<button type="button" onclick="this.classList.add('hidden'); const el=this.nextElementSibling; if(el) el.classList.remove('hidden');" class="card-topic-link text-xs font-semibold text-teal-800 hover:underline">+${hiddenGroups.length} more</button><span class="hidden inline-flex items-center gap-x-1">${hiddenGroups.map(renderSpaceAnchor).join('<span class="text-stone-300 select-none" aria-hidden="true">·</span>')}</span>` : ""}
      </span>
    ` : "";

    const bodyAndMetaBlock = `
      <div class="space-y-1.5">
        <div id="post-body-content-${item.id}" data-collapsible-body="${isLongBody ? '1' : '0'}" class="post-rich-content ${isLongBody && !isPostTextExpanded ? 'post-content-collapsed ' : ''}text-stone-700 text-[15px] leading-relaxed break-words">${renderFormattedPostContent(escapeHtml(item.content))}</div>
        ${shouldTruncatePost ? `
          <button type="button" id="btn-toggle-post-text-${item.id}" onclick="togglePostFullText(${item.id})" aria-expanded="${isPostTextExpanded ? 'true' : 'false'}" class="post-expand-btn inline-flex items-center text-teal-800 hover:underline text-xs font-semibold cursor-pointer">
            <span id="post-text-toggle-label-${item.id}">${isPostTextExpanded ? "Show less" : "Read more"}</span>
          </button>
        ` : ""}
        ${hasPostMeta ? `
          <div id="post-meta-compact-${item.id}" class="hidden"></div>
          <div id="post-meta-details-${item.id}" class="${!isPostTextExpanded ? 'hidden ' : ''}mt-2 pt-2.5 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            ${item.target_audience ? `<div class="flex flex-col gap-0.5"><span class="font-medium text-stone-500 inline-flex items-center gap-1">${gdIcon("users", "w-3.5 h-3.5 text-stone-400")}<span>Audience</span></span><span class="font-medium text-stone-800 text-sm">${escapeHtml(item.target_audience)}</span></div>` : ""}
            ${item.target_geography ? `<div class="flex flex-col gap-0.5"><span class="font-medium text-stone-500 inline-flex items-center gap-1">${gdIcon("pin", "w-3.5 h-3.5 text-stone-400")}<span>Area</span></span><span class="font-medium text-stone-800 text-sm">${escapeHtml(item.target_geography)}</span></div>` : ""}
            ${item.contact_info ? `<div class="flex flex-col gap-0.5"><span class="font-medium text-stone-500 inline-flex items-center gap-1">${gdIcon("contact", "w-3.5 h-3.5 text-teal-700")}<span>Contact</span></span><span class="font-medium text-stone-900 text-sm break-words">${linkifyEscapedHtml(escapeHtml(item.contact_info))}</span></div>` : ""}
          </div>
        ` : ""}
        ${attachmentsRowHtml}
      </div>
    `;

    const unifiedBottomBar = `
      <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5">
        <div class="flex flex-wrap items-center gap-1.5">
          ${reactionsHtml}
          <button type="button" onclick="toggleCommentsStream(${item.id})" class="sh-action-btn px-2 py-0.5 rounded-full text-xs font-medium text-stone-600 hover:text-teal-800 hover:bg-stone-100 transition inline-flex items-center gap-1">
            ${gdIcon("message", "w-3.5 h-3.5 text-stone-500")}
            <span id="comments-toggle-icon-${item.id}">${compactReplyLabel}</span>
          </button>
          <button type="button" onclick="copyItemShareLink('${itemLink}')" class="sh-action-btn px-2 py-0.5 rounded-full text-xs font-medium text-stone-500 hover:text-teal-800 hover:bg-stone-100 transition inline-flex items-center gap-1">
            ${gdIcon("link", "w-3.5 h-3.5")}<span>Copy link</span>
          </button>
        </div>
        <div class="flex items-center gap-1 flex-wrap">
          ${currentUser && isEventRow ? `
            <button type="button" data-ev-id="${Number(item.id)}" data-ev-gid="${(item.groups && item.groups.length > 0) ? Number(item.groups[0].id) : ''}" data-ev-title="${escapeHtml(item.title || '')}" data-ev-date="${escapeHtml(item.event_date || '')}" onclick="openLogServiceHoursFromEventBtn(this)" class="sh-action-btn text-xs font-semibold text-teal-800 bg-[#f0f8f6] hover:bg-teal-100/70 border border-teal-200/80 px-2.5 py-0.5 rounded-full transition inline-flex items-center gap-1" title="Log volunteer service hours for this event">
              ${gdIcon("clock", "w-3.5 h-3.5")}<span>Log hours</span>
            </button>
          ` : ""}
          ${currentUser && Number(currentUser.id) !== Number(item.author_id) ? `
            <button type="button" onclick="openReportModal('POST', ${item.id})" class="sh-action-btn text-xs font-medium text-stone-500 hover:text-amber-800 px-2 py-0.5 rounded-lg hover:bg-stone-100 transition inline-flex items-center gap-1" title="Report content">
              ${gdIcon("flag", "w-3.5 h-3.5")}<span>Report</span>
            </button>
          ` : ""}
          ${canDeleteItem ? `
            <button type="button" id="btn-delete-item-${item.id}" onclick="deleteFeedItem(${item.id}, 'POST', ${(item.groups || []).length})" class="sh-action-btn text-xs font-medium text-stone-500 hover:text-red-700 px-2 py-0.5 rounded-lg hover:bg-red-50 transition inline-flex items-center gap-1" title="Delete Post">
              ${gdIcon("trash", "w-3.5 h-3.5")}<span>Delete</span>
            </button>
          ` : ""}
        </div>
      </div>

      <div id="comments-stream-box-${item.id}" class="${commentsBoxClass} mt-1 border-t border-stone-100">
        ${commentsCount > 0 ? `<div class="divide-y divide-stone-100">${commentsHtml}</div>` : `<p class="text-xs text-stone-500 italic py-0.5">No replies yet. Leave a note below.</p>`}
        <form onsubmit="handleCommentSubmit(event, ${item.id})" class="flex gap-2 pt-2">
          <input type="text" placeholder="Add a reply..." required class="flex-1 px-3 py-2 rounded-lg border border-stone-300 font-normal text-sm bg-[#faf8f4] focus:bg-white focus:border-teal-700 transition">
          <button type="submit" class="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs rounded-lg transition touch-target shrink-0">Reply</button>
        </form>
      </div>
    `;

    if (isEventRow) {
      return `
        <article id="feed-card-${item.id}" class="py-5 px-5 sm:px-6 ${cardClass} event-feed-row">
          <div class="flex items-start gap-4">
            <div class="w-14 shrink-0 rounded-lg overflow-hidden border border-teal-800/30 bg-white text-center mt-0.5 shadow-2xs" aria-label="${escapeHtml(item.event_date || 'Community event')}">
              ${parsedEvDate ? `
                <div class="bg-teal-700 text-white text-[10px] font-bold tracking-wider uppercase py-1 leading-none">${parsedEvDate.month}</div>
                <div class="font-heading text-2xl font-semibold text-stone-900 leading-none py-1.5">${parsedEvDate.day}</div>
              ` : `
                <div class="bg-teal-700 text-white text-[10px] font-bold tracking-wider uppercase py-1 leading-none">EVENT</div>
                <div class="py-1.5 flex flex-col items-center justify-center gap-0.5 text-teal-800">
                  ${gdIcon("calendar", "w-4 h-4")}
                  <span class="text-[10px] font-bold tracking-wide uppercase leading-none">TBD</span>
                </div>
              `}
            </div>
            <div class="flex-1 min-w-0 space-y-2">
              <div class="space-y-1.5">
                <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span class="gd-type-pill gd-type-event">${gdIcon("calendar", "w-3 h-3 text-teal-800")}<span>Event</span></span>
                  <span class="font-semibold text-teal-900">${parsedEvDate ? escapeHtml(parsedEvDate.label) : "Upcoming event"}</span>
                  ${rawEventTime ? `<span class="text-stone-300" aria-hidden="true">·</span><span class="font-semibold text-teal-900 inline-flex items-center gap-1">${gdIcon("clock", "w-3.5 h-3.5 text-teal-700")}<span>${escapeHtml(rawEventTime)}</span></span>` : ""}
                </div>
                ${item.title ? `<h2 class="text-lg sm:text-xl font-semibold text-stone-900 tracking-tight leading-snug font-heading"><a href="${itemLink}" class="hover:text-teal-800 transition">${escapeHtml(item.title)}</a></h2>` : ""}
                <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-stone-600">
                  <a href="/#/user/${item.author_id}" class="font-medium text-stone-800 hover:text-teal-800 hover:underline transition">${authorName}</a>
                  ${categoryBadge}
                  ${inlineSpacesMeta}
                </div>
              </div>
              ${bodyAndMetaBlock}
              ${unifiedBottomBar}
            </div>
          </div>
        </article>
      `;
    }

    return `
      <article id="feed-card-${item.id}" class="py-5 px-5 sm:px-6 ${cardClass} post-feed-row space-y-2">
        <div class="space-y-1.5">
          <div class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
            <span class="gd-type-pill gd-type-post">${gdIcon("pen", "w-3 h-3 text-stone-700")}<span>Post</span></span>
            ${categoryBadge}
          </div>
          ${item.title ? `<h2 class="text-lg sm:text-xl font-semibold text-stone-900 tracking-tight leading-snug font-heading"><a href="${itemLink}" class="hover:text-teal-800 transition">${escapeHtml(item.title)}</a></h2>` : ""}
          <div class="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-stone-600">
            <a href="/#/user/${item.author_id}" class="inline-flex items-center gap-1.5 font-medium text-stone-800 hover:text-teal-800 hover:underline transition">
              ${renderMemberAvatar(item.author_avatar, item.author_name || "Anonymous", "w-5 h-5 text-[10px]")}
              <span>${authorName}</span>
            </a>
            <span class="text-stone-300" aria-hidden="true">·</span>
            <span>${renderFormattedTimeTag(item.created_at)}</span>
            ${inlineSpacesMeta}
          </div>
        </div>
        ${bodyAndMetaBlock}
        ${unifiedBottomBar}
      </article>
    `;
  }

  return `
    <article id="feed-card-${item.id}" ${isCompactSearch ? `data-search-card-id="${item.id}"` : ""} class="${isCompactSearch && !isCardExpanded ? 'p-4 sm:p-5 space-y-2.5' : (isSinglePage ? 'p-6 sm:p-8 space-y-5' : 'p-5 sm:p-6 space-y-3')} ${cardClass}">
      
      <!-- Quiet Editorial Kicker & Compact Expand Control -->
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2 flex-wrap min-w-0">
          ${postSubtypeBadge}
          ${categoryBadge}
        </div>
        ${isCompactSearch ? `
          <button type="button" id="btn-expand-card-${item.id}" onclick="toggleSearchCardExpand(${item.id})" class="card-expand-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#f4f1ea] hover:bg-stone-200/70 text-stone-700 border border-stone-200 transition shrink-0">
            <span>${isCardExpanded ? "▲ Collapse Card" : "▼ Expand Card"}</span>
          </button>
        ` : ""}
      </div>

      ${compactSearchHtml}

      <!-- Collapsible Full Card Details -->
      <div id="feed-card-details-${item.id}" class="${isCompactSearch && !isCardExpanded ? 'hidden ' : ''}${isSinglePage ? 'space-y-5' : 'space-y-3'}">

      <!-- Author & Recipient Line -->
      <div class="${isCompactSearch ? 'hidden ' : ''}flex flex-wrap justify-between items-center gap-3">
        <div class="flex items-center space-x-3">
          ${isKudos ? `
            <a href="/#/user/${item.recipient_id}" class="shrink-0">
              ${renderMemberAvatar(item.recipient_avatar || item.author_avatar, item.recipient_name || "Member", "w-10 h-10 text-sm")}
            </a>
            <div>
              ${isSinglePage ? `<h1 class="text-lg sm:text-xl font-semibold text-stone-900 flex items-center flex-wrap gap-1.5">` : `<div class="text-[15px] sm:text-base font-semibold text-stone-900 flex items-center flex-wrap gap-1">`}
                <a href="/#/user/${item.recipient_id}" class="hover:text-teal-800 transition">${recipientName}</a>
                <span class="text-stone-500 font-normal text-sm">received Kudos from</span>
                <a href="/#/user/${item.author_id}" class="hover:text-teal-800 hover:underline font-semibold text-stone-800">${authorName}</a>
              ${isSinglePage ? `</h1>` : `</div>`}
              <div class="text-xs text-stone-500 font-normal pt-0.5 flex flex-wrap items-center gap-x-2">
                <span class="inline-flex items-center gap-1">${gdIcon("clock", "w-3.5 h-3.5 text-stone-400")}${renderFormattedTimeTag(item.created_at)}</span>
                <span class="text-stone-300" aria-hidden="true">·</span>
                <button type="button" onclick="copyItemShareLink('${itemLink}')" class="gd-meta-link text-stone-500 hover:text-teal-800 hover:underline transition font-medium inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0">${gdIcon("link", "w-3.5 h-3.5")}<span>Copy link</span></button>
              </div>
              ${postedInSpacesHtml}
            </div>
          ` : `
            <a href="/#/user/${item.author_id}" class="shrink-0">
              ${renderMemberAvatar(item.author_avatar, item.author_name || "Anonymous", "w-10 h-10 text-sm")}
            </a>
            <div>
              <div class="text-[15px] sm:text-base font-semibold text-stone-900 flex items-center flex-wrap gap-1.5">
                <a href="/#/user/${item.author_id}" class="hover:text-teal-800 transition">${authorName}</a>
                <span class="text-xs text-stone-500 font-normal">shared a post</span>
              </div>
              <div class="text-xs text-stone-500 font-normal pt-0.5 flex flex-wrap items-center gap-x-2">
                <span class="inline-flex items-center gap-1">${gdIcon("clock", "w-3.5 h-3.5 text-stone-400")}${renderFormattedTimeTag(item.created_at)}</span>
                <span class="text-stone-300" aria-hidden="true">·</span>
                <button type="button" onclick="copyItemShareLink('${itemLink}')" class="gd-meta-link text-stone-500 hover:text-teal-800 hover:underline transition font-medium inline-flex items-center gap-1 cursor-pointer bg-transparent border-0 p-0">${gdIcon("link", "w-3.5 h-3.5")}<span>Copy link</span></button>
              </div>
              ${postedInSpacesHtml}
            </div>
          `}
        </div>
      </div>

      <!-- Main Body Content -->
      <div class="space-y-2.5">
        ${!isKudos && item.title && !isCompactSearch ? (isSinglePage ? `<h1 class="text-2xl sm:text-3xl font-semibold text-stone-900 tracking-tight font-heading">${escapeHtml(item.title)}</h1>` : `<h2 class="text-xl sm:text-[1.35rem] font-semibold text-stone-900 tracking-tight leading-snug font-heading"><a href="${itemLink}" class="hover:text-teal-800 transition">${escapeHtml(item.title)}</a></h2>`) : ""}
        ${isKudos ? `
          <div class="space-y-1.5">
            <blockquote class="border-l-2 border-amber-700/45 pl-4 py-0.5 text-stone-800 text-[15px] sm:text-base font-normal leading-relaxed break-words">
              <div id="kudos-body-content-${item.id}" data-collapsible-body="${isLongBody ? '1' : '0'}" class="post-rich-content ${isLongBody && !isPostTextExpanded ? 'post-content-collapsed ' : ''}kudos-rich-content min-w-0">${renderFormattedPostContent(escapeHtml(item.content))}</div>
            </blockquote>
            ${shouldTruncatePost ? `
              <button type="button" id="btn-toggle-post-text-${item.id}" onclick="togglePostFullText(${item.id})" aria-expanded="${isPostTextExpanded ? 'true' : 'false'}" class="post-expand-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-teal-800 hover:bg-stone-100 text-xs font-semibold underline underline-offset-2 transition cursor-pointer">
                <span id="post-text-toggle-label-${item.id}">${isPostTextExpanded ? "Show less" : "Read more"}</span>
              </button>
            ` : ""}
          </div>
        ` : `
          ${(item.event_date || rawEventTime) ? `
            <div class="inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-md bg-[#fdf8ef] text-amber-950 border border-amber-200/80 text-xs font-medium">
              ${item.event_date ? `<span class="inline-flex items-center gap-1">${gdIcon("calendar", "w-3.5 h-3.5 text-amber-700")}<span>${escapeHtml(item.event_date)}</span></span>` : ""}
              ${rawEventTime ? `<span class="inline-flex items-center gap-1">${item.event_date ? "· " : ""}${gdIcon("clock", "w-3.5 h-3.5 text-amber-700")}<span>${escapeHtml(rawEventTime)}</span></span>` : ""}
            </div>
          ` : ""}
          <div class="space-y-1.5">
            <div id="post-body-content-${item.id}" data-collapsible-body="${isLongBody ? '1' : '0'}" class="post-rich-content ${isLongBody && !isPostTextExpanded ? 'post-content-collapsed ' : ''}text-stone-700 text-[15px] sm:text-base font-normal leading-relaxed break-words">${renderFormattedPostContent(escapeHtml(item.content))}</div>
            ${hasPostMeta && !forceFullPostContent ? `
              <div id="post-meta-compact-${item.id}" class="${isPostTextExpanded ? 'hidden ' : ''}flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-medium text-stone-600 pt-0.5">
                ${item.target_geography ? `<span class="inline-flex items-center gap-1">${gdIcon("pin", "w-3.5 h-3.5 text-stone-500")}<span>${escapeHtml(item.target_geography)}</span></span>` : ""}
                ${item.target_audience ? `<span class="inline-flex items-center gap-1">${gdIcon("users", "w-3.5 h-3.5 text-stone-500")}<span>${escapeHtml(item.target_audience)}</span></span>` : ""}
                ${item.contact_info ? `<span class="inline-flex items-center gap-1 text-teal-800 font-medium">${gdIcon("contact", "w-3.5 h-3.5 text-teal-700")}<span>Contact included</span></span>` : ""}
              </div>
            ` : ""}
            ${shouldTruncatePost ? `
              <button type="button" id="btn-toggle-post-text-${item.id}" onclick="togglePostFullText(${item.id})" aria-expanded="${isPostTextExpanded ? 'true' : 'false'}" class="post-expand-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-teal-800 hover:bg-stone-100 text-xs font-semibold underline underline-offset-2 transition cursor-pointer">
                <span id="post-text-toggle-label-${item.id}">${isPostTextExpanded ? "Show less" : "Read more"}</span>
              </button>
            ` : ""}
          </div>
          ${hasPostMeta ? `
            <div id="post-meta-details-${item.id}" class="${!isPostTextExpanded ? 'hidden ' : ''}mt-2 pt-3 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              ${item.target_audience ? `
                <div class="flex flex-col gap-0.5">
                  <span class="font-medium text-stone-500 inline-flex items-center gap-1">${gdIcon("users", "w-3.5 h-3.5 text-stone-400")}<span>Audience</span></span>
                  <span class="font-medium text-stone-800 text-sm">${escapeHtml(item.target_audience)}</span>
                </div>
              ` : ""}
              ${item.target_geography ? `
                <div class="flex flex-col gap-0.5">
                  <span class="font-medium text-stone-500 inline-flex items-center gap-1">${gdIcon("pin", "w-3.5 h-3.5 text-stone-400")}<span>Area</span></span>
                  <span class="font-medium text-stone-800 text-sm">${escapeHtml(item.target_geography)}</span>
                </div>
              ` : ""}
              ${item.contact_info ? `
                <div class="flex flex-col gap-0.5">
                  <span class="font-medium text-stone-500 inline-flex items-center gap-1">${gdIcon("contact", "w-3.5 h-3.5 text-teal-700")}<span>Contact${isEventOrResourceItem ? " · Event / Resource" : ""}</span></span>
                  <span class="font-medium text-stone-900 text-sm break-words">${linkifyEscapedHtml(escapeHtml(item.contact_info))}</span>
                </div>
              ` : ""}
            </div>
          ` : ""}
        `}
        
        ${(() => {
          if (!item.resource_url) return "";
          return `<div class="pt-2 flex flex-wrap gap-2">` + urls.map((u, idx) => {
            const cacheKey = `attachment_${item.id}_${idx}`;
            window._attachmentCache[cacheKey] = u;
            return `
            <button type="button" onclick="window.openAttachment(window._attachmentCache['${cacheKey}'], 'attachment_${item.id}_${idx}')" class="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#f4f1ea] hover:bg-stone-200/70 text-stone-800 font-medium text-sm border border-stone-200 transition touch-target">
              ${gdIcon("paperclip", "w-4 h-4 text-teal-700")}
              <span>${formatAttachmentLabel(u, idx, urls.length)}</span>
            </button>
            `;
          }).join("") + `</div>`;
        })()}
      </div>

      <!-- Calm Reactions & Actions Bar -->
      <div class="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-stone-100">
        <div class="flex flex-wrap items-center gap-1.5">
          ${reactionsHtml}
        </div>
        <div class="flex items-center gap-1.5 flex-wrap">
          ${currentUser && !isKudos && (itemSubtypes.includes("EVENT") || Boolean(item.event_date)) ? `
            <button type="button" data-ev-id="${Number(item.id)}" data-ev-gid="${(item.groups && item.groups.length > 0) ? Number(item.groups[0].id) : ''}" data-ev-title="${escapeHtml(item.title || '')}" data-ev-date="${escapeHtml(item.event_date || '')}" onclick="openLogServiceHoursFromEventBtn(this)" class="sh-action-btn text-xs font-semibold text-teal-800 bg-[#f0f8f6] hover:bg-teal-100/70 border border-teal-200/80 px-2.5 py-1 rounded-lg transition inline-flex items-center gap-1" title="Log volunteer service hours for this event">
              ${gdIcon("clock", "w-3.5 h-3.5")}<span>Log hours</span>
            </button>
          ` : ""}
          ${currentUser && Number(currentUser.id) !== Number(item.author_id) ? `
            <button type="button" onclick="openReportModal('${isKudos ? 'KUDOS' : 'POST'}', ${item.id})" class="sh-action-btn text-xs font-medium text-stone-500 hover:text-amber-800 px-2 py-1 rounded-lg hover:bg-stone-100 transition inline-flex items-center gap-1" title="Report content">
              ${gdIcon("flag", "w-3.5 h-3.5")}<span>Report</span>
            </button>
          ` : ""}
          ${canDeleteItem ? `
            <button type="button" id="btn-delete-item-${item.id}" onclick="deleteFeedItem(${item.id}, '${isKudos ? 'KUDOS' : 'POST'}', ${(item.groups || []).length})" class="sh-action-btn text-xs font-medium text-stone-500 hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50 transition inline-flex items-center gap-1" title="Delete ${isKudos ? 'Kudos' : 'Post'}">
              ${gdIcon("trash", "w-3.5 h-3.5")}<span>Delete</span>
            </button>
          ` : ""}
        </div>
      </div>

      <!-- Flat Hairline Comments Thread -->
      <div class="pt-2 border-t border-stone-100 space-y-2">
        <button type="button" onclick="toggleCommentsStream(${item.id})" class="sh-action-btn w-full flex justify-between items-center text-xs font-medium text-stone-600 hover:text-stone-900 transition">
          <span class="inline-flex items-center gap-1.5">
            ${gdIcon("message", "w-3.5 h-3.5 text-stone-400")}
            <span>Discussion</span>
            <span class="bg-stone-100 text-stone-700 px-1.5 py-0.5 rounded-full text-[11px] font-semibold">${commentsCount}</span>
          </span>
          <span id="comments-toggle-icon-${item.id}" class="text-xs font-semibold text-teal-800 hover:underline">
            ${toggleIconText}
          </span>
        </button>

        <div id="comments-stream-box-${item.id}" class="${commentsBoxClass}">
          ${commentsCount > 0 ? `
            <div class="divide-y divide-stone-100">${commentsHtml}</div>
          ` : `
            <p class="text-sm text-stone-500 italic py-1 text-left">No replies yet. Leave a supportive note below.</p>
          `}

          <form onsubmit="handleCommentSubmit(event, ${item.id})" class="flex gap-2 pt-2 border-t border-stone-100">
            <input type="text" placeholder="Add a comment or word of encouragement..." required class="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 font-normal text-sm sm:text-base bg-[#faf8f4] focus:bg-white focus:border-teal-700 transition">
            <button type="submit" class="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-xl transition touch-target shrink-0">Reply</button>
          </form>
        </div>
      </div>

      </div>
    </article>
  `;
}

/* ================= FEED CARDS LOADING & FILTERING ================= */

async function loadPlatformStats() {
  try {
    const res = await apiFetch("/stats");
    if (res && res.success) {
      demoLoginEnabled = Boolean(
        res.demo_login_enabled || (res.stats && res.stats.demo_login_enabled)
      );
      demoLoginStatusChecked = true;
      if (res.turnstile_site_key !== undefined) {
        turnstileSiteKey = (res.turnstile_enabled && res.turnstile_site_key) ? String(res.turnstile_site_key).trim() : "";
        turnstileConfigLoaded = true;
      }
      syncDemoLoginBanner();
    }
    if (res && res.success && res.stats) {
      const elActs = document.getElementById("stat-acts-of-kindness");
      const elMembers = document.getElementById("stat-community-members");
      const elSpaces = document.getElementById("stat-active-spaces");
      if (elActs && res.stats.acts_of_kindness !== undefined) {
        elActs.textContent = Number(res.stats.acts_of_kindness).toLocaleString();
      }
      if (elMembers && res.stats.community_members !== undefined) {
        elMembers.textContent = Number(res.stats.community_members).toLocaleString();
      }
      if (elSpaces && res.stats.active_spaces !== undefined) {
        elSpaces.textContent = Number(res.stats.active_spaces).toLocaleString();
      }
      const elVols = document.getElementById("stat-active-volunteers");
      const elVolsWrap = document.getElementById("stat-active-volunteers-wrap");
      if (res.stats.active_volunteers !== undefined) {
        const volCount = Number(res.stats.active_volunteers || 0);
        if (volCount > 0) {
          if (elVolsWrap) {
            elVolsWrap.innerHTML = `<span id="stat-active-volunteers">${volCount.toLocaleString()}</span> ${volCount === 1 ? "Volunteer" : "Volunteers"} Ready`;
          } else if (elVols) {
            elVols.textContent = volCount.toLocaleString();
          }
        } else if (elVolsWrap) {
          elVolsWrap.textContent = "Become a Volunteer →";
        }
      }
    }
  } catch (err) {
    console.warn("Could not load dynamic platform stats, keeping default fallbacks.", err);
    const elActs = document.getElementById("stat-acts-of-kindness");
    const elMembers = document.getElementById("stat-community-members");
    const elSpaces = document.getElementById("stat-active-spaces");
    if (elActs && (!elActs.textContent.trim() || elActs.textContent === "...")) elActs.textContent = "0";
    if (elMembers && (!elMembers.textContent.trim() || elMembers.textContent === "...")) elMembers.textContent = "0";
    if (elSpaces && (!elSpaces.textContent.trim() || elSpaces.textContent === "...")) elSpaces.textContent = "0";
  }
}
window.loadPlatformStats = loadPlatformStats;

async function loadLandingPreview(isLoadMore = false) {
  syncMobileFiltersBadge("landing");
  const container = document.getElementById("landing-public-feed-preview") || document.getElementById("landing-preview-feed");
  const loadMoreContainer = document.getElementById("landing-load-more-container");
  if (!container) return;

  const hasFilterOrSearch = isSearchOrTypeFilterActive(true);
  const isCompactSearch = Boolean(landingSearchFilter && landingSearchFilter.trim());
  if (!isLoadMore) {
    chatFilterActive.landing = false;
    landingPreviewOffset = 0;
    expandedSearchCards.clear();
    expandAllSearchCards = false;
    container.innerHTML = `<p class="text-stone-500 font-bold text-center col-span-2 py-8">Loading highlights...</p>`;
    if (loadMoreContainer) loadMoreContainer.innerHTML = "";
  }

  let reqLimit = isCompactSearch ? 25 : landingPreviewLimit;
  let reqOffset = landingPreviewOffset;

  let url = `/feed?sort=smart&limit=${reqLimit}&offset=${reqOffset}&`;
  if (!hasFilterOrSearch && !landingGroupFilter && !landingThemeFilter) {
    url += "exclude_past_events=1&diversify=1&";
  }
  if (landingGroupFilter) url += `group_id=${encodeURIComponent(landingGroupFilter)}&`;
  if (landingTypeFilter) url += `filter_type=${encodeURIComponent(landingTypeFilter)}&`;
  if (landingThemeFilter) url += `theme=${encodeURIComponent(landingThemeFilter)}&`;
  if (landingFormatFilter) url += `subtype=${encodeURIComponent(landingFormatFilter)}&`;
  if (landingCategoryFilter) url += `category=${encodeURIComponent(landingCategoryFilter)}&`;
  if (landingSearchFilter) url += `search=${encodeURIComponent(landingSearchFilter)}&`;

  const searchContext = {
    isCompactSearch,
    query: landingSearchFilter,
    formatFilter: landingFormatFilter,
    categoryFilter: landingCategoryFilter,
    typeFilter: landingTypeFilter
  };

  try {
    const data = await apiFetch(url);
    const feed = data.feed || [];
    syncDynamicCategoryOptions(feed);
    const totalCount = data.total_count !== undefined ? data.total_count : feed.length;
    landingPreviewHasMore = (data.has_more !== undefined) ? data.has_more : (feed.length === reqLimit);

    renderSearchResultsToolbar(totalCount, true);

    if (!isLoadMore) {
      if (feed.length === 0) {
        container.className = "";
        container.innerHTML = renderEditorialEmptyState("No community posts or kudos match yet", "Try clearing a filter or check back soon.");
        if (loadMoreContainer) loadMoreContainer.innerHTML = "";
      } else {
        container.className = "gd-bulletin-stream";
        container.innerHTML = feed.map(item => { try { return renderFeedCard(item, false, searchContext); } catch(err) { console.error("Failed to render preview card:", err, item); return ""; } }).join("");
        renderLandingLoadMoreControls();
      }
    } else {
      if (feed.length > 0) {
        container.insertAdjacentHTML("beforeend", feed.map(item => { try { return renderFeedCard(item, false, searchContext); } catch(err) { console.error("Failed to render preview card:", err, item); return ""; } }).join(""));
      }
      renderLandingLoadMoreControls();
    }
  } catch (err) {
    if (!isLoadMore) {
      container.innerHTML = `<p class="text-center font-bold text-red-600 col-span-2 py-8">Failed to load highlights: ${err.message}</p>`;
    }
  }
}

function renderLandingLoadMoreControls() {
  const loadMoreContainer = document.getElementById("landing-load-more-container");
  if (!loadMoreContainer) return;

  if (landingPreviewHasMore) {
    loadMoreContainer.innerHTML = `
      <button id="landing-load-more-btn" onclick="loadMoreLandingPreview()" class="px-6 py-2.5 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 font-semibold text-sm rounded-full transition inline-flex items-center gap-2 touch-target">
        <span>Load more posts &amp; kudos</span>
      </button>
    `;
  } else {
    loadMoreContainer.innerHTML = `
      <div class="py-4 text-center">
        <p class="text-stone-500 font-medium text-sm">You're all caught up.</p>
      </div>
    `;
  }
}

async function loadMoreLandingPreview() {
  if (isLoadingMoreLandingPreview || !landingPreviewHasMore) return;
  isLoadingMoreLandingPreview = true;
  const loadMoreBtn = document.getElementById("landing-load-more-btn");
  if (loadMoreBtn) {
    loadMoreBtn.disabled = true;
    loadMoreBtn.innerHTML = `<span>Loading...</span>`;
  }
  landingPreviewOffset += landingPreviewLimit;
  await loadLandingPreview(true);
  isLoadingMoreLandingPreview = false;
}

async function loadFeed(isLoadMore = false, isReload = false) {
  if (sessionPromise) {
    try { await sessionPromise; } catch (_) {}
  }
  syncMobileFiltersBadge("feed");
  checkPendingInvitations();
  if (!isLoadMore) loadOnboardingChecklist();
  const container = document.getElementById("feed-items-container");
  const loadMoreContainer = document.getElementById("feed-load-more-container");
  if (!container) return;

  const isCompactSearch = Boolean(currentSearch && currentSearch.trim());

  if (!isLoadMore && !isReload) {
    chatFilterActive.feed = false;
    feedOffset = 0;
    displayedFeedLimit = isCompactSearch ? 25 : 4;
    expandedSearchCards.clear();
    expandAllSearchCards = false;
    container.innerHTML = `<p class="text-center font-bold text-xl text-stone-500 py-12">Loading feed...</p>`;
    if (loadMoreContainer) loadMoreContainer.innerHTML = "";
  }

  let baseLimit = isCompactSearch ? 25 : feedLimit;
  let reqLimit = isLoadMore ? baseLimit : (isReload ? displayedFeedLimit : baseLimit);
  let reqOffset = isLoadMore ? feedOffset : 0;

  let url = `/feed?sort=${currentSortMode}&limit=${reqLimit}&offset=${reqOffset}&`;
  if (currentTheme) url += `theme=${encodeURIComponent(currentTheme)}&`;
  if (currentFormatFilter) url += `subtype=${encodeURIComponent(currentFormatFilter)}&`;
  if (currentCategoryFilter) url += `category=${encodeURIComponent(currentCategoryFilter)}&`;
  if (currentGroupFilter) url += `group_id=${encodeURIComponent(currentGroupFilter)}&`;
  if (currentSearch) url += `search=${encodeURIComponent(currentSearch)}&`;
  if (currentTypeFilter) url += `filter_type=${encodeURIComponent(currentTypeFilter)}&`;
  let userIdToFilter = currentFilterUserId || (currentUser ? currentUser.id : null);
  if (currentMyKudosMode === "received" && userIdToFilter) url += `recipient_id=${userIdToFilter}&filter_type=KUDOS&`;
  if (currentMyKudosMode === "given" && userIdToFilter) url += `author_id=${userIdToFilter}&filter_type=KUDOS&`;
  if (currentMyPostsMode === "authored" && userIdToFilter) url += `author_id=${userIdToFilter}&filter_type=POST&`;

  const searchContext = {
    isCompactSearch,
    query: currentSearch,
    formatFilter: currentFormatFilter,
    categoryFilter: currentCategoryFilter,
    typeFilter: currentTypeFilter
  };

  try {
    const data = await apiFetch(url);
    const feed = data.feed || [];
    syncDynamicCategoryOptions(feed);
    const totalCount = data.total_count !== undefined ? data.total_count : feed.length;
    feedHasMore = (data.has_more !== undefined) ? data.has_more : (feed.length === reqLimit);

    if (!isLoadMore) {
      if (feed.length === 0) {
        if (currentGroupFilter === "my_spaces") {
          currentGroupFilter = "";
          const gSel = document.getElementById("feed-group-select");
          if (gSel) gSel.value = "";
          return loadFeed(isLoadMore, isReload);
        }
        renderSearchResultsToolbar(0, false);
        let emptyTitle = "Nothing matches those filters yet";
        let emptySubtitle = "Try loosening a filter or check back soon as neighbors share new posts and kudos.";
        if (currentTypeFilter === "KUDOS") {
          emptyTitle = "No Kudos match yet";
          emptySubtitle = "Clear a filter or be the first to thank a neighbor.";
        } else if (currentTypeFilter === "POST") {
          emptyTitle = "No posts match yet";
          emptySubtitle = "Clear a filter or share a local update, guide, or event.";
        }
        container.className = "";
        container.innerHTML = renderEditorialEmptyState(
          emptyTitle,
          emptySubtitle,
          `<button onclick="clearAllFilters()" class="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-full transition">Reset filters</button>`
        );
        if (loadMoreContainer) loadMoreContainer.innerHTML = "";
      } else {
        renderSearchResultsToolbar(totalCount, false);
        container.className = "gd-bulletin-stream";
        container.innerHTML = feed.map(item => { try { return renderFeedCard(item, false, searchContext); } catch(err) { console.error("Failed to render feed card:", err, item); return ""; } }).join("");
        renderLoadMoreControls();
      }
    } else {
      if (feed.length > 0) {
        container.insertAdjacentHTML("beforeend", feed.map(item => { try { return renderFeedCard(item, false, searchContext); } catch(err) { console.error("Failed to render feed card:", err, item); return ""; } }).join(""));
        displayedFeedLimit = feedOffset + feed.length;
      }
      renderLoadMoreControls();
    }
  } catch (err) {
    if (!isLoadMore) {
      if (currentGroupFilter) {
        currentGroupFilter = "";
        const gSel = document.getElementById("feed-group-select");
        if (gSel) gSel.value = "";
        return loadFeed(isLoadMore, isReload);
      }
      container.className = "";
      container.innerHTML = renderEditorialEmptyState("We couldn't load the feed right now", `Something got in the way on our end (${escapeHtml(err.message)}). Refreshing usually clears it up.`);
    }
  }
}

function renderLoadMoreControls() {
  const loadMoreContainer = document.getElementById("feed-load-more-container");
  if (!loadMoreContainer) return;

  if (feedHasMore) {
    loadMoreContainer.innerHTML = `
      <button id="load-more-btn" onclick="loadMoreFeed()" class="px-6 py-2.5 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 font-semibold text-sm rounded-full transition inline-flex items-center gap-2 touch-target">
        <span>Load more posts &amp; kudos</span>
      </button>
    `;
  } else {
    loadMoreContainer.innerHTML = `
      <div class="py-4 text-center">
        <p class="text-stone-500 font-medium text-sm">You're all caught up.</p>
      </div>
    `;
  }
}

async function loadMoreFeed() {
  if (isLoadingMoreFeed || !feedHasMore) return;
  isLoadingMoreFeed = true;
  const loadMoreBtn = document.getElementById("load-more-btn");
  if (loadMoreBtn) {
    loadMoreBtn.disabled = true;
    loadMoreBtn.innerHTML = `<span>Loading...</span>`;
  }
  feedOffset += feedLimit;
  await loadFeed(true, false);
  isLoadingMoreFeed = false;
}

function filterByTheme(th) {
  if (th !== "" && currentTheme === th) {
    currentTheme = "";
  } else {
    currentTheme = th;
  }
  document.querySelectorAll(".theme-pill").forEach(el => {
    const onclickAttr = el.getAttribute("onclick") || "";
    if (currentTheme !== "" && onclickAttr.includes(`'${currentTheme}'`)) {
      el.className = "theme-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-sm bg-teal-700 text-white transition touch-target";
    } else if (currentTheme === "" && onclickAttr.includes("''")) {
      el.className = "theme-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-sm bg-stone-900 text-white transition touch-target";
    } else {
      el.className = "theme-pill shrink-0 px-3 py-1 rounded-lg font-medium text-sm bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 transition touch-target";
    }
  });
  updateThemePillsCollapseUI();
  loadFeed();
}

function filterByFormat(fmt) {
  if (currentFormatFilter === fmt) {
    currentFormatFilter = "";
  } else {
    currentFormatFilter = fmt;
    if (currentTypeFilter === "KUDOS") {
      currentTypeFilter = "";
      const tSel = document.getElementById("feed-type-select");
      if (tSel) tSel.value = "";
    }
  }
  document.querySelectorAll(".format-pill").forEach(el => {
    const onclickAttr = el.getAttribute("onclick") || "";
    if (currentFormatFilter !== "" && onclickAttr.includes(`'${currentFormatFilter}'`)) {
      el.className = "format-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-xs bg-teal-700 text-white transition border border-teal-700 inline-flex items-center gap-1.5";
    } else {
      el.className = "format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
    }
  });
  updateThemePillsCollapseUI();
  loadFeed();
}
window.filterByFormat = filterByFormat;

let isThemePillsCollapsed = false;
let isLandingThemePillsCollapsed = false;

function toggleThemePillsBar(forceState) {
  if (typeof forceState === "boolean") {
    isThemePillsCollapsed = forceState;
  } else {
    isThemePillsCollapsed = !isThemePillsCollapsed;
  }
  updateThemePillsCollapseUI();
}
window.toggleThemePillsBar = toggleThemePillsBar;

function updateThemePillsCollapseUI() {
  const pillsBar = document.getElementById("theme-pills-bar");
  const toggleBtn = document.getElementById("btn-toggle-theme-pills");
  const toggleIcon = document.getElementById("theme-pills-toggle-icon");
  const indicator = document.getElementById("theme-pills-active-indicator");

  if (!pillsBar) return;

  const hasActive = Boolean(currentTheme || currentFormatFilter);

  if (isThemePillsCollapsed) {
    pillsBar.classList.add("hidden");
    if (toggleIcon) toggleIcon.textContent = "▼";
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", "false");
      if (hasActive) {
        toggleBtn.className = "hidden px-4 py-3 rounded-xl border border-amber-400 font-bold text-sm bg-amber-50 text-amber-900 transition items-center justify-center space-x-2 shrink-0 touch-target shadow-xs";
      } else {
        toggleBtn.className = "hidden px-4 py-3 rounded-xl border border-slate-300 font-bold text-sm bg-slate-50 hover:bg-slate-100 text-slate-700 transition items-center justify-center space-x-2 shrink-0 touch-target";
      }
    }
  } else {
    pillsBar.classList.remove("hidden");
    if (toggleIcon) toggleIcon.textContent = "▲";
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", "true");
      if (hasActive) {
        toggleBtn.className = "hidden px-4 py-3 rounded-xl border border-amber-400 font-bold text-sm bg-amber-50 text-amber-900 transition items-center justify-center space-x-2 shrink-0 touch-target shadow-xs";
      } else {
        toggleBtn.className = "hidden px-4 py-3 rounded-xl border border-slate-300 font-bold text-sm bg-white hover:bg-slate-50 text-slate-700 transition items-center justify-center space-x-2 shrink-0 touch-target";
      }
    }
  }

  if (indicator) {
    if (hasActive) {
      indicator.classList.remove("hidden");
    } else {
      indicator.classList.add("hidden");
    }
  }
}

function syncDynamicCategoryOptions(items = []) {
  if (!Array.isArray(items) || items.length === 0) return;
  const selects = [
    document.getElementById("feed-category-select"),
    document.getElementById("landing-category-select")
  ].filter(Boolean);
  const postCategorySelect = document.getElementById("post-category");

  items.forEach(item => {
    const cat = (item && item.category) ? String(item.category).trim() : "";
    if (!cat || cat === "__custom__") return;
    selects.forEach(sel => {
      const exists = Array.from(sel.options).some(opt => opt.value.toLowerCase() === cat.toLowerCase());
      if (!exists) {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        sel.appendChild(opt);
      }
    });
    if (postCategorySelect && postCategorySelect.tagName === "SELECT") {
      const existsInPostSelect = Array.from(postCategorySelect.options).some(opt => opt.value.toLowerCase() === cat.toLowerCase());
      if (!existsInPostSelect) {
        const opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat;
        const customOpt = postCategorySelect.querySelector('option[value="__custom__"]');
        postCategorySelect.insertBefore(opt, customOpt || null);
      }
    }
  });
}
window.syncDynamicCategoryOptions = syncDynamicCategoryOptions;

function filterByGroup(gid) {
  currentGroupFilter = gid;
  loadFeed();
}

function filterByCategory(cat) {
  currentCategoryFilter = cat || "";
  const cSel = document.getElementById("feed-category-select");
  if (cSel) {
    if (currentCategoryFilter) syncDynamicCategoryOptions([{ category: currentCategoryFilter }]);
    cSel.value = currentCategoryFilter;
  }
  loadFeed();
}
window.filterByCategory = filterByCategory;

function filterLandingByCategory(cat) {
  landingCategoryFilter = cat || "";
  const cSel = document.getElementById("landing-category-select");
  if (cSel) {
    if (landingCategoryFilter) syncDynamicCategoryOptions([{ category: landingCategoryFilter }]);
    cSel.value = landingCategoryFilter;
  }
  loadLandingPreview();
}
window.filterLandingByCategory = filterLandingByCategory;

function filterByType(type) {
  currentTypeFilter = type;
  if (type === "KUDOS") {
    currentFormatFilter = "";
    document.querySelectorAll(".format-pill").forEach(el => {
      el.className = "format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
    });
  }
  currentMyKudosMode = "";
  currentMyPostsMode = "";
  loadFeed();
}

async function getUsernameForIdAsync(targetId) {
  if (!targetId && currentUser) return currentUser.username;
  if (currentUser && currentUser.id === Number(targetId)) return currentUser.username;
  if (activeProfileData && activeProfileData.user && activeProfileData.user.id === Number(targetId)) {
    return activeProfileData.user.username;
  }
  const uObj = allUsersCache.find(u => u.id === Number(targetId));
  if (uObj) return uObj.username;
  try {
    const data = await apiFetch(`/users/${targetId}`);
    if (data && data.user) return data.user.username;
  } catch(e) {}
  return currentUser ? currentUser.username : "Maya_Lin";
}

async function filterFeedByMyKudos(mode, targetUserId = null) {
  currentFilterUserId = targetUserId || (currentUser ? currentUser.id : null);
  currentMyPostsMode = "";
  if (mode === "all") {
    currentMyKudosMode = "";
    currentTypeFilter = "";
    currentFilterUserId = null;
    currentSearch = "";
    const sInput = document.getElementById("feed-search-input");
    if (sInput) sInput.value = "";
    const clearBtn = document.getElementById("feed-search-clear-btn");
    if (clearBtn) clearBtn.classList.add("hidden");
    showToast("🔄 Showing all community feed items.");
  } else {
    currentMyKudosMode = mode;
    currentTypeFilter = "KUDOS";
    const typeSel = document.getElementById("feed-type-select");
    if (typeSel) typeSel.value = "KUDOS";
    const username = await getUsernameForIdAsync(currentFilterUserId);
    currentSearch = `author:${username}`;
    const sInput = document.getElementById("feed-search-input");
    if (sInput) sInput.value = currentSearch;
    const clearBtn = document.getElementById("feed-search-clear-btn");
    if (clearBtn) clearBtn.classList.remove("hidden");
    showToast(mode === "received" ? `📥 Filtering by Kudos received by ${username}!` : `📤 Filtering by Kudos given by ${username}!`);
  }
  if (window.location.hash !== "#/feed" && window.location.hash !== "#/" && window.location.hash !== "") {
    navigateTo("/feed");
  } else {
    loadFeed();
  }
}

async function filterFeedByMyPosts(mode, targetUserId = null) {
  currentFilterUserId = targetUserId || (currentUser ? currentUser.id : null);
  currentMyKudosMode = "";
  if (mode === "all") {
    currentMyPostsMode = "";
    currentTypeFilter = "";
    currentFilterUserId = null;
    currentSearch = "";
    const sInput = document.getElementById("feed-search-input");
    if (sInput) sInput.value = "";
    const clearBtn = document.getElementById("feed-search-clear-btn");
    if (clearBtn) clearBtn.classList.add("hidden");
    showToast("🔄 Showing all community feed items.");
  } else {
    currentMyPostsMode = "authored";
    currentTypeFilter = "POST";
    currentGroupFilter = "";
    const typeSel = document.getElementById("feed-type-select");
    if (typeSel) typeSel.value = "POST";
    const grpSel = document.getElementById("feed-group-select");
    if (grpSel) grpSel.value = "";
    const username = await getUsernameForIdAsync(currentFilterUserId);
    currentSearch = `author:${username}`;
    const sInput = document.getElementById("feed-search-input");
    if (sInput) sInput.value = currentSearch;
    const clearBtn = document.getElementById("feed-search-clear-btn");
    if (clearBtn) clearBtn.classList.remove("hidden");
    showToast(`📂 Filtering by Posts authored by ${username}!`);
  }
  if (window.location.hash !== "#/feed" && window.location.hash !== "#/" && window.location.hash !== "") {
    navigateTo("/feed");
  } else {
    loadFeed();
  }
}

function triggerFeedSearchNow() {
  clearTimeout(feedSearchDebounceTimer);
  const sInput = document.getElementById("feed-search-input");
  const clearBtn = document.getElementById("feed-search-clear-btn");
  const val = sInput ? sInput.value.trim() : "";
  if (clearBtn) {
    if (val.length > 0) clearBtn.classList.remove("hidden");
    else clearBtn.classList.add("hidden");
  }
  if (!val && !currentSearch && sInput) {
    try { sInput.focus(); } catch (_) {}
    return;
  }
  currentSearch = val;
  if (!currentSearch || !currentSearch.toLowerCase().includes("author:")) {
    currentFilterUserId = null;
    currentMyPostsMode = "";
    currentMyKudosMode = "";
  }
  if (val) {
    recordSiteActivity("search_filter", "/feed", { query_len: val.length });
  }
  loadFeed();
}
window.triggerFeedSearchNow = triggerFeedSearchNow;

function triggerLandingSearchNow() {
  clearTimeout(landingSearchDebounceTimer);
  const sInput = document.getElementById("landing-search-input");
  const clearBtn = document.getElementById("landing-search-clear-btn");
  const val = sInput ? sInput.value.trim() : "";
  if (clearBtn) {
    if (val.length > 0) clearBtn.classList.remove("hidden");
    else clearBtn.classList.add("hidden");
  }
  if (!val && !landingSearchFilter && sInput) {
    try { sInput.focus(); } catch (_) {}
    return;
  }
  landingSearchFilter = val;
  loadLandingPreview();
}
window.triggerLandingSearchNow = triggerLandingSearchNow;

function clearFeedSearchInput() {
  const sInput = document.getElementById("feed-search-input");
  if (sInput) sInput.value = "";
  const clearBtn = document.getElementById("feed-search-clear-btn");
  if (clearBtn) clearBtn.classList.add("hidden");
  clearAllFilters();
}
window.clearFeedSearchInput = clearFeedSearchInput;

function clearLandingSearchInput() {
  const sInput = document.getElementById("landing-search-input");
  if (sInput) sInput.value = "";
  const clearBtn = document.getElementById("landing-search-clear-btn");
  if (clearBtn) clearBtn.classList.add("hidden");
  const tSel = document.getElementById("landing-type-select");
  if (tSel) tSel.value = "";
  const cSel = document.getElementById("landing-category-select");
  if (cSel) cSel.value = "";
  landingSearchFilter = "";
  landingFormatFilter = "";
  landingCategoryFilter = "";
  landingTypeFilter = "";
  document.querySelectorAll(".landing-format-pill").forEach(el => {
    el.className = "landing-format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
  });
  loadLandingPreview();
}
window.clearLandingSearchInput = clearLandingSearchInput;

function changeSortMode(mode) {
  currentSortMode = mode || "smart";
  loadFeed();
}
window.changeSortMode = changeSortMode;

function clearAllFilters() {
  currentTheme = "";
  currentFormatFilter = "";
  currentCategoryFilter = "";
  currentGroupFilter = "";
  currentSortMode = "smart";
  currentSearch = "";
  currentTypeFilter = "";
  currentMyKudosMode = "";
  currentMyPostsMode = "";
  currentFilterUserId = null;
  const sInput = document.getElementById("feed-search-input");
  if (sInput) sInput.value = "";
  const gSel = document.getElementById("feed-group-select");
  if (gSel) gSel.value = "";
  const cSel = document.getElementById("feed-category-select");
  if (cSel) cSel.value = "";
  const tSel = document.getElementById("feed-type-select");
  if (tSel) tSel.value = "";
  document.querySelectorAll(".format-pill").forEach(el => {
    el.className = "format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
  });
  filterByTheme("");
}

async function populateGroupFilterDropdown() {
  const sel = document.getElementById("feed-group-select");
  const landingSel = document.getElementById("landing-group-select");
  if (!sel && !landingSel) return;
  try {
    const data = await apiFetch("/groups");
    const groups = data.groups || [];
    allGroupsCache = groups;
    const landingSpacesStrip = document.getElementById("landing-spaces-strip-links");
    if (landingSpacesStrip && groups.length > 0) {
      landingSpacesStrip.innerHTML = groups.slice(0, 6).map(g =>
        `<a href="/#/group/${Number(g.id)}" class="hover:text-teal-800 hover:underline transition font-medium">${escapeHtml(formatSpaceLinkLabel(g.name))}</a>`
      ).join("");
    }
    if (landingSel) {
      let landingHtml = `<option value="">All Spaces</option>` +
        groups.map(g => `<option value="${g.id}">👥 ${g.name}</option>`).join("");
      landingSel.innerHTML = landingHtml;
      if (landingGroupFilter) {
        landingSel.value = landingGroupFilter;
      }
    }
    if (!sel) return;
    let html = "";
    if (currentUser) {
      html += `<option value="my_spaces">⭐ My Spaces (All Joined)</option>`;
      html += `<option value="">All Spaces</option>`;
      const joined = groups.filter(g => g.is_joined);
      const others = groups.filter(g => !g.is_joined);
      if (joined.length > 0) {
        html += `<optgroup label="My Joined Spaces">` +
          joined.map(g => `<option value="${g.id}">👥 ${g.name}</option>`).join("") +
          `</optgroup>`;
      }
      if (others.length > 0) {
        html += `<optgroup label="Other Community Spaces">` +
          others.map(g => `<option value="${g.id}">👥 ${g.name}</option>`).join("") +
          `</optgroup>`;
      }
    } else {
      html += `<option value="">All Spaces</option>`;
      html += groups.map(g => `<option value="${g.id}">👥 ${g.name}</option>`).join("");
    }
    sel.innerHTML = html;
    if (currentGroupFilter) {
      sel.value = currentGroupFilter;
    }
  } catch (err) {}
}

/* ================= SINGLE ITEM VIEW (DIRECT URL) ================= */

async function loadSingleItemView(id) {
  if (sessionPromise) {
    try { await sessionPromise; } catch (_) {}
  }
  const container = document.getElementById("single-item-container");
  if (!container) return;
  container.innerHTML = `<p class="text-center font-bold text-xl text-stone-600 py-12">Loading post...</p>`;
  try {
    const data = await apiFetch(`/feed/${id}`);
    const it = data.item;
    if (it) {
      const pageLabel = it.item_type === "KUDOS"
        ? `Kudos for ${it.recipient_name || "Community Member"}`
        : (it.title || "Community Post");
      setPageTitle(pageLabel);
    }
    container.innerHTML = renderFeedCard(data.item, false, { forceExpandContent: true, isSinglePage: true });
  } catch (err) {
    container.innerHTML = `
      <div class="bg-white p-12 rounded-3xl border-2 border-red-200 text-center space-y-4">
        <div class="text-6xl">❌</div>
        <h2 class="text-3xl font-black text-stone-800">Kudos or Post Not Found</h2>
        <p class="text-lg text-stone-600">The requested direct link may be invalid or expired.</p>
        <button onclick="navigateTo('/feed')" class="px-6 py-3 bg-amber-600 text-white font-bold rounded-xl">Return to Feed</button>
      </div>
    `;
  }
}

/* ================= CONTENT CREATION WIZARDS ================= */

function getCurrentSpaceContextId() {
  if (window.location.hash && window.location.hash.startsWith("#/create-post")) {
    const qIdx = window.location.hash.indexOf("?");
    if (qIdx !== -1) {
      const params = new URLSearchParams(window.location.hash.slice(qIdx + 1));
      const gid = parseInt(params.get("group_id") || "");
      if (!isNaN(gid)) return gid;
    }
    return postComposerOriginGroupId || null;
  }
  if (window.location.hash && (window.location.hash.startsWith("#/give-kudos") || window.location.hash.startsWith("#/send-kudos"))) {
    const qIdx = window.location.hash.indexOf("?");
    if (qIdx !== -1) {
      const params = new URLSearchParams(window.location.hash.slice(qIdx + 1));
      const gid = parseInt(params.get("group_id") || params.get("space") || "", 10);
      if (!isNaN(gid)) return gid;
    }
    return kudosComposerOriginGroupId || null;
  }
  if (window.location.hash && window.location.hash.startsWith("#/group/")) {
    const raw = window.location.hash.replace("#/group/", "").split("/")[0].split("?")[0];
    const id = parseInt(raw);
    if (!isNaN(id)) return id;
  }
  if (typeof activeGroupId !== "undefined" && activeGroupId) {
    const id = parseInt(activeGroupId);
    if (!isNaN(id)) return id;
  }
  if (typeof activeGroupData !== "undefined" && activeGroupData && activeGroupData.id) {
    return parseInt(activeGroupData.id);
  }
  return null;
}

/* Give Kudos Dedicated Page & Autocomplete (Req #4) */
async function populateKudosModal(hashParams = null, explicitGroupId = null) {
  switchKudosEditorMode("write");
  const kPopover = document.getElementById("kudos-insert-link-popover");
  if (kPopover) kPopover.classList.add("hidden");
  const recipInput = document.getElementById("kudos-recipient-input");
  const recipIdHidden = document.getElementById("kudos-recipient-id");
  const sugBox = document.getElementById("kudos-recipient-suggestions");
  if (recipInput) recipInput.value = "";
  if (recipIdHidden) recipIdHidden.value = "";
  if (sugBox) sugBox.classList.add("hidden");

  const container = document.getElementById("kudos-groups-list");
  const currentSpaceId = explicitGroupId || getCurrentSpaceContextId();
  const matchedSpaceName = (typeof activeGroupData !== "undefined" && activeGroupData && Number(activeGroupData.id) === Number(currentSpaceId))
    ? activeGroupData.name
    : "";
  const spaceName = matchedSpaceName || "this Space";

  const backLabel = document.getElementById("btn-back-give-kudos-label");
  const spaceBadge = document.getElementById("give-kudos-space-context-badge");
  if (currentSpaceId) {
    if (backLabel) backLabel.textContent = "← Back to Space";
    if (spaceBadge) {
      spaceBadge.textContent = matchedSpaceName ? `👥 Space: ${matchedSpaceName}` : `👥 Space #${currentSpaceId}`;
      spaceBadge.classList.remove("hidden");
    }
  } else {
    if (backLabel) backLabel.textContent = "← Back to Feed";
    if (spaceBadge) {
      spaceBadge.textContent = "";
      spaceBadge.classList.add("hidden");
    }
  }

  if (container) {
    if (currentSpaceId) {
      container.innerHTML = `<p class="text-stone-500 font-medium text-sm p-2">Select a recipient to tag <strong>${escapeHtml(spaceName)}</strong>.</p>`;
    } else {
      container.innerHTML = `<p class="text-stone-500 font-medium text-sm p-2">Select a recipient to see shared Spaces.</p>`;
    }
  }

  try {
    const data = await apiFetch("/users");
    allUsersCache = data.users || [];
  } catch (err) {}

  let presetRecip = pendingKudosRecipient;
  pendingKudosRecipient = null;
  if (!presetRecip && hashParams) {
    const qRecipId = parseInt(hashParams.get("recipient_id") || "", 10);
    const qRecipName = (hashParams.get("recipient") || "").trim();
    if (!isNaN(qRecipId) && qRecipId > 0) {
      const found = allUsersCache.find(u => Number(u.id) === qRecipId);
      if (found && (!currentUser || Number(found.id) !== Number(currentUser.id))) {
        presetRecip = { id: found.id, username: found.username, email: found.email || "" };
      } else if (qRecipName) {
        presetRecip = { id: qRecipId, username: qRecipName, email: "" };
      }
    } else if (qRecipName) {
      const lower = qRecipName.toLowerCase();
      const found = allUsersCache.find(u =>
        (!currentUser || Number(u.id) !== Number(currentUser.id)) &&
        ((u.username && u.username.toLowerCase() === lower) || (u.email && u.email.toLowerCase() === lower))
      );
      if (found) {
        presetRecip = { id: found.id, username: found.username, email: found.email || "" };
      }
    }
  }
  if (presetRecip && presetRecip.id) {
    selectKudosRecipient(presetRecip.id, presetRecip.username, presetRecip.email || "");
  }
}

function handleKudosRecipientSearch(query) {
  const sugBox = document.getElementById("kudos-recipient-suggestions");
  if (!sugBox) return;
  const term = query.trim().toLowerCase();
  if (!term || !allUsersCache.length) {
    sugBox.classList.add("hidden");
    return;
  }

  const matches = allUsersCache.filter(u => 
    (!currentUser || u.id !== currentUser.id) &&
    ((u.username && u.username.toLowerCase().includes(term)) ||
     (u.email && u.email.toLowerCase().includes(term)))
  ).slice(0, 6);

  if (matches.length === 0) {
    sugBox.classList.add("hidden");
    return;
  }

  sugBox.innerHTML = matches.map(u => `
    <div data-uid="${Number(u.id)}" data-uname="${escapeHtml(u.username || '')}" data-uemail="${escapeHtml(u.email || '')}" onclick="selectKudosRecipient(Number(this.dataset.uid), this.dataset.uname, this.dataset.uemail)" class="px-4 py-3 hover:bg-amber-50 cursor-pointer flex items-center space-x-3 transition">
      <img src="${escapeHtml(sanitizeSafeHttpUrl(u.avatar_url))}" alt="${escapeHtml(u.username)}" class="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0">
      <div class="truncate text-left flex-1">
        <strong class="text-sm font-black text-slate-900 block truncate">${escapeHtml(u.username)}</strong>
        ${u.email ? `<span class="text-xs font-semibold text-amber-700 block truncate">${escapeHtml(u.email)}</span>` : ""}
      </div>
    </div>
  `).join("");
  sugBox.classList.remove("hidden");
}

function selectKudosRecipient(id, username, email) {
  const recipInput = document.getElementById("kudos-recipient-input");
  const recipIdHidden = document.getElementById("kudos-recipient-id");
  const sugBox = document.getElementById("kudos-recipient-suggestions");
  if (recipInput) recipInput.value = username;
  if (recipIdHidden) recipIdHidden.value = id;
  if (sugBox) sugBox.classList.add("hidden");
  updateKudosGroupCheckboxes();
}
function presetKudosRecipient(id, username, email = "") {
  pendingKudosRecipient = { id, username, email };
  selectKudosRecipient(id, username, email);
  if (window.location.hash && window.location.hash.startsWith("#/give-kudos")) {
    const qIdx = window.location.hash.indexOf("?");
    const params = new URLSearchParams(qIdx === -1 ? "" : window.location.hash.slice(qIdx + 1));
    if (id) params.set("recipient_id", String(id));
    if (username) params.set("recipient", String(username));
    const newHash = `#/give-kudos?${params.toString()}`;
    try {
      window.history.replaceState(null, "", "/" + newHash);
    } catch (_) {}
  }
}
window.handleKudosRecipientSearch = handleKudosRecipientSearch;
window.selectKudosRecipient = selectKudosRecipient;
window.presetKudosRecipient = presetKudosRecipient;

document.addEventListener("click", e => {
  const sugBox = document.getElementById("kudos-recipient-suggestions");
  const input = document.getElementById("kudos-recipient-input");
  if (sugBox && !sugBox.classList.contains("hidden") && e.target !== input && !sugBox.contains(e.target)) {
    sugBox.classList.add("hidden");
  }
});

async function updateKudosGroupCheckboxes() {
  const container = document.getElementById("kudos-groups-list");
  const recipIdHidden = document.getElementById("kudos-recipient-id");
  if (!container || !recipIdHidden) return;
  const targetId = recipIdHidden.value;
  const currentSpaceId = getCurrentSpaceContextId();
  if (!targetId) {
    const spaceName = (typeof activeGroupData !== "undefined" && activeGroupData && activeGroupData.name) ? activeGroupData.name : "this Space";
    if (currentSpaceId) {
      container.innerHTML = `<p class="text-stone-500 font-medium text-sm p-2">Select a recipient to tag <strong>${spaceName}</strong>.</p>`;
    } else {
      container.innerHTML = `<p class="text-stone-500 font-medium text-sm p-2">Select a recipient to see shared Spaces.</p>`;
    }
    return;
  }
  try {
    const data = await apiFetch(`/groups/joined?target_user_id=${targetId}`);
    const groups = data.groups || [];
    if (groups.length === 0) {
      container.innerHTML = `<p class="text-stone-500 font-medium text-sm p-2">You and this member do not share any common Spaces yet.</p>`;
    } else {
      container.innerHTML = groups.map(g => {
        const isChecked = (currentSpaceId && parseInt(currentSpaceId) === g.id) ? "checked" : "";
        return `
          <label class="inline-flex items-center space-x-2 px-3 py-2 rounded-xl bg-white border-2 border-stone-200 font-bold text-sm cursor-pointer hover:bg-amber-50 hover:border-amber-400 transition touch-target">
            <input type="checkbox" name="kudos-group" value="${g.id}" ${isChecked} class="w-5 h-5 text-amber-600 rounded">
            <span>${g.name}</span>
          </label>
        `;
      }).join("");
    }
  } catch (err) {
    container.innerHTML = `<p class="text-stone-500 font-medium text-sm p-2">Failed to load common Spaces.</p>`;
  }
}

async function handleGiveKudos(e) {
  e.preventDefault();
  const recipient_id = parseInt(document.getElementById("kudos-recipient-id").value);
  const content = document.getElementById("kudos-content").value.trim();
  const group_ids = Array.from(document.querySelectorAll("#kudos-groups-list input:checked")).map(el => parseInt(el.value));

  if (!recipient_id) {
    showToast("⚠️ Please select a valid member from the recipient list.");
    return;
  }

  try {
    const originSpaceId = getCurrentSpaceContextId();
    const data = await apiFetch("/kudos", {
      method: "POST",
      body: JSON.stringify({ recipient_id, content, group_ids })
    });
    kudosComposerOriginGroupId = null;
    pendingKudosRecipient = null;
    document.getElementById("kudos-content").value = "";
    document.getElementById("kudos-recipient-input").value = "";
    document.getElementById("kudos-recipient-id").value = "";
    switchKudosEditorMode("write");
    const kPopover = document.getElementById("kudos-insert-link-popover");
    if (kPopover) kPopover.classList.add("hidden");
    showToast("🌟 Public Kudos sent & email alert triggered!");
    if (originSpaceId) {
      pendingGroupTab = "kudos";
      navigateTo(`/group/${originSpaceId}`);
    } else if (window.location.hash.startsWith("#/group/")) {
      loadGroupDetail(activeGroupId);
    } else if (window.location.hash.includes("/feed") || window.location.hash === "#/") {
      loadFeed();
    } else {
      navigateTo("/feed");
      loadFeed();
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

/* Create Post Multi-Select Subtypes, Event Date & Smart Resource Nudge Logic */
function getSelectedPostSubtypes() {
  const checked = Array.from(document.querySelectorAll("input[name='post_subtype']:checked, input[name='post-subtype']:checked"));
  const found = new Set();
  checked.forEach(el => {
    String(el.value || "").split(",").forEach(tok => {
      const norm = normalizeSingleSubtypeToken(tok);
      if (norm) found.add(norm);
    });
  });
  if (found.size === 0) found.add("GENERAL");
  return CANONICAL_POST_SUBTYPES.filter(s => found.has(s));
}
window.getSelectedPostSubtypes = getSelectedPostSubtypes;

function updatePostResourceNudge() {
  // Posts & Resources are unified into a single Post type; attachments automatically appear in Space Files & Links.
  const nudgeEl = document.getElementById("post-resource-nudge");
  if (nudgeEl) nudgeEl.classList.add("hidden");
}
window.updatePostResourceNudge = updatePostResourceNudge;

function enablePostResourceTagFromNudge() {
  updatePostResourceNudge();
}
window.enablePostResourceTagFromNudge = enablePostResourceTagFromNudge;

function togglePostSubtype(triggerOrValue) {
  const allBoxes = Array.from(document.querySelectorAll("input[name='post_subtype'], input[name='post-subtype']"));
  let explicitSubtypes = null;

  if (typeof triggerOrValue === "string" && triggerOrValue.trim() !== "") {
    const requested = new Set();
    triggerOrValue.split(",").forEach(tok => {
      const norm = normalizeSingleSubtypeToken(tok);
      if (norm) requested.add(norm);
    });
    const wantEvent = requested.has("EVENT");
    const targetMode = wantEvent ? "EVENT" : "GENERAL";
    explicitSubtypes = [targetMode];
    if (allBoxes.length > 0) {
      allBoxes.forEach(box => {
        const norm = normalizeSingleSubtypeToken(box.value);
        box.checked = (norm === targetMode);
      });
    }
  } else if (triggerOrValue && typeof triggerOrValue === "object" && triggerOrValue.tagName === "INPUT") {
    const currentlyChecked = allBoxes.filter(b => b.checked);
    if (currentlyChecked.length === 0) {
      triggerOrValue.checked = true;
      showToast("Please keep a Post Type selected.");
    }
  }

  const selectedSubtypes = (allBoxes.length > 0)
    ? getSelectedPostSubtypes()
    : (explicitSubtypes || ["GENERAL"]);

  const container = document.getElementById("post-event-date-container");
  const dateInput = document.getElementById("post-event-date");
  const discoveryCard = document.getElementById("post-discovery-card");
  const discoveryBadge = document.getElementById("post-discovery-recommended-badge");
  const discoverySubtitle = document.getElementById("post-discovery-subtitle");
  const contactBox = document.getElementById("post-contact-box");
  const contactBadge = document.getElementById("post-contact-event-resource-badge");
  const isEvent = selectedSubtypes.includes("EVENT");

  if (container) {
    if (isEvent) {
      container.classList.remove("hidden");
      const today = new Date().toISOString().split("T")[0];
      if (dateInput) {
        dateInput.setAttribute("min", today);
        if (!dateInput.value) dateInput.value = today;
      }
    } else {
      container.classList.add("hidden");
    }
  }

  if (discoveryCard) {
    if (isEvent) {
      discoveryCard.classList.remove("border-slate-200/90", "bg-white");
      discoveryCard.classList.add("border-indigo-300", "bg-indigo-50/30", "ring-2", "ring-indigo-100");
    } else {
      discoveryCard.classList.remove("border-indigo-300", "bg-indigo-50/30", "ring-2", "ring-indigo-100");
      discoveryCard.classList.add("border-slate-200/90", "bg-white");
    }
  }
  if (discoveryBadge) {
    if (isEvent) {
      discoveryBadge.textContent = "⭐ Recommended for Events";
      discoveryBadge.classList.remove("hidden");
    } else {
      discoveryBadge.classList.add("hidden");
    }
  }
  if (discoverySubtitle) {
    discoverySubtitle.textContent = isEvent
      ? "People searching for events rely on category, area, and contact details to attend and reach you."
      : "Adding a category, audience, area, and contact helps community members discover this in search and know how to connect.";
  }

  if (contactBox) {
    if (isEvent) {
      contactBox.classList.remove("border-slate-200", "bg-slate-50/70");
      contactBox.classList.add("border-indigo-300", "bg-indigo-50/70", "ring-2", "ring-indigo-100");
    } else {
      contactBox.classList.remove("border-indigo-300", "bg-indigo-50/70", "ring-2", "ring-indigo-100");
      contactBox.classList.add("border-slate-200", "bg-slate-50/70");
    }
  }
  if (contactBadge) {
    if (isEvent) {
      contactBadge.classList.remove("hidden");
    } else {
      contactBadge.classList.add("hidden");
    }
  }
  updatePostResourceNudge();
}
window.togglePostSubtype = togglePostSubtype;

function getSelectedPostCategory() {
  const catSelect = document.getElementById("post-category");
  if (!catSelect) return "";
  const val = catSelect.value ? catSelect.value.trim() : "";
  if (val === "__custom__") {
    const customInput = document.getElementById("post-category-custom");
    return customInput ? customInput.value.trim() : "";
  }
  return val;
}
window.getSelectedPostCategory = getSelectedPostCategory;

function handlePostCategoryChange() {
  const catSelect = document.getElementById("post-category");
  const customWrap = document.getElementById("post-category-custom-wrap");
  const customInput = document.getElementById("post-category-custom");
  const selectedVal = catSelect ? catSelect.value : "";

  if (customWrap) {
    if (selectedVal === "__custom__") {
      customWrap.classList.remove("hidden");
      if (customInput) customInput.focus();
    } else {
      customWrap.classList.add("hidden");
      if (customInput) customInput.value = "";
    }
  }

  const presetButtons = document.querySelectorAll("#post-category-field-container [data-category-preset]");
  presetButtons.forEach(btn => {
    const isActive = selectedVal && btn.getAttribute("data-category-preset") === selectedVal;
    if (isActive) {
      btn.classList.remove("bg-slate-100", "hover:bg-indigo-50", "text-slate-700", "border-slate-200");
      btn.classList.add("bg-indigo-100", "text-indigo-800", "border-indigo-300", "ring-1", "ring-indigo-200");
    } else {
      btn.classList.remove("bg-indigo-100", "text-indigo-800", "border-indigo-300", "ring-1", "ring-indigo-200");
      btn.classList.add("bg-slate-100", "hover:bg-indigo-50", "text-slate-700", "border-slate-200");
    }
  });
}
window.handlePostCategoryChange = handlePostCategoryChange;

function selectPostCategoryPreset(cat) {
  const catSelect = document.getElementById("post-category");
  if (catSelect) {
    const desired = cat || "";
    if (desired && catSelect.tagName === "SELECT") {
      const hasOption = Array.from(catSelect.options).some(opt => opt.value === desired);
      if (!hasOption) {
        syncDynamicCategoryOptions([{ category: desired }]);
      }
    }
    catSelect.value = desired;
    handlePostCategoryChange();
  }
}
window.selectPostCategoryPreset = selectPostCategoryPreset;

let _postSavedLinkSelection = { start: 0, end: 0 };

function switchPostEditorMode(mode) {
  const textarea = document.getElementById("post-input-content");
  const preview = document.getElementById("post-editor-live-preview");
  const toolbar = document.getElementById("post-format-toolbar");
  const linkPopover = document.getElementById("post-insert-link-popover");
  const writeBtn = document.getElementById("btn-post-editor-write");
  const previewBtn = document.getElementById("btn-post-editor-preview");
  if (!textarea || !preview) return;

  if (mode === "preview") {
    if (linkPopover) linkPopover.classList.add("hidden");
    if (toolbar) toolbar.classList.add("hidden");
    textarea.classList.add("hidden");
    preview.classList.remove("hidden");
    const raw = textarea.value.trim();
    preview.innerHTML = raw
      ? renderFormattedPostContent(escapeHtml(raw))
      : `<p class="text-slate-400 italic text-sm">Nothing to preview yet — switch to Write to add your description.</p>`;
    if (writeBtn) writeBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 transition";
    if (previewBtn) previewBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md bg-white text-indigo-700 shadow-2xs transition";
  } else {
    preview.classList.add("hidden");
    if (toolbar) toolbar.classList.remove("hidden");
    textarea.classList.remove("hidden");
    if (writeBtn) writeBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md bg-white text-indigo-700 shadow-2xs transition";
    if (previewBtn) previewBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 transition";
  }
}
window.switchPostEditorMode = switchPostEditorMode;

function applyRichFormatToTextarea(textarea, formatType) {
  if (!textarea) return;
  const val = textarea.value;
  const start = textarea.selectionStart || 0;
  const end = textarea.selectionEnd || 0;
  const selected = val.slice(start, end);

  const wrapSelection = (marker, placeholder) => {
    const mLen = marker.length;
    if (selected && val.slice(start - mLen, start) === marker && val.slice(end, end + mLen) === marker) {
      textarea.value = val.slice(0, start - mLen) + selected + val.slice(end + mLen);
      textarea.focus();
      textarea.setSelectionRange(start - mLen, end - mLen);
      return;
    }
    if (selected.startsWith(marker) && selected.endsWith(marker) && selected.length > mLen * 2) {
      const inner = selected.slice(mLen, -mLen);
      textarea.value = val.slice(0, start) + inner + val.slice(end);
      textarea.focus();
      textarea.setSelectionRange(start, start + inner.length);
      return;
    }
    const textToWrap = selected || placeholder;
    const replacement = marker + textToWrap + marker;
    textarea.value = val.slice(0, start) + replacement + val.slice(end);
    textarea.focus();
    textarea.setSelectionRange(start + mLen, start + mLen + textToWrap.length);
  };

  const prefixSelectedLines = (prefixFn, placeholder) => {
    const lineStart = val.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
    const nextNewline = val.indexOf("\n", end);
    const lineEnd = nextNewline === -1 ? val.length : nextNewline;
    const block = val.slice(lineStart, lineEnd);
    const lines = block ? block.split("\n") : [""];
    const transformed = lines.map((ln, idx) => prefixFn(ln, idx, lines.length)).join("\n");
    const finalBlock = (!block && placeholder) ? prefixFn(placeholder, 0, 1) : transformed;
    textarea.value = val.slice(0, lineStart) + finalBlock + val.slice(lineEnd);
    textarea.focus();
    if (!block && placeholder) {
      const pIdx = finalBlock.indexOf(placeholder);
      const selStart = lineStart + (pIdx >= 0 ? pIdx : finalBlock.length);
      textarea.setSelectionRange(selStart, selStart + placeholder.length);
    } else {
      textarea.setSelectionRange(lineStart, lineStart + finalBlock.length);
    }
  };

  if (formatType === "bold") {
    wrapSelection("**", "bold text");
  } else if (formatType === "italic") {
    wrapSelection("*", "italic text");
  } else if (formatType === "underline") {
    wrapSelection("__", "underlined text");
  } else if (formatType === "heading") {
    prefixSelectedLines((ln) => /^#{1,3}\s+/.test(ln) ? ln.replace(/^#{1,3}\s+/, "") : `### ${ln}`, "Section Heading");
  } else if (formatType === "bullet") {
    prefixSelectedLines((ln) => /^\s*[-*•]\s+/.test(ln) ? ln.replace(/^\s*[-*•]\s+/, "") : `- ${ln}`, "List item");
  } else if (formatType === "numbered") {
    prefixSelectedLines((ln, idx) => /^\s*\d+\.\s+/.test(ln) ? ln.replace(/^\s*\d+\.\s+/, "") : `${idx + 1}. ${ln}`, "First item");
  } else if (formatType === "quote") {
    prefixSelectedLines((ln) => /^\s*>\s?/.test(ln) ? ln.replace(/^\s*>\s?/, "") : `> ${ln}`, "Highlighted quote");
  }
}

function applyPostFormat(formatType) {
  switchPostEditorMode("write");
  const textarea = document.getElementById("post-input-content");
  applyRichFormatToTextarea(textarea, formatType);
}
window.applyPostFormat = applyPostFormat;

function switchKudosEditorMode(mode) {
  const textarea = document.getElementById("kudos-content");
  const preview = document.getElementById("kudos-editor-live-preview");
  const toolbar = document.getElementById("kudos-format-toolbar");
  const linkPopover = document.getElementById("kudos-insert-link-popover");
  const writeBtn = document.getElementById("btn-kudos-editor-write");
  const previewBtn = document.getElementById("btn-kudos-editor-preview");
  if (!textarea || !preview) return;

  if (mode === "preview") {
    if (linkPopover) linkPopover.classList.add("hidden");
    if (toolbar) toolbar.classList.add("hidden");
    textarea.classList.add("hidden");
    preview.classList.remove("hidden");
    const raw = textarea.value.trim();
    preview.innerHTML = raw
      ? renderFormattedPostContent(escapeHtml(raw))
      : `<p class="text-slate-400 italic text-sm font-normal">Nothing to preview yet — switch to Write to add your gratitude message.</p>`;
    if (writeBtn) writeBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 transition";
    if (previewBtn) previewBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md bg-white text-amber-700 shadow-2xs transition";
  } else {
    preview.classList.add("hidden");
    if (toolbar) toolbar.classList.remove("hidden");
    textarea.classList.remove("hidden");
    if (writeBtn) writeBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md bg-white text-amber-700 shadow-2xs transition";
    if (previewBtn) previewBtn.className = "rte-toolbar-btn px-2.5 py-1 rounded-md text-slate-600 hover:text-slate-900 transition";
  }
}
window.switchKudosEditorMode = switchKudosEditorMode;

function applyKudosFormat(formatType) {
  switchKudosEditorMode("write");
  const textarea = document.getElementById("kudos-content");
  applyRichFormatToTextarea(textarea, formatType);
}
window.applyKudosFormat = applyKudosFormat;

function openKudosLinkPopover() {
  switchKudosEditorMode("write");
  const textarea = document.getElementById("kudos-content");
  const popover = document.getElementById("kudos-insert-link-popover");
  const textInput = document.getElementById("kudos-link-text-input");
  const urlInput = document.getElementById("kudos-link-url-input");
  if (!textarea || !popover || !textInput || !urlInput) return;

  const start = textarea.selectionStart || 0;
  const end = textarea.selectionEnd || 0;
  _kudosSavedLinkSelection = { start, end };
  const selected = textarea.value.slice(start, end).trim();

  if (/^(https?:\/\/|www\.)\S+$/i.test(selected)) {
    textInput.value = "";
    urlInput.value = selected.startsWith("www.") ? `https://${selected}` : selected;
  } else {
    textInput.value = selected;
    urlInput.value = "";
  }

  popover.classList.remove("hidden");
  if (textInput.value && !urlInput.value) {
    urlInput.focus();
  } else {
    textInput.focus();
  }
}
window.openKudosLinkPopover = openKudosLinkPopover;

function closeKudosLinkPopover() {
  const popover = document.getElementById("kudos-insert-link-popover");
  if (popover) popover.classList.add("hidden");
  const textarea = document.getElementById("kudos-content");
  if (textarea && !textarea.classList.contains("hidden")) {
    textarea.focus();
  }
}
window.closeKudosLinkPopover = closeKudosLinkPopover;

function confirmInsertKudosLink() {
  const textarea = document.getElementById("kudos-content");
  const textInput = document.getElementById("kudos-link-text-input");
  const urlInput = document.getElementById("kudos-link-url-input");
  if (!textarea || !urlInput) return;

  let rawUrl = urlInput.value.trim();
  if (!rawUrl) {
    showToast("Please enter a destination URL (e.g. https://example.com).");
    urlInput.focus();
    return;
  }
  if (!/^(https?:\/\/|mailto:)/i.test(rawUrl)) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawUrl)) {
      rawUrl = "mailto:" + rawUrl;
    } else if (/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/.test(rawUrl)) {
      rawUrl = "https://" + rawUrl;
    }
  }
  const safeHref = sanitizeLinkHref(rawUrl);
  if (!safeHref) {
    showToast("Please enter a valid http://, https://, or email link.");
    urlInput.focus();
    return;
  }
  const cleanUrl = decodeEscapedEntities(safeHref);
  const label = (textInput && textInput.value.trim()) ? textInput.value.trim() : cleanUrl;
  const markdownLink = `[${label}](${cleanUrl})`;

  const val = textarea.value;
  const start = Math.min(_kudosSavedLinkSelection.start || 0, val.length);
  const end = Math.min(Math.max(start, _kudosSavedLinkSelection.end || 0), val.length);
  textarea.value = val.slice(0, start) + markdownLink + val.slice(end);

  closeKudosLinkPopover();
  const cursorPos = start + markdownLink.length;
  textarea.focus();
  textarea.setSelectionRange(cursorPos, cursorPos);
}
window.confirmInsertKudosLink = confirmInsertKudosLink;

function initKudosRichEditor() {
  const textarea = document.getElementById("kudos-content");
  if (textarea && !textarea.dataset.richBound) {
    textarea.dataset.richBound = "1";
    textarea.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey) {
        const k = (e.key || "").toLowerCase();
        if (k === "b") {
          e.preventDefault();
          applyKudosFormat("bold");
        } else if (k === "i") {
          e.preventDefault();
          applyKudosFormat("italic");
        } else if (k === "u") {
          e.preventDefault();
          applyKudosFormat("underline");
        } else if (k === "k") {
          e.preventDefault();
          openKudosLinkPopover();
        }
      }
    });

    textarea.addEventListener("paste", (e) => {
      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      if (start >= end) return;
      const selected = textarea.value.slice(start, end);
      if (!selected.trim() || /\n/.test(selected) || /^(https?:\/\/|www\.)/i.test(selected.trim())) return;
      const clipText = (e.clipboardData && e.clipboardData.getData("text")) ? e.clipboardData.getData("text").trim() : "";
      if (/^(https?:\/\/|www\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)[^\s]*$/i.test(clipText)) {
        const safeHref = sanitizeLinkHref(clipText);
        if (safeHref) {
          e.preventDefault();
          const cleanUrl = decodeEscapedEntities(safeHref);
          const md = `[${selected}](${cleanUrl})`;
          const val = textarea.value;
          textarea.value = val.slice(0, start) + md + val.slice(end);
          const pos = start + md.length;
          textarea.setSelectionRange(pos, pos);
        }
      }
    });
  }

  ["kudos-link-text-input", "kudos-link-url-input"].forEach((id) => {
    const inp = document.getElementById(id);
    if (inp && !inp.dataset.richBound) {
      inp.dataset.richBound = "1";
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          confirmInsertKudosLink();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closeKudosLinkPopover();
        }
      });
    }
  });
}
window.initKudosRichEditor = initKudosRichEditor;

function openPostLinkPopover() {
  switchPostEditorMode("write");
  const textarea = document.getElementById("post-input-content");
  const popover = document.getElementById("post-insert-link-popover");
  const textInput = document.getElementById("post-link-text-input");
  const urlInput = document.getElementById("post-link-url-input");
  if (!textarea || !popover || !textInput || !urlInput) return;

  const start = textarea.selectionStart || 0;
  const end = textarea.selectionEnd || 0;
  _postSavedLinkSelection = { start, end };
  const selected = textarea.value.slice(start, end).trim();

  if (/^(https?:\/\/|www\.)\S+$/i.test(selected)) {
    textInput.value = "";
    urlInput.value = selected.startsWith("www.") ? `https://${selected}` : selected;
  } else {
    textInput.value = selected;
    urlInput.value = "";
  }

  popover.classList.remove("hidden");
  if (textInput.value && !urlInput.value) {
    urlInput.focus();
  } else {
    textInput.focus();
  }
}
window.openPostLinkPopover = openPostLinkPopover;

function closePostLinkPopover() {
  const popover = document.getElementById("post-insert-link-popover");
  if (popover) popover.classList.add("hidden");
  const textarea = document.getElementById("post-input-content");
  if (textarea && !textarea.classList.contains("hidden")) {
    textarea.focus();
  }
}
window.closePostLinkPopover = closePostLinkPopover;

function confirmInsertPostLink() {
  const textarea = document.getElementById("post-input-content");
  const textInput = document.getElementById("post-link-text-input");
  const urlInput = document.getElementById("post-link-url-input");
  if (!textarea || !urlInput) return;

  let rawUrl = urlInput.value.trim();
  if (!rawUrl) {
    showToast("Please enter a destination URL (e.g. https://example.com).");
    urlInput.focus();
    return;
  }
  if (!/^(https?:\/\/|mailto:)/i.test(rawUrl)) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawUrl)) {
      rawUrl = "mailto:" + rawUrl;
    } else if (/^[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+/.test(rawUrl)) {
      rawUrl = "https://" + rawUrl;
    }
  }
  const safeHref = sanitizeLinkHref(rawUrl);
  if (!safeHref) {
    showToast("Please enter a valid http://, https://, or email link.");
    urlInput.focus();
    return;
  }
  const cleanUrl = decodeEscapedEntities(safeHref);
  const label = (textInput && textInput.value.trim()) ? textInput.value.trim() : cleanUrl;
  const markdownLink = `[${label}](${cleanUrl})`;

  const val = textarea.value;
  const start = Math.min(_postSavedLinkSelection.start || 0, val.length);
  const end = Math.min(Math.max(start, _postSavedLinkSelection.end || 0), val.length);
  textarea.value = val.slice(0, start) + markdownLink + val.slice(end);

  closePostLinkPopover();
  const cursorPos = start + markdownLink.length;
  textarea.focus();
  textarea.setSelectionRange(cursorPos, cursorPos);
}
window.confirmInsertPostLink = confirmInsertPostLink;

function initPostRichEditor() {
  const textarea = document.getElementById("post-input-content");
  if (textarea && !textarea.dataset.richBound) {
    textarea.dataset.richBound = "1";
    textarea.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey) {
        const k = (e.key || "").toLowerCase();
        if (k === "b") {
          e.preventDefault();
          applyPostFormat("bold");
        } else if (k === "i") {
          e.preventDefault();
          applyPostFormat("italic");
        } else if (k === "u") {
          e.preventDefault();
          applyPostFormat("underline");
        } else if (k === "k") {
          e.preventDefault();
          openPostLinkPopover();
        }
      }
    });

    textarea.addEventListener("paste", (e) => {
      const start = textarea.selectionStart || 0;
      const end = textarea.selectionEnd || 0;
      if (start >= end) return;
      const selected = textarea.value.slice(start, end);
      if (!selected.trim() || /\n/.test(selected) || /^(https?:\/\/|www\.)/i.test(selected.trim())) return;
      const clipText = (e.clipboardData && e.clipboardData.getData("text")) ? e.clipboardData.getData("text").trim() : "";
      if (/^(https?:\/\/|www\.[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)[^\s]*$/i.test(clipText)) {
        const safeHref = sanitizeLinkHref(clipText);
        if (safeHref) {
          e.preventDefault();
          const cleanUrl = decodeEscapedEntities(safeHref);
          const md = `[${selected}](${cleanUrl})`;
          const val = textarea.value;
          textarea.value = val.slice(0, start) + md + val.slice(end);
          const pos = start + md.length;
          textarea.setSelectionRange(pos, pos);
        }
      }
    });
  }

  ["post-link-text-input", "post-link-url-input"].forEach((id) => {
    const inp = document.getElementById(id);
    if (inp && !inp.dataset.richBound) {
      inp.dataset.richBound = "1";
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          confirmInsertPostLink();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          closePostLinkPopover();
        }
      });
    }
  });
}
window.initPostRichEditor = initPostRichEditor;

async function populatePostModal(initialSubtype, explicitGroupId = null) {
  backToPostStep1(false);
  const popover = document.getElementById("post-insert-link-popover");
  if (popover) popover.classList.add("hidden");
  const desiredSubtype = window._pendingPostSubtype || initialSubtype || "GENERAL";
  window._pendingPostSubtype = null;
  await populateGroupCheckboxes("post-groups-list", "post-group");
  togglePostSubtype(desiredSubtype);
  handlePostCategoryChange();
  updatePostResourceNudge();
  const currentSpaceId = explicitGroupId || getCurrentSpaceContextId();

  const backLabel = document.getElementById("btn-back-create-post-label");
  const spaceBadge = document.getElementById("create-post-space-context-badge");
  if (currentSpaceId) {
    let spaceName = (typeof activeGroupData !== "undefined" && activeGroupData && Number(activeGroupData.id) === Number(currentSpaceId))
      ? activeGroupData.name
      : "";
    if (!spaceName) {
      const checkedInp = document.querySelector(`#post-groups-list input[value="${currentSpaceId}"]`);
      if (checkedInp && checkedInp.parentElement) {
        spaceName = checkedInp.parentElement.textContent.trim();
      }
    }
    if (backLabel) backLabel.textContent = "← Back to Space";
    if (spaceBadge) {
      spaceBadge.textContent = spaceName ? `👥 Space: ${spaceName}` : `👥 Space #${currentSpaceId}`;
      spaceBadge.classList.remove("hidden");
    }
  } else {
    if (backLabel) backLabel.textContent = "← Back to Feed";
    if (spaceBadge) {
      spaceBadge.textContent = "";
      spaceBadge.classList.add("hidden");
    }
  }

  if (currentSpaceId && typeof activeGroupData !== "undefined" && activeGroupData) {
    const spaceTheme = activeGroupData.theme || (activeGroupData.themes && activeGroupData.themes[0]);
    const themeSelect = document.getElementById("post-input-theme");
    if (spaceTheme && themeSelect) {
      for (const opt of themeSelect.options) {
        if (opt.value === spaceTheme) {
          themeSelect.value = spaceTheme;
          break;
        }
      }
    }
  }
}

function openSpaceEventPostModal() {
  if (!currentUser) {
    showToast("Please log in to share events.");
    openModal("modal-login");
    return;
  }
  openCreatePostPage({ subtype: "EVENT" });
}
window.openSpaceEventPostModal = openSpaceEventPostModal;

function openSpaceResourcePostModal() {
  if (!currentUser) {
    showToast("Please log in to share files or links.");
    openModal("modal-login");
    return;
  }
  openCreatePostPage({ subtype: "GENERAL" });
}
window.openSpaceResourcePostModal = openSpaceResourcePostModal;

async function populateGroupCheckboxes(containerId, inputName) {
  const container = document.getElementById(containerId);
  if (!container) return;
  try {
    const data = await apiFetch("/groups");
    const currentSpaceId = getCurrentSpaceContextId();
    container.innerHTML = (data.groups || []).map(g => {
      const isChecked = (currentSpaceId && parseInt(currentSpaceId) === g.id) ? "checked" : "";
      return `
        <label class="inline-flex items-center space-x-2 px-3 py-2 rounded-xl bg-white border-2 border-stone-200 font-bold text-sm cursor-pointer hover:bg-amber-50 hover:border-amber-400 transition touch-target">
          <input type="checkbox" name="${inputName}" value="${g.id}" ${isChecked} class="w-5 h-5 text-amber-600 rounded">
          <span>${g.name}</span>
        </label>
      `;
    }).join("");
  } catch (err) {}
}

async function reviewPostStep(e) {
  if (e) e.preventDefault();
  const title = document.getElementById("post-input-title").value.trim();
  const themeEl = document.getElementById("post-input-theme");
  const theme = (themeEl && themeEl.value) ? themeEl.value : "General";
  let content = document.getElementById("post-input-content").value.trim();
  const category = getSelectedPostCategory();
  const target_audience = document.getElementById("post-target-audience") ? document.getElementById("post-target-audience").value.trim() : "";
  const target_geography = document.getElementById("post-target-geography") ? document.getElementById("post-target-geography").value.trim() : "";
  const contact_info = document.getElementById("post-contact-info") ? document.getElementById("post-contact-info").value.trim() : "";
  const selectedSubtypes = getSelectedPostSubtypes();
  const subtype = selectedSubtypes.join(",");
  const isEventSubtype = selectedSubtypes.includes("EVENT");
  const eventDate = (isEventSubtype && document.getElementById("post-event-date")) ? document.getElementById("post-event-date").value.trim() : "";
  const eventTime = (isEventSubtype && document.getElementById("post-event-time")) ? document.getElementById("post-event-time").value.trim() : "";

  if (!title || !content) {
    switchPostEditorMode("write");
    showToast("Please provide both a title and description/story content.");
    return;
  }

  const linkInputs = document.querySelectorAll(".post-link-input");
  const fileInput = document.getElementById("post-file-input");
  const group_ids = Array.from(document.querySelectorAll("#post-groups-list input:checked")).map(el => parseInt(el.value));

  const attachments = [];
  linkInputs.forEach(inp => {
    const u = inp.value.trim();
    if (u) attachments.push(u);
  });

  const files = fileInput && fileInput.files ? Array.from(fileInput.files) : [];
  for (const file of files) {
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject("");
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        const enrichedUrl = file.name ? dataUrl.replace(/^data:([^;,]+)/, `data:$1;name=${encodeURIComponent(file.name)}`) : dataUrl;
        attachments.push(enrichedUrl);
      }
    } catch(err) {}
  }

  const resource_url = attachments.length > 0 ? JSON.stringify(attachments) : "";

  draftPost = {
    title,
    theme,
    category,
    content,
    resource_url,
    group_ids,
    post_subtype: subtype,
    post_subtypes: selectedSubtypes,
    event_date: eventDate,
    event_time: eventTime,
    target_audience,
    target_geography,
    contact_info
  };

  document.getElementById("post-step-1").classList.add("hidden");
  document.getElementById("post-step-2").classList.remove("hidden");
  const stepBadge = document.getElementById("create-post-step-badge");
  if (stepBadge) stepBadge.textContent = "Step 2 of 2 • Review & Publish";
  window.scrollTo({ top: 0, behavior: "smooth" });

  const previewBox = document.getElementById("post-preview-card");
  const attachmentsPreviewHtml = attachments.length > 0 ? `
    <div id="confirm-post-attachments" class="pt-3 border-t border-slate-200/80 space-y-2">
      <div class="font-extrabold text-indigo-900 text-xs uppercase tracking-wider">📎 Attached Links & Files (${attachments.length}) — Click to Preview & Validate:</div>
      <div class="flex flex-col gap-2">
        ${attachments.map((u, idx) => {
          const previewKey = `preview_attachment_${idx}`;
          window._attachmentCache[previewKey] = u;
          const isDataUri = String(u).startsWith("data:");
          const displayLabel = isDataUri
            ? formatAttachmentLabel(u, idx, attachments.length)
            : `🔗 ${escapeHtml(u)}`;
          return `
            <button type="button" onclick="window.openAttachment(window._attachmentCache['${previewKey}'], '${previewKey}')" class="w-full text-left flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 hover:text-indigo-900 font-bold text-sm border border-indigo-200 shadow-xs transition touch-target">
              <span class="truncate underline">${displayLabel}</span>
              <span class="shrink-0 text-xs font-extrabold bg-indigo-100 text-indigo-800 px-2.5 py-1 rounded-lg">Open to Verify ↗</span>
            </button>
          `;
        }).join("")}
      </div>
    </div>
  ` : "";

  const hasOptionalMeta = Boolean(target_audience || target_geography || contact_info);
  const optionalMetaPreviewHtml = hasOptionalMeta ? `
    <div class="mt-3 p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
      ${target_audience ? `
        <div>
          <div class="font-extrabold uppercase tracking-wider text-[10px] text-indigo-600">👥 Target Audience</div>
          <div class="font-bold text-slate-800 text-sm">${escapeHtml(target_audience)}</div>
        </div>
      ` : ""}
      ${target_geography ? `
        <div>
          <div class="font-extrabold uppercase tracking-wider text-[10px] text-indigo-600">📍 Geographical Areas</div>
          <div class="font-bold text-slate-800 text-sm">${escapeHtml(target_geography)}</div>
        </div>
      ` : ""}
      ${contact_info ? `
        <div>
          <div class="font-extrabold uppercase tracking-wider text-[10px] text-indigo-700">📇 Key Contact</div>
          <div class="font-bold text-slate-900 text-sm break-words">${linkifyEscapedHtml(escapeHtml(contact_info))}</div>
        </div>
      ` : ""}
    </div>
  ` : "";

  previewBox.innerHTML = `
    <div class="font-extrabold text-2xl text-slate-900 tracking-tight">${escapeHtml(title)}</div>
    <div class="flex flex-wrap gap-2 pt-1">
      ${renderSubtypeBadgesHtml(selectedSubtypes)}
      ${category ? `<span class="px-3 py-1 bg-violet-50 text-violet-800 border border-violet-200 rounded-full text-xs font-bold">🏷️ ${escapeHtml(category)}</span>` : ""}
      ${isEventSubtype && (eventDate || eventTime) ? `<span class="px-3 py-1 bg-rose-50 text-rose-900 border border-rose-200 rounded-full text-xs font-bold">${eventDate ? `📅 Event Date: ${escapeHtml(eventDate)}` : ""}${eventTime ? `${eventDate ? " • " : ""}🕒 ${escapeHtml(eventTime)}` : ""}</span>` : ""}
    </div>
    <div class="post-rich-content text-base text-slate-700 pt-3 font-medium leading-relaxed break-words">${renderFormattedPostContent(escapeHtml(content))}</div>
    ${optionalMetaPreviewHtml}
    ${attachmentsPreviewHtml}
  `;
}

function addPostLinkField() {
  const container = document.getElementById("post-links-list");
  if (!container) return;
  const div = document.createElement("div");
  div.className = "flex gap-2 animate-fadeIn";
  div.innerHTML = `
    <input type="url" oninput="updatePostResourceNudge()" placeholder="https://example.com/another-resource" class="post-link-input flex-1 px-4 py-3 rounded-xl border border-slate-300 font-medium text-sm bg-slate-50 focus:bg-white focus:border-indigo-600 transition">
    <button type="button" onclick="this.closest('.flex').remove(); updatePostResourceNudge();" class="px-3 py-2 text-slate-400 hover:text-red-500 font-bold text-lg rounded-lg border border-slate-200 bg-white" title="Remove link">×</button>
  `;
  container.appendChild(div);
}

function handlePostFilesSelect(e) {
  const preview = document.getElementById("post-files-preview");
  if (!preview) return;
  const files = e.target.files ? Array.from(e.target.files) : [];
  if (files.length === 0) {
    preview.innerHTML = "";
    updatePostResourceNudge();
    return;
  }
  preview.innerHTML = files.map(f => `
    <div class="flex items-center justify-between px-4 py-2.5 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs font-bold text-indigo-950">
      <span class="truncate max-w-[280px] sm:max-w-[400px]">📄 ${f.name} (${Math.round(f.size/1024)} KB)</span>
      <span class="text-emerald-600 font-extrabold uppercase">Ready</span>
    </div>
  `).join("");
  updatePostResourceNudge();
}

function backToPostStep1(shouldScroll = true) {
  const s1 = document.getElementById("post-step-1");
  const s2 = document.getElementById("post-step-2");
  if (s1) s1.classList.remove("hidden");
  if (s2) s2.classList.add("hidden");
  const stepBadge = document.getElementById("create-post-step-badge");
  if (stepBadge) stepBadge.textContent = "Step 1 of 2 • Compose";
  switchPostEditorMode("write");
  if (shouldScroll) {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

async function confirmPublishPost() {
  if (!draftPost) return;
  try {
    const publishedSubtype = draftPost.post_subtype;
    const originSpaceId = getCurrentSpaceContextId();
    await apiFetch("/posts", {
      method: "POST",
      body: JSON.stringify(draftPost)
    });
    syncDynamicCategoryOptions([draftPost]);
    draftPost = null;
    postComposerOriginGroupId = null;
    document.getElementById("post-input-title").value = "";
    document.getElementById("post-input-content").value = "";
    document.getElementById("post-input-url").value = "";
    const linksList = document.getElementById("post-links-list");
    if (linksList) {
      Array.from(linksList.querySelectorAll(".post-link-input")).forEach((inp, idx) => {
        if (idx === 0) inp.value = "";
        else if (inp.closest(".flex")) inp.closest(".flex").remove();
      });
    }
    const fileInput = document.getElementById("post-file-input");
    if (fileInput) fileInput.value = "";
    const filesPreview = document.getElementById("post-files-preview");
    if (filesPreview) filesPreview.innerHTML = "";
    if (document.getElementById("post-category")) document.getElementById("post-category").value = "";
    if (document.getElementById("post-category-custom")) document.getElementById("post-category-custom").value = "";
    handlePostCategoryChange();
    if (document.getElementById("post-event-date")) document.getElementById("post-event-date").value = "";
    if (document.getElementById("post-event-time")) document.getElementById("post-event-time").value = "";
    if (document.getElementById("post-target-audience")) document.getElementById("post-target-audience").value = "";
    if (document.getElementById("post-target-geography")) document.getElementById("post-target-geography").value = "";
    if (document.getElementById("post-contact-info")) document.getElementById("post-contact-info").value = "";
    togglePostSubtype("GENERAL");
    backToPostStep1(false);
    showToast("✅ Post published permanently to community feed!");
    const publishedSubtypesList = String(publishedSubtype || "").split(",").map(s => s.trim().toUpperCase());
    const returnSpaceTab = publishedSubtypesList.includes("EVENT")
      ? "events"
      : (publishedSubtypesList.includes("RESOURCE") ? "resources" : "posts");
    if (originSpaceId) {
      pendingGroupTab = returnSpaceTab;
      navigateTo(`/group/${originSpaceId}`);
    } else if (window.location.hash.startsWith("#/group/")) {
      await loadGroupDetail(activeGroupId);
      switchGroupTab(returnSpaceTab);
    } else {
      navigateTo("/feed");
      loadFeed();
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

/* Add Space Resources 2-Step Wizard (Req #5) */
function toggleCurateSubtype(subtype) {
  const container = document.getElementById("curate-event-date-container");
  const dateInput = document.getElementById("curate-event-date");
  if (!container) return;

  if (subtype === "Community Event") {
    container.classList.remove("hidden");
    const today = new Date().toISOString().split("T")[0];
    if (dateInput) {
      dateInput.setAttribute("min", today);
      if (!dateInput.value) dateInput.value = today;
    }
  } else {
    container.classList.add("hidden");
  }
}

async function reviewCurateStep(e) {
  if (e) e.preventDefault();
  const title = document.getElementById("curate-title").value.trim();
  let desc = document.getElementById("curate-desc").value.trim();
  const theme = document.getElementById("res-theme").value;
  const subtypeRadio = document.querySelector("input[name='curate-subtype']:checked");
  const subtype = subtypeRadio ? subtypeRadio.value : "General Post";
  const eventDate = (subtype === "Community Event" && document.getElementById("curate-event-date")) ? document.getElementById("curate-event-date").value.trim() : "";
  const eventTime = (subtype === "Community Event" && document.getElementById("curate-event-time")) ? document.getElementById("curate-event-time").value.trim() : "";

  if (!title || !desc) {
    showToast("Please provide both a title and description.");
    return;
  }

  const linkInputs = document.querySelectorAll(".curate-link-input");
  const fileInput = document.getElementById("curate-file-input");

  const resources = [];
  linkInputs.forEach((inp, idx) => {
    const u = inp.value.trim();
    if (u) {
      resources.push({
        title: linkInputs.length > 1 ? `${title} (Link ${idx+1})` : title,
        description: desc,
        url: u,
        resource_type: "URL",
        theme: theme,
        event_date: eventDate,
        event_time: eventTime
      });
    }
  });

  const files = fileInput && fileInput.files ? Array.from(fileInput.files) : [];
  for (const file of files) {
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject("");
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        const enrichedUrl = file.name ? dataUrl.replace(/^data:([^;,]+)/, `data:$1;name=${encodeURIComponent(file.name)}`) : dataUrl;
        resources.push({
          title: file.name,
          description: desc ? `${file.name} - ${desc}` : file.name,
          url: enrichedUrl,
          resource_type: file.name.toLowerCase().endsWith(".pdf") ? "PDF" : "FILE",
          theme: theme,
          event_date: eventDate,
          event_time: eventTime
        });
      }
    } catch(err) {}
  }

  if (resources.length === 0) {
    showToast("Please add at least one web link or select a file to upload.");
    return;
  }

  draftCurateResources = resources;

  document.getElementById("curate-step-1").classList.add("hidden");
  document.getElementById("curate-step-2").classList.remove("hidden");

  const previewBox = document.getElementById("curate-preview-card");
  previewBox.innerHTML = `
    <div class="font-extrabold text-2xl text-slate-900 tracking-tight">${title}</div>
    <div class="flex flex-wrap gap-2 pt-1">
      <span class="px-3 py-1 bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-full text-xs font-bold">🏷️ ${theme}</span>
      <span class="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-bold">${subtype === "Community Event" ? "📅 Event" : subtype === "Community Resource" ? "📚 Resource" : "📝 Post"}</span>
      ${subtype === "Community Event" && (eventDate || eventTime) ? `<span class="px-3 py-1 bg-rose-50 text-rose-900 border border-rose-200 rounded-full text-xs font-bold">${eventDate ? `📅 Event Date: ${escapeHtml(eventDate)}` : ""}${eventTime ? `${eventDate ? " • " : ""}🕒 ${escapeHtml(eventTime)}` : ""}</span>` : ""}
    </div>
    <div class="post-rich-content text-base text-slate-700 pt-3 font-medium leading-relaxed break-words">${renderFormattedPostContent(escapeHtml(desc))}</div>
    <div class="pt-3 font-bold text-indigo-600 text-sm">📎 ${resources.length} Resource Item(s) Ready to Add</div>
  `;
}

function backToCurateStep1() {
  document.getElementById("curate-step-1").classList.remove("hidden");
  document.getElementById("curate-step-2").classList.add("hidden");
}

async function confirmSubmitCurateResources() {
  if (!draftCurateResources || !activeGroupId) return;
  try {
    await apiFetch(`/groups/${activeGroupId}/resources`, {
      method: "POST",
      body: JSON.stringify({ resources: draftCurateResources })
    });
    showToast(`✅ Successfully attached ${draftCurateResources.length} resource(s) to space library!`);

    draftCurateResources = null;
    document.getElementById("curate-title").value = "";
    document.getElementById("curate-desc").value = "";
    if (document.getElementById("curate-event-date")) document.getElementById("curate-event-date").value = "";
    if (document.getElementById("curate-event-time")) document.getElementById("curate-event-time").value = "";
    document.querySelectorAll(".curate-link-input").forEach((inp, idx) => {
      if (idx === 0) inp.value = "";
      else inp.closest(".flex").remove();
    });
    const fileInput = document.getElementById("curate-file-input");
    if (fileInput) fileInput.value = "";
    const preview = document.getElementById("curate-files-preview");
    if (preview) preview.innerHTML = "";

    backToCurateStep1();
    if (typeof closeModal === "function") closeModal("modal-curate-resource");
    await loadGroupDetail(activeGroupId);
    switchGroupTab("resources");
  } catch (err) {
    showToast("❌ " + (err.message || "Upload failed."));
  }
}

async function submitBatchGroupResources(e) {
  reviewCurateStep(e);
}

/* ================= REACTIONS & COMMENTS ACTIONS ================= */

async function toggleReaction(itemId, emoji) {
  if (!currentUser) {
    showToast("Please log in to react with emojis.");
    openModal("modal-login");
    return;
  }
  try {
    await apiFetch("/reactions", {
      method: "POST",
      body: JSON.stringify({ item_id: itemId, emoji })
    });
    if (window.location.hash.includes("/kudos/") || window.location.hash.includes("/post/")) {
      const id = window.location.hash.split("/")[2];
      loadSingleItemView(id);
    } else if (window.location.hash.includes("/group/") && activeGroupId) {
      await refreshActiveSpaceFeedTabs();
    } else if (window.location.hash.includes("/profile") || window.location.hash.includes("/user/")) {
      renderProfileTabContent();
    } else {
      loadFeed(false, true);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function handleCommentSubmit(e, itemId) {
  e.preventDefault();
  if (!currentUser) {
    showToast("Please log in to leave comments.");
    openModal("modal-login");
    return;
  }
  const input = e.target.querySelector("input");
  const content = input.value.trim();
  if (!content) return;

  try {
    await apiFetch("/comments", {
      method: "POST",
      body: JSON.stringify({ item_id: itemId, content })
    });
    input.value = "";
    expandedThreads.add(itemId);
    expandedThreads.add(Number(itemId));
    showToast("💬 Discussion reply added!");
    if (window.location.hash.includes("/kudos/") || window.location.hash.includes("/post/")) {
      const id = window.location.hash.split("/")[2];
      loadSingleItemView(id);
    } else if (window.location.hash.includes("/group/") && activeGroupId) {
      await refreshActiveSpaceFeedTabs();
    } else if (window.location.hash.includes("/profile") || window.location.hash.includes("/user/")) {
      const uId = activeProfileData ? activeProfileData.user.id : currentUser.id;
      await loadUserProfile(uId);
    } else {
      loadFeed(false, true);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

/* ================= GROUPS DIRECTORY ================= */

async function loadGroups(searchQuery = "") {
  const container = document.getElementById("groups-grid");
  if (!container) return;
  container.innerHTML = `<p class="text-stone-500 font-bold text-xl col-span-3 text-center py-12">Loading spaces...</p>`;

  const themeFilter = document.getElementById("group-theme-filter") ? document.getElementById("group-theme-filter").value : "";

  let url = "/groups?";
  if (searchQuery) url += `search=${encodeURIComponent(searchQuery)}&`;
  if (themeFilter) url += `theme=${encodeURIComponent(themeFilter)}`;

  try {
    const data = await apiFetch(url);
    const groups = data.groups || [];
    allGroupsCache = groups;

    if (groups.length === 0) {
      container.innerHTML = renderEditorialEmptyState("No Spaces match that search", "Try a broader keyword or start a new Space for your neighborhood or cause.");
      return;
    }

    container.innerHTML = groups.map(g => `
      <div class="gd-surface-card p-6 hover:border-stone-300 transition flex flex-col justify-between space-y-5">
        <div class="space-y-3.5">
          <div class="flex items-center space-x-3.5">
            <img src="${escapeHtml(sanitizeSafeHttpUrl(g.icon_url))}" alt="${escapeHtml(g.name)}" class="w-14 h-14 rounded-xl object-cover border border-stone-200">
            <div class="min-w-0">
              <h2 class="text-xl font-semibold text-stone-900 leading-tight font-heading">${escapeHtml(formatSpaceLinkLabel(g.name))}</h2>
              <span class="text-xs font-medium text-stone-500 inline-flex items-center gap-1 mt-0.5">${gdIcon("users", "w-3.5 h-3.5 text-stone-400")}<span>${Number(g.member_count || 0)} members</span></span>
            </div>
          </div>
          <p class="text-stone-600 font-normal text-sm sm:text-[15px] leading-relaxed">${escapeHtml(g.description)}</p>
          <div class="flex flex-wrap gap-1.5 pt-0.5">
            ${(g.themes || []).map(t => `<span class="px-2.5 py-0.5 bg-[#f4f1ea] text-stone-700 border border-stone-200 font-medium text-xs rounded-full">${escapeHtml(t)}</span>`).join("")}
          </div>
        </div>

        <div class="pt-1 flex items-center justify-between gap-2.5">
          <a href="/#/group/${Number(g.id)}" class="flex-1 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm text-center rounded-full transition touch-target block">
            Enter Space →
          </a>
          ${g.is_joined ? `
            <span class="px-3.5 py-2 bg-[#f0f8f6] text-teal-800 font-semibold text-xs rounded-full border border-teal-200/80 inline-flex items-center gap-1">${gdIcon("check", "w-3.5 h-3.5")}<span>Joined</span></span>
          ` : ""}
        </div>
      </div>
    `).join("");
  } catch (err) {}
}

function filterGroupsTheme(theme) {
  const sInput = document.getElementById("group-search-input");
  loadGroups(sInput ? sInput.value.trim() : "");
}

/* ================= GROUP DETAIL PAGE ================= */

function isMentalHealthSafetySpace(groupObj) {
  if (!groupObj) return false;
  const hay = [
    groupObj.name || "",
    groupObj.description || "",
    Array.isArray(groupObj.themes) ? groupObj.themes.join(" ") : String(groupObj.themes || "")
  ].join(" ");
  return /\bnami\b|mental\s*health|peer\s*listening|crisis\s*support|suicide/i.test(hay);
}
window.isMentalHealthSafetySpace = isMentalHealthSafetySpace;

function renderGroupCrisisSafetyBanner(groupObj) {
  const banner = document.getElementById("group-crisis-safety-banner");
  if (!banner) return;
  if (!isMentalHealthSafetySpace(groupObj)) {
    banner.classList.add("hidden");
    banner.innerHTML = "";
    return;
  }
  const isNamiEastside = /eastside|redmond|bellevue|kirkland|king\s*county/i.test(
    `${groupObj.name || ""} ${groupObj.description || ""}`
  );
  banner.classList.remove("hidden");
  banner.innerHTML = `
    <div role="region" aria-label="24/7 Crisis Support Lifeline" class="rounded-2xl border border-teal-200/90 bg-gradient-to-r from-teal-50/90 via-white to-sky-50/80 px-5 py-4 sm:px-6 sm:py-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div class="space-y-1">
        <div class="flex flex-wrap items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-full bg-teal-700 text-white text-[11px] font-extrabold uppercase tracking-wider">24/7 Free &amp; Confidential Crisis Support</span>
          <span class="text-xs font-bold text-teal-900">English &amp; Español (Oprima 2 para Español)</span>
        </div>
        <p class="text-xs sm:text-sm font-semibold text-stone-700 leading-relaxed">
          Need immediate emotional or crisis support? Call or text
          <a href="tel:988" class="font-black text-teal-800 underline decoration-teal-400 hover:text-teal-950">988</a>
          (988 Suicide &amp; Crisis Lifeline)${isNamiEastside ? `, call King County Crisis Connections at <a href="tel:8664274747" class="font-black text-teal-800 underline decoration-teal-400 hover:text-teal-950">866-427-4747</a>,` : ","}
          or text <strong class="text-stone-900">HOME</strong> to <a href="sms:741741" class="font-black text-teal-800 underline decoration-teal-400 hover:text-teal-950">741741</a>.
        </p>
        <p class="text-[11px] font-medium text-stone-500">
          Informational community space only (non-clinical, zero ad tracking). In a life-threatening emergency, please call <strong>911</strong>.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 shrink-0">
        <a href="tel:988" class="analytics-range-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs shadow-xs transition">
          <span>📞</span><span>Call / Text 988</span>
        </a>
        ${isNamiEastside ? `
          <a href="tel:4258856264" class="analytics-range-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-teal-50 text-teal-900 border border-teal-200 font-extrabold text-xs transition">
            <span>☎️</span><span>NAMI Eastside: (425) 885-6264</span>
          </a>
        ` : ""}
      </div>
    </div>
  `;
}
window.renderGroupCrisisSafetyBanner = renderGroupCrisisSafetyBanner;

async function loadGroupDetail(gid) {
  const headerContainer = document.getElementById("group-detail-header");
  if (!headerContainer) return;
  try {
    const data = await apiFetch(`/groups/${gid}`);
    activeGroupData = data.group;
    setPageTitle(activeGroupData.name || "Community Space");
    syncSpaceChatAuthUI();

    const isMember = activeGroupData.is_joined;
    const isGroupAdmin = activeGroupData.is_admin;
    const isSiteAdmin = currentUser && currentUser.is_site_admin === 1;
    const isAdmin = isGroupAdmin || isSiteAdmin;

    const isInviteFlow = window.location.hash.includes("invite=yes") || window.location.hash.includes("invite=1");
    const inviteBannerHtml = (isInviteFlow && !isMember) ? `
      <div class="w-full bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 p-8 sm:p-10 rounded-3xl text-white shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6 mb-8 text-left animate-fadeIn border-4 border-amber-300">
        <div class="space-y-2 max-w-2xl">
          <span class="px-4 py-1 bg-white/20 backdrop-blur font-black text-xs uppercase tracking-wider rounded-full border border-white/30 inline-block">💌 Special Community Invitation</span>
          <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-tight">Accept Your Invitation to Join "${escapeHtml(activeGroupData.name)}"</h2>
          <p class="text-emerald-100 font-medium text-sm sm:text-base leading-relaxed">You were specifically invited to become an active member of this space. Click below to accept your invitation and start participating!</p>
        </div>
        <div class="shrink-0 w-full md:w-auto text-center">
          ${!currentUser ? `
            <button onclick="openModal('modal-login')" class="w-full md:w-auto px-8 py-4 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-lg rounded-2xl shadow-xl transition touch-target hover:scale-105">🔑 Log In to Accept Invitation</button>
          ` : `
            <button onclick="toggleGroupMembership(${Number(gid)}, 'join')" class="w-full md:w-auto px-8 py-4 bg-white hover:bg-amber-100 text-emerald-900 font-black text-lg rounded-2xl shadow-2xl transition touch-target hover:scale-105 flex items-center justify-center space-x-2"><span>✅</span><span>Accept Invitation & Become Member</span></button>
          `}
        </div>
      </div>
    ` : "";

    const memberCount = (activeGroupData.members && activeGroupData.members.length) || activeGroupData.member_count || activeGroupData.members_count || 0;
    const memberBtnText = memberCount > 0 ? `Members List (${memberCount})` : `Members List`;

    headerContainer.innerHTML = inviteBannerHtml + `
      <div class="flex flex-col sm:flex-row items-start gap-5 sm:gap-6">
        <img src="${escapeHtml(sanitizeSafeHttpUrl(activeGroupData.icon_url))}" alt="${escapeHtml(activeGroupData.name)}" class="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl object-cover border-4 border-teal-700 shadow-md shrink-0">
        <div class="space-y-2.5 flex-1 min-w-0">
          <div class="flex flex-wrap items-center gap-2.5">
            <h1 class="text-2xl sm:text-4xl font-black text-stone-900 tracking-tight leading-tight">${escapeHtml(activeGroupData.name)}</h1>
            ${(isGroupAdmin || isSiteAdmin) ? `<span class="px-3 py-1 bg-amber-700 text-white font-black text-xs rounded-full shadow-xs whitespace-nowrap shrink-0">Space Admin</span>` : ""}
          </div>
          <p class="text-stone-700 font-medium text-base sm:text-lg leading-relaxed max-w-4xl break-words">${linkifyEscapedHtml(escapeHtml(activeGroupData.description))}</p>
          <div class="flex flex-wrap gap-2 pt-0.5">
            ${(activeGroupData.themes || []).map(t => `<span class="px-3 py-1 bg-stone-100 text-stone-800 border border-stone-200 font-bold text-xs rounded-full">${escapeHtml(t)}</span>`).join("")}
          </div>
        </div>
      </div>

      <div class="pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2.5">
          ${(isGroupAdmin || isSiteAdmin) ? `
            <button type="button" id="btn-edit-space" onclick="openEditGroupModal(${gid})" class="px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-sm rounded-2xl shadow-xs transition touch-target inline-flex items-center gap-1.5">
              <span>✏️</span>
              <span>Edit Space</span>
            </button>
          ` : ""}
          <button type="button" id="btn-space-members-link" onclick="switchGroupTab('roster')" class="px-4 py-2.5 bg-stone-100 hover:bg-amber-100/80 text-stone-800 hover:text-amber-950 border border-stone-300 font-extrabold text-sm rounded-2xl shadow-xs transition touch-target inline-flex items-center gap-1.5">
            <span>👥</span>
            <span>${memberBtnText}</span>
          </button>
          ${!currentUser ? `
            <button onclick="openModal('modal-login')" class="px-6 py-2.5 bg-amber-700 hover:bg-amber-800 text-white font-black text-sm sm:text-base rounded-2xl shadow transition touch-target">Log In to Join</button>
          ` : isMember ? `
            <button type="button" onclick="openLogServiceHoursModal({ groupId: ${Number(gid)} })" class="px-4 py-2.5 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 font-extrabold text-sm rounded-2xl shadow-xs transition touch-target inline-flex items-center gap-1.5"><span>⏱️</span><span>Log Hours</span></button>
            <button onclick="openGroupInviteModal()" class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-sm rounded-2xl shadow-xs transition touch-target inline-flex items-center gap-1.5"><span>💌</span><span>Invite Others to Join</span></button>
          ` : `
            <button onclick="toggleGroupMembership(${gid}, 'join')" class="px-6 py-2.5 bg-teal-800 hover:bg-teal-900 text-white font-black text-sm sm:text-base rounded-2xl shadow-sm transition touch-target">+ Join Space</button>
          `}
        </div>
        ${(currentUser && isMember) ? `
          <button id="btn-leave-space" onclick="toggleGroupMembership(${gid}, 'leave')" class="px-3.5 py-2 bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 border border-stone-200 hover:border-red-200 font-bold text-xs rounded-xl transition touch-target">Leave Space</button>
        ` : ""}
      </div>
    `;
    renderGroupCrisisSafetyBanner(activeGroupData);

    // Show/hide Space Admin Service Hours Verification tab & pending badge
    const hoursTabBtn = document.getElementById("gtab-hours");
    const hoursBadgeEl = document.getElementById("gtab-hours-badge");
    const pendingHoursCnt = Number(activeGroupData.pending_service_hours_count || 0);
    if (hoursTabBtn) {
      hoursTabBtn.classList.toggle("hidden", !isAdmin);
    }
    if (hoursBadgeEl) {
      hoursBadgeEl.textContent = String(pendingHoursCnt);
      hoursBadgeEl.classList.toggle("hidden", !(isAdmin && pendingHoursCnt > 0));
    }

    // Admin resource curation form is kept hidden from space tab view
    const curateBox = document.getElementById("admin-curate-box");
    if (curateBox) {
      curateBox.classList.add("hidden");
    }

    if (typeof renderGroupCalendar === "function") renderGroupCalendar();
    if (typeof updateCalendarCollapseUI === "function") updateCalendarCollapseUI();
    let initialTab = pendingGroupTab || "chat";
    if (initialTab === "hours" && !isAdmin) {
      initialTab = "chat";
    }
    pendingGroupTab = null;
    switchGroupTab(initialTab);
  } catch (err) {
    showToast("Space not found");
    navigateTo("/groups");
  }
}

async function toggleGroupMembership(gid, action) {
  if (action === "leave") {
    const spaceName = (activeGroupData && activeGroupData.name) ? ` "${activeGroupData.name}"` : " this space";
    if (!confirm(`Are you sure you want to leave${spaceName}?`)) {
      return;
    }
  }
  try {
    await apiFetch(`/groups/${gid}/${action}`, { method: "POST" });
    showToast(action === "join" ? "🎉 You joined this space!" : "You left this space.");
    await loadQuickNavGroups();
    await loadGroupDetail(gid);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

function switchGroupTab(tabName) {
  const resolvedTab = (tabName === "resources") ? "posts" : tabName;
  ["chat", "kudos", "posts", "events", "roster", "hours"].forEach(t => {
    const btn = document.getElementById(`gtab-${t}`);
    const box = document.getElementById(`gcontent-${t}`);
    if (box) {
      if (t === resolvedTab) box.classList.remove("hidden");
      else box.classList.add("hidden");
    }
    if (btn) {
      const keepHidden = (t === "hours" && btn.classList.contains("hidden"));
      if (t === resolvedTab) {
        btn.className = `${keepHidden ? "hidden " : ""}gtab-btn px-4 py-3 font-semibold text-sm sm:text-base border-b-2 border-teal-700 text-teal-900 transition touch-target shrink-0 inline-flex items-center gap-1.5`;
      } else {
        btn.className = `${keepHidden ? "hidden " : ""}gtab-btn px-4 py-3 font-medium text-sm sm:text-base border-b-2 border-transparent text-stone-600 hover:text-stone-900 transition touch-target shrink-0 inline-flex items-center gap-1.5`;
      }
    }
  });

  const membersHeaderBtn = document.getElementById("btn-space-members-link");
  if (membersHeaderBtn) {
    if (resolvedTab === "roster") {
      membersHeaderBtn.className = "px-4 py-2 bg-teal-700 text-white border border-teal-700 font-semibold text-sm rounded-full transition touch-target inline-flex items-center gap-1.5";
    } else {
      membersHeaderBtn.className = "px-4 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 font-semibold text-sm rounded-full transition touch-target inline-flex items-center gap-1.5";
    }
  }

  if (resolvedTab === "chat") renderGroupChatList();
  if (resolvedTab === "kudos") renderGroupKudos();
  if (resolvedTab === "posts") renderGroupPosts();
  if (resolvedTab === "events") renderGroupEvents();
  if (resolvedTab === "roster") renderGroupRoster();
  if (resolvedTab === "hours") loadGroupServiceHours(activeGroupId);
}

async function renderGroupKudos() {
  const container = document.getElementById("group-kudos-list");
  if (!container || !activeGroupId) return;
  const parent = container.parentNode;
  if (parent) {
    let banner = document.getElementById("group-kudos-creation-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "group-kudos-creation-banner";
      parent.insertBefore(banner, container);
    }
    const spaceName = escapeHtml(activeGroupData ? formatSpaceLinkLabel(activeGroupData.name) : "this Space");
    banner.className = "gd-surface-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4 mb-5";
    banner.innerHTML = `
      <div class="space-y-0.5 text-center sm:text-left">
        <h3 class="text-lg font-semibold text-stone-900 font-heading">Recognize Space members</h3>
        <p class="text-sm text-stone-600">Celebrate contributions and everyday kindness within ${spaceName}.</p>
      </div>
      <button onclick="openModal('modal-kudos')" class="px-5 py-2.5 rounded-full font-semibold text-sm bg-teal-700 hover:bg-teal-800 text-white transition touch-target inline-flex items-center gap-1.5 shrink-0">
        ${gdIcon("plus", "w-4 h-4")}<span>Give Space Kudos</span>
      </button>
    `;
  }
  container.innerHTML = `<p class="text-stone-500 font-medium text-center py-8">Loading Kudos...</p>`;
  try {
    const data = await apiFetch(`/feed?group_id=${activeGroupId}&filter_type=KUDOS`);
    const feed = data.feed || [];
    if (feed.length === 0) {
      container.className = "";
      container.innerHTML = renderEditorialEmptyState("No Kudos in this Space yet", "Send a quick note of thanks to recognize someone who stepped up.");
      return;
    }
    container.className = "gd-bulletin-stream";
    container.innerHTML = feed.map(item => renderFeedCard(item, false)).join("");
  } catch (err) {
    container.innerHTML = `<p class="text-red-700 font-medium text-center py-8">We couldn't load Kudos right now. Try refreshing in a moment.</p>`;
  }
}

async function renderGroupPosts() {
  const container = document.getElementById("group-posts-list");
  if (!container || !activeGroupId) return;
  const parent = container.parentNode;
  const pinnedSec = document.getElementById("group-pinned-resources-section");
  if (parent) {
    let banner = document.getElementById("group-posts-creation-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "group-posts-creation-banner";
      parent.insertBefore(banner, pinnedSec || container);
    }
    const spaceName = escapeHtml(activeGroupData ? formatSpaceLinkLabel(activeGroupData.name) : "this Space");
    banner.className = "gd-surface-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4 mb-5";
    banner.innerHTML = `
      <div class="space-y-0.5 text-center sm:text-left">
        <h3 class="text-lg font-semibold text-stone-900 font-heading">Share with Space members</h3>
        <p class="text-sm text-stone-600">Share updates, guides, helpful links, or files with ${spaceName}.</p>
      </div>
      <button onclick="openModal('modal-post')" class="px-5 py-2.5 rounded-full font-semibold text-sm bg-teal-700 hover:bg-teal-800 text-white transition touch-target inline-flex items-center gap-1.5 shrink-0">
        ${gdIcon("plus", "w-4 h-4")}<span>Share Space Post</span>
      </button>
    `;
  }
  renderGroupResources();
  container.innerHTML = `<p class="text-stone-500 font-medium text-center py-8">Loading Posts...</p>`;
  try {
    const data = await apiFetch(`/feed?group_id=${activeGroupId}&filter_type=POST&exclude_subtype=EVENT`);
    const feed = (data.feed || []).filter(item => !getItemSubtypes(item).includes("EVENT") && !item.event_date);
    if (feed.length === 0) {
      container.className = "";
      container.innerHTML = renderEditorialEmptyState("No posts in this Space yet", "Share a helpful link, guide, or local update to get things started.");
      return;
    }
    container.className = "gd-bulletin-stream";
    container.innerHTML = feed.map(item => renderFeedCard(item, false)).join("");
  } catch (err) {
    container.innerHTML = `<p class="text-red-700 font-medium text-center py-8">We couldn't load Posts right now. Try refreshing in a moment.</p>`;
  }
}

async function renderGroupEvents() {
  const container = document.getElementById("group-events-list");
  if (!container || !activeGroupId) return;
  const parent = container.parentNode;
  if (parent) {
    let banner = document.getElementById("group-events-creation-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "group-events-creation-banner";
      parent.insertBefore(banner, container);
    }
    const spaceName = escapeHtml(activeGroupData ? formatSpaceLinkLabel(activeGroupData.name) : "this Space");
    banner.className = "gd-surface-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4 mb-5";
    banner.innerHTML = `
      <div class="space-y-0.5 text-center sm:text-left">
        <h3 class="text-lg font-semibold text-stone-900 font-heading">Host &amp; discover Space events</h3>
        <p class="text-sm text-stone-600">Share upcoming gatherings, workshops, or volunteer meetups in ${spaceName}.</p>
      </div>
      <button onclick="openSpaceEventPostModal()" class="px-5 py-2.5 rounded-full font-semibold text-sm bg-teal-700 hover:bg-teal-800 text-white transition touch-target inline-flex items-center gap-1.5 shrink-0">
        ${gdIcon("calendar", "w-4 h-4")}<span>Share Space Event</span>
      </button>
    `;
  }
  container.innerHTML = `<p class="text-stone-500 font-medium text-center py-8">Loading Events...</p>`;
  try {
    const data = await apiFetch(`/feed?group_id=${activeGroupId}&filter_type=POST&subtype=EVENT`);
    const feed = (data.feed || []).filter(item => getItemSubtypes(item).includes("EVENT") || Boolean(item.event_date));
    if (feed.length === 0) {
      container.className = "";
      container.innerHTML = renderEditorialEmptyState("No events scheduled yet", "Post an upcoming class, meetup, or volunteer shift for this Space.");
      return;
    }
    const todayStr = new Date().toISOString().split("T")[0];
    const upcoming = feed.filter(ev => ev.event_date && String(ev.event_date).split("T")[0] >= todayStr)
      .sort((a, b) => String(a.event_date).localeCompare(String(b.event_date)));
    const pastOrUndated = feed.filter(ev => !ev.event_date || String(ev.event_date).split("T")[0] < todayStr)
      .sort((a, b) => String(b.event_date || b.created_at || "").localeCompare(String(a.event_date || a.created_at || "")));
    const ordered = [...upcoming, ...pastOrUndated];
    container.className = "gd-bulletin-stream";
    container.innerHTML = ordered.map(item => renderFeedCard(item, false)).join("");
  } catch (err) {
    container.innerHTML = `<p class="text-red-700 font-medium text-center py-8">We couldn't load Events right now. Try refreshing in a moment.</p>`;
  }
}
window.renderGroupEvents = renderGroupEvents;

function renderGroupChatList() {
  const container = document.getElementById("group-chat-list");
  if (!container || !activeGroupData) return;

  // Sync broadcast checkbox availability: enabled for all joined Space members (and Site Admins)
  const bcastCb = document.getElementById("group-chat-broadcast-toggle");
  const bcastLbl = document.getElementById("group-chat-broadcast-label");
  if (bcastCb && bcastLbl) {
    const canBroadcast = Boolean(currentUser && (activeGroupData.is_joined || currentUser.is_site_admin === 1));
    bcastCb.disabled = !canBroadcast;
    if (!canBroadcast) {
      bcastCb.checked = false;
      bcastLbl.classList.add("opacity-50", "cursor-not-allowed");
      bcastLbl.title = currentUser
        ? "Join this Space first to email Space members from the Chat Board"
        : "Log in and join this Space to broadcast emails to members";
    } else {
      bcastLbl.classList.remove("opacity-50", "cursor-not-allowed");
      bcastLbl.title = "Send an email notification of this message to all members of this Space";
    }
  }

  const msgs = activeGroupData.chat_messages || [];
  if (msgs.length === 0) {
    container.innerHTML = `<p class="text-slate-400 font-bold text-center py-8 text-base">No instant messages yet. Be the first to say hello above! ☀️</p>`;
    return;
  }
  const isGroupAdmin = currentUser && (currentUser.is_site_admin === 1 || activeGroupData.is_admin);
  container.innerHTML = msgs.map(m => {
    const canDeleteMsg = currentUser && (currentUser.id === m.user_id || isGroupAdmin);
    const canReportMsg = currentUser && currentUser.id !== m.user_id;
    const bcastBadge = Number(m.is_broadcast) === 1
      ? `<span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-teal-50 text-teal-800 border border-teal-200">📢 Broadcasted</span>`
      : "";
    const formattedMsg = linkifyEscapedHtml(escapeHtml(m.message)).replace(
      /(?<![A-Za-z0-9_])@([A-Za-z0-9_]{2,40})/g,
      `<span class="font-bold text-indigo-700 bg-indigo-50 px-1 rounded">@$1</span>`
    );
    return `
    <div class="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-start space-x-3.5">
      <img src="${escapeHtml(m.author_avatar)}" alt="${escapeHtml(m.author_name)}" class="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0">
      <div class="flex-1 min-w-0">
        <div class="flex justify-between items-baseline mb-1 gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <strong class="text-sm font-bold text-slate-900 truncate">${escapeHtml(m.author_name)}</strong>
            ${bcastBadge}
          </div>
          <div class="flex items-center space-x-2 shrink-0">
            <span class="text-xs text-slate-600 font-medium">${renderFormattedTimeTag(m.created_at)}</span>
            ${canReportMsg ? `<button type="button" onclick="openReportModal('CHAT', ${m.id})" class="text-xs text-slate-600 hover:text-amber-700 font-bold" title="Report chat message">🚩</button>` : ""}
            ${canDeleteMsg ? `<button type="button" onclick="deleteGroupChatMessage(${m.id})" class="text-xs text-slate-600 hover:text-red-600 font-bold" title="Delete chat message">🗑️</button>` : ""}
          </div>
        </div>
        <p class="text-base text-slate-800 font-normal whitespace-pre-line leading-relaxed break-words">${formattedMsg}</p>
      </div>
    </div>
  `;
  }).join("");
}

function getChatMentionCandidates() {
  const byUsername = new Map();
  const addCandidate = (u, isSpaceMember = false) => {
    if (!u || !u.username) return;
    const uname = String(u.username).trim();
    if (!uname) return;
    const key = uname.toLowerCase();
    const existing = byUsername.get(key);
    if (existing) {
      if (isSpaceMember) existing.isSpaceMember = true;
      if (u.is_admin) existing.is_admin = 1;
      if (u.is_site_admin) existing.is_site_admin = 1;
      if (!existing.avatar_url && u.avatar_url) existing.avatar_url = u.avatar_url;
      if (!existing.email && u.email) existing.email = u.email;
      return;
    }
    byUsername.set(key, {
      id: u.id,
      username: uname,
      avatar_url: u.avatar_url || "/assets/avatars/avatar-1.svg",
      email: u.email || "",
      is_admin: Number(u.is_admin) === 1 ? 1 : 0,
      is_site_admin: Number(u.is_site_admin) === 1 ? 1 : 0,
      isSpaceMember: Boolean(isSpaceMember),
    });
  };

  if (activeGroupData) {
    (activeGroupData.roster || []).forEach(m => addCandidate(m, true));
    (activeGroupData.chat_messages || []).forEach(m => {
      if (m && m.author_name) {
        addCandidate({ id: m.user_id, username: m.author_name, avatar_url: m.author_avatar }, true);
      }
    });
  }
  if (Array.isArray(allUsersCache) && allUsersCache.length > 0) {
    allUsersCache.forEach(u => addCandidate(u, false));
  } else if (typeof fetchUsersCache === "function" && !window._fetchingUsersForChatMention) {
    window._fetchingUsersForChatMention = true;
    fetchUsersCache().finally(() => {
      window._fetchingUsersForChatMention = false;
      const inp = document.getElementById("group-chat-input");
      if (inp && document.activeElement === inp) {
        handleChatMentionInput(inp);
      }
    });
  }
  return Array.from(byUsername.values());
}

function extractActiveChatMention(inputEl) {
  if (!inputEl) return null;
  const val = String(inputEl.value || "");
  const caret = typeof inputEl.selectionStart === "number" ? inputEl.selectionStart : val.length;
  const before = val.slice(0, caret);
  const match = before.match(/(?:^|\s)@([A-Za-z0-9_.\-]*)$/);
  if (!match) return null;
  const atIndex = before.lastIndexOf("@");
  return {
    query: (match[1] || "").trim().toLowerCase(),
    atIndex,
    caret,
  };
}

function closeChatMentionSuggestions() {
  const sugBox = document.getElementById("group-chat-mention-suggestions");
  if (sugBox) {
    sugBox.classList.add("hidden");
    sugBox.innerHTML = "";
  }
  chatMentionMatches = [];
  chatMentionActiveIndex = 0;
}
window.closeChatMentionSuggestions = closeChatMentionSuggestions;

function renderChatMentionSuggestions() {
  const sugBox = document.getElementById("group-chat-mention-suggestions");
  if (!sugBox) return;
  if (!chatMentionMatches.length) {
    closeChatMentionSuggestions();
    return;
  }
  sugBox.innerHTML = chatMentionMatches.map((u, idx) => {
    const isActive = idx === chatMentionActiveIndex;
    const safeUsername = String(u.username || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
    const roleLabel = (u.is_admin || u.is_site_admin)
      ? `<span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 shrink-0">Space Admin</span>`
      : (u.isSpaceMember
          ? `<span class="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 shrink-0">Space Member</span>`
          : `<span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">Community</span>`);
    return `
      <div data-username="${escapeHtml(u.username || '')}" onmousedown="event.preventDefault(); selectChatMention(this.dataset.username)" onclick="selectChatMention(this.dataset.username)" class="px-4 py-2.5 cursor-pointer flex items-center justify-between gap-3 transition ${isActive ? 'bg-indigo-50' : 'hover:bg-indigo-50/70'}">
        <div class="flex items-center space-x-3 min-w-0">
          <img src="${escapeHtml(sanitizeSafeHttpUrl(u.avatar_url))}" alt="${escapeHtml(u.username)}" class="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0">
          <div class="truncate text-left">
            <strong class="text-sm font-black text-slate-900 block truncate">@${escapeHtml(u.username)}</strong>
          </div>
        </div>
        ${roleLabel}
      </div>
    `;
  }).join("");
  sugBox.classList.remove("hidden");
}

function handleChatMentionInput(inputEl) {
  const input = inputEl || document.getElementById("group-chat-input");
  const mentionCtx = extractActiveChatMention(input);
  if (!mentionCtx) {
    closeChatMentionSuggestions();
    return;
  }
  const term = mentionCtx.query;
  const candidates = getChatMentionCandidates();
  let matches = candidates.filter(u => {
    const uname = u.username.toLowerCase();
    const uemail = (u.email || "").toLowerCase();
    return !term || uname.includes(term) || uemail.includes(term);
  });

  // Prefer non-self members unless self is the only match
  const nonSelf = matches.filter(u => !currentUser || Number(u.id) !== Number(currentUser.id));
  if (nonSelf.length > 0) {
    matches = nonSelf;
  }

  matches.sort((a, b) => {
    if (a.isSpaceMember !== b.isSpaceMember) return a.isSpaceMember ? -1 : 1;
    if (term) {
      const aStarts = a.username.toLowerCase().startsWith(term);
      const bStarts = b.username.toLowerCase().startsWith(term);
      if (aStarts !== bStarts) return aStarts ? -1 : 1;
    }
    return a.username.localeCompare(b.username);
  });

  chatMentionMatches = matches.slice(0, 6);
  chatMentionActiveIndex = 0;
  renderChatMentionSuggestions();
}
window.handleChatMentionInput = handleChatMentionInput;

function selectChatMention(username) {
  const input = document.getElementById("group-chat-input");
  if (!input || !username) return;
  const mentionCtx = extractActiveChatMention(input);
  const val = String(input.value || "");
  if (mentionCtx) {
    const beforeAt = val.slice(0, mentionCtx.atIndex);
    const afterCaret = val.slice(mentionCtx.caret);
    const inserted = `@${username} `;
    input.value = beforeAt + inserted + afterCaret.replace(/^\s+/, "");
    const nextPos = (beforeAt + inserted).length;
    input.focus();
    try {
      input.setSelectionRange(nextPos, nextPos);
    } catch (_) {}
  } else {
    input.value = (val ? val.trimEnd() + " " : "") + `@${username} `;
    input.focus();
  }
  closeChatMentionSuggestions();
}
window.selectChatMention = selectChatMention;

function handleChatMentionKeydown(event) {
  const sugBox = document.getElementById("group-chat-mention-suggestions");
  if (!sugBox || sugBox.classList.contains("hidden") || !chatMentionMatches.length) return;
  if (event.key === "ArrowDown") {
    event.preventDefault();
    chatMentionActiveIndex = (chatMentionActiveIndex + 1) % chatMentionMatches.length;
    renderChatMentionSuggestions();
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    chatMentionActiveIndex = (chatMentionActiveIndex - 1 + chatMentionMatches.length) % chatMentionMatches.length;
    renderChatMentionSuggestions();
  } else if (event.key === "Enter" || event.key === "Tab") {
    const chosen = chatMentionMatches[chatMentionActiveIndex] || chatMentionMatches[0];
    if (chosen && chosen.username) {
      event.preventDefault();
      selectChatMention(chosen.username);
    }
  } else if (event.key === "Escape") {
    event.preventDefault();
    closeChatMentionSuggestions();
  }
}
window.handleChatMentionKeydown = handleChatMentionKeydown;

document.addEventListener("click", e => {
  const sugBox = document.getElementById("group-chat-mention-suggestions");
  const input = document.getElementById("group-chat-input");
  if (sugBox && !sugBox.classList.contains("hidden") && e.target !== input && !sugBox.contains(e.target)) {
    closeChatMentionSuggestions();
  }
});

async function sendGroupChat() {
  closeChatMentionSuggestions();
  if (!currentUser) {
    showToast("Please log in to chat on this board.");
    openModal("modal-login");
    return;
  }
  const input = document.getElementById("group-chat-input");
  const message = input.value.trim();
  if (!message) return;

  const bcastCb = document.getElementById("group-chat-broadcast-toggle");
  const broadcast_email = Boolean(bcastCb && bcastCb.checked && !bcastCb.disabled);

  try {
    const data = await apiFetch(`/groups/${activeGroupId}/chat`, {
      method: "POST",
      body: JSON.stringify({ message, broadcast_email })
    });
    input.value = "";
    if (bcastCb) bcastCb.checked = false;
    if (!activeGroupData.chat_messages) activeGroupData.chat_messages = [];
    activeGroupData.chat_messages.unshift(data.message);
    renderGroupChatList();
    if (broadcast_email) {
      showToast(`📢 Message posted & emailed to ${data.emailed_count || 0} Space member(s)!`);
    } else if (data.emailed_count > 0) {
      showToast(`💬 Message posted & ${data.emailed_count} notification email(s) sent!`);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

function formatResourceSummary(item) {
  if (!item) return "";
  let desc = String(item.description || "").trim();
  const title = String(item.title || "").trim();
  const url = String(item.url || "").trim();
  const content = String(item.content || "").trim();
  const extText = String(item.extracted_text || "").trim();

  let candidate = "";
  if (desc && desc !== title && desc !== url) {
    candidate = desc;
  } else if (extText) {
    candidate = extText;
  } else if (content) {
    candidate = content;
  }

  if (candidate) {
    let cleaned = candidate
      .replace(/%PDF-[0-9.]+/g, "")
      .replace(/stream[\s\S]*?endstream/gi, "")
      .replace(/[\[\]{}"\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (cleaned.startsWith("From post: ")) cleaned = cleaned.substring(11).trim();
    if (cleaned.startsWith("From kudos: ")) cleaned = cleaned.substring(12).trim();

    if (cleaned.length > 180) {
      const dotIdx = cleaned.indexOf(". ", 80);
      if (dotIdx !== -1 && dotIdx < 190) {
        cleaned = cleaned.substring(0, dotIdx + 1);
      } else {
        const spaceIdx = cleaned.lastIndexOf(" ", 170);
        cleaned = (spaceIdx !== -1 ? cleaned.substring(0, spaceIdx) : cleaned.substring(0, 170)) + "...";
      }
    }
    if (cleaned.length >= 15 && /[a-zA-Z]/.test(cleaned)) {
      return cleaned;
    }
  }

  const urlLower = url.toLowerCase();
  const titleLower = title.toLowerCase();
  const theme = item.theme || "Community Resource";
  const themeLower = theme.toLowerCase();

  if (urlLower.includes("grounding") || titleLower.includes("grounding") || titleLower.includes("first aid")) {
    return "Practical grounding techniques, breathing exercises, and emotional regulation steps for managing acute anxiety.";
  }
  if (urlLower.includes("mindfulness") || titleLower.includes("mindfulness") || titleLower.includes("meditation")) {
    return "Curated online webpage offering guided mindfulness sessions, audio meditations, and daily wellness practices.";
  }
  if (urlLower.includes("resume") || titleLower.includes("resume") || titleLower.includes("career")) {
    return "Step-by-step resume building templates, career transition advice, and mentorship networking strategies.";
  }
  if (urlLower.includes("volunteer") || urlLower.includes("map") || titleLower.includes("volunteer") || titleLower.includes("mutual aid")) {
    return "Interactive community map and volunteer coordination directory for local food pantries and mutual aid.";
  }
  if (urlLower.includes("mentorship") || titleLower.includes("tutoring") || titleLower.includes("fair")) {
    return "Community event guide detailing academic tutoring tracks, volunteer schedules, and skill share sessions.";
  }
  if (urlLower.includes("kindness") || titleLower.includes("goodness") || titleLower.includes("negativity")) {
    return "Actionable strategies and community insights on fostering daily kindness, gratitude, and breaking negative cycles.";
  }

  if (url.startsWith("http://") || url.startsWith("https://")) {
    try {
      const hostname = new URL(url).hostname.replace("www.", "");
      return `Curated online web resource hosted at ${hostname} providing reference materials and guidance for ${title || theme}.`;
    } catch(e) {}
  }

  return `Helpful ${themeLower} guide and downloadable reference material for space members.`;
}
window.formatResourceSummary = formatResourceSummary;

async function renderGroupResources() {
  const section = document.getElementById("group-pinned-resources-section");
  const container = document.getElementById("group-resources-list");
  if (!container || !activeGroupData) return;

  const curated = Array.isArray(activeGroupData.resources) ? activeGroupData.resources : [];
  if (curated.length === 0) {
    if (section) section.classList.add("hidden");
    container.innerHTML = "";
    return;
  }

  if (section) section.classList.remove("hidden");
  window._attachmentCache = window._attachmentCache || {};

  container.className = "grid grid-cols-1 md:grid-cols-2 gap-3";
  container.innerHTML = curated.map((r, idx) => {
    const cacheKey = `group_res_${activeGroupData.id}_${idx}`;
    const filename = `resource_${activeGroupData.id}_${idx}`;
    window._attachmentCache[cacheKey] = r.url;
    const itemObj = {
      url: r.url,
      theme: r.theme || "Community Resource",
      title: r.title || "Pinned Link",
      description: r.description || "",
      extracted_text: r.extracted_text || "",
      meta: `Pinned by ${r.added_by_name || "Space Admin"}`
    };
    const summary = formatResourceSummary(itemObj);
    const descHtml = summary
      ? `<p class="text-stone-600 font-medium text-xs line-clamp-2 leading-relaxed break-words">${escapeHtml(summary)}</p>`
      : "";
    return `
      <div class="p-4 rounded-2xl border border-stone-200/90 bg-stone-50/70 hover:bg-white hover:border-teal-300 transition flex flex-col justify-between gap-3">
        <div class="space-y-1.5 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="px-2.5 py-0.5 font-extrabold text-[11px] rounded-full border bg-teal-50 text-teal-800 border-teal-200">${escapeHtml(itemObj.theme)}</span>
            <span class="text-[11px] font-semibold text-stone-500">${escapeHtml(itemObj.meta)}</span>
          </div>
          <h4 class="text-sm sm:text-base font-black text-stone-900 leading-snug break-words">${escapeHtml(itemObj.title)}</h4>
          ${descHtml}
        </div>
        <div>
          <button type="button" data-cache-key="${escapeHtml(cacheKey)}" data-filename="${escapeHtml(filename)}" onclick="window.openAttachment(window._attachmentCache[this.dataset.cacheKey], this.dataset.filename)" class="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-teal-50 text-teal-900 font-extrabold text-xs rounded-xl border border-teal-200 transition shadow-2xs">
            ${formatAttachmentLabel(r.url, 0, 1)}
          </button>
        </div>
      </div>
    `;
  }).join("");
}


function addCurateLinkField() {
  const container = document.getElementById("curate-links-list");
  if (!container) return;
  const div = document.createElement("div");
  div.className = "flex gap-2 animate-fadeIn";
  div.innerHTML = `
    <input type="url" placeholder="https://example.com/another-link" class="curate-link-input flex-1 px-4 py-3 rounded-xl border border-slate-300 font-medium text-sm bg-slate-50 focus:bg-white focus:border-indigo-600 transition">
    <button type="button" onclick="this.closest('.flex').remove()" class="px-3 py-2 text-slate-400 hover:text-red-500 font-bold text-lg rounded-lg border border-slate-200 bg-white" title="Remove link">×</button>
  `;
  container.appendChild(div);
}

function handleCurateFilesSelect(e) {
  const preview = document.getElementById("curate-files-preview");
  if (!preview) return;
  const files = e.target.files ? Array.from(e.target.files) : [];
  if (files.length === 0) {
    preview.innerHTML = "";
    return;
  }
  preview.innerHTML = files.map(f => `
    <div class="flex items-center justify-between px-4 py-2.5 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs font-bold text-indigo-950">
      <span class="truncate max-w-[280px] sm:max-w-[400px]">📄 ${f.name} (${Math.round(f.size/1024)} KB)</span>
      <span class="text-emerald-600 font-extrabold uppercase">Ready</span>
    </div>
  `).join("");
}

function renderGroupRoster() {
  const container = document.getElementById("group-roster-list");
  if (!container || !activeGroupData) return;
  const roster = activeGroupData.roster || [];
  const memberIds = new Set(roster.map(m => Number(m.id)));
  const memberUsernames = new Set(roster.map(m => String(m.username || "").toLowerCase()));
  const invites = (activeGroupData.invitations || []).filter(inv => {
    if (inv.status === "PENDING") {
      if (inv.recipient_id && memberIds.has(Number(inv.recipient_id))) return false;
      if (inv.recipient_username && memberUsernames.has(String(inv.recipient_username).toLowerCase())) return false;
    }
    return true;
  });
  const canManageRoles = currentUser && (currentUser.is_site_admin === 1 || activeGroupData.is_admin);

  const membersHtml = roster.map(m => {
    const isSelf = Boolean(currentUser && Number(m.id) === Number(currentUser.id));
    const isMemberSiteAdmin = Number(m.is_site_admin) === 1 || (isSelf && Number(currentUser && currentUser.is_site_admin) === 1);
    const isEffectiveAdmin = Number(m.is_admin) === 1 || isMemberSiteAdmin;

    let adminToggleBtn = "";
    let kickMemberBtn = "";
    if (canManageRoles && !isSelf && !isMemberSiteAdmin) {
      if (isEffectiveAdmin) {
        adminToggleBtn = `<button onclick="event.preventDefault(); event.stopPropagation(); toggleMemberRole(${activeGroupData.id}, ${m.id}, 0)" class="px-3 py-1.5 bg-red-100 hover:bg-red-200 text-red-800 font-bold text-xs rounded-xl transition">Demote from Admin</button>`;
      } else {
        adminToggleBtn = `<button onclick="event.preventDefault(); event.stopPropagation(); toggleMemberRole(${activeGroupData.id}, ${m.id}, 1)" class="px-3 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs rounded-xl transition">Promote to Admin</button>`;
      }
      kickMemberBtn = `<button data-uname="${escapeHtml(m.username || '')}" onclick="event.preventDefault(); event.stopPropagation(); kickGroupMember(${Number(activeGroupData.id)}, ${Number(m.id)}, this.dataset.uname)" class="px-3 py-1.5 bg-stone-100 hover:bg-red-600 text-stone-700 hover:text-white font-bold text-xs rounded-xl transition">🚫 Kick/Ban</button>`;
    }

    let roleBadgeHtml = `<span class="text-xs bg-teal-100 text-teal-800 px-2.5 py-0.5 rounded-full font-black shrink-0">Member</span>`;
    if (isEffectiveAdmin) {
      roleBadgeHtml = `<span class="text-xs bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full font-black shrink-0 shadow-xs">Space Admin</span>`;
    }
    const selfBadgeHtml = isSelf ? `<span class="text-[11px] bg-stone-200 text-stone-700 px-2 py-0.5 rounded-full font-bold shrink-0">You</span>` : "";

    return `
    <div class="gd-surface-card p-5 border ${isEffectiveAdmin ? "border-amber-200" : "border-stone-200"} flex flex-col justify-between gap-3 hover:border-teal-500 transition">
      <a href="/#/user/${Number(m.id)}" class="flex items-start space-x-3.5 min-w-0">
        <img src="${escapeHtml(sanitizeSafeHttpUrl(m.avatar_url))}" alt="${escapeHtml(m.username)}" class="w-14 h-14 rounded-full object-cover border-2 ${isEffectiveAdmin ? "border-amber-500" : "border-stone-300"} shrink-0">
        <div class="text-left flex-1 min-w-0">
          <div class="font-black text-base text-stone-900 flex flex-wrap items-center gap-1.5 leading-snug">
            <span class="truncate max-w-full">${escapeHtml(m.username)}</span>
            ${roleBadgeHtml}
            ${selfBadgeHtml}
          </div>
          <p class="text-xs font-medium text-stone-500 line-clamp-2 pt-1">${escapeHtml(m.bio || "Community member")}</p>
        </div>
      </a>
      ${(adminToggleBtn || kickMemberBtn) ? `<div class="pt-2.5 border-t border-stone-100 flex flex-wrap items-center justify-end gap-2">${adminToggleBtn}${kickMemberBtn}</div>` : ""}
    </div>
    `;
  }).join("");

  let invitesHtml = "";
  if (invites.length > 0) {
    invitesHtml = `
      <div class="col-span-1 sm:col-span-2 lg:col-span-3 col-span-full pt-8 border-t-4 border-slate-200 mt-6 text-left space-y-4 font-sans">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-xl font-black text-slate-900 flex items-center space-x-2"><span>💌</span><span>Sent Space Invitations Roster</span></h3>
            <p class="text-xs text-slate-500 font-medium">Click any invitation below to inspect the full membership invitation details, sender, and status.</p>
          </div>
          <span class="text-xs font-black bg-indigo-100 text-indigo-900 px-3.5 py-1 rounded-full border border-indigo-200">${invites.length} Tracked</span>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          ${invites.map(inv => {
            let badgeClass = "bg-amber-100 text-amber-900 border-amber-300";
            let statusIcon = "⏱️";
            if (inv.status === "ACCEPTED") { badgeClass = "bg-emerald-100 text-emerald-900 border-emerald-300"; statusIcon = "✅"; }
            if (inv.status === "REJECTED") { badgeClass = "bg-red-100 text-red-900 border-red-300"; statusIcon = "✕"; }
            const isRecipientSelf = Boolean(currentUser && inv.recipient_username && String(currentUser.username || "").toLowerCase() === String(inv.recipient_username).toLowerCase());
            const recipientLink = inv.recipient_id
              ? `<a href="/#/user/${inv.recipient_id}" onclick="event.stopPropagation()" class="text-indigo-700 hover:text-indigo-900 hover:underline font-black">@${escapeHtml(inv.recipient_username)}</a>`
              : `<strong class="text-indigo-700 font-black">@${escapeHtml(inv.recipient_username)}</strong>`;
            const senderLink = inv.sender_id
              ? `<a href="/#/user/${inv.sender_id}" onclick="event.stopPropagation()" class="text-slate-800 hover:text-indigo-700 hover:underline font-extrabold">@${escapeHtml(inv.sender_name)}</a>`
              : `<strong class="text-slate-800 font-extrabold">${escapeHtml(inv.sender_name)}</strong>`;

            return `
              <div onclick="openSpaceInvitationModal(${inv.id})" role="button" tabindex="0" class="bg-white p-5 rounded-2xl border-2 border-slate-200 hover:border-indigo-500 hover:shadow-md flex flex-col justify-between gap-3.5 transition cursor-pointer group">
                <div class="space-y-2.5 text-left min-w-0">
                  <div class="flex flex-wrap items-start justify-between gap-2">
                    <div class="text-base font-bold text-slate-900 leading-snug">
                      <span>Invited Member:</span> ${recipientLink}
                      ${isRecipientSelf ? `<span class="ml-1 text-[11px] bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-full font-black">You</span>` : ""}
                    </div>
                    <span class="px-3 py-1 rounded-xl border text-xs font-black shrink-0 flex items-center space-x-1 shadow-xs ${badgeClass}">
                      <span>${statusIcon}</span><span>${escapeHtml(inv.status)}</span>
                    </span>
                  </div>
                  <div class="text-xs text-slate-600 font-medium">
                    Sent by ${senderLink} • <span class="text-slate-500">${escapeHtml(inv.created_at || 'Just now')}</span>
                  </div>
                  ${inv.message ? `
                    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 italic whitespace-normal break-words leading-relaxed">
                      “${escapeHtml(inv.message)}”
                    </div>
                  ` : ""}
                </div>
                <div class="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-extrabold text-indigo-600 group-hover:text-indigo-800 flex items-center gap-1">
                    <span>🔍 View Invitation Details</span>
                    <span>↗</span>
                  </span>
                  ${(inv.status === "PENDING" && isRecipientSelf) ? `
                    <div class="flex items-center gap-2" onclick="event.stopPropagation()">
                      <button type="button" onclick="respondGroupInvite(${inv.id}, 'reject')" class="px-3 py-1.5 bg-slate-100 hover:bg-red-100 text-slate-700 hover:text-red-800 font-bold text-xs rounded-xl transition">Decline</button>
                      <button type="button" onclick="respondGroupInvite(${inv.id}, 'accept')" class="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl shadow-xs transition">✅ Accept & Join</button>
                    </div>
                  ` : ""}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  container.innerHTML = membersHtml + invitesHtml;
}

function openSpaceInvitationModal(inviteId) {
  if (!activeGroupData || !Array.isArray(activeGroupData.invitations)) return;
  const inv = activeGroupData.invitations.find(i => Number(i.id) === Number(inviteId));
  if (!inv) return;
  const bodyEl = document.getElementById("space-invitation-detail-body");
  if (!bodyEl) return;

  let badgeClass = "bg-amber-100 text-amber-900 border-amber-300";
  let statusIcon = "⏱️";
  if (inv.status === "ACCEPTED") { badgeClass = "bg-emerald-100 text-emerald-900 border-emerald-300"; statusIcon = "✅"; }
  if (inv.status === "REJECTED") { badgeClass = "bg-red-100 text-red-900 border-red-300"; statusIcon = "✕"; }

  const isRecipientSelf = Boolean(currentUser && inv.recipient_username && String(currentUser.username || "").toLowerCase() === String(inv.recipient_username).toLowerCase());
  const recipientHref = inv.recipient_id ? `/#/user/${inv.recipient_id}` : "";
  const senderHref = inv.sender_id ? `/#/user/${inv.sender_id}` : "";

  bodyEl.innerHTML = `
    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
      <div class="flex items-center space-x-3 min-w-0">
        <img src="${escapeHtml(activeGroupData.icon_url || '')}" alt="${escapeHtml(activeGroupData.name || 'Space')}" class="w-12 h-12 rounded-2xl object-cover border border-teal-600 shrink-0">
        <div class="min-w-0">
          <div class="text-xs font-extrabold uppercase tracking-wider text-teal-700">Community Space</div>
          <div class="text-lg font-black text-slate-900 truncate">${escapeHtml(activeGroupData.name || "")}</div>
        </div>
      </div>
      <span class="px-3.5 py-1.5 rounded-xl border text-xs font-black shrink-0 flex items-center space-x-1 shadow-xs ${badgeClass}">
        <span>${statusIcon}</span><span>${escapeHtml(inv.status)}</span>
      </span>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div class="p-4 rounded-2xl border border-slate-200 bg-white space-y-1">
        <div class="text-[11px] font-black uppercase tracking-wider text-slate-400">Invited Member</div>
        <div class="font-black text-base text-indigo-700 flex items-center justify-between gap-2">
          <span>@${escapeHtml(inv.recipient_username)}</span>
          ${recipientHref ? `<a href="${recipientHref}" onclick="closeModal('modal-space-invitation-detail')" class="text-xs font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-2.5 py-1 rounded-lg transition">View Profile ↗</a>` : ""}
        </div>
      </div>
      <div class="p-4 rounded-2xl border border-slate-200 bg-white space-y-1">
        <div class="text-[11px] font-black uppercase tracking-wider text-slate-400">Invited By</div>
        <div class="font-black text-base text-slate-900 flex items-center justify-between gap-2">
          <span>@${escapeHtml(inv.sender_name)}</span>
          ${senderHref ? `<a href="${senderHref}" onclick="closeModal('modal-space-invitation-detail')" class="text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 px-2.5 py-1 rounded-lg transition">View Profile ↗</a>` : ""}
        </div>
      </div>
    </div>

    <div class="p-4 rounded-2xl border border-slate-200 bg-amber-50/40 space-y-1.5">
      <div class="flex items-center justify-between text-xs font-bold text-slate-500">
        <span>Personal Invitation Note</span>
        <span>Sent: ${escapeHtml(inv.created_at || "Just now")}</span>
      </div>
      <p class="text-sm font-medium text-slate-800 italic whitespace-normal break-words leading-relaxed">
        “${escapeHtml(inv.message || "You have been invited to join this community space on GoodDeeds.space!")}”
      </p>
    </div>

    <div class="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
      ${(inv.status === "PENDING" && isRecipientSelf) ? `
        <button type="button" onclick="respondGroupInvite(${inv.id}, 'reject')" class="px-5 py-2.5 bg-slate-100 hover:bg-red-100 text-slate-700 hover:text-red-800 font-bold text-sm rounded-xl transition">Decline Invitation</button>
        <button type="button" onclick="respondGroupInvite(${inv.id}, 'accept')" class="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl shadow transition">✅ Accept & Join Space</button>
      ` : ""}
      <button type="button" onclick="closeModal('modal-space-invitation-detail')" class="px-5 py-2.5 bg-slate-900 hover:bg-black text-white font-bold text-sm rounded-xl transition">Close</button>
    </div>
  `;
  openModal("modal-space-invitation-detail");
}
window.openSpaceInvitationModal = openSpaceInvitationModal;

async function handleCreateGroup(e) {
  e.preventDefault();
  const name = document.getElementById("cgrp-name").value.trim();
  const icon_url = document.getElementById("cgrp-icon").value.trim();
  const description = document.getElementById("cgrp-desc").value.trim();
  const themeVal = document.getElementById("cgrp-theme") ? document.getElementById("cgrp-theme").value : "Mental Health";
  const themes = [themeVal];

  try {
    const data = await apiFetch("/groups", {
      method: "POST",
      body: JSON.stringify({ name, icon_url, description, themes })
    });
    closeModal("modal-create-group");
    showToast("🎉 Community Space created successfully!");
    await loadQuickNavGroups();
    navigateTo(`/group/${data.id}`);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function openEditGroupModal(gid = null) {
  const targetId = gid || (activeGroupData && activeGroupData.id) || activeGroupId;
  if (!targetId) return;

  let group = (activeGroupData && Number(activeGroupData.id) === Number(targetId)) ? activeGroupData : null;
  if (!group) {
    try {
      const res = await apiFetch(`/groups/${targetId}`);
      group = res.group;
    } catch (err) {
      showToast("❌ Could not load space details.");
      return;
    }
  }

  const idInput = document.getElementById("egrp-id");
  const nameInput = document.getElementById("egrp-name");
  const descInput = document.getElementById("egrp-desc");
  const iconInput = document.getElementById("egrp-icon");
  const themeSelect = document.getElementById("egrp-theme");

  if (idInput) idInput.value = group.id;
  if (nameInput) nameInput.value = group.name || "";
  if (descInput) descInput.value = group.description || "";
  if (iconInput) iconInput.value = group.icon_url || "";

  if (themeSelect) {
    const rawTheme = (Array.isArray(group.themes) && group.themes.length > 0) ? group.themes[0] : "";
    const themeMap = {
      "Mental Health": "Wellbeing & Care",
      "Wellness": "Wellbeing & Care",
      "Mindfulness": "Wellbeing & Care",
      "Educational": "Skills & Learning",
      "Education": "Skills & Learning",
      "General": "Community & Action",
      "Inspiring Story": "Inspiring Stories"
    };
    const mappedTheme = themeMap[rawTheme] || rawTheme || "Community & Action";
    let matched = false;
    for (const opt of themeSelect.options) {
      if (opt.value === mappedTheme || opt.value === rawTheme) {
        themeSelect.value = opt.value;
        matched = true;
        break;
      }
    }
    if (!matched && rawTheme) {
      themeSelect.value = "Community & Action";
    }
  }

  openModal("modal-edit-group");
}
window.openEditGroupModal = openEditGroupModal;

async function handleEditGroupSubmit(e) {
  if (e && e.preventDefault) e.preventDefault();
  const idInput = document.getElementById("egrp-id");
  const gid = (idInput && idInput.value) ? idInput.value : ((activeGroupData && activeGroupData.id) || activeGroupId);
  if (!gid) return;

  const name = document.getElementById("egrp-name") ? document.getElementById("egrp-name").value.trim() : "";
  const description = document.getElementById("egrp-desc") ? document.getElementById("egrp-desc").value.trim() : "";
  const icon_url = document.getElementById("egrp-icon") ? document.getElementById("egrp-icon").value.trim() : "";
  const themeVal = document.getElementById("egrp-theme") ? document.getElementById("egrp-theme").value : "Community & Action";

  if (!name || !description) {
    showToast("Please provide both a Space Name and Description.");
    return;
  }

  try {
    await apiFetch(`/groups/${gid}`, {
      method: "PUT",
      body: JSON.stringify({
        name,
        description,
        icon_url,
        themes: [themeVal]
      })
    });
    closeModal("modal-edit-group");
    showToast("✅ Space details updated successfully!");
    await loadQuickNavGroups();
    await populateGroupFilterDropdown();
    if (window.location.hash.startsWith("#/group/")) {
      await loadGroupDetail(gid);
    } else if (window.location.hash.startsWith("#/groups")) {
      await loadGroups();
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}
window.handleEditGroupSubmit = handleEditGroupSubmit;

/* ================= USER PROFILE ================= */

async function loadUserProfile(targetId) {
  if (!targetId || targetId === "profile" || targetId === "undefined" || targetId === "null" || targetId === "me") {
    targetId = currentUser ? currentUser.id : 1;
  }
  try {
    const data = await apiFetch(`/users/${targetId}`);
    if (!data || !data.user) return;
    activeProfileData = data;
    const u = data.user;

    const avatarEl = document.getElementById("prof-avatar");
    if (avatarEl) avatarEl.src = u.avatar_url || "";

    const unameEl = document.getElementById("prof-username");
    if (unameEl) {
      unameEl.innerHTML = `${escapeHtml(u.username || "")} ${u.is_banned === 1 ? '<span class="ml-2 px-3 py-1 bg-red-600 text-white text-xs font-black rounded-full uppercase">🚫 Suspended</span>' : ''}`;
    }

    const emailEl = document.getElementById("prof-email");
    if (emailEl) {
      const createdStr = u.created_at ? new Date(u.created_at).toLocaleDateString() : "";
      emailEl.textContent = createdStr ? `Member since ${createdStr}` : "Member";
    }

    const bioEl = document.getElementById("prof-bio");
    if (bioEl) bioEl.textContent = u.bio ? `"${u.bio}"` : "No bio added yet.";

    // Render Opt-In Verified Service Hours Profile Badge (and manage link for self)
    const shBadgeEl = document.getElementById("prof-service-hours-badge");
    if (shBadgeEl) {
      const shSum = data.service_hours_summary || {};
      const isSelfProf = Boolean(currentUser && currentUser.id === u.id);
      const verifiedHrs = Number(shSum.verified_hours || 0);
      const showPublicBadge = Boolean(shSum.show_badge);
      if (verifiedHrs > 0 && (showPublicBadge || isSelfProf)) {
        shBadgeEl.classList.remove("hidden");
        const hrsText = formatHoursNumber(verifiedHrs);
        const hiddenNote = (isSelfProf && !showPublicBadge)
          ? `<span class="text-xs font-semibold text-stone-500">(Hidden on public profile)</span>`
          : "";
        const manageLink = isSelfProf
          ? `<a href="/#/service-hours" class="sh-action-btn px-3 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-extrabold transition inline-flex items-center gap-1"><span>⏱️</span><span>Manage Service Hours →</span></a>`
          : "";
        shBadgeEl.innerHTML = `
          <span class="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-300 text-xs sm:text-sm font-black shadow-2xs">
            <span>🏅</span><span>${escapeHtml(hrsText)} Verified Service ${verifiedHrs === 1 ? "Hour" : "Hours"}</span>
          </span>
          ${hiddenNote}
          ${manageLink}
        `;
      } else if (isSelfProf) {
        shBadgeEl.classList.remove("hidden");
        shBadgeEl.innerHTML = `
          <a href="/#/service-hours" class="sh-action-btn inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-extrabold transition">
            <span>⏱️</span><span>Log &amp; Verify Service Hours →</span>
          </a>
        `;
      } else {
        shBadgeEl.classList.add("hidden");
        shBadgeEl.innerHTML = "";
      }
    }

    const editBox = document.getElementById("prof-edit-btn-box");
    const actionsBox = document.getElementById("prof-actions");
    const actionsBar = document.getElementById("prof-actions-bar");
    const isSelfUser = Boolean(currentUser && currentUser.id === u.id);
    const isOtherUser = Boolean(currentUser && currentUser.id !== u.id);
    if (actionsBar) {
      actionsBar.classList.toggle("hidden", !(isSelfUser || isOtherUser));
    }
    if (editBox) {
      editBox.classList.toggle("hidden", !isSelfUser);
    }
    if (actionsBox) {
      if (isOtherUser) {
        actionsBox.classList.remove("hidden");
        let adminBanBtn = "";
        let adminDeleteBtn = "";
        if (currentUser.is_site_admin === 1 && Number(u.is_site_admin) !== 1) {
          if (u.is_banned === 1) {
            adminBanBtn = `<button onclick="toggleUserBan(${u.id}, 0)" class="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm rounded-2xl shadow-xs transition touch-target">✅ Restore Account</button>`;
          } else {
            adminBanBtn = `<button onclick="toggleUserBan(${u.id}, 1)" class="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm rounded-2xl shadow-xs transition touch-target">🚫 Suspend User</button>`;
          }
          adminDeleteBtn = `<button type="button" id="btn-admin-delete-user" data-uid="${Number(u.id)}" data-uname="${escapeHtml(u.username || '')}" onclick="openAdminDeleteUserModal(Number(this.dataset.uid), this.dataset.uname)" class="px-4 py-2.5 bg-white hover:bg-red-700 text-red-700 hover:text-white border-2 border-red-300 font-extrabold text-sm rounded-2xl shadow-xs transition touch-target">🗑️ Delete &amp; Purge User</button>`;
        }
        const blockSt = data.block_status || {};
        const isBlockedByMe = Boolean(blockSt.blocked_by_me);
        const isBlockedMe = Boolean(blockSt.blocked_me);
        const dmBtn = (!isBlockedByMe && !isBlockedMe && Number(u.is_banned || 0) !== 1)
          ? `<button type="button" id="btn-profile-message-user" data-uid="${Number(u.id)}" data-uname="${escapeHtml(u.username || '')}" onclick="startOrOpenDmWithUser(Number(this.dataset.uid), this.dataset.uname)" class="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-sm shadow-teal-700/20 transition touch-target inline-flex items-center space-x-2"><span>💬</span><span>Message</span></button>`
          : "";
        const blockBtn = isBlockedByMe
          ? `<button type="button" id="btn-profile-block-user" data-uid="${Number(u.id)}" data-uname="${escapeHtml(u.username || '')}" onclick="toggleBlockUserFromProfile(Number(this.dataset.uid), this.dataset.uname, false)" class="px-4 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-extrabold text-sm rounded-2xl transition touch-target">✓ Unblock</button>`
          : `<button type="button" id="btn-profile-block-user" data-uid="${Number(u.id)}" data-uname="${escapeHtml(u.username || '')}" onclick="toggleBlockUserFromProfile(Number(this.dataset.uid), this.dataset.uname, true)" class="px-4 py-2.5 bg-white hover:bg-red-50 text-stone-700 hover:text-red-700 border border-stone-300 hover:border-red-300 font-bold text-sm rounded-2xl transition touch-target">🚫 Block</button>`;
        actionsBox.innerHTML = `
          <div class="flex flex-wrap items-center justify-center sm:justify-between gap-3 w-full">
            <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <button data-uid="${Number(u.id)}" data-uname="${escapeHtml(u.username || '')}" data-uemail="${escapeHtml(u.email || '')}" onclick="openModal('modal-kudos'); presetKudosRecipient(Number(this.dataset.uid), this.dataset.uname, this.dataset.uemail)" class="px-5 py-2.5 bg-gradient-to-r from-amber-700 to-orange-700 hover:from-amber-800 hover:to-orange-800 text-white font-black text-sm sm:text-base rounded-2xl shadow-md shadow-amber-800/20 transition touch-target inline-flex items-center space-x-2">
                <span id="prof-give-kudos-action-label"></span>
              </button>
              ${dmBtn}
              ${blockBtn}
            </div>
            ${(adminBanBtn || adminDeleteBtn) ? `<div class="flex flex-wrap items-center justify-center sm:justify-end gap-2.5">${adminBanBtn}${adminDeleteBtn}</div>` : ""}
          </div>
        `;
        const kudosLabelEl = document.getElementById("prof-give-kudos-action-label");
        if (kudosLabelEl) kudosLabelEl.textContent = `🌟 Give Kudos to ${u.username}`;
      } else {
        actionsBox.classList.add("hidden");
        actionsBox.innerHTML = "";
      }
    }

    const s = data.stats || {};
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = (val !== undefined && val !== null) ? val : "0";
    };

    setEl("stat-kudos-received", s.kudos_received ?? 0);
    setEl("stat-avg-kudos-year", s.avg_kudos_year ?? 0.0);
    setEl("stat-kudos-given", s.kudos_given ?? 0);
    setEl("stat-unique-givers", s.unique_kudos_givers ?? s.unique_givers ?? 0);
    setEl("stat-posts-authored", s.posts_authored ?? 0);
    setEl("stat-avg-reactions", s.avg_reactions_per_post ?? s.avg_reactions ?? 0.0);

    // Render Profile Volunteer Status / Ways I Can Help Card
    const volBox = document.getElementById("prof-volunteer-section");
    if (volBox) {
      const vp = data.volunteer_profile;
      const isSelf = Boolean(currentUser && currentUser.id === u.id);
      if (vp && Number(vp.is_active) === 1) {
        const catsHtml = (vp.help_categories || [])
          .map(c => `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">${escapeHtml(c)}</span>`)
          .join("");
        const modeBadges = [
          Number(vp.remote_ok) === 1 ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-700">💻 Remote / Virtual</span>` : "",
          Number(vp.in_person_ok) === 1 ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-700">📍 In-Person</span>` : ""
        ].filter(Boolean).join("");
        const actionBtn = isSelf
          ? `<div class="flex flex-wrap items-center gap-2"><button type="button" onclick="openVolunteerProfileModal()" class="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-sm shadow-sm transition touch-target">✏️ Edit Volunteer Listing</button></div>`
          : "";
        volBox.classList.remove("hidden");
        volBox.innerHTML = `
          <div class="volunteer-card p-6 sm:p-7 space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
              <div class="space-y-1 flex-1 min-w-0">
                <span class="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-teal-700">🤝 Active Community Volunteer</span>
                <h2 class="text-xl sm:text-2xl font-black text-stone-900 break-words">${escapeHtml(vp.headline || "Available to Help")}</h2>
              </div>
              ${actionBtn}
            </div>
            <div class="flex flex-wrap gap-2">${catsHtml}</div>
            <p class="text-stone-700 text-sm sm:text-base leading-relaxed">${escapeHtml(vp.skills_summary || "")}</p>
            <div class="flex flex-wrap items-center gap-3 text-xs font-bold text-stone-600 pt-1">
              ${vp.availability ? `<span>🕒 ${escapeHtml(vp.availability)}</span>` : ""}
              ${vp.location_area ? `<span>📌 ${escapeHtml(vp.location_area)}</span>` : ""}
              ${modeBadges}
            </div>
            ${currentUser && !isSelf ? `<div class="pt-2 border-t border-stone-100"><button type="button" onclick="openReportModal('VOLUNTEER', ${Number(u.id)})" class="text-xs font-bold text-stone-600 hover:text-red-700 inline-flex items-center gap-1 touch-target"><span aria-hidden="true">🚩</span><span>Report this listing</span></button></div>` : ""}
          </div>
        `;
      } else if (isSelf) {
        volBox.classList.remove("hidden");
        volBox.innerHTML = `
          <div class="gd-surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-teal-200/80 bg-teal-50/30">
            <div class="space-y-1">
              <h2 class="text-lg font-black text-stone-900">🤝 Want to lend a hand in your community?</h2>
              <p class="text-sm text-stone-600 font-medium">${vp ? "Your volunteer listing is currently paused." : "List the ways you can help (tutoring, errands, tech help, peer listening, and more) so neighbors can find and connect with you."}</p>
            </div>
            <button type="button" onclick="openVolunteerProfileModal()" class="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-sm shadow-sm transition shrink-0 touch-target">
              ${vp ? "Resume / Edit Volunteer Listing" : "List Yourself as a Volunteer →"}
            </button>
          </div>
        `;
      } else {
        volBox.classList.add("hidden");
        volBox.innerHTML = "";
      }
    }

    const bannerHeading = document.getElementById("prof-banner-heading");
    if (bannerHeading) {
      if (currentUser && currentUser.id === u.id) {
        bannerHeading.textContent = "Looking for your Kudos or Posts?";
      } else {
        bannerHeading.textContent = `Looking for ${u.username}'s Kudos or Posts?`;
      }
    }

    const kudosBtn = document.getElementById("prof-open-kudos-btn");
    if (kudosBtn) {
      kudosBtn.setAttribute("onclick", `filterFeedByMyKudos('received', ${u.id})`);
    }
    const postsBtn = document.getElementById("prof-open-posts-btn");
    if (postsBtn) {
      postsBtn.setAttribute("onclick", `filterFeedByMyPosts('authored', ${u.id})`);
    }
    adjustPasskeyButtonsSupport();
  } catch (err) {
    console.error("loadUserProfile error:", err);
  }
}

let editProfileReturnRoute = "/profile";

function openEditProfileModal() {
  if (!currentUser) {
    pendingAfterAuthRoute = "/edit-profile";
    showToast("Please log in to update your profile settings.");
    openModal("modal-login");
    return;
  }
  const curHash = (window.location.hash || "").replace(/^#/, "");
  if (curHash && curHash !== "/edit-profile" && curHash !== "/settings") {
    editProfileReturnRoute = curHash;
  } else {
    editProfileReturnRoute = "/profile";
  }
  navigateTo("/edit-profile");
}

function cancelEditProfile() {
  const dest = (editProfileReturnRoute && editProfileReturnRoute !== "/edit-profile" && editProfileReturnRoute !== "/settings")
    ? editProfileReturnRoute
    : "/profile";
  navigateTo(dest);
}
window.cancelEditProfile = cancelEditProfile;

function populateEditProfileModal() {
  if (!currentUser) return;
  const backLabel = document.getElementById("btn-back-edit-profile-label");
  if (backLabel) {
    if (editProfileReturnRoute === "/feed") backLabel.textContent = "Back to Feed";
    else if (editProfileReturnRoute.startsWith("/profile") || editProfileReturnRoute.startsWith("/user/")) backLabel.textContent = "Back to Profile";
    else backLabel.textContent = "Back";
  }
  const unameEl = document.getElementById("eprof-username");
  if (unameEl) unameEl.value = currentUser.username || "";
  document.getElementById("eprof-avatar").value = currentUser.avatar_url;
  document.getElementById("eprof-bio").value = currentUser.bio || "";
  const phoneEl = document.getElementById("eprof-phone");
  if (phoneEl) phoneEl.value = currentUser.phone || "";
  const pwEl = document.getElementById("eprof-pw");
  if (pwEl) pwEl.value = "";

  const emailDisp = document.getElementById("eprof-email-display");
  const verBadge = document.getElementById("eprof-verified-badge");
  const verBtn = document.getElementById("btn-send-verification-email");
  if (emailDisp) emailDisp.textContent = currentUser.email || "";
  const isVerified = Number(currentUser.email_verified) === 1;
  if (verBadge) {
    if (isVerified) {
      verBadge.textContent = "✅ Verified";
      verBadge.className = "px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200";
    } else {
      verBadge.textContent = "⚠️ Unverified";
      verBadge.className = "px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800 border border-amber-200";
    }
  }
  if (verBtn) {
    if (isVerified) verBtn.classList.add("hidden");
    else verBtn.classList.remove("hidden");
  }
  const spamTipEl = document.getElementById("eprof-email-spam-tip");
  if (spamTipEl) {
    if (isVerified) spamTipEl.classList.add("hidden");
    else spamTipEl.classList.remove("hidden");
  }

  const prefs = currentUser.email_prefs || {};
  const prefFieldMap = {
    "epref-kudos": ["kudos", true],
    "epref-comments": ["comments", true],
    "epref-invites": ["invites", true],
    "epref-space-updates": ["space_updates", true],
    "epref-chat-mentions": ["chat_mentions", true],
    "epref-chat-activity": ["chat_activity", false],
    "epref-direct-messages": ["direct_messages", true],
    "epref-digest": ["digest", true]
  };
  Object.entries(prefFieldMap).forEach(([elId, [key, defaultVal]]) => {
    const cb = document.getElementById(elId);
    if (cb) cb.checked = prefs[key] === undefined ? defaultVal : Boolean(prefs[key]);
  });
  loadBlockedUsersInEditProfile();
}

async function requestEmailVerification() {
  if (!currentUser) return;
  try {
    const data = await apiFetch("/auth/send_verification", { method: "POST", body: "{}" });
    const spamTipEl = document.getElementById("eprof-email-spam-tip");
    if (spamTipEl) spamTipEl.classList.remove("hidden");
    showToast("✉️ " + (data.message || "Verification link sent!") + " Check your Spam folder and mark Not spam if needed.", 6500);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function triggerSampleWeeklyDigest() {
  if (!currentUser) return;
  try {
    const data = await apiFetch("/email/send_digest", { method: "POST", body: "{}" });
    showToast("☀️ " + (data.message || "Weekly Community Digest sent!") + " Check Spam and mark Not spam if needed.", 6500);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}
window.requestEmailVerification = requestEmailVerification;
window.triggerSampleWeeklyDigest = triggerSampleWeeklyDigest;

async function handleProfileUpdate(e) {
  e.preventDefault();
  const unameEl = document.getElementById("eprof-username");
  const phoneEl = document.getElementById("eprof-phone");
  const username = unameEl ? unameEl.value.trim() : undefined;
  const phone = phoneEl ? phoneEl.value.trim() : undefined;
  const avatar_url = document.getElementById("eprof-avatar").value.trim();
  const bio = document.getElementById("eprof-bio").value.trim();
  const password = document.getElementById("eprof-pw").value;
  const email_prefs = {
    kudos: document.getElementById("epref-kudos") ? document.getElementById("epref-kudos").checked : true,
    comments: document.getElementById("epref-comments") ? document.getElementById("epref-comments").checked : true,
    invites: document.getElementById("epref-invites") ? document.getElementById("epref-invites").checked : true,
    space_updates: document.getElementById("epref-space-updates") ? document.getElementById("epref-space-updates").checked : true,
    chat_mentions: document.getElementById("epref-chat-mentions") ? document.getElementById("epref-chat-mentions").checked : true,
    chat_activity: document.getElementById("epref-chat-activity") ? document.getElementById("epref-chat-activity").checked : false,
    direct_messages: document.getElementById("epref-direct-messages") ? document.getElementById("epref-direct-messages").checked : true,
    digest: document.getElementById("epref-digest") ? document.getElementById("epref-digest").checked : true
  };

  try {
    const payload = { avatar_url, bio, password, email_prefs };
    if (username !== undefined) payload.username = username;
    if (phone !== undefined) payload.phone = phone;
    const data = await apiFetch("/users/profile", {
      method: "PUT",
      body: JSON.stringify(payload)
    });
    currentUser = data.user;
    updateAuthUI(currentUser);
    showToast("✏️ Profile & email preferences saved!");
    const dest = (editProfileReturnRoute && editProfileReturnRoute !== "/edit-profile" && editProfileReturnRoute !== "/settings")
      ? editProfileReturnRoute
      : "/profile";
    navigateTo(dest);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

function openDeleteAccountModal() {
  if (!currentUser) return;
  const pwWrap = document.getElementById("del-acct-password-wrap");
  const pwInput = document.getElementById("del-acct-password");
  const confirmInput = document.getElementById("del-acct-confirm");
  const isOauthOnly = Boolean(currentUser.oauth_provider);
  if (pwWrap) pwWrap.classList.toggle("hidden", isOauthOnly);
  if (pwInput) {
    pwInput.value = "";
    pwInput.required = !isOauthOnly;
  }
  if (confirmInput) confirmInput.value = "";
  openModal("modal-delete-account");
}
window.openDeleteAccountModal = openDeleteAccountModal;

async function handleDeleteOwnAccount(e) {
  e.preventDefault();
  if (!currentUser) return;
  const confirmEl = document.getElementById("del-acct-confirm");
  const pwEl = document.getElementById("del-acct-password");
  const submitBtn = document.getElementById("btn-confirm-delete-account");
  const confirm_text = (confirmEl ? confirmEl.value : "").trim();
  const password = pwEl ? pwEl.value : "";

  if (confirm_text.toUpperCase() !== "DELETE") {
    showToast("❌ Please type DELETE to confirm permanent account deletion.");
    if (confirmEl) confirmEl.focus();
    return;
  }
  if (submitBtn) submitBtn.disabled = true;
  try {
    const res = await apiFetch("/users/me", {
      method: "DELETE",
      body: JSON.stringify({ confirm_text, password })
    });
    closeModal("modal-delete-account");
    try { localStorage.removeItem("gd_token"); } catch (_) {}
    currentUser = null;
    updateAuthUI(null);
    showToast("🗑️ " + (res.message || "Your account has been permanently deleted."), 6500);
    await loadQuickNavGroups();
    navigateTo("/");
  } catch (err) {
    showToast("❌ " + err.message);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}
window.handleDeleteOwnAccount = handleDeleteOwnAccount;

function openAdminDeleteUserModal(userId, username) {
  if (!currentUser || Number(currentUser.is_site_admin) !== 1) return;
  const idEl = document.getElementById("admin-del-target-id");
  const rawNameEl = document.getElementById("admin-del-target-username-raw");
  const nameDisp = document.getElementById("admin-del-target-name");
  const expectedEl = document.getElementById("admin-del-expected-label");
  const confirmEl = document.getElementById("admin-del-confirm");
  if (idEl) idEl.value = String(userId);
  if (rawNameEl) rawNameEl.value = String(username || "");
  if (nameDisp) nameDisp.textContent = `@${username || "user"}`;
  if (expectedEl) expectedEl.textContent = username || "DELETE";
  if (confirmEl) confirmEl.value = "";
  openModal("modal-admin-delete-user");
}
window.openAdminDeleteUserModal = openAdminDeleteUserModal;

async function handleAdminDeleteUser(e) {
  e.preventDefault();
  if (!currentUser || Number(currentUser.is_site_admin) !== 1) return;
  const userId = Number((document.getElementById("admin-del-target-id") || {}).value || 0);
  const expectedName = ((document.getElementById("admin-del-target-username-raw") || {}).value || "").trim();
  const confirmEl = document.getElementById("admin-del-confirm");
  const submitBtn = document.getElementById("btn-confirm-admin-delete-user");
  const typed = (confirmEl ? confirmEl.value : "").trim();
  if (!userId) return;

  const isMatch = typed.toUpperCase() === "DELETE" || (expectedName && typed.toLowerCase() === expectedName.toLowerCase());
  if (!isMatch) {
    showToast(`❌ Please type "${expectedName || "DELETE"}" or DELETE to confirm.`);
    if (confirmEl) confirmEl.focus();
    return;
  }
  if (submitBtn) submitBtn.disabled = true;
  try {
    const res = await apiFetch(`/admin/users/${userId}`, {
      method: "DELETE",
      body: JSON.stringify({
        confirm_text: typed.toUpperCase() === "DELETE" ? "DELETE" : "",
        confirm_username: typed
      })
    });
    closeModal("modal-admin-delete-user");
    showToast("🗑️ " + (res.message || `Permanently deleted @${expectedName}.`), 6500);
    navigateTo("/feed");
  } catch (err) {
    showToast("❌ " + err.message);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}
window.handleAdminDeleteUser = handleAdminDeleteUser;

/* ================= EMAIL OUTBOX INSPECTOR & TEMPLATE GALLERY ================= */

function syncOutboxAdminControls() {
  const isSiteAdmin = Boolean(currentUser && Number(currentUser.is_site_admin) === 1);
  const toggleBtn = document.getElementById("btn-toggle-test-email-panel");
  const panel = document.getElementById("outbox-admin-test-panel");
  const recipInput = document.getElementById("test-email-recipient");

  if (toggleBtn) {
    if (isSiteAdmin) toggleBtn.classList.remove("hidden");
    else toggleBtn.classList.add("hidden");
  }
  if (panel) {
    if (isSiteAdmin && adminTestEmailPanelOpen) panel.classList.remove("hidden");
    else panel.classList.add("hidden");
  }
  if (isSiteAdmin && recipInput && !recipInput.value.trim() && currentUser.email) {
    recipInput.value = currentUser.email;
  }
}

function toggleAdminTestEmailPanel(forceState) {
  if (!(currentUser && Number(currentUser.is_site_admin) === 1)) {
    showToast("🛡️ Log in as a Site Admin to send live test emails.");
    return;
  }
  adminTestEmailPanelOpen = typeof forceState === "boolean" ? forceState : !adminTestEmailPanelOpen;
  syncOutboxAdminControls();
  if (adminTestEmailPanelOpen) {
    const recipInput = document.getElementById("test-email-recipient");
    if (recipInput) recipInput.focus();
  }
}

function renderOutboxTransportStatusBar(transport) {
  const bar = document.getElementById("outbox-transport-status-bar");
  if (!bar || !transport) return;
  lastEmailTransportStatus = transport;

  const isLive = Boolean(transport.live_configured);
  const dotHtml = isLive
    ? `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300 font-black text-xs">🟢 LIVE DELIVERY ACTIVE</span>`
    : `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 font-black text-xs">🟡 SIMULATED OUTBOX MODE</span>`;

  const asyncPill = isLive && transport.async_enabled
    ? `<span class="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">⚡ Async Queue</span>`
    : "";

  bar.innerHTML = `
    <div class="flex flex-wrap items-center gap-2.5">
      ${dotHtml}
      <span class="font-bold text-stone-800">${escapeHtml(transport.mode_label || "")}</span>
      ${asyncPill}
    </div>
    <div class="flex flex-wrap items-center gap-3 text-xs font-bold text-stone-600">
      <span>From: <code class="px-1.5 py-0.5 bg-stone-100 rounded text-stone-800">${escapeHtml(transport.from_name || "GoodDeeds")} &lt;${escapeHtml(transport.from_email || "")}&gt;</code></span>
      <span>•</span>
      <span>Base URL: <code class="px-1.5 py-0.5 bg-stone-100 rounded text-stone-800">${escapeHtml(transport.public_base_url || "")}</code></span>
    </div>
  `;
}

async function handleSendAdminTestEmail(e) {
  if (e) e.preventDefault();
  const recipInput = document.getElementById("test-email-recipient");
  const tplSelect = document.getElementById("test-email-template-select");
  const sendBtn = document.getElementById("btn-send-live-test-email");
  const resultBanner = document.getElementById("test-email-result-banner");

  const recipientEmail = recipInput ? recipInput.value.trim() : "";
  const templateKey = tplSelect ? tplSelect.value : "live_diagnostic";
  if (!recipientEmail) {
    showToast("❌ Please enter a recipient email address.");
    return;
  }

  const origLabel = sendBtn ? sendBtn.textContent : "🚀 Send Test Email Now";
  if (sendBtn) {
    sendBtn.disabled = true;
    sendBtn.textContent = "⏳ Dispatching...";
  }
  if (resultBanner) {
    resultBanner.className = "p-4 rounded-2xl border border-stone-200 bg-white text-stone-700 text-sm font-bold";
    resultBanner.textContent = `Sending test email (${templateKey}) to ${recipientEmail}...`;
    resultBanner.classList.remove("hidden");
  }

  try {
    const res = await apiFetch("/email/test", {
      method: "POST",
      body: JSON.stringify({
        recipient_email: recipientEmail,
        template_key: templateKey,
      }),
    });

    if (resultBanner) {
      if (res.sent_live) {
        resultBanner.className = "p-4 rounded-2xl border-2 border-emerald-300 bg-emerald-50 text-emerald-950 text-sm space-y-1";
        resultBanner.innerHTML = `
          <div class="font-black">✅ ${escapeHtml(res.message || "Live test email delivered!")}</div>
          <div class="text-xs font-bold text-emerald-800">Status: <code>${escapeHtml(res.status || "")}</code> • Template: <code>${escapeHtml(res.template_key || "")}</code> • Outbox ID: #${escapeHtml(String(res.outbox_id || ""))}</div>
        `;
      } else if (res.status === "LOGGED_ONLY") {
        resultBanner.className = "p-4 rounded-2xl border-2 border-amber-300 bg-amber-50 text-amber-950 text-sm space-y-1";
        resultBanner.innerHTML = `
          <div class="font-black">📋 ${escapeHtml(res.message || "Recorded in Simulated Outbox.")}</div>
          <div class="text-xs font-bold text-amber-900">Status: <code>LOGGED_ONLY</code> • Preview the rendered HTML card right below in Outbox Logs!</div>
        `;
      } else {
        resultBanner.className = "p-4 rounded-2xl border-2 border-rose-300 bg-rose-50 text-rose-950 text-sm space-y-1";
        resultBanner.innerHTML = `
          <div class="font-black">⚠️ ${escapeHtml(res.message || "Provider returned an error.")}</div>
          ${res.error_detail ? `<div class="text-xs font-mono bg-white/80 p-2 rounded-lg border border-rose-200 text-rose-900 break-words">${escapeHtml(res.error_detail)}</div>` : ""}
        `;
      }
      resultBanner.classList.remove("hidden");
    }

    showToast(res.sent_live ? "✅ Live test email delivered!" : (res.status === "LOGGED_ONLY" ? "📋 Test email logged to Outbox!" : "⚠️ Delivery error — see banner details"));
    if (currentOutboxMode === "logs") {
      await loadOutbox();
    }
  } catch (err) {
    if (resultBanner) {
      resultBanner.className = "p-4 rounded-2xl border-2 border-rose-300 bg-rose-50 text-rose-950 text-sm font-bold";
      resultBanner.textContent = "❌ " + err.message;
      resultBanner.classList.remove("hidden");
    }
    showToast("❌ " + err.message);
  } finally {
    if (sendBtn) {
      sendBtn.disabled = false;
      sendBtn.textContent = origLabel;
    }
  }
}

function switchOutboxMode(mode = "logs") {
  currentOutboxMode = mode === "templates" ? "templates" : "logs";
  syncOutboxAdminControls();
  const logsBtn = document.getElementById("btn-outbox-mode-logs");
  const tplBtn = document.getElementById("btn-outbox-mode-templates");
  const logsBox = document.getElementById("outbox-list");
  const tplBox = document.getElementById("outbox-templates-gallery");

  if (logsBtn && tplBtn) {
    if (currentOutboxMode === "logs") {
      logsBtn.className = "px-5 py-2.5 rounded-xl font-black text-sm bg-amber-600 text-white shadow-xs transition";
      tplBtn.className = "px-5 py-2.5 rounded-xl font-bold text-sm bg-stone-100 hover:bg-stone-200 text-stone-700 transition";
    } else {
      tplBtn.className = "px-5 py-2.5 rounded-xl font-black text-sm bg-amber-600 text-white shadow-xs transition";
      logsBtn.className = "px-5 py-2.5 rounded-xl font-bold text-sm bg-stone-100 hover:bg-stone-200 text-stone-700 transition";
    }
  }
  if (logsBox && tplBox) {
    if (currentOutboxMode === "logs") {
      logsBox.classList.remove("hidden");
      tplBox.classList.add("hidden");
      loadOutbox();
    } else {
      logsBox.classList.add("hidden");
      tplBox.classList.remove("hidden");
      if (!lastEmailTransportStatus) {
        apiFetch("/email/status").then(d => {
          if (d && d.transport) renderOutboxTransportStatusBar(d.transport);
        }).catch(() => {});
      }
      loadEmailTemplatesGallery();
    }
  }
}

function refreshOutboxView() {
  if (currentOutboxMode === "templates") {
    loadEmailTemplatesGallery(true);
  } else {
    loadOutbox();
  }
}

function toggleEmailPreviewTab(cardKey, tab) {
  const htmlWrap = document.getElementById(`email-html-wrap-${cardKey}`);
  const textWrap = document.getElementById(`email-text-wrap-${cardKey}`);
  const htmlBtn = document.getElementById(`email-tab-html-${cardKey}`);
  const textBtn = document.getElementById(`email-tab-text-${cardKey}`);
  if (!htmlWrap || !textWrap) return;

  if (tab === "html") {
    htmlWrap.classList.remove("hidden");
    textWrap.classList.add("hidden");
    if (htmlBtn) htmlBtn.className = "px-3 py-1 rounded-lg text-xs font-black bg-amber-600 text-white transition";
    if (textBtn) textBtn.className = "px-3 py-1 rounded-lg text-xs font-bold bg-stone-100 text-stone-600 hover:bg-stone-200 transition";
  } else {
    htmlWrap.classList.add("hidden");
    textWrap.classList.remove("hidden");
    if (textBtn) textBtn.className = "px-3 py-1 rounded-lg text-xs font-black bg-amber-600 text-white transition";
    if (htmlBtn) htmlBtn.className = "px-3 py-1 rounded-lg text-xs font-bold bg-stone-100 text-stone-600 hover:bg-stone-200 transition";
  }
}

function hydrateOutboxIframes(container) {
  if (!container) return;
  container.querySelectorAll("iframe[data-outbox-html-key]").forEach(ifr => {
    const k = ifr.getAttribute("data-outbox-html-key");
    if (k && window._outboxHtmlCache && window._outboxHtmlCache[k]) {
      ifr.srcdoc = window._outboxHtmlCache[k];
    }
  });
}

function renderEmailPreviewCard({ cardKey, recipient, sentMeta, statusBadgeHtml, templateKey, replyTo, subject, textBody, htmlBody, headerTitle, extraFooterHtml }) {
  const hasHtml = Boolean(htmlBody && String(htmlBody).trim());
  if (hasHtml) {
    window._outboxHtmlCache[cardKey] = String(htmlBody);
  }
  const tplBadge = templateKey
    ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-indigo-100 text-indigo-800 border border-indigo-200">${escapeHtml(templateKey)}</span>`
    : "";
  const replyBadge = replyTo
    ? `<span class="text-xs font-bold text-stone-600">↩️ Reply-To: ${escapeHtml(replyTo)}</span>`
    : "";
  const topLeft = headerTitle
    ? `<div class="font-sans font-black text-base text-stone-900">${escapeHtml(headerTitle)}</div>`
    : `<div><strong class="text-amber-950">TO:</strong> <span class="text-teal-900 font-black text-base">${escapeHtml(recipient || "")}</span></div>`;

  const toggleControls = hasHtml ? `
    <div class="flex items-center gap-1.5 font-sans">
      <button type="button" id="email-tab-html-${cardKey}" onclick="toggleEmailPreviewTab('${cardKey}', 'html')" class="px-3 py-1 rounded-lg text-xs font-black bg-amber-600 text-white transition">👁️ Branded HTML</button>
      <button type="button" id="email-tab-text-${cardKey}" onclick="toggleEmailPreviewTab('${cardKey}', 'text')" class="px-3 py-1 rounded-lg text-xs font-bold bg-stone-100 text-stone-600 hover:bg-stone-200 transition">📄 Plain Text</button>
    </div>
  ` : "";

  return `
    <div class="bg-white p-6 sm:p-7 rounded-3xl border-2 border-amber-200 shadow-sm space-y-3 font-mono text-sm">
      <div class="flex flex-wrap justify-between items-center gap-2 bg-amber-50/90 p-3.5 rounded-2xl border border-amber-200">
        <div class="flex flex-wrap items-center gap-2.5">
          ${topLeft}
          ${tplBadge}
          ${replyBadge}
        </div>
        <div class="flex flex-wrap items-center gap-3">
          ${sentMeta ? `<div class="text-xs font-bold text-amber-800">${escapeHtml(sentMeta)}</div>` : ""}
          ${statusBadgeHtml || ""}
          ${toggleControls}
        </div>
      </div>
      <div class="text-base sm:text-lg font-sans font-black text-stone-900 border-b border-stone-100 pb-2">SUBJECT: ${escapeHtml(subject || "")}</div>
      ${hasHtml ? `
        <div id="email-html-wrap-${cardKey}" class="rounded-2xl overflow-hidden border border-stone-200 bg-stone-50">
          <iframe sandbox="" data-outbox-html-key="${cardKey}" title="${escapeHtml(subject || "Email HTML Preview")}" class="w-full h-[460px] bg-white border-0"></iframe>
        </div>
      ` : ""}
      <div id="email-text-wrap-${cardKey}" class="${hasHtml ? "hidden " : ""}font-sans text-stone-800 text-base whitespace-pre-line leading-relaxed bg-stone-50 p-5 rounded-2xl border border-stone-200 font-medium">${escapeHtml(textBody || "")}</div>
      ${extraFooterHtml || ""}
    </div>
  `;
}

function formatOutboxDeliveryStatusBadge(rawStatus) {
  const st = String(rawStatus || "LOGGED_ONLY");
  if (st.startsWith("SENT_LIVE_")) {
    return `<span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300 font-sans">✅ ${escapeHtml(st)}</span>`;
  }
  if (st.includes("ERROR")) {
    return `<span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-900 border border-rose-300 font-sans">⚠️ ${escapeHtml(st)}</span>`;
  }
  if (st === "QUEUED_ASYNC") {
    return `<span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-teal-100 text-teal-900 border border-teal-300 font-sans">⏳ ${escapeHtml(st)}</span>`;
  }
  return `<span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 font-sans">📋 ${escapeHtml(st)}</span>`;
}

async function loadOutbox() {
  syncOutboxAdminControls();
  const container = document.getElementById("outbox-list");
  if (!container) return;
  container.innerHTML = `<p class="text-amber-800 font-bold text-center py-8 text-lg">Loading real-time audit logs...</p>`;
  try {
    const data = await apiFetch("/outbox");
    if (data.transport) {
      renderOutboxTransportStatusBar(data.transport);
    }
    const emails = data.emails || [];

    if (emails.length === 0) {
      container.innerHTML = `<p class="text-amber-800 font-bold text-center py-8 text-lg">No notification emails triggered yet. Switch to the Template Gallery tab above to preview all 22 platform email templates!</p>`;
      return;
    }

    container.innerHTML = emails.map((em, idx) => {
      let ctaBtn = "";
      if (em.subject && em.subject.includes("invited to join")) {
        const m = String(em.body || "").match(/group\/(\d+)/);
        const gId = m ? m[1] : "1";
        ctaBtn = `
          <div class="pt-2 text-center font-sans">
            <a href="/#/group/${gId}?invite=yes" class="inline-flex items-center space-x-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-2xl shadow transition touch-target">
              <span>💌</span><span>Accept Invitation &amp; Become Member ↗</span>
            </a>
          </div>
        `;
      }
      return renderEmailPreviewCard({
        cardKey: `log_${em.id || idx}`,
        recipient: em.recipient_email,
        sentMeta: em.sent_at ? `⏱️ ${em.sent_at}` : "",
        statusBadgeHtml: formatOutboxDeliveryStatusBadge(em.status),
        templateKey: em.template_key || "general",
        replyTo: em.reply_to || "",
        subject: em.subject || "",
        textBody: em.body || "",
        htmlBody: em.html_body || "",
        extraFooterHtml: ctaBtn
      });
    }).join("");
    hydrateOutboxIframes(container);
  } catch (err) {
    container.innerHTML = `<p class="text-amber-900 font-bold text-center py-8 text-base">🔒 Site Admin privileges are required to view the Email Outbox Audit Log.</p>`;
  }
}

async function loadEmailTemplatesGallery(forceReload = false) {
  const container = document.getElementById("outbox-templates-gallery");
  if (!container) return;
  if (!emailTemplatesCache.length || forceReload) {
    container.innerHTML = `<p class="text-amber-800 font-bold text-center py-8 text-lg">Loading all 22 branded email templates...</p>`;
    try {
      const data = await apiFetch("/email/templates");
      emailTemplatesCache = data.templates || [];
    } catch (err) {
      container.innerHTML = `<p class="text-red-700 font-bold text-center py-8">Failed to load email templates: ${escapeHtml(err.message)}</p>`;
      return;
    }
  }

  const grouped = {};
  emailTemplatesCache.forEach((tpl, idx) => {
    const sec = tpl.section || "Platform Emails";
    if (!grouped[sec]) grouped[sec] = [];
    grouped[sec].push({ ...tpl, _idx: idx });
  });

  container.innerHTML = Object.entries(grouped).map(([secTitle, items]) => `
    <div class="space-y-4">
      <h2 class="text-xl sm:text-2xl font-black text-stone-900 border-b border-stone-200 pb-2">${escapeHtml(secTitle)}</h2>
      <div class="space-y-6">
        ${items.map(tpl => renderEmailPreviewCard({
          cardKey: `tpl_${tpl._idx}`,
          headerTitle: tpl.title,
          sentMeta: tpl.category === "transactional" ? "🔒 Transactional (Always Sent)" : `⚙️ Preference: ${tpl.category}`,
          templateKey: tpl.template_key,
          subject: tpl.subject,
          textBody: tpl.text_body,
          htmlBody: tpl.html_body
        })).join("")}
      </div>
    </div>
  `).join("");
  hydrateOutboxIframes(container);
}
window.switchOutboxMode = switchOutboxMode;
window.refreshOutboxView = refreshOutboxView;
window.toggleEmailPreviewTab = toggleEmailPreviewTab;
window.loadEmailTemplatesGallery = loadEmailTemplatesGallery;
window.toggleAdminTestEmailPanel = toggleAdminTestEmailPanel;
window.handleSendAdminTestEmail = handleSendAdminTestEmail;

/* ================= CUSTOMER SERVICE PORTAL ================= */

async function handleSupportSubmit(e) {
  e.preventDefault();
  const subject = document.getElementById("supp-subject").value.trim();
  const message = document.getElementById("supp-message").value.trim();
  const website = document.getElementById("supp-website") ? document.getElementById("supp-website").value.trim() : "";
  const payload = { subject, message, website };
  if (!currentUser) {
    payload.sender_name = document.getElementById("supp-name") ? document.getElementById("supp-name").value.trim() : "";
    payload.sender_email = document.getElementById("supp-email") ? document.getElementById("supp-email").value.trim() : "";
    if (!payload.sender_email) {
      showToast("❌ Please enter your email address so we can reply to you.");
      return;
    }
    payload.turnstile_token = getTurnstileToken("support");
    if (turnstileSiteKey && !payload.turnstile_token) {
      showToast("❌ Please complete the human verification check first.");
      return;
    }
  }

  try {
    const data = await apiFetch("/support", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!currentUser) resetTurnstileWidget("support");
    closeModal("modal-support");
    document.getElementById("supp-subject").value = "";
    document.getElementById("supp-message").value = "";
    if (document.getElementById("supp-name")) document.getElementById("supp-name").value = "";
    if (document.getElementById("supp-email")) document.getElementById("supp-email").value = "";
    showToast("✅ " + data.message);
    if (currentUser && currentUser.is_site_admin) {
      setTimeout(() => {
        if (confirm("Inquiry submitted! Would you like to view the simulated support alert in the Email Outbox Audit Log?")) {
          navigateTo("/outbox");
        }
      }, 500);
    }
  } catch (err) {
    if (!currentUser) resetTurnstileWidget("support");
    showToast("❌ " + err.message);
  }
}

/* ================= GAMIFICATION & MONTHLY SPOTLIGHT ================= */

async function loadSpotlightView(reqMonth = "June 2026") {
  const kGrid = document.getElementById("spotlight-kudos-grid");
  const pGrid = document.getElementById("spotlight-posts-grid");
  const rBox = document.getElementById("spotlight-res-container");
  if (!kGrid || !pGrid || !rBox) return;

  document.querySelectorAll(".smonth-btn").forEach(btn => {
    if (btn.textContent.includes(reqMonth.split(" ")[0])) {
      btn.className = "smonth-btn px-4 py-2 rounded-xl font-bold text-sm bg-amber-500 text-white shadow-sm transition touch-target";
    } else {
      btn.className = "smonth-btn px-4 py-2 rounded-xl font-bold text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 transition touch-target";
    }
  });

  const bannerTitle = document.querySelector("#view-spotlight h1");
  if (bannerTitle) bannerTitle.textContent = `${reqMonth} Community Champions`;

  kGrid.innerHTML = `<p class="col-span-4 text-center text-slate-400 py-6">Loading champions...</p>`;
  pGrid.innerHTML = `<p class="col-span-4 text-center text-slate-400 py-6">Loading storyteller...</p>`;
  rBox.innerHTML = `<p class="col-span-3 text-center text-slate-400 py-6">Loading valuable resources...</p>`;

  try {
    const data = await apiFetch(`/spotlight?month=${encodeURIComponent(reqMonth)}`);
    const medals = ["🥇", "🥈", "🥉", "🏅"];
    const colors = ["from-amber-500/20 to-amber-100/30 border-amber-300", "from-slate-200/50 to-slate-100 border-slate-300", "from-orange-200/40 to-orange-100/30 border-orange-300", "from-slate-50 to-white border-slate-200"];

    // 1. Kudos Champions
    kGrid.innerHTML = (data.top_kudos_champions || []).map((c, i) => `
      <div class="bg-gradient-to-br ${colors[i % 4]} p-6 rounded-3xl border shadow-sm text-center space-y-3 relative overflow-hidden transition hover:-translate-y-1">
        <div class="absolute top-3 right-3 text-2xl">${medals[i % 4]}</div>
        <img src="${c.avatar_url}" alt="${c.username}" class="w-20 h-20 rounded-full object-cover mx-auto border-4 border-white shadow-md">
        <div>
          <strong class="text-lg font-black text-slate-900 block truncate">${c.username}</strong>
          <span class="text-xs font-bold text-amber-700 uppercase tracking-wider block">Kindness Champion</span>
        </div>
        <p class="text-xs text-slate-600 line-clamp-2 min-h-[32px]">${c.bio || 'Promoting community goodness every single day.'}</p>
        <div class="bg-white/80 backdrop-blur px-4 py-2 rounded-2xl border border-amber-200/60 flex justify-around text-xs font-black text-slate-800">
          <span>🌟 ${c.kudos_count} Kudos</span>
          <span>❤️ ${c.total_reactions} Likes</span>
        </div>
      </div>
    `).join("");

    // 2. Post Storytellers
    pGrid.innerHTML = (data.top_post_creators || []).map((p, i) => `
      <div class="bg-gradient-to-br from-indigo-50/60 via-white to-teal-50/40 p-6 rounded-3xl border border-indigo-100 shadow-sm text-center space-y-3 relative overflow-hidden transition hover:-translate-y-1">
        <div class="absolute top-3 right-3 text-2xl">${medals[i % 4]}</div>
        <img src="${p.avatar_url}" alt="${p.username}" class="w-20 h-20 rounded-full object-cover mx-auto border-4 border-white shadow-md">
        <div>
          <strong class="text-lg font-black text-slate-900 block truncate">${p.username}</strong>
          <span class="text-xs font-bold text-indigo-600 uppercase tracking-wider block">Inspiring Creator</span>
        </div>
        <p class="text-xs text-slate-600 line-clamp-2 min-h-[32px]">${p.bio || 'Sharing impactful mutual aid stories.'}</p>
        <div class="bg-indigo-500/10 px-4 py-2 rounded-2xl border border-indigo-200/50 flex justify-around text-xs font-black text-indigo-950">
          <span>🔥 ${p.total_likes} Story Likes</span>
          <span>📝 ${p.post_count} Posts</span>
        </div>
      </div>
    `).join("");

    // 3. Valuable Resources
    const resDict = data.valuable_resources || {};
    let rHtml = "";
    Object.keys(resDict).forEach(catName => {
      const topR = (resDict[catName] || [])[0] || {};
      rHtml += `
        <div class="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between transition hover:shadow-md">
          <div class="space-y-2 text-left">
            <div class="flex justify-between items-center">
              <span class="px-3 py-1 bg-stone-100 text-stone-700 font-extrabold text-[11px] uppercase tracking-wider rounded-full">${catName}</span>
              <span class="px-3 py-1 bg-emerald-100 text-emerald-800 font-black text-xs rounded-full flex items-center space-x-1"><span>⬆️</span><span>${topR.saves || 128} Saves</span></span>
            </div>
            <h3 class="font-black text-slate-900 text-lg sm:text-xl pt-1 leading-snug">${topR.title || 'Essential Community Guide'}</h3>
            <p class="text-xs text-slate-500 font-medium">Curated inside: <strong class="text-slate-700">${topR.group_name || 'Community Center'}</strong></p>
          </div>
          <a href="${topR.url || '#'}" target="_blank" class="block w-full text-center py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm rounded-xl transition shadow-sm touch-target">
            Access Resource ↗
          </a>
        </div>
      `;
    });
    rBox.innerHTML = rHtml || `<p class="col-span-3 text-center text-slate-400">No resources available yet.</p>`;

  } catch (err) {
    showToast("❌ Failed to load spotlight data: " + err.message);
  }
}

/* ================= GROUP MEMBERS INVITATION ================= */

let allCommunityMembersCache = null;

async function openGroupInviteModal() {
  if (!activeGroupData) return;
  const gn = document.getElementById("ginvite-group-name");
  if (gn) gn.textContent = activeGroupData.name;
  openModal("modal-invite-group");

  if (!allCommunityMembersCache) {
    try {
      const data = await apiFetch("/users");
      allCommunityMembersCache = data.users || [];
    } catch (err) {}
  }
}

function handleInviteAutocomplete(query) {
  const sugBox = document.getElementById("ginvite-suggestions");
  if (!sugBox) return;
  if (!allCommunityMembersCache || !query) {
    sugBox.classList.add("hidden");
    return;
  }
  const parts = query.split(",");
  const currentTerm = parts[parts.length - 1].trim().toLowerCase();
  if (currentTerm.length < 1) {
    sugBox.classList.add("hidden");
    return;
  }

  const matches = allCommunityMembersCache.filter(u => 
    (u.username && u.username.toLowerCase().includes(currentTerm)) ||
    (u.email && u.email.toLowerCase().includes(currentTerm))
  ).slice(0, 6);

  if (matches.length === 0) {
    sugBox.classList.add("hidden");
    return;
  }

  sugBox.innerHTML = matches.map(u => `
    <div data-invite="${escapeHtml(u.email || u.username || '')}" onclick="selectInviteMember(this.dataset.invite)" class="px-4 py-3 hover:bg-indigo-50/80 cursor-pointer flex items-center space-x-3 transition">
      <img src="${escapeHtml(sanitizeSafeHttpUrl(u.avatar_url))}" alt="${escapeHtml(u.username)}" class="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0">
      <div class="truncate text-left flex-1">
        <strong class="text-sm font-black text-slate-900 block truncate">${escapeHtml(u.username)}</strong>
        ${u.email ? `<span class="text-xs font-semibold text-indigo-600 block truncate">${escapeHtml(u.email)}</span>` : ""}
      </div>
    </div>
  `).join("");
  sugBox.classList.remove("hidden");
}

function selectInviteMember(selectedEmailOrName) {
  const input = document.getElementById("ginvite-email");
  const sugBox = document.getElementById("ginvite-suggestions");
  if (!input) return;
  const parts = input.value.split(",");
  parts[parts.length - 1] = selectedEmailOrName;
  input.value = parts.map(p => p.trim()).filter(Boolean).join(", ") + ", ";
  if (sugBox) sugBox.classList.add("hidden");
  input.focus();
}

async function handleGroupInviteSubmit(e) {
  e.preventDefault();
  if (!activeGroupId) return;
  const emails = document.getElementById("ginvite-email").value.trim();
  const message = document.getElementById("ginvite-message").value.trim();
  if (!emails) {
    showToast("⚠️ Please enter recipient username or email.");
    return;
  }

  const submitBtn = e.target.querySelector("button[type='submit']");
  const origText = submitBtn ? submitBtn.textContent : "Send Invitation ↗";
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending..."; }

  try {
    const data = await apiFetch(`/groups/${activeGroupId}/invite`, {
      method: "POST",
      body: JSON.stringify({ emails, message })
    });
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origText; }
    closeModal("modal-invite-group");
    document.getElementById("ginvite-email").value = "";
    document.getElementById("ginvite-message").value = "";
    if (activeGroupId) {
      try {
        const fresh = await apiFetch(`/groups/${activeGroupId}`);
        if (fresh && fresh.group) activeGroupData = fresh.group;
      } catch (err) {}
    }
    renderGroupRoster();
    showToast("✅ " + (data.message || "Invitation sent successfully!") + " (Tip: ask external invitees to check Spam if needed.)", 6500);
  } catch (err) {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origText; }
    showToast("❌ " + err.message);
  }
}

/* ================= WEBSITE BULK EMAIL INVITATIONS ================= */

function parseBulkEmailsClient(rawText) {
  if (!rawText || !String(rawText).trim()) return { valid: [], invalid: [] };
  const chunks = String(rawText).split(/[,;\n\r]+/);
  const emailRegex = /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/;
  const angleRegex = /<([^<>]+)>/;
  const valid = [];
  const invalid = [];
  const seen = new Set();

  chunks.forEach(chunk => {
    const c = chunk.trim();
    if (!c) return;
    const angleMatch = c.match(angleRegex);
    let candidates = [];
    if (angleMatch && angleMatch[1]) {
      candidates = [angleMatch[1].trim()];
    } else {
      const subParts = c.split(/\s+/).map(p => p.trim().replace(/^['"()]+|['"()]+$/g, "")).filter(Boolean);
      if (subParts.length > 1 && subParts.every(p => p.includes("@"))) {
        candidates = subParts;
      } else {
        candidates = [c.replace(/^['"()]+|['"()]+$/g, "")];
      }
    }
    candidates.forEach(cand => {
      if (!cand) return;
      if (emailRegex.test(cand)) {
        const low = cand.toLowerCase();
        if (!seen.has(low)) {
          seen.add(low);
          valid.push(cand);
        }
      } else {
        invalid.push(cand);
      }
    });
  });

  return { valid, invalid };
}

function openInviteWebsiteModal() {
  if (!currentUser) {
    showToast("Please log in to invite friends to GoodDeeds.space.");
    openModal("modal-login");
    return;
  }
  openModal("modal-invite-website");
  updateSiteInviteEmailPreview();
  loadSiteInvitationsHistory();
}

function updateSiteInviteEmailPreview() {
  const input = document.getElementById("site-invite-emails");
  const preview = document.getElementById("site-invite-emails-preview");
  const submitBtn = document.getElementById("site-invite-submit-btn");
  if (!input || !preview) return;

  const { valid, invalid } = parseBulkEmailsClient(input.value);
  if (submitBtn) {
    submitBtn.innerHTML = valid.length > 0
      ? `<span>📨 Send ${valid.length} Invitation${valid.length === 1 ? "" : "s"} ↗</span>`
      : `<span>📨 Send Bulk Invitations ↗</span>`;
  }

  if (valid.length === 0 && invalid.length === 0) {
    preview.classList.add("hidden");
    preview.innerHTML = "";
    return;
  }

  preview.classList.remove("hidden");
  preview.innerHTML = `
    <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
      <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold">
        <span class="text-emerald-800">✅ ${valid.length} valid email${valid.length === 1 ? "" : "s"} ready to invite</span>
        ${invalid.length > 0 ? `<span class="text-amber-700">⚠️ ${invalid.length} unrecognized entry</span>` : ""}
      </div>
      ${valid.length > 0 ? `
        <div class="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-0.5">
          ${valid.map(em => `
            <span class="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100/80 text-emerald-950 border border-emerald-300">
              <span>✉️ ${escapeHtml(em)}</span>
              <button type="button" data-email="${escapeHtml(em)}" onclick="removeSiteInviteEmailChip(this.dataset.email)" class="text-emerald-700 hover:text-red-600 font-black ml-1" title="Remove">×</button>
            </span>
          `).join("")}
        </div>
      ` : ""}
    </div>
  `;
}

function removeSiteInviteEmailChip(emailToRemove) {
  const input = document.getElementById("site-invite-emails");
  if (!input) return;
  const { valid } = parseBulkEmailsClient(input.value);
  const filtered = valid.filter(e => e.toLowerCase() !== String(emailToRemove).toLowerCase());
  input.value = filtered.join(", ");
  updateSiteInviteEmailPreview();
}

function clearSiteInviteEmails() {
  const input = document.getElementById("site-invite-emails");
  const fileInp = document.getElementById("site-invite-file-input");
  if (input) input.value = "";
  if (fileInp) fileInp.value = "";
  updateSiteInviteEmailPreview();
}

function handleSiteInviteFileSelect(e) {
  const file = e.target && e.target.files ? e.target.files[0] : null;
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const content = String(reader.result || "");
    const input = document.getElementById("site-invite-emails");
    if (input) {
      const existing = input.value.trim();
      input.value = existing ? `${existing}\n${content}` : content;
      updateSiteInviteEmailPreview();
      const { valid } = parseBulkEmailsClient(input.value);
      showToast(`📄 Imported file — ${valid.length} valid email address(es) ready!`);
    }
  };
  reader.readAsText(file);
}

async function loadSiteInvitationsHistory() {
  const listEl = document.getElementById("site-invite-history-list");
  const countEl = document.getElementById("site-invite-history-count");
  if (!listEl || !currentUser) return;

  try {
    const data = await apiFetch("/invitations/site");
    const invites = data.invitations || [];
    if (countEl) countEl.textContent = `${invites.length} Sent`;
    if (invites.length === 0) {
      listEl.innerHTML = `<p class="text-xs text-slate-400 font-medium py-2">No website invitations sent yet.</p>`;
      return;
    }
    listEl.innerHTML = invites.map(inv => {
      const isAccepted = inv.status === "ACCEPTED";
      const badgeClass = isAccepted
        ? "bg-emerald-100 text-emerald-900 border-emerald-300"
        : "bg-amber-100 text-amber-900 border-amber-300";
      const badgeIcon = isAccepted ? "✅" : "⏱️";
      return `
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
          <div class="min-w-0 truncate">
            <span class="font-extrabold text-slate-900">${escapeHtml(inv.recipient_email)}</span>
            ${inv.registered_username ? `<span class="ml-1.5 text-emerald-700 font-bold">(@${escapeHtml(inv.registered_username)})</span>` : ""}
            <span class="block text-[11px] text-slate-400 font-medium">${escapeHtml(inv.created_at || "Just now")}</span>
          </div>
          <span class="px-2.5 py-0.5 rounded-lg border font-black text-[11px] shrink-0 ${badgeClass}">
            ${badgeIcon} ${escapeHtml(inv.status)}
          </span>
        </div>
      `;
    }).join("");
  } catch (err) {
    listEl.innerHTML = `<p class="text-xs text-slate-400 font-medium py-2">Could not load invitation history.</p>`;
  }
}

async function handleSiteInviteSubmit(e) {
  e.preventDefault();
  if (!currentUser) {
    showToast("Please log in to send invitations.");
    openModal("modal-login");
    return;
  }
  const emailsInput = document.getElementById("site-invite-emails");
  const messageInput = document.getElementById("site-invite-message");
  const rawEmails = emailsInput ? emailsInput.value.trim() : "";
  const message = messageInput ? messageInput.value.trim() : "";

  const { valid } = parseBulkEmailsClient(rawEmails);
  if (valid.length === 0) {
    showToast("⚠️ Please enter at least one valid email address.");
    return;
  }

  const submitBtn = document.getElementById("site-invite-submit-btn");
  const origHtml = submitBtn ? submitBtn.innerHTML : "";
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<span>Sending ${valid.length} Invitation(s)...</span>`;
  }

  try {
    const data = await apiFetch("/invitations/site", {
      method: "POST",
      body: JSON.stringify({ emails: valid, message })
    });
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origHtml;
    }
    if (emailsInput) emailsInput.value = "";
    if (messageInput) messageInput.value = "";
    updateSiteInviteEmailPreview();
    await loadSiteInvitationsHistory();
    showToast("✅ " + (data.message || `Sent ${data.count} invitation(s)!`) + " (Tip: let friends know to check Spam if needed.)", 6500);
  } catch (err) {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = origHtml;
    }
    showToast("❌ " + err.message);
  }
}

window.openInviteWebsiteModal = openInviteWebsiteModal;
window.parseBulkEmailsClient = parseBulkEmailsClient;
window.updateSiteInviteEmailPreview = updateSiteInviteEmailPreview;
window.removeSiteInviteEmailChip = removeSiteInviteEmailChip;
window.clearSiteInviteEmails = clearSiteInviteEmails;
window.handleSiteInviteFileSelect = handleSiteInviteFileSelect;
window.loadSiteInvitationsHistory = loadSiteInvitationsHistory;
window.handleSiteInviteSubmit = handleSiteInviteSubmit;

/* ================= PENDING GROUP INVITATIONS ON-SITE ALERTS ================= */

async function checkPendingInvitations() {
  const banner = document.getElementById("pending-invitations-banner");
  if (!banner) return;
  if (!currentUser) {
    banner.classList.add("hidden");
    return;
  }

  try {
    const data = await apiFetch("/invitations/pending");
    const invites = data.invitations || [];
    if (invites.length === 0) {
      banner.classList.add("hidden");
      return;
    }

    banner.innerHTML = `
      <div class="bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-600 p-6 sm:p-8 rounded-3xl text-white shadow-xl space-y-4 border-4 border-amber-200 mb-2 text-left animate-fadeIn">
        <div class="flex items-center justify-between border-b border-white/30 pb-3">
          <span class="font-black text-xs sm:text-sm uppercase tracking-wider bg-white/25 backdrop-blur px-3.5 py-1.5 rounded-full shadow-sm">💌 You Have Pending Space Invitations!</span>
          <span class="text-xs font-extrabold bg-slate-900 px-3 py-1 rounded-full text-amber-300">${invites.length} Waiting</span>
        </div>
        <div class="space-y-3 pt-1">
          ${invites.map(inv => `
            <div class="bg-slate-900/40 backdrop-blur-md p-4 sm:p-5 rounded-2xl border border-white/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div class="flex items-center space-x-4 text-left flex-1">
                <img src="${escapeHtml(sanitizeSafeHttpUrl(inv.group_icon, '/assets/spaces/space-wellness.svg'))}" alt="${escapeHtml(inv.group_name)}" class="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow shrink-0">
                <div>
                  <h4 class="font-black text-lg sm:text-xl text-white leading-snug">${escapeHtml(inv.group_name)}</h4>
                  <p class="text-xs sm:text-sm text-amber-100 font-medium pt-0.5">Invited by <strong class="text-white underline">${escapeHtml(inv.sender_name)}</strong>${inv.message ? ` — "${escapeHtml(inv.message)}"` : ''}</p>
                </div>
              </div>
              <div class="flex items-center space-x-2.5 shrink-0 w-full sm:w-auto justify-end pt-2 sm:pt-0">
                <button onclick="respondGroupInvite(${Number(inv.invite_id)}, 'reject')" class="px-5 py-3 bg-black/30 hover:bg-black/50 text-white font-bold text-xs sm:text-sm rounded-xl transition touch-target">Decline</button>
                <button onclick="respondGroupInvite(${Number(inv.invite_id)}, 'accept')" class="px-6 py-3 bg-white hover:bg-amber-100 text-slate-900 font-black text-xs sm:text-sm rounded-xl shadow-lg transition hover:scale-105 touch-target flex items-center space-x-1.5"><span>✅</span><span>Accept & Join</span></button>
              </div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
    banner.classList.remove("hidden");
  } catch (err) {
    banner.classList.add("hidden");
  }
}

async function respondGroupInvite(inviteId, action) {
  try {
    const data = await apiFetch("/invitations/respond", {
      method: "POST",
      body: JSON.stringify({ invite_id: inviteId, action })
    });
    showToast(data.message);
    closeModal("modal-space-invitation-detail");
    checkPendingInvitations();
    if (activeGroupData && activeGroupData.id) {
      loadGroupDetails(activeGroupData.id);
    } else if (action === "accept" && data.group_id) {
      setTimeout(() => navigateTo(`/group/${data.group_id}`), 400);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

function toggleCommentsStream(itemId) {
  const numId = Number(itemId);
  const boxId = `comments-stream-box-${itemId}`;
  const iconId = `comments-toggle-icon-${itemId}`;
  const box = getActiveDomElementById(boxId);
  const icon = getActiveDomElementById(iconId);
  if (!box || !icon) return;

  const isCollapsed = box.classList.contains("hidden");
  const text = icon.textContent.trim();
  const isReplyFlow = /reply|write/i.test(text);
  const nextLabel = isCollapsed
    ? (isReplyFlow ? "Hide reply" : "Hide thread")
    : (isReplyFlow ? "Write reply" : "Show thread");

  getAllDomElementsById(boxId).forEach(el => {
    if (isCollapsed) el.classList.remove("hidden");
    else el.classList.add("hidden");
  });
  getAllDomElementsById(iconId).forEach(el => {
    el.textContent = nextLabel;
  });

  if (isCollapsed) {
    expandedThreads.add(itemId);
    expandedThreads.add(numId);
  } else {
    expandedThreads.delete(itemId);
    expandedThreads.delete(numId);
  }
}

async function toggleMemberRole(gid, uid, isAdmin) {
  try {
    await apiFetch(`/groups/${gid}/members/role`, {
      method: "POST",
      body: JSON.stringify({ group_id: gid, user_id: uid, is_admin: isAdmin })
    });
    showToast(isAdmin ? "✅ User promoted to space admin!" : "ℹ️ User demoted from space admin.");
    await loadGroupDetail(gid);
    switchGroupTab("roster");
  } catch (err) {
    showToast("❌ " + (err.message || "Could not update member role."));
  }
}

/* Global scope attachments for DOM event handlers */
window.toggleCommentsStream = toggleCommentsStream;
window.toggleReaction = toggleReaction;
window.handleCommentSubmit = handleCommentSubmit;
window.filterByTheme = filterByTheme;
window.filterByGroup = filterByGroup;
window.filterByType = filterByType;
window.filterFeedByMyKudos = filterFeedByMyKudos;
window.filterFeedByMyPosts = filterFeedByMyPosts;
window.changeSortMode = changeSortMode;
window.clearAllFilters = clearAllFilters;
window.navigateTo = navigateTo;
window.openModal = openModal;
window.closeModal = closeModal;
window.switchModal = switchModal;
window.handleKudosRecipientSearch = handleKudosRecipientSearch;
window.selectKudosRecipient = selectKudosRecipient;
window.togglePostSubtype = togglePostSubtype;
window.toggleCurateSubtype = toggleCurateSubtype;
window.reviewPostStep = reviewPostStep;
window.backToPostStep1 = backToPostStep1;
window.confirmPublishPost = confirmPublishPost;
window.reviewCurateStep = reviewCurateStep;
window.backToCurateStep1 = backToCurateStep1;
window.confirmSubmitCurateResources = confirmSubmitCurateResources;
window.addCurateLinkField = addCurateLinkField;
window.handleCurateFilesSelect = handleCurateFilesSelect;
window.handleInviteAutocomplete = handleInviteAutocomplete;
window.selectInviteMember = selectInviteMember;

async function filterLandingByGroup(gid) {
  landingGroupFilter = gid;
  window.landingGroupFilter = gid;
  const banner = document.getElementById("landing-space-info-banner");
  if (!banner) return;
  if (gid !== "" && gid !== null && gid !== undefined) {
    let group = allGroupsCache.find(g => String(g.id) === String(gid));
    if (!group) {
      try {
        const data = await apiFetch(`/groups/${gid}`);
        if (data) group = data.group || data;
      } catch (err) {
        console.error("Failed to fetch group details for landing banner:", err);
      }
    }
    if (group) {
      const iconUrl = sanitizeSafeHttpUrl(group.icon_url, "/assets/spaces/space-wellness.svg");
      const memberCount = group.member_count !== undefined ? group.member_count : (group.roster ? group.roster.length : (group.members ? group.members.length : 0));
      const themesHtml = (group.themes || []).map(t => `<span class="px-3 py-1 bg-teal-950/60 text-teal-200 font-bold text-xs rounded-full border border-teal-700/50">${escapeHtml(t)}</span>`).join("");
      banner.innerHTML = `
        <div class="bg-gradient-to-r from-teal-900 via-teal-800 to-stone-900 p-6 sm:p-8 rounded-3xl text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 border-2 border-teal-600/50">
          <div class="flex items-center space-x-5 max-w-2xl">
            <img src="${escapeHtml(iconUrl)}" alt="${escapeHtml(group.name || '')}" class="w-20 h-20 rounded-2xl object-cover border-2 border-teal-400 shadow-md shrink-0">
            <div class="space-y-2">
              <div class="flex items-baseline space-x-3">
                <h3 class="text-2xl sm:text-3xl font-black tracking-tight">${escapeHtml(group.name || '')}</h3>
                <span class="text-xs font-bold text-teal-200">👥 ${Number(memberCount || 0)} active members</span>
              </div>
              <p class="text-teal-50 font-medium text-sm sm:text-base leading-relaxed">${escapeHtml(group.description || '')}</p>
              <div class="flex flex-wrap gap-1.5 pt-1">
                ${themesHtml}
              </div>
            </div>
          </div>
          <div class="shrink-0 w-full md:w-auto text-center">
            <button type="button" onclick="showView('view-group-detail'); activeGroupId = ${Number(group.id || gid)}; loadGroupDetail(${Number(group.id || gid)}); navigateTo('/group/${Number(group.id || gid)}');" class="w-full md:w-auto px-6 py-3.5 bg-amber-500 hover:bg-amber-600 text-stone-950 font-black text-sm sm:text-base rounded-2xl shadow-lg transition touch-target flex items-center justify-center space-x-2">
              <span>Enter Full Space (Chat, Roster & Resources) ↗</span>
            </button>
          </div>
        </div>
      `;
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
      banner.innerHTML = "";
    }
  } else {
    banner.classList.add("hidden");
    banner.innerHTML = "";
  }
  loadLandingPreview();
}

function filterLandingByType(type) {
  landingTypeFilter = type;
  if (type === "KUDOS") {
    landingFormatFilter = "";
    document.querySelectorAll(".landing-format-pill").forEach(el => {
      el.className = "landing-format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
    });
  }
  loadLandingPreview();
}

function filterLandingByTheme(th) {
  if (th !== "" && landingThemeFilter === th) {
    landingThemeFilter = "";
  } else {
    landingThemeFilter = th;
  }
  document.querySelectorAll(".landing-theme-pill").forEach(el => {
    const onclickAttr = el.getAttribute("onclick") || "";
    if (landingThemeFilter !== "" && onclickAttr.includes(`'${landingThemeFilter}'`)) {
      el.className = "landing-theme-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-sm bg-teal-700 text-white transition touch-target";
    } else if (landingThemeFilter === "" && onclickAttr.includes("''")) {
      el.className = "landing-theme-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-sm bg-stone-900 text-white transition touch-target";
    } else {
      el.className = "landing-theme-pill shrink-0 px-3 py-1 rounded-lg font-medium text-sm bg-white hover:bg-stone-50 text-stone-700 border border-stone-200 transition touch-target";
    }
  });
  updateLandingThemePillsCollapseUI();
  loadLandingPreview();
}

function filterLandingByFormat(fmt) {
  if (landingFormatFilter === fmt) {
    landingFormatFilter = "";
  } else {
    landingFormatFilter = fmt;
    if (landingTypeFilter === "KUDOS") {
      landingTypeFilter = "";
      const tSel = document.getElementById("landing-type-select");
      if (tSel) tSel.value = "";
    }
  }
  document.querySelectorAll(".landing-format-pill").forEach(el => {
    const onclickAttr = el.getAttribute("onclick") || "";
    if (landingFormatFilter !== "" && onclickAttr.includes(`'${landingFormatFilter}'`)) {
      el.className = "landing-format-pill shrink-0 px-3 py-1 rounded-lg font-semibold text-xs bg-teal-700 text-white transition border border-teal-700 inline-flex items-center gap-1.5";
    } else {
      el.className = "landing-format-pill shrink-0 px-3 py-1 rounded-lg font-medium text-xs bg-white hover:bg-stone-100 text-stone-700 transition border border-stone-300 inline-flex items-center gap-1.5";
    }
  });
  updateLandingThemePillsCollapseUI();
  loadLandingPreview();
}

function toggleLandingThemePillsBar(forceState) {
  if (typeof forceState === "boolean") {
    isLandingThemePillsCollapsed = forceState;
  } else {
    isLandingThemePillsCollapsed = !isLandingThemePillsCollapsed;
  }
  updateLandingThemePillsCollapseUI();
}
window.toggleLandingThemePillsBar = toggleLandingThemePillsBar;

function updateLandingThemePillsCollapseUI() {
  const pillsBar = document.getElementById("landing-theme-pills-bar");
  const toggleBtn = document.getElementById("btn-toggle-landing-theme-pills");
  const toggleIcon = document.getElementById("landing-theme-pills-toggle-icon");
  const indicator = document.getElementById("landing-theme-pills-active-indicator");

  if (!pillsBar) return;

  const hasActive = Boolean(landingThemeFilter || landingFormatFilter);

  if (isLandingThemePillsCollapsed) {
    pillsBar.classList.add("hidden");
    if (toggleIcon) toggleIcon.textContent = "▼";
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", "false");
      if (hasActive) {
        toggleBtn.className = "hidden px-3.5 py-2.5 rounded-xl border border-amber-400 font-bold text-sm bg-amber-50 text-amber-900 transition items-center space-x-1.5 shrink-0 touch-target shadow-xs";
      } else {
        toggleBtn.className = "hidden px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-sm bg-slate-50 hover:bg-slate-100 text-slate-700 transition items-center space-x-1.5 shrink-0 touch-target";
      }
    }
  } else {
    pillsBar.classList.remove("hidden");
    if (toggleIcon) toggleIcon.textContent = "▲";
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", "true");
      if (hasActive) {
        toggleBtn.className = "hidden px-3.5 py-2.5 rounded-xl border border-amber-400 font-bold text-sm bg-amber-50 text-amber-900 transition items-center space-x-1.5 shrink-0 touch-target shadow-xs";
      } else {
        toggleBtn.className = "hidden px-3.5 py-2.5 rounded-xl border border-slate-300 font-bold text-sm bg-white hover:bg-slate-50 text-slate-700 transition items-center space-x-1.5 shrink-0 touch-target";
      }
    }
  }

  if (indicator) {
    if (hasActive) {
      indicator.classList.remove("hidden");
    } else {
      indicator.classList.add("hidden");
    }
  }
}

window.filterLandingByGroup = filterLandingByGroup;
window.filterLandingByType = filterLandingByType;
window.filterLandingByTheme = filterLandingByTheme;
window.filterLandingByFormat = filterLandingByFormat;
window.landingGroupFilter = landingGroupFilter;

function formatAttachmentLabel(url, idx, totalCount, fallbackName) {
  const count = (totalCount !== undefined && totalCount !== null && !isNaN(Number(totalCount))) ? Number(totalCount) : 1;
  let num = 1;
  if (idx !== undefined && idx !== null && !isNaN(Number(idx))) {
    num = Number(idx) + 1;
  }
  const prefix = count > 1 ? `#${num}: ` : "";

  if (!url) return `${prefix}Attached Link or File ↗`;

  let rawUrl = url;
  let explicitName = (fallbackName && typeof fallbackName === "string") ? fallbackName.trim() : "";
  if (typeof url === "object" && url !== null) {
    explicitName = explicitName || url.filename || url.name || url.title || "";
    rawUrl = url.url || url.data || url.dataUrl || url.src || "";
  }

  const str = String(rawUrl || "").trim();
  if (str.toLowerCase().startsWith("data:")) {
    const mimePart = str.slice(5).split(";")[0].split(",")[0].trim().toLowerCase();
    
    if (!explicitName) {
      const headerPart = str.split(",")[0];
      const match = headerPart.match(/(?:name|filename|title)\*?=(?:UTF-8'')?([^;,#?&]+)/i) || 
                    str.match(/[#?&](?:name|filename|title)=([^;,#?&]+)/i) ||
                    str.match(/#([^\s,;?&]+\.[a-z0-9]{2,5})/i);
      if (match && match[1]) {
        try {
          explicitName = decodeURIComponent(match[1].replace(/^["']|["']$/g, '').trim());
        } catch(e) {
          explicitName = match[1].trim();
        }
      }
    }

    let label = "Attached File";
    let icon = "📎";
    if (mimePart.includes("pdf") || (explicitName && explicitName.toLowerCase().endsWith(".pdf"))) {
      label = explicitName || "PDF Document";
      icon = "📄";
    } else if (mimePart.includes("sheet") || mimePart.includes("excel") || mimePart.includes("xls") || mimePart.includes("csv") || mimePart.includes("opendocument.spreadsheet") || (explicitName && /\.(xls|xlsx|csv|ods)$/i.test(explicitName))) {
      label = explicitName || "Spreadsheet";
      icon = "📊";
    } else if (mimePart.includes("presentation") || mimePart.includes("powerpoint") || mimePart.includes("ppt") || mimePart.includes("opendocument.presentation") || (explicitName && /\.(ppt|pptx|odp)$/i.test(explicitName))) {
      label = explicitName || "Presentation";
      icon = "📊";
    } else if (mimePart.includes("word") || mimePart.includes("msword") || mimePart.includes("officedocument") || mimePart.includes("opendocument.text") || mimePart.includes("rtf") || mimePart.includes("pages") || mimePart === "application/document" || (explicitName && /\.(doc|docx|rtf|pages|odt)$/i.test(explicitName))) {
      label = explicitName || "Word Document";
      icon = "📄";
    } else if (mimePart.startsWith("image/") || mimePart.includes("image") || mimePart.includes("png") || mimePart.includes("jpeg") || mimePart.includes("jpg") || mimePart.includes("gif") || mimePart.includes("webp") || mimePart.includes("svg") || mimePart.includes("bmp") || mimePart.includes("ico") || (explicitName && /\.(png|jpg|jpeg|gif|webp|svg|bmp|ico)$/i.test(explicitName))) {
      label = explicitName || "Image File";
      icon = "🖼️";
    } else if (mimePart.startsWith("audio/") || mimePart.includes("audio") || (explicitName && /\.(mp3|wav|ogg|flac|m4a|aac)$/i.test(explicitName))) {
      label = explicitName || "Audio File";
      icon = "🎵";
    } else if (mimePart.startsWith("video/") || mimePart.includes("video") || (explicitName && /\.(mp4|mov|avi|mkv|webm|flv)$/i.test(explicitName))) {
      label = explicitName || "Video File";
      icon = "🎬";
    } else if (mimePart.includes("zip") || mimePart.includes("archive") || mimePart.includes("tar") || mimePart.includes("gzip") || mimePart.includes("compressed") || mimePart.includes("rar") || mimePart.includes("7z") || (explicitName && /\.(zip|tar|gz|rar|7z|bz2)$/i.test(explicitName))) {
      label = explicitName || "Archive File";
      icon = "🗜️";
    } else if (mimePart.startsWith("text/") || mimePart.includes("text") || mimePart.includes("plain") || mimePart.includes("json") || mimePart.includes("xml") || mimePart.includes("html") || mimePart.includes("md") || (explicitName && /\.(txt|json|xml|html|htm|md|log)$/i.test(explicitName))) {
      label = explicitName || "Text Document";
      icon = "📝";
    } else if (explicitName) {
      label = explicitName;
    }

    let displayed = label;
    if (displayed.length > 26) {
      displayed = displayed.slice(0, 23) + "...";
    }
    return `${prefix}${escapeHtml(displayed)} ↗`;
  }

  // HTTP/HTTPS or relative URL or domain string
  let cleanUrl = str.split("?")[0].split("#")[0];
  let noProto = cleanUrl.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
  if (!noProto) noProto = str;

  const parts = noProto.split("/").filter(Boolean);
  const lastPart = parts[parts.length - 1] || noProto;

  let extracted = noProto;
  const knownExtRegex = /\.(pdf|doc|docx|txt|rtf|pages|odt|png|jpg|jpeg|gif|webp|svg|bmp|ico|xls|xlsx|ods|csv|ppt|pptx|odp|zip|tar|gz|rar|7z|bz2|xz|tgz|mp3|wav|ogg|flac|m4a|aac|mp4|mov|avi|mkv|webm|flv|bin|exe|json|xml|html|htm|md|log|sql|apk|jar|dmg|iso)$/i;
  const validFileRegex = /^[^\/]+\.[a-z][a-z0-9]{0,4}$/i;
  if (knownExtRegex.test(lastPart) || (parts.length > 1 && validFileRegex.test(lastPart) && !lastPart.toLowerCase().endsWith(".com") && !lastPart.toLowerCase().endsWith(".org") && !lastPart.toLowerCase().endsWith(".net") && !lastPart.toLowerCase().endsWith(".io") && !lastPart.toLowerCase().endsWith(".space") && !lastPart.toLowerCase().endsWith(".co") && !lastPart.toLowerCase().endsWith(".gov") && !lastPart.toLowerCase().endsWith(".edu"))) {
    extracted = lastPart;
  }

  if (extracted.length > 26) {
    extracted = extracted.slice(0, 23) + "...";
  }

  let icon = "🌐";
  if (/\.(pdf|doc|docx|rtf|pages|odt)$/i.test(lastPart)) {
    icon = "📄";
  } else if (/\.(png|jpg|jpeg|gif|webp|svg|bmp|ico)$/i.test(lastPart)) {
    icon = "🖼️";
  } else if (/\.(txt|md|csv|json|xml|html|htm|log)$/i.test(lastPart)) {
    icon = "📝";
  } else if (/\.(xls|xlsx|ods|csv|ppt|pptx|odp)$/i.test(lastPart)) {
    icon = "📊";
  } else if (/\.(zip|tar|gz|rar|7z|bz2|xz|tgz)$/i.test(lastPart)) {
    icon = "🗜️";
  } else if (/\.(mp3|wav|ogg|flac|m4a|aac)$/i.test(lastPart)) {
    icon = "🎵";
  } else if (/\.(mp4|mov|avi|mkv|webm|flv)$/i.test(lastPart)) {
    icon = "🎬";
  } else if (extracted === lastPart && (knownExtRegex.test(lastPart) || validFileRegex.test(lastPart))) {
    icon = "📎";
  }

  return `${prefix}${escapeHtml(extracted)} ↗`;
}
window.formatAttachmentLabel = formatAttachmentLabel;

const SAFE_INLINE_MIMES = new Set(["application/pdf", "image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp", "text/plain"]);

function isSafeAttachmentUrlClient(strUrl) {
  const norm = strUrl.replace(/[\x00-\x20]+/g, "").toLowerCase();
  if (norm.startsWith("javascript:") || norm.startsWith("vbscript:") || norm.startsWith("file:")) {
    showToast("⚠️ Blocked unsafe attachment link.");
    return false;
  }
  if (norm.startsWith("data:")) {
    const header = norm.split(",", 1)[0];
    const m = header.slice(5).split(";", 1)[0].trim();
    if (!m || m.includes("html") || m.includes("svg") || m.includes("script") || m === "text/xml" || m === "application/xml") {
      showToast("⚠️ Active HTML/SVG attachments cannot be opened directly for security reasons.");
      return false;
    }
    return true;
  }
  if (!/^https?:\/\//i.test(strUrl) && !strUrl.startsWith("/")) {
    showToast("⚠️ Only http(s) links and verified file uploads can be opened.");
    return false;
  }
  return true;
}

function triggerSafeBlobDownload(targetUrl, filename) {
  const safeName = String(filename || "attachment").replace(/[^A-Za-z0-9._-]/g, "_") || "attachment";
  const a = document.createElement("a");
  a.href = targetUrl;
  a.download = safeName;
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function openAttachment(url, filename) {
  if (!url) return;
  const strUrl = String(url).trim();
  if (!isSafeAttachmentUrlClient(strUrl)) return;
  let targetUrl = strUrl;
  let forceDownload = false;
  try {
    if (strUrl.toLowerCase().startsWith("data:")) {
      const commaIdx = strUrl.indexOf(",");
      if (commaIdx === -1) return;
      const header = strUrl.slice(0, commaIdx);
      const base64Data = strUrl.slice(commaIdx + 1);
      const mimeMatch = header.match(/^data:([^;,]+)/i);
      const mimeType = (mimeMatch && mimeMatch[1]) ? mimeMatch[1].trim().toLowerCase() : "application/octet-stream";
      if (/;base64/i.test(header)) {
        const byteString = atob(base64Data.replace(/\s+/g, ""));
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
        const isSafeInline = SAFE_INLINE_MIMES.has(mimeType);
        forceDownload = !isSafeInline;
        targetUrl = URL.createObjectURL(new Blob([ab], { type: isSafeInline ? mimeType : "application/octet-stream" }));
      } else { return; }
    }
  } catch (e) { showToast("❌ Could not open attachment safely."); return; }
  if (forceDownload) { triggerSafeBlobDownload(targetUrl, filename); return; }
  const win = window.open(targetUrl, "_blank", "noopener,noreferrer");
  if (win) { try { win.opener = null; win.focus(); } catch (_) {} } else { window.location.href = targetUrl; }
  recordSiteActivity("attachment_opened", window.location.hash || "/feed");
}
window.openAttachment = openAttachment;

function toggleMobileMenu() {
  const menu = document.getElementById("mobile-menu");
  const btn = document.getElementById("mobile-menu-btn");
  if (menu) {
    const willOpen = menu.classList.contains("hidden");
    menu.classList.toggle("hidden");
    if (btn) btn.setAttribute("aria-expanded", willOpen ? "true" : "false");
  }
}

function closeMobileMenu() {
  const menu = document.getElementById("mobile-menu");
  const btn = document.getElementById("mobile-menu-btn");
  if (menu) menu.classList.add("hidden");
  if (btn) btn.setAttribute("aria-expanded", "false");
}

function toggleProfileDropdown(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  const groupEl = document.getElementById("profile-menu-container");
  const dropdown = document.getElementById("profile-dropdown-menu");
  if (groupEl && dropdown) {
    const willOpen = !groupEl.classList.contains("nav-dropdown-open") || dropdown.classList.contains("hidden");
    document.querySelectorAll(".nav-dropdown-group").forEach(other => {
      if (other !== groupEl) _setHeaderDropdownOpen(other, false);
    });
    _setHeaderDropdownOpen(groupEl, willOpen);
  }
}

function closeProfileDropdown() {
  const groupEl = document.getElementById("profile-menu-container");
  if (groupEl) {
    _setHeaderDropdownOpen(groupEl, false);
    return;
  }
  const dropdown = document.getElementById("profile-dropdown-menu");
  const btn = document.getElementById("profile-menu-btn");
  if (dropdown) dropdown.classList.add("hidden");
  if (btn) btn.setAttribute("aria-expanded", "false");
}

window.presetLogin = presetLogin;
window.triggerGoogleSignIn = triggerGoogleSignIn;
window.handleGoogleOauthResponse = handleGoogleOauthResponse;
window.handleLogin = handleLogin;
window.handleSignup = handleSignup;
window.logout = logout;
window.selectAvatar = selectAvatar;
window.handleGiveKudos = handleGiveKudos;
window.handleCreateGroup = handleCreateGroup;
window.handleProfileUpdate = handleProfileUpdate;
window.handleSupportSubmit = handleSupportSubmit;
window.handleGroupInviteSubmit = handleGroupInviteSubmit;
window.filterGroupsTheme = filterGroupsTheme;
window.switchGroupTab = switchGroupTab;
window.sendGroupChat = sendGroupChat;
window.openEditProfileModal = openEditProfileModal;
window.loadOutbox = loadOutbox;
window.browseSourceFile = browseSourceFile;
window.loadSpotlightView = loadSpotlightView;
window.toggleMobileMenu = toggleMobileMenu;
window.closeMobileMenu = closeMobileMenu;
window.toggleProfileDropdown = toggleProfileDropdown;
window.closeProfileDropdown = closeProfileDropdown;
window.openGroupInviteModal = openGroupInviteModal;
window.toggleGroupMembership = toggleGroupMembership;
window.toggleMemberRole = toggleMemberRole;
window.loadMoreLandingPreview = loadMoreLandingPreview;
window.loadMoreFeed = loadMoreFeed;
window.respondGroupInvite = respondGroupInvite;
window.showView = showView;
window.hideAllViews = hideAllViews;
window.addPostLinkField = addPostLinkField;
window.handlePostFilesSelect = handlePostFilesSelect;

// ================== SPACE CALENDAR CONTROLLER & SCRAPING ==================
window.currentCalendarYear = new Date().getFullYear();
window.currentCalendarMonth = new Date().getMonth();
window.isCalendarCollapsed = true;
window._cachedCalendarEvents = {};
window._groupCalendarEvents = {};
window._scrapedCalendarEvents = [];
window._scrapedEventsPreview = [];

function toggleCalendarWidget(forceCollapse) {
  if (typeof forceCollapse === "boolean") {
    window.isCalendarCollapsed = forceCollapse;
  } else {
    window.isCalendarCollapsed = !window.isCalendarCollapsed;
  }
  updateCalendarCollapseUI();
}

function updateCalendarCollapseUI() {
  const sidebar = document.getElementById("group-calendar-sidebar");
  const mainCol = document.getElementById("group-main-content-col");
  const toggleBtn = document.getElementById("btn-toggle-calendar");
  const toggleText = document.getElementById("calendar-toggle-text");
  const toggleIcon = document.getElementById("calendar-toggle-icon");

  if (!sidebar || !mainCol) return;

  if (window.isCalendarCollapsed) {
    sidebar.classList.add("hidden");
    mainCol.classList.remove("lg:col-span-2");
    mainCol.classList.add("lg:col-span-3", "col-span-full");
    if (toggleText) toggleText.textContent = "Show Calendar";
    if (toggleIcon) toggleIcon.innerHTML = gdIcon("calendar", "w-3.5 h-3.5 text-stone-500");
    if (toggleBtn) {
      toggleBtn.classList.add("bg-white", "text-stone-700", "border-stone-300");
      toggleBtn.classList.remove("bg-teal-50", "text-teal-900", "border-teal-300");
      toggleBtn.setAttribute("title", "Expand calendar widget to view scheduled events");
    }
  } else {
    sidebar.classList.remove("hidden");
    mainCol.classList.remove("lg:col-span-3", "col-span-full");
    mainCol.classList.add("lg:col-span-2");
    if (toggleText) toggleText.textContent = "Hide Calendar";
    if (toggleIcon) toggleIcon.innerHTML = gdIcon("calendar", "w-3.5 h-3.5 text-teal-700");
    if (toggleBtn) {
      toggleBtn.classList.remove("bg-white", "text-stone-700", "border-stone-300");
      toggleBtn.classList.add("bg-teal-50", "text-teal-900", "border-teal-300");
      toggleBtn.setAttribute("title", "Collapse calendar to expand tabs & feeds space");
    }
    if (typeof renderGroupCalendar === "function") {
      renderGroupCalendar();
    }
  }
}

async function renderGroupCalendar() {
  if (!activeGroupData || !activeGroupData.id) return;
  const grid = document.getElementById("calendar-days-grid");
  if (!grid) return;
  
  if (window.currentCalendarYear === undefined || window.currentCalendarYear === null) {
    window.currentCalendarYear = new Date().getFullYear();
  }
  if (window.currentCalendarMonth === undefined || window.currentCalendarMonth === null) {
    window.currentCalendarMonth = new Date().getMonth();
  }

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const header = document.getElementById("calendar-month-header");
  if (header) {
    header.textContent = `${monthNames[window.currentCalendarMonth]} ${window.currentCalendarYear}`;
  }

  const isGroupAdmin = activeGroupData.is_admin;
  const isSiteAdmin = currentUser && currentUser.is_site_admin === 1;
  const isAdmin = isGroupAdmin || isSiteAdmin;

  const bar1 = document.getElementById("calendar-admin-action-bar");
  const bar2 = document.getElementById("admin-calendar-actions");
  if (bar1) {
    if (isAdmin) bar1.classList.remove("hidden");
    else bar1.classList.add("hidden");
  }
  if (bar2) {
    if (isAdmin) bar2.classList.remove("hidden");
    else bar2.classList.add("hidden");
  }

  let posts = [];
  if (Array.isArray(activeGroupData.posts)) {
    posts = activeGroupData.posts;
  } else {
    try {
      const feedRes = await apiFetch(`/feed?group_id=${activeGroupData.id}&filter_type=POST`);
      posts = feedRes.feed || [];
    } catch (e) {
      posts = [];
    }
  }

  const resources = Array.isArray(activeGroupData.resources) ? activeGroupData.resources : [];
  const eventsByDate = {};

  posts.forEach(p => {
    if (p.item_type === "POST" && getItemSubtypes(p).includes("EVENT") && p.event_date) {
      const dateStr = String(p.event_date).split("T")[0];
      if (!eventsByDate[dateStr]) eventsByDate[dateStr] = [];
      eventsByDate[dateStr].push({
        id: p.id,
        title: p.title || "Community Event",
        event_date: dateStr,
        time: p.event_time || p.time || "",
        description: p.content || p.description || "",
        resource_url: p.resource_url || "",
        author_id: p.author_id,
        author_name: p.author_name || "Member",
        type: "POST"
      });
    }
  });

  resources.forEach((r, idx) => {
    if (r.event_date) {
      const dateStr = String(r.event_date).split("T")[0];
      if (!eventsByDate[dateStr]) eventsByDate[dateStr] = [];
      eventsByDate[dateStr].push({
        id: r.id || `res_${idx}`,
        title: r.title || r.description || "Resource Event",
        event_date: dateStr,
        time: r.event_time || r.time || "",
        description: r.description || r.title || "",
        resource_url: r.url || "",
        author_id: r.added_by,
        author_name: r.added_by_name || "Admin",
        type: "RESOURCE"
      });
    }
  });

  window._cachedCalendarEvents = eventsByDate;
  window._groupCalendarEvents = eventsByDate;

  const firstDay = new Date(window.currentCalendarYear, window.currentCalendarMonth, 1).getDay();
  const daysInMonth = new Date(window.currentCalendarYear, window.currentCalendarMonth + 1, 0).getDate();
  const todayStr = new Date().toISOString().split("T")[0];

  let html = "";
  for (let i = 0; i < firstDay; i++) {
    html += `<div class="p-1.5 min-h-[3.8rem] bg-stone-50/40 rounded-2xl opacity-30 border border-transparent"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${window.currentCalendarYear}-${String(window.currentCalendarMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const evList = eventsByDate[dateStr] || [];
    const hasEvents = evList.length > 0;
    const isToday = (dateStr === todayStr);

    let cellClass = "p-1.5 min-h-[3.8rem] rounded-2xl flex flex-col items-center justify-between border transition relative text-xs ";
    let hoverTitle = "";

    if (hasEvents) {
      cellClass += "bg-amber-50/90 hover:bg-amber-100 border-2 border-amber-400 cursor-pointer text-stone-900 font-bold shadow-xs hover:shadow-md hover:scale-[1.02]";
      hoverTitle = `${evList.length} event${evList.length > 1 ? "s" : ""} on ${dateStr}:\n` + evList.map(e => `• ${e.title}${e.time ? ` (${e.time})` : ""}`).join("\n");
    } else if (isToday) {
      cellClass += "bg-indigo-50/70 border-2 border-indigo-300 text-indigo-950 font-extrabold cursor-pointer hover:bg-indigo-100/70";
      hoverTitle = `Today (${dateStr}) - Click to add event`;
    } else {
      cellClass += "bg-stone-50/80 border border-stone-200/70 text-stone-700 hover:bg-stone-100 hover:border-stone-300 cursor-pointer";
      hoverTitle = `${dateStr} - Click to add event`;
    }

    const clickAttr = hasEvents ? `onclick="showCalendarDayEvents('${dateStr}')"` : `onclick="openAddCalendarEventModal('${dateStr}')"`;

    let eventIndicatorHtml = "";
    if (hasEvents) {
      const dotsHtml = evList.slice(0, 3).map(() => `<span class="w-1.5 h-1.5 rounded-full bg-amber-500 shadow-xs"></span>`).join("");
      const moreText = evList.length > 3 ? `<span class="text-[8px] font-black text-amber-700">+${evList.length - 3}</span>` : "";
      eventIndicatorHtml = `
        <div class="mt-auto w-full flex flex-col items-center justify-center pt-0.5">
          <div class="flex items-center justify-center gap-1 mb-0.5">
            ${dotsHtml}
            ${moreText}
          </div>
          <span class="text-[9px] font-black text-amber-900 bg-amber-200/90 px-1.5 py-0.5 rounded-md leading-tight text-center truncate max-w-full">
            ${evList.length} ${evList.length === 1 ? 'event' : 'events'}
          </span>
        </div>
      `;
    }

    html += `
      <div class="${cellClass}" ${clickAttr} title="${hoverTitle.replace(/"/g, "&quot;")}">
        <span class="${isToday ? 'w-5 h-5 rounded-full bg-indigo-600 text-white font-black text-[11px] flex items-center justify-center shadow-xs' : 'font-black text-xs text-stone-900'} leading-none">${day}</span>
        ${eventIndicatorHtml}
      </div>
    `;
  }
  grid.innerHTML = html;
}

function navigateGroupCalendar(offset) {
  if (window.currentCalendarYear === undefined) window.currentCalendarYear = new Date().getFullYear();
  if (window.currentCalendarMonth === undefined) window.currentCalendarMonth = new Date().getMonth();
  
  window.currentCalendarMonth += offset;
  if (window.currentCalendarMonth > 11) {
    window.currentCalendarMonth = 0;
    window.currentCalendarYear++;
  } else if (window.currentCalendarMonth < 0) {
    window.currentCalendarMonth = 11;
    window.currentCalendarYear--;
  }
  renderGroupCalendar();
}

function showCalendarDayEvents(dateStr) {
  const modalTitle1 = document.getElementById("calendar-day-modal-title");
  const modalTitle2 = document.getElementById("modal-calendar-day-header");
  const listEl1 = document.getElementById("calendar-day-events-list");
  const listEl2 = document.getElementById("modal-calendar-day-list");
  
  let formattedDate = dateStr;
  try {
    const d = new Date(dateStr + "T00:00:00");
    if (!isNaN(d.getTime())) {
      formattedDate = d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    }
  } catch(e) {}

  if (modalTitle1) modalTitle1.textContent = formattedDate;
  if (modalTitle2) modalTitle2.textContent = `Events on ${dateStr}`;

  const evList = (window._cachedCalendarEvents && window._cachedCalendarEvents[dateStr]) || (window._groupCalendarEvents && window._groupCalendarEvents[dateStr]) || [];

  let contentHtml = "";
  if (evList.length === 0) {
    contentHtml = `<p class="text-stone-500 font-bold py-6 text-center">No events scheduled for this day.</p>`;
  } else {
    window._attachmentCache = window._attachmentCache || {};
    contentHtml = evList.map((ev, idx) => {
      // Permission check: event author, site admin, or group admin
      const isAuthor = currentUser && (Number(currentUser.id) === Number(ev.author_id));
      const isSiteAdmin = currentUser && (currentUser.is_site_admin === 1);
      const isGroupAdmin = currentUser && activeGroupData && (activeGroupData.is_admin === 1);
      const canModify = Boolean(isAuthor || isSiteAdmin || isGroupAdmin);

      // Clean description and extract time & URLs
      let cleanDesc = ev.description || "";
      let eventTime = ev.time || "";
      const timeMatch = cleanDesc.match(/\[Time:\s*([^\]]+)\]/i);
      if (timeMatch) {
        if (!eventTime) eventTime = timeMatch[1].trim();
        cleanDesc = cleanDesc.replace(/\[Time:\s*[^\]]+\]\s*/gi, "").trim();
      }

      // Collect all attachment URLs (from resource_url and embedded in description)
      let urls = [];
      if (ev.resource_url) {
        try {
          const parsed = JSON.parse(ev.resource_url);
          if (Array.isArray(parsed)) urls = parsed;
          else if (typeof parsed === "string") urls = [parsed];
          else urls = [ev.resource_url];
        } catch(e) {
          urls = [ev.resource_url];
        }
      }

      // Extract standalone URLs (not inside [label](url)) so they render as consistent pill buttons
      const scanDesc = cleanDesc.replace(/\[([^\[\]\n]+)\]\(([^()\s]+(?:\([^()\s]*\)[^()\s]*)*)\)/g, "");
      const embeddedUrls = scanDesc.match(/(https?:\/\/[^\s)]+)/gi) || [];
      embeddedUrls.forEach(u => {
        if (!urls.includes(u)) urls.push(u);
        cleanDesc = cleanDesc.replace(new RegExp(`(^|\\s)${escapeRegExp(u)}(?=\\s|$)`), "$1").trim();
      });

      let attachmentHtml = "";
      if (urls.length > 0) {
        const pillsHtml = urls.filter(Boolean).map((u, uIdx) => {
          const cacheKey = `cal_${dateStr}_${ev.id || idx}_${uIdx}`;
          const filename = `cal_att_${ev.id || idx}_${uIdx}`;
          window._attachmentCache[cacheKey] = u;
          return `
            <button type="button" onclick="window.openAttachment(window._attachmentCache['${cacheKey}'], '${filename}')" class="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs border border-amber-300 transition touch-target shadow-sm">
              <span>${formatAttachmentLabel(u, uIdx, urls.length)}</span>
            </button>
          `;
        }).join("");
        if (pillsHtml) {
          attachmentHtml = `
            <div class="mt-3 pt-2 border-t border-amber-200/60 flex flex-wrap gap-2">
              ${pillsHtml}
            </div>
          `;
        }
      }

      // Actions buttons (Edit / Delete)
      let actionsHtml = "";
      if (canModify) {
        actionsHtml = `
          <div class="flex items-center space-x-1.5 ml-2">
            <button type="button" onclick="openEditCalendarEventModal('${ev.id}', '${ev.type || 'POST'}', '${dateStr}')" class="p-1.5 rounded-xl bg-white hover:bg-amber-100 border border-stone-200 hover:border-amber-300 text-stone-600 hover:text-amber-800 transition touch-target" title="Edit event" aria-label="Edit event">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"/></svg>
            </button>
            <button type="button" onclick="deleteCalendarEvent('${ev.id}', '${ev.type || 'POST'}', '${dateStr}')" class="p-1.5 rounded-xl bg-white hover:bg-red-50 border border-stone-200 hover:border-red-300 text-stone-400 hover:text-red-600 transition touch-target" title="Delete event" aria-label="Delete event">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            </button>
          </div>
        `;
      }

      return `
        <div class="bg-amber-50/70 p-5 rounded-2xl border border-amber-300 shadow-sm space-y-2 text-left">
          <div class="flex items-start justify-between">
            <div class="flex-1 pr-2">
              <h4 class="font-black text-stone-900 text-base leading-snug">${escapeHtml(ev.title)}</h4>
              ${ev.author_name ? `<span class="text-[11px] font-bold text-stone-500">By ${escapeHtml(ev.author_name)}</span>` : ""}
            </div>
            <div class="flex items-center">
              ${eventTime ? `<span class="px-2.5 py-1 bg-amber-500 text-white font-extrabold text-xs rounded-full shadow-xs whitespace-nowrap">${escapeHtml(eventTime)}</span>` : ""}
              ${actionsHtml}
            </div>
          </div>
          ${cleanDesc ? `<div class="post-rich-content text-stone-700 font-medium text-sm leading-relaxed break-words">${renderFormattedPostContent(escapeHtml(cleanDesc))}</div>` : ""}
          ${attachmentHtml}
        </div>
      `;
    }).join("");
  }

  if (listEl1) listEl1.innerHTML = contentHtml;
  if (listEl2 && listEl2 !== listEl1) listEl2.innerHTML = contentHtml;

  openModal("modal-calendar-day");
}

let editingCalendarEventId = null;
let editingCalendarEventType = "POST";
let editingCalendarEventDate = null;

function addEventLinkField(initialValue = "") {
  const container = document.getElementById("add-event-links-list");
  if (!container) return;
  const div = document.createElement("div");
  div.className = "flex gap-2 animate-fadeIn";
  div.innerHTML = `
    <input type="url" value="${initialValue.replace(/"/g, '&quot;')}" placeholder="https://example.com/another-link" class="add-event-link-input flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 font-medium text-sm text-stone-900 bg-stone-50 focus:bg-white focus:border-amber-600 focus:outline-none transition">
    <button type="button" onclick="this.closest('.flex').remove()" class="px-3 py-2 text-stone-400 hover:text-red-500 font-bold text-lg rounded-lg border border-stone-200 bg-white" title="Remove link">×</button>
  `;
  container.appendChild(div);
}

function handleAddEventFilesSelect(e) {
  const preview = document.getElementById("add-event-files-preview");
  if (!preview) return;
  const files = e.target.files ? Array.from(e.target.files) : [];
  if (files.length === 0) {
    preview.innerHTML = "";
    return;
  }
  preview.innerHTML = files.map(f => `
    <div class="flex items-center justify-between px-4 py-2.5 bg-amber-50/60 rounded-xl border border-amber-200 text-xs font-bold text-amber-950">
      <span class="truncate max-w-[280px] sm:max-w-[400px]">📄 ${f.name} (${Math.round(f.size/1024)} KB)</span>
      <span class="text-emerald-600 font-extrabold uppercase">Ready</span>
    </div>
  `).join("");
}

function openAddCalendarEventModal(dateStr) {
  if (!currentUser) {
    showToast("Please log in to add calendar events.");
    openModal("modal-login");
    return;
  }

  editingCalendarEventId = null;
  editingCalendarEventType = "POST";
  editingCalendarEventDate = null;

  const modalHeader = document.querySelector("#modal-add-event h3");
  const modalDesc = document.querySelector("#modal-add-event p");
  const submitBtn = document.querySelector("#modal-add-event button[type='submit']");
  if (modalHeader) modalHeader.textContent = "Add Calendar Event";
  if (modalDesc) modalDesc.textContent = "Schedule an activity, workshop, or community gathering.";
  if (submitBtn) submitBtn.textContent = "Add to Calendar";

  const title1 = document.getElementById("add-event-title");
  const title2 = document.getElementById("addevent-title");
  const date1 = document.getElementById("add-event-date");
  const date2 = document.getElementById("addevent-date");
  const time1 = document.getElementById("add-event-time");
  const time2 = document.getElementById("addevent-time");
  const desc1 = document.getElementById("add-event-description");
  const desc2 = document.getElementById("addevent-description");
  const linksContainer = document.getElementById("add-event-links-list");
  const fileInput = document.getElementById("add-event-file-input");
  const filesPreview = document.getElementById("add-event-files-preview");

  const today = new Date().toISOString().split("T")[0];
  const targetDate = (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) ? dateStr : today;

  if (title1) title1.value = "";
  if (title2) title2.value = "";
  if (date1) {
    date1.value = targetDate;
    date1.setAttribute("min", today);
  }
  if (date2) date2.value = targetDate;
  if (time1) time1.value = "";
  if (time2) time2.value = "";
  if (desc1) desc1.value = "";
  if (desc2) desc2.value = "";
  if (linksContainer) {
    linksContainer.innerHTML = `
      <div class="flex gap-2">
        <input type="url" id="add-event-input-url" placeholder="https://example.com/event-details" class="add-event-link-input flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 font-medium text-sm text-stone-900 bg-stone-50 focus:bg-white focus:border-amber-600 focus:outline-none transition">
      </div>
    `;
  }
  if (fileInput) fileInput.value = "";
  if (filesPreview) filesPreview.innerHTML = "";

  openModal("modal-add-event");
}
const openAddEventModal = openAddCalendarEventModal;

function openEditCalendarEventModal(eventId, eventType, dateStr) {
  const evList = (window._cachedCalendarEvents && window._cachedCalendarEvents[dateStr]) || [];
  const ev = evList.find(e => String(e.id) === String(eventId));
  if (!ev) return;

  editingCalendarEventId = ev.id;
  editingCalendarEventType = eventType || ev.type || "POST";
  editingCalendarEventDate = dateStr;

  const modalHeader = document.querySelector("#modal-add-event h3");
  const modalDesc = document.querySelector("#modal-add-event p");
  const submitBtn = document.querySelector("#modal-add-event button[type='submit']");
  if (modalHeader) modalHeader.textContent = "Edit Calendar Event";
  if (modalDesc) modalDesc.textContent = "Update event details, time, links, or attachments.";
  if (submitBtn) submitBtn.textContent = "Save Changes";

  const title1 = document.getElementById("add-event-title");
  const date1 = document.getElementById("add-event-date");
  const time1 = document.getElementById("add-event-time");
  const desc1 = document.getElementById("add-event-description");
  const linksContainer = document.getElementById("add-event-links-list");
  const fileInput = document.getElementById("add-event-file-input");
  const filesPreview = document.getElementById("add-event-files-preview");

  if (title1) title1.value = ev.title || "";
  if (date1) {
    date1.value = ev.event_date || dateStr;
    date1.removeAttribute("min");
  }

  // Clean description and extract time
  let cleanDesc = ev.description || "";
  let eventTime = ev.time || "";
  const timeMatch = cleanDesc.match(/\[Time:\s*([^\]]+)\]/i);
  if (timeMatch) {
    if (!eventTime) eventTime = timeMatch[1].trim();
    cleanDesc = cleanDesc.replace(/\[Time:\s*[^\]]+\]\s*/gi, "").trim();
  }

  // Collect all URLs
  let urls = [];
  if (ev.resource_url) {
    try {
      const parsed = JSON.parse(ev.resource_url);
      if (Array.isArray(parsed)) urls = parsed;
      else if (typeof parsed === "string") urls = [parsed];
      else urls = [ev.resource_url];
    } catch(e) {
      urls = [ev.resource_url];
    }
  }
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  const embeddedUrls = cleanDesc.match(urlRegex) || [];
  embeddedUrls.forEach(u => {
    if (!urls.includes(u)) urls.push(u);
    cleanDesc = cleanDesc.replace(u, "").trim();
  });

  if (time1) time1.value = eventTime;
  if (desc1) desc1.value = cleanDesc;

  // Populate link inputs
  if (linksContainer) {
    const webUrls = urls.filter(u => !u.startsWith("data:"));
    if (webUrls.length === 0) {
      linksContainer.innerHTML = `
        <div class="flex gap-2">
          <input type="url" id="add-event-input-url" placeholder="https://example.com/event-details" class="add-event-link-input flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 font-medium text-sm text-stone-900 bg-stone-50 focus:bg-white focus:border-amber-600 focus:outline-none transition">
        </div>
      `;
    } else {
      linksContainer.innerHTML = webUrls.map((u, i) => `
        <div class="flex gap-2 animate-fadeIn">
          <input type="url" value="${u.replace(/"/g, '&quot;')}" placeholder="https://example.com/event-details" class="add-event-link-input flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 font-medium text-sm text-stone-900 bg-stone-50 focus:bg-white focus:border-amber-600 focus:outline-none transition">
          ${i > 0 ? `<button type="button" onclick="this.closest('.flex').remove()" class="px-3 py-2 text-stone-400 hover:text-red-500 font-bold text-lg rounded-lg border border-stone-200 bg-white" title="Remove link">×</button>` : ""}
        </div>
      `).join("");
    }
  }

  if (fileInput) fileInput.value = "";
  if (filesPreview) {
    const fileUrls = urls.filter(u => u.startsWith("data:"));
    if (fileUrls.length > 0) {
      filesPreview.innerHTML = fileUrls.map((f, fIdx) => `
        <div class="flex items-center justify-between px-4 py-2.5 bg-amber-50/60 rounded-xl border border-amber-200 text-xs font-bold text-amber-950">
          <span class="truncate max-w-[280px] sm:max-w-[400px]">📄 ${formatAttachmentLabel(f, fIdx, fileUrls.length)}</span>
          <span class="text-amber-600 font-extrabold uppercase">Existing File</span>
        </div>
      `).join("");
    } else {
      filesPreview.innerHTML = "";
    }
  }

  closeModal("modal-calendar-day");
  openModal("modal-add-event");
}

async function deleteCalendarEvent(eventId, eventType, dateStr) {
  if (!confirm("Are you sure you want to delete this event? This cannot be undone.")) return;
  try {
    if (eventType === "RESOURCE" && activeGroupId) {
      await apiFetch(`/groups/${activeGroupId}/resources/${eventId}`, { method: "DELETE" });
    } else {
      await apiFetch(`/posts/${eventId}`, { method: "DELETE" });
    }
    showToast("🗑️ Event deleted successfully!");
    closeModal("modal-calendar-day");
    if (activeGroupId) {
      await loadGroupDetail(activeGroupId);
    }
    await renderGroupCalendar();
    if (dateStr) {
      const remaining = (window._cachedCalendarEvents && window._cachedCalendarEvents[dateStr]) || [];
      if (remaining.length > 0) {
        showCalendarDayEvents(dateStr);
      }
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function submitAddEventModal(event) {
  if (event && event.preventDefault) event.preventDefault();
  if (!activeGroupData || !activeGroupData.id) return;

  const titleInput = document.getElementById("add-event-title") || document.getElementById("addevent-title");
  const dateInput = document.getElementById("add-event-date") || document.getElementById("addevent-date");
  const timeInput = document.getElementById("add-event-time") || document.getElementById("addevent-time");
  const descInput = document.getElementById("add-event-description") || document.getElementById("addevent-description");
  const linkInputs = document.querySelectorAll(".add-event-link-input");
  const fileInput = document.getElementById("add-event-file-input");

  const title = titleInput ? titleInput.value.trim() : "";
  const event_date = dateInput ? dateInput.value.trim() : "";
  const time = timeInput ? timeInput.value.trim() : "";
  let description = descInput ? descInput.value.trim() : "";
  if (time && description && !description.includes(`Time: ${time}`)) {
    description = `[Time: ${time}] ${description}`.trim();
  } else if (time && !description) {
    description = `[Time: ${time}]`;
  }

  if (!title || !event_date) {
    showToast("Title and Event Date are required.");
    return;
  }

  const attachments = [];
  if (linkInputs) {
    linkInputs.forEach(inp => {
      const u = inp.value.trim();
      if (u) attachments.push(u);
    });
  }

  const files = fileInput && fileInput.files ? Array.from(fileInput.files) : [];
  for (const file of files) {
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject("");
        reader.readAsDataURL(file);
      });
      if (dataUrl) {
        const enrichedUrl = file.name ? dataUrl.replace(/^data:([^;,]+)/, `data:$1;name=${encodeURIComponent(file.name)}`) : dataUrl;
        attachments.push(enrichedUrl);
      }
    } catch (e) {}
  }

  const resUrl = attachments.length === 1 ? attachments[0] : (attachments.length > 1 ? JSON.stringify(attachments) : "");

  const payload = {
    title: title,
    theme: "Events",
    content: description || title,
    resource_url: resUrl,
    attachments: attachments,
    post_subtype: "EVENT",
    event_date: event_date,
    event_time: time,
    group_ids: [activeGroupData.id]
  };

  try {
    if (editingCalendarEventId) {
      const updateUrl = (editingCalendarEventType === "RESOURCE" && activeGroupId) 
        ? `/api/posts/${editingCalendarEventId}` 
        : `/api/posts/${editingCalendarEventId}`;
      const res = await apiFetch(updateUrl, {
        method: "PUT",
        body: payload
      });
      if (res.success || res.item || res.post) {
        showToast("🎉 Event updated successfully!");
        closeModal("modal-add-event");
        const updatedDate = event_date || editingCalendarEventDate;
        editingCalendarEventId = null;
        if (activeGroupId) await loadGroupDetail(activeGroupId);
        await renderGroupCalendar();
        if (updatedDate) showCalendarDayEvents(updatedDate);
        if (typeof renderGroupPosts === "function") renderGroupPosts();
        if (typeof renderGroupEvents === "function") renderGroupEvents();
      }
    } else {
      const res = await apiFetch("/api/posts", {
        method: "POST",
        body: payload
      });
      if (res.success || res.item || res.post) {
        showToast("🎉 Calendar event added!");
        closeModal("modal-add-event");
        await renderGroupCalendar();
        if (typeof renderGroupPosts === "function") renderGroupPosts();
        if (typeof renderGroupEvents === "function") renderGroupEvents();
      }
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function handleCalendarPdfUpload(event) {
  const file = event.target.files && event.target.files[0];
  if (!file || !activeGroupData || !activeGroupData.id) return;

  const reader = new FileReader();
  reader.onload = async function(e) {
    const b64Data = e.target.result;
    try {
      showToast("⏳ Scraping calendar events from PDF...");
      const res = await apiFetch(`/api/groups/${activeGroupData.id}/scrape_calendar`, {
        method: "POST",
        body: { file_data: b64Data, resource_url: b64Data }
      });
      if (res.success && res.suggested_events && res.suggested_events.length > 0) {
        window._scrapedCalendarEvents = res.suggested_events;
        window._scrapedEventsPreview = res.suggested_events;
        populateScrapePreviewModal(res.suggested_events);
        openModal("modal-scrape-preview");
      } else {
        showToast("No events found in PDF.");
      }
    } catch (err) {
      showToast("❌ " + err.message);
    } finally {
      if (event.target) event.target.value = "";
    }
  };
  reader.readAsDataURL(file);
}

function populateScrapePreviewModal(suggested_events) {
  const container = document.getElementById("scrape-preview-list");
  if (!container) return;
  if (!suggested_events || suggested_events.length === 0) {
    container.innerHTML = `<p class="text-stone-500 font-bold text-center py-6">No date patterns found in this PDF document.</p>`;
    return;
  }
  container.innerHTML = suggested_events.map((ev, idx) => `
    <div class="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-3 flex items-start space-x-3 text-left">
      <input type="checkbox" id="scrape-chk-${idx}" checked class="scraped-event-checkbox mt-1.5 w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500" data-index="${idx}">
      <div class="flex-1 space-y-2">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div>
            <label class="block text-[11px] font-bold text-stone-500 uppercase">Event Title</label>
            <input type="text" id="scrape-title-${idx}" value="${escapeHtml(ev.title || '')}" class="w-full px-2.5 py-1 rounded border border-stone-300 text-sm font-bold text-stone-900">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-stone-500 uppercase">Date (YYYY-MM-DD)</label>
            <input type="date" id="scrape-date-${idx}" value="${escapeHtml(ev.event_date || '')}" class="w-full px-2.5 py-1 rounded border border-stone-300 text-sm font-bold text-stone-900">
          </div>
          <div>
            <label class="block text-[11px] font-bold text-stone-500 uppercase">Time</label>
            <input type="text" id="scrape-time-${idx}" value="${escapeHtml(ev.time || '')}" placeholder="10:00 AM" class="w-full px-2.5 py-1 rounded border border-stone-300 text-sm font-bold text-stone-900">
          </div>
        </div>
        <div>
          <label class="block text-[11px] font-bold text-stone-500 uppercase">Description</label>
          <input type="text" id="scrape-desc-${idx}" value="${escapeHtml(ev.description || '')}" class="w-full px-2.5 py-1 rounded border border-stone-300 text-sm text-stone-700">
        </div>
      </div>
    </div>
  `).join("");
}

async function confirmImportScrapedEvents() {
  if (!activeGroupData || !activeGroupData.id) return;
  const checkboxes = document.querySelectorAll(".scraped-event-checkbox:checked, [id^='scrape-chk-']:checked");
  if (checkboxes.length === 0) {
    showToast("Please select at least one event to import.");
    return;
  }

  let importedCount = 0;
  for (let i = 0; i < checkboxes.length; i++) {
    const idx = checkboxes[i].getAttribute("data-index") || checkboxes[i].id.split("-").pop();
    const titleEl = document.getElementById(`scrape-title-${idx}`);
    const dateEl = document.getElementById(`scrape-date-${idx}`);
    const timeEl = document.getElementById(`scrape-time-${idx}`);
    const descEl = document.getElementById(`scrape-desc-${idx}`);

    const title = titleEl ? titleEl.value.trim() : "Scraped Event";
    const date = dateEl ? dateEl.value.trim() : "";
    const time = timeEl ? timeEl.value.trim() : "";
    const desc = descEl ? descEl.value.trim() : "";

    if (!title || !date) continue;

    let content = desc || title;
    if (time && !content.includes(`Time: ${time}`)) {
      content = `[Time: ${time}] ${content}`.trim();
    }

    try {
      await apiFetch("/api/posts", {
        method: "POST",
        body: {
          title: title,
          theme: "Events",
          content: content,
          post_subtype: "EVENT",
          event_date: date,
          event_time: time,
          group_ids: [activeGroupData.id]
        }
      });
      importedCount++;
    } catch (e) {
      console.error("Failed to import event:", e);
    }
  }

  showToast(`🎉 Imported ${importedCount} calendar events!`);
  closeModal("modal-scrape-preview");
  await renderGroupCalendar();
  if (typeof renderGroupPosts === "function") renderGroupPosts();
  if (typeof renderGroupEvents === "function") renderGroupEvents();
}

window.renderGroupCalendar = renderGroupCalendar;
window.navigateGroupCalendar = navigateGroupCalendar;
window.showCalendarDayEvents = showCalendarDayEvents;
window.openAddCalendarEventModal = openAddCalendarEventModal;
window.openAddEventModal = openAddEventModal;
window.openEditCalendarEventModal = openEditCalendarEventModal;
window.deleteCalendarEvent = deleteCalendarEvent;
window.submitAddEventModal = submitAddEventModal;
window.addEventLinkField = addEventLinkField;
window.handleAddEventFilesSelect = handleAddEventFilesSelect;
window.handleCalendarPdfUpload = handleCalendarPdfUpload;
window.populateScrapePreviewModal = populateScrapePreviewModal;
window.confirmImportScrapedEvents = confirmImportScrapedEvents;
window.toggleCalendarWidget = toggleCalendarWidget;
window.updateCalendarCollapseUI = updateCalendarCollapseUI;

// ================== WEBAUTHN / PASSKEY CONTROLLER ==================

function bufferFromBase64url(base64url) {
  let base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const raw = window.atob(base64);
  const buffer = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    buffer[i] = raw.charCodeAt(i);
  }
  return buffer.buffer;
}

function bufferToBase64url(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = window.btoa(binary);
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}

function prepareRegistrationOptions(options) {
  const pk = options.publicKey;
  pk.challenge = bufferFromBase64url(pk.challenge);
  pk.user.id = bufferFromBase64url(pk.user.id);
  if (pk.excludeCredentials) {
    pk.excludeCredentials.forEach(cred => {
      cred.id = bufferFromBase64url(cred.id);
    });
  }
  return options;
}

function prepareAuthenticationOptions(options) {
  const pk = options.publicKey;
  pk.challenge = bufferFromBase64url(pk.challenge);
  if (pk.allowCredentials) {
    pk.allowCredentials.forEach(cred => {
      cred.id = bufferFromBase64url(cred.id);
    });
  }
  return options;
}

function formatRegistrationResponse(cred) {
  return {
    id: cred.id,
    rawId: bufferToBase64url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64url(cred.response.clientDataJSON),
      attestationObject: bufferToBase64url(cred.response.attestationObject),
      transports: cred.response.getTransports ? cred.response.getTransports() : []
    }
  };
}

function formatAuthenticationResponse(cred) {
  return {
    id: cred.id,
    rawId: bufferToBase64url(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufferToBase64url(cred.response.clientDataJSON),
      authenticatorData: bufferToBase64url(cred.response.authenticatorData),
      signature: bufferToBase64url(cred.response.signature),
      userHandle: cred.response.userHandle ? bufferToBase64url(cred.response.userHandle) : null
    }
  };
}

async function registerPasskey() {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    showToast("❌ Passkeys require a secure context (HTTPS or localhost). Please enable HTTPS or access via localhost.", "error");
    return;
  }
  try {
    showToast("Requesting registration challenge...");
    const options = await apiFetch("/auth/webauthn/register/challenge", { method: "POST" });
    if (!options || !options.publicKey) {
      throw new Error(options.error || "Failed to get registration options");
    }
    
    prepareRegistrationOptions(options);
    
    showToast("Please interact with your authenticator...");
    const credential = await navigator.credentials.create({
      publicKey: options.publicKey
    });
    
    const formatted = formatRegistrationResponse(credential);
    formatted.deviceName = navigator.userAgent.substring(0, 50); // Simple device name
    
    showToast("Verifying passkey registration...");
    const verifyResult = await apiFetch("/auth/webauthn/register/verify", {
      method: "POST",
      body: formatted
    });
    
    if (verifyResult && verifyResult.success) {
      showToast("🎉 Passkey registered successfully!");
    } else {
      throw new Error(verifyResult.error || "Verification failed");
    }
  } catch (err) {
    console.error("Passkey registration error:", err);
    showToast("❌ Passkey registration failed: " + err.message, "error");
  }
}

async function loginWithPasskey() {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    showToast("❌ Passkeys require a secure context (HTTPS or localhost). Please enable HTTPS or access via localhost.", "error");
    return;
  }
  try {
    let usernameOrEmail = "";
    const loginModal = document.getElementById("modal-login");
    const signupModal = document.getElementById("modal-signup");
    
    if (loginModal && loginModal.open) {
      const emailInput = document.getElementById("login-email");
      if (emailInput && emailInput.value) {
        usernameOrEmail = emailInput.value.trim();
      }
    } else if (signupModal && signupModal.open) {
      const emailInput = document.getElementById("sup-email");
      if (emailInput && emailInput.value) {
        usernameOrEmail = emailInput.value.trim();
      }
    }
    
    showToast("Requesting authentication challenge...");
    const options = await apiFetch("/auth/webauthn/login/challenge", {
      method: "POST",
      body: { username: usernameOrEmail, email: usernameOrEmail }
    });
    if (!options || !options.publicKey) {
      throw new Error(options.error || "Failed to get authentication options");
    }
    
    prepareAuthenticationOptions(options);
    
    showToast("Please interact with your authenticator...");
    const assertion = await navigator.credentials.get({
      publicKey: options.publicKey
    });
    
    const formatted = formatAuthenticationResponse(assertion);
    
    showToast("Verifying login...");
    const loginResult = await apiFetch("/auth/webauthn/login/verify", {
      method: "POST",
      body: formatted
    });
    
    if (loginResult && loginResult.user) {
      currentUser = loginResult.user;
      
      showToast("🎉 Logged in successfully with Passkey!");
      closeModal("modal-login");
      closeModal("modal-signup");
      
      updateAuthUI(currentUser);
      window.location.hash = "#/feed";
    } else {
      throw new Error(loginResult.error || "Login verification failed");
    }
  } catch (err) {
    console.error("Passkey login error:", err);
    showToast("❌ Passkey login failed: " + err.message, "error");
  }
}

window.registerPasskey = registerPasskey;
window.loginWithPasskey = loginWithPasskey;
window.getCurrentSpaceContextId = getCurrentSpaceContextId;

function adjustPasskeyButtonsSupport() {
  if (!window.PublicKeyCredential || !navigator.credentials) {
    const buttons = [
      ...document.querySelectorAll(".btn-passkey-login"),
      document.getElementById("btn-register-passkey")
    ].filter(Boolean);
    
    buttons.forEach(btn => {
      btn.classList.add("opacity-70");
      btn.title = "Passkeys require a secure context (HTTPS or localhost) - Click for details";
    });
  }
}

/* ================= MODERATION & GOVERNANCE CONTROLS ================= */

async function refreshActiveSpaceFeedTabs() {
  const kudosBox = document.getElementById("gcontent-kudos");
  const postsBox = document.getElementById("gcontent-posts");
  const eventsBox = document.getElementById("gcontent-events");
  if (kudosBox && !kudosBox.classList.contains("hidden")) {
    await renderGroupKudos();
  } else if (postsBox && !postsBox.classList.contains("hidden")) {
    await renderGroupPosts();
  } else if (eventsBox && !eventsBox.classList.contains("hidden")) {
    await renderGroupEvents();
  }
  if (typeof renderGroupCalendar === "function") {
    renderGroupCalendar();
  }
}

async function deleteFeedItem(itemId, itemType = "POST", spaceCount = 1) {
  const label = itemType === "KUDOS" ? "Kudos" : "Post";
  const multiSpaceNote = Number(spaceCount) > 1
    ? ` Because it is shared across ${spaceCount} Spaces, deleting it will remove it from all Spaces and delete it everywhere.`
    : " It will be removed from its Space and deleted everywhere.";
  if (!confirm(`Are you sure you want to delete this ${label}?${multiSpaceNote} This cannot be undone.`)) {
    return;
  }
  try {
    await apiFetch(`/feed/${itemId}`, { method: "DELETE" });
    getAllDomElementsById(`feed-card-${itemId}`).forEach(cardEl => cardEl.remove());
    showToast(`🗑️ ${label} deleted.`);

    const hash = window.location.hash || "";
    if (hash.includes("/kudos/") || hash.includes("/post/")) {
      navigateTo(activeGroupId ? `/group/${activeGroupId}` : (itemType === "KUDOS" ? "/kudos" : "/feed"));
    } else if (hash.includes("/group/") && activeGroupId) {
      await refreshActiveSpaceFeedTabs();
    } else if (hash.includes("/profile") || hash.includes("/user/")) {
      const uId = activeProfileData && activeProfileData.user ? activeProfileData.user.id : (currentUser && currentUser.id);
      if (uId) await loadUserProfile(uId);
    } else if (!hash || hash === "#" || hash === "#/") {
      await loadLandingPreview(false);
    } else {
      await loadFeed(false, true);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function deleteComment(commentId, itemId) {
  if (!confirm("Are you sure you want to delete this comment?")) return;
  try {
    await apiFetch(`/comments/${commentId}`, { method: "DELETE" });
    showToast("🗑️ Comment deleted.");
    if (window.location.hash.includes("/kudos/") || window.location.hash.includes("/post/")) {
      const id = window.location.hash.split("/")[2];
      loadSingleItemView(id);
    } else if (window.location.hash.includes("/group/") && activeGroupId) {
      await refreshActiveSpaceFeedTabs();
    } else if (window.location.hash.includes("/profile") || window.location.hash.includes("/user/")) {
      const uId = activeProfileData ? activeProfileData.user.id : currentUser.id;
      await loadUserProfile(uId);
    } else {
      loadFeed(false, true);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function deleteGroupChatMessage(msgId) {
  if (!activeGroupId) return;
  if (!confirm("Are you sure you want to delete this chat message?")) return;
  try {
    await apiFetch(`/groups/${activeGroupId}/chat/${msgId}`, { method: "DELETE" });
    showToast("🗑️ Chat message deleted.");
    if (activeGroupData && activeGroupData.chat_messages) {
      activeGroupData.chat_messages = activeGroupData.chat_messages.filter(m => m.id !== msgId);
      renderGroupChatList();
    } else {
      await loadGroupDetail(activeGroupId);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function toggleUserBan(targetUserId, isBanned) {
  let purge = false;
  if (isBanned === 1) {
    if (!confirm("Are you sure you want to suspend this user account? Their active sessions will be terminated immediately.")) {
      return;
    }
    purge = confirm("Would you also like to purge all posts, comments, and chat messages authored by this user?");
  }
  try {
    await apiFetch(`/admin/users/${targetUserId}/ban`, {
      method: "POST",
      body: JSON.stringify({ is_banned: isBanned, purge_content: purge })
    });
    showToast(isBanned === 1 ? "🚫 User account suspended." : "✅ User account restored.");
    await loadUserProfile(targetUserId);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function kickGroupMember(groupId, userId, username) {
  if (!confirm(`Remove "${username}" from this space?`)) return;
  const ban = confirm(`Prevent "${username}" from re-joining this space in the future?`);
  try {
    await apiFetch(`/groups/${groupId}/members/kick`, {
      method: "POST",
      body: JSON.stringify({ user_id: userId, ban })
    });
    showToast(ban ? `🚫 Removed and banned ${username} from space.` : `👋 Removed ${username} from space.`);
    await loadGroupDetail(groupId);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

function openReportModal(targetType, targetId) {
  if (!currentUser) {
    showToast("Please log in to report content.");
    openModal("modal-login");
    return;
  }
  const typeEl = document.getElementById("report-target-type");
  const idEl = document.getElementById("report-target-id");
  const notesEl = document.getElementById("report-notes");
  const reasonEl = document.getElementById("report-reason");
  if (typeEl) typeEl.value = targetType;
  if (idEl) idEl.value = targetId;
  if (notesEl) notesEl.value = "";
  if (reasonEl) reasonEl.value = "";
  onReportReasonChange("");
  openModal("modal-report-content");
}

function onReportReasonChange(reason) {
  const note = document.getElementById("report-safety-note");
  if (!note) return;
  const urgent = String(reason || "").toLowerCase().startsWith("safety concern");
  note.classList.toggle("border-red-300", urgent);
  note.classList.toggle("bg-red-50", urgent);
  note.classList.toggle("border-stone-200", !urgent);
  note.classList.toggle("bg-stone-50", !urgent);
}
window.onReportReasonChange = onReportReasonChange;

async function submitContentReport(e) {
  e.preventDefault();
  const targetType = document.getElementById("report-target-type").value;
  const targetId = document.getElementById("report-target-id").value;
  const reason = document.getElementById("report-reason").value;
  const notes = document.getElementById("report-notes").value;
  if (!reason) {
    showToast("Please choose a reason for your report.");
    return;
  }
  const submitBtn = document.getElementById("btn-submit-report");
  if (submitBtn) submitBtn.disabled = true;

  try {
    const data = await apiFetch("/reports", {
      method: "POST",
      body: JSON.stringify({
        target_type: targetType,
        target_id: Number(targetId),
        reason,
        notes
      })
    });
    closeModal("modal-report-content");
    showToast(data && data.already_reported
      ? "🚩 " + (data.message || "You've already reported this.")
      : "🚩 Report submitted. Our moderation team reviews every report and prioritizes safety concerns.");
  } catch (err) {
    showToast("❌ " + err.message);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function loadModerationQueue() {
  const container = document.getElementById("moderation-queue-list");
  if (!container) return;
  container.innerHTML = `<p class="text-stone-500 font-bold text-center py-12">Loading moderation reports...</p>`;
  try {
    const data = await apiFetch("/admin/reports");
    const reports = data.reports || [];
    if (reports.length === 0) {
      container.innerHTML = `
        <div class="bg-white p-12 rounded-3xl border border-stone-200 text-center space-y-2">
          <div class="text-4xl">🎉</div>
          <h3 class="text-2xl font-black text-stone-800">All clear!</h3>
          <p class="text-stone-500 font-medium">There are no pending content reports in the moderation queue.</p>
        </div>
      `;
      return;
    }

    const typeLabels = {
      POST: "Post",
      KUDOS: "Kudos",
      COMMENT: "Comment",
      CHAT: "Chat message",
      VOLUNTEER: "Volunteer listing",
      VOLUNTEER_REQUEST: "Volunteer request",
      DM: "Direct message"
    };

    container.innerHTML = reports.map(rep => {
      const isPending = rep.status === "PENDING";
      const isUrgent = Boolean(rep.is_urgent) && isPending;
      const typeLabel = typeLabels[rep.target_type] || rep.target_type;
      const removeLabel = rep.target_type === "VOLUNTEER"
        ? "🗑️ Remove Listing"
        : (rep.target_type === "VOLUNTEER_REQUEST"
            ? "🗑️ Delete Request"
            : (rep.target_type === "DM" ? "🗑️ Delete Message" : "🗑️ Delete Content"));
      const statusBadge = isPending
        ? `<span class="px-3 py-1 bg-amber-100 text-amber-900 font-black text-xs rounded-full uppercase">⏳ Pending Review</span>`
        : `<span class="px-3 py-1 bg-stone-200 text-stone-700 font-bold text-xs rounded-full uppercase">✓ ${rep.status}</span>`;

      return `
        <div class="bg-white p-6 rounded-3xl border-2 ${isUrgent ? "border-red-400 shadow-md" : (isPending ? "border-amber-300 shadow-md" : "border-stone-200 opacity-75")} flex flex-col md:flex-row justify-between gap-6">
          <div class="space-y-2 flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              ${isUrgent ? `<span class="px-3 py-1 bg-red-600 text-white font-black text-xs rounded-full uppercase">🚨 Safety concern</span>` : ""}
              ${statusBadge}
              <span class="px-3 py-1 bg-indigo-50 text-indigo-800 font-bold text-xs rounded-full border border-indigo-200">${escapeHtml(typeLabel)} #${rep.target_id}</span>
              <span class="text-xs text-stone-400 font-bold">Reported by @${escapeHtml(rep.reporter_name || "member")} • ${escapeHtml(rep.created_at)}</span>
            </div>
            <div class="text-lg font-black text-stone-900 break-words">${escapeHtml(rep.reason)}</div>
            ${rep.notes ? `<p class="text-sm text-stone-600 italic bg-stone-50 p-3 rounded-xl border border-stone-200 break-words">"${escapeHtml(rep.notes)}"</p>` : ""}
            <div class="bg-stone-100 p-4 rounded-2xl border border-stone-200 text-sm font-medium text-stone-800 break-words">
              <div class="text-xs font-extrabold uppercase text-stone-400 mb-1">Reported Content Snippet ${rep.target_author_name ? `(Author: @${escapeHtml(rep.target_author_name)})` : ""}:</div>
              <div class="whitespace-pre-line break-words">${escapeHtml(rep.content_snippet)}</div>
            </div>
          </div>
          ${isPending ? `
            <div class="flex flex-col gap-2 shrink-0 justify-center">
              <button onclick="resolveReport(${rep.id}, 'DISMISS')" class="px-5 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs rounded-xl transition touch-target">✅ Dismiss Report</button>
              <button onclick="resolveReport(${rep.id}, 'DELETE_CONTENT')" class="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl transition touch-target">${removeLabel}</button>
              <button onclick="resolveReport(${rep.id}, 'BAN_AUTHOR')" class="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white font-black text-xs rounded-xl transition touch-target">🚫 Delete & Ban Author</button>
            </div>
          ` : ""}
        </div>
      `;
    }).join("");
  } catch (err) {
    container.innerHTML = `<p class="text-red-600 font-bold text-center py-8">❌ ${err.message}</p>`;
  }
}

async function resolveReport(reportId, action) {
  try {
    await apiFetch(`/admin/reports/${reportId}/resolve`, {
      method: "POST",
      body: JSON.stringify({ action })
    });
    showToast(`🛡️ Report #${reportId} resolved (${action}).`);
    await loadModerationQueue();
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

window.deleteFeedItem = deleteFeedItem;
window.deleteComment = deleteComment;
window.deleteGroupChatMessage = deleteGroupChatMessage;
window.toggleUserBan = toggleUserBan;
window.kickGroupMember = kickGroupMember;
window.openReportModal = openReportModal;
window.submitContentReport = submitContentReport;
window.loadModerationQueue = loadModerationQueue;
window.resolveReport = resolveReport;

/* ================= REAL-TIME IN-APP NOTIFICATIONS ================= */

function startNotificationsPolling() {
  stopNotificationsPolling();
  notificationsPollTimer = setInterval(() => {
    if (currentUser) {
      loadNotifications(true);
    }
  }, 15000);
}

function stopNotificationsPolling() {
  if (notificationsPollTimer) {
    clearInterval(notificationsPollTimer);
    notificationsPollTimer = null;
  }
}

function toggleNotificationsDropdown(e) {
  if (e && e.stopPropagation) e.stopPropagation();
  const groupEl = document.getElementById("nav-notifications-container");
  const menu = document.getElementById("notifications-dropdown-menu");
  if (groupEl && menu) {
    const willOpen = !groupEl.classList.contains("nav-dropdown-open") || menu.classList.contains("hidden");
    document.querySelectorAll(".nav-dropdown-group").forEach(other => {
      if (other !== groupEl) _setHeaderDropdownOpen(other, false);
    });
    _setHeaderDropdownOpen(groupEl, willOpen);
  } else if (menu) {
    menu.classList.toggle("hidden");
  }
}

async function loadNotifications(showToastForNew = false) {
  if (!currentUser) return;
  try {
    const data = await apiFetch("/notifications");
    const list = data.notifications || [];
    const unread = data.unread_count || 0;

    const badge = document.getElementById("notifications-unread-badge");
    if (badge) {
      if (unread > 0) {
        badge.textContent = unread > 99 ? "99+" : String(unread);
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    }
    if (typeof data.dm_unread_count === "number") {
      updateMessagesUnreadBadge(data.dm_unread_count);
    }

    if (list.length > 0) {
      const newestId = list[0].id;
      if (showToastForNew && lastSeenNotifId > 0 && newestId > lastSeenNotifId && list[0].is_read === 0) {
        showToast(list[0].message);
      }
      if (newestId > lastSeenNotifId) {
        lastSeenNotifId = newestId;
      }
    }

    const container = document.getElementById("notifications-list");
    if (!container) return;
    if (list.length === 0) {
      container.innerHTML = `<p class="px-4 py-6 text-center text-stone-400 text-sm font-medium">No notifications yet</p>`;
      return;
    }

    container.innerHTML = list.map(n => `
      <div onclick="handleNotificationClick(${n.id}, '${escapeHtml(n.link_hash || '')}')" class="px-4 py-3 hover:bg-amber-50/70 transition cursor-pointer flex items-start space-x-3 ${n.is_read === 0 ? "bg-amber-50/40 font-bold" : "opacity-80"}">
        <div class="flex-1 min-w-0">
          <p class="text-xs sm:text-sm text-stone-800 leading-snug break-words">${escapeHtml(n.message)}</p>
          <span class="text-[11px] text-stone-400 font-medium block mt-1">${escapeHtml(n.created_at)}</span>
        </div>
        ${n.is_read === 0 ? `<span class="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0 mt-1.5"></span>` : ""}
      </div>
    `).join("");
  } catch (err) {
    // Silent fail on background poll
  }
}

async function markAllNotificationsRead() {
  try {
    await apiFetch("/notifications/read", {
      method: "POST",
      body: JSON.stringify({})
    });
    await loadNotifications(false);
  } catch (err) {
    showToast("❌ " + err.message);
  }
}

async function handleNotificationClick(notifId, linkHash) {
  try {
    await apiFetch("/notifications/read", {
      method: "POST",
      body: JSON.stringify({ id: notifId })
    });
    await loadNotifications(false);
  } catch (e) {}
  const menu = document.getElementById("notifications-dropdown-menu");
  if (menu) menu.classList.add("hidden");
  if (linkHash) {
    window.location.hash = linkHash.startsWith("#") ? linkHash : linkHash.replace(/^\/#/, "#");
  }
}

window.loadNotifications = loadNotifications;
window.markAllNotificationsRead = markAllNotificationsRead;
window.handleNotificationClick = handleNotificationClick;
window.toggleNotificationsDropdown = toggleNotificationsDropdown;
window.startNotificationsPolling = startNotificationsPolling;
window.stopNotificationsPolling = stopNotificationsPolling;

/* ================= CONVERSATIONAL CHAT SEARCH ================= */

function getDefaultChatWelcomeHtml() {
  return `
    <div class="flex items-start gap-2.5">
      <div class="w-7 h-7 rounded-full bg-teal-700 text-white flex items-center justify-center shrink-0">${gdIcon("message", "w-3.5 h-3.5")}</div>
      <div class="bg-white border border-stone-200 rounded-xl rounded-tl-sm px-3.5 py-2.5 text-sm text-stone-700 flex-1 w-full">
        <p class="font-semibold text-stone-900">Ask anything about GoodDeeds.space</p>
        <p class="text-xs text-stone-600 mt-0.5">Search Posts, Events, Resources, Kudos, Spaces, or contacts in plain language — and ask follow-up questions anytime.</p>
      </div>
    </div>
  `;
}

function switchSearchMode(context, mode) {
  const ctx = context === "landing" ? "landing" : "feed";
  const nextMode = mode === "chat" ? "chat" : "filters";

  if (ctx === "landing") {
    landingSearchMode = nextMode;
  } else {
    feedSearchMode = nextMode;
  }

  const classicPane = document.getElementById(`${ctx}-classic-controls-pane`);
  const chatPane = document.getElementById(`${ctx}-chat-search-pane`);
  const btnFilters = document.getElementById(`btn-${ctx}-mode-filters`);
  const btnChat = document.getElementById(`btn-${ctx}-mode-chat`);
  const helperLabel = document.getElementById(`${ctx}-mode-helper-label`);
  const resetBtn = document.getElementById(`btn-${ctx}-chat-reset`);

  const activeTabClass = "chat-mode-btn px-2.5 py-1 rounded-md font-semibold text-xs bg-white text-stone-900 shadow-2xs transition";
  const activeChatTabClass = "chat-mode-btn px-2.5 py-1 rounded-md font-semibold text-xs bg-teal-700 text-white transition inline-flex items-center gap-1";
  const inactiveTabClass = "chat-mode-btn px-2.5 py-1 rounded-md font-medium text-xs text-stone-600 hover:text-stone-900 transition inline-flex items-center gap-1";

  if (nextMode === "chat") {
    if (classicPane) classicPane.classList.add("hidden");
    if (chatPane) chatPane.classList.remove("hidden");
    if (btnFilters) {
      btnFilters.className = inactiveTabClass;
      btnFilters.setAttribute("aria-selected", "false");
    }
    if (btnChat) {
      btnChat.className = activeChatTabClass;
      btnChat.setAttribute("aria-selected", "true");
    }
    if (helperLabel) {
      helperLabel.classList.add("hidden");
      helperLabel.classList.remove("sm:inline");
    }
    if (resetBtn) {
      resetBtn.classList.remove("hidden");
      resetBtn.textContent = "Reset Chat";
    }
    const chatInput = document.getElementById(`${ctx}-chat-input`);
    if (chatInput) {
      setTimeout(() => {
        try { chatInput.focus(); } catch (_) {}
      }, 20);
    }
  } else {
    if (chatPane) chatPane.classList.add("hidden");
    if (classicPane) classicPane.classList.remove("hidden");
    if (btnFilters) {
      btnFilters.className = activeTabClass;
      btnFilters.setAttribute("aria-selected", "true");
    }
    if (btnChat) {
      btnChat.className = inactiveTabClass;
      btnChat.setAttribute("aria-selected", "false");
    }
    if (helperLabel) {
      helperLabel.classList.add("hidden", "sm:inline");
    }
    if (resetBtn) {
      resetBtn.classList.remove("hidden");
      resetBtn.textContent = "Reset Search";
    }

    if (chatFilterActive[ctx]) {
      clearChatFeedFilter(ctx);
    }
  }
}
window.switchSearchMode = switchSearchMode;

function scrollToFeedCard(itemId) {
  const card = document.getElementById(`feed-card-${Number(itemId)}`);
  if (!card) return;
  try {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("ring-4", "ring-indigo-400/60");
    setTimeout(() => {
      card.classList.remove("ring-4", "ring-indigo-400/60");
    }, 1800);
  } catch (_) {}
}
window.scrollToFeedCard = scrollToFeedCard;

function clearChatFeedFilter(context) {
  const ctx = context === "landing" ? "landing" : "feed";
  chatFilterActive[ctx] = false;
  const toolbarEl = document.getElementById(ctx === "landing" ? "landing-search-results-toolbar" : "feed-search-results-toolbar");
  if (toolbarEl) {
    toolbarEl.classList.add("hidden");
    toolbarEl.innerHTML = "";
  }
  if (ctx === "landing") {
    loadLandingPreview();
  } else {
    loadFeed();
  }
}
window.clearChatFeedFilter = clearChatFeedFilter;

function clearChatSearch(context) {
  const ctx = context === "landing" ? "landing" : "feed";
  if (ctx === "landing") {
    landingChatHistory = [];
  } else {
    feedChatHistory = [];
  }
  const messagesEl = document.getElementById(`${ctx}-chat-messages`);
  if (messagesEl) {
    messagesEl.innerHTML = getDefaultChatWelcomeHtml();
  }
  const inputEl = document.getElementById(`${ctx}-chat-input`);
  if (inputEl) {
    inputEl.value = "";
  }
  if (chatFilterActive[ctx]) {
    clearChatFeedFilter(ctx);
  } else if (ctx === "landing") {
    clearLandingSearchInput();
  } else {
    clearFeedSearchInput();
  }
}
window.clearChatSearch = clearChatSearch;

function applyChatMatchesToFeed(context, queryText, matchedItems, matchedSpaces) {
  const ctx = context === "landing" ? "landing" : "feed";
  const isLanding = ctx === "landing";
  const container = document.getElementById(isLanding ? "landing-public-feed-preview" : "feed-items-container");
  const loadMoreContainer = document.getElementById(isLanding ? "landing-load-more-container" : "feed-load-more-container");
  const toolbarEl = document.getElementById(isLanding ? "landing-search-results-toolbar" : "feed-search-results-toolbar");
  if (!container) return;

  const items = Array.isArray(matchedItems) ? matchedItems : [];
  const spaces = Array.isArray(matchedSpaces) ? matchedSpaces : [];

  if (items.length === 0 && spaces.length > 0) {
    if (chatFilterActive[ctx]) {
      clearChatFeedFilter(ctx);
    }
    return;
  }

  chatFilterActive[ctx] = true;
  if (loadMoreContainer) loadMoreContainer.innerHTML = "";

  if (toolbarEl) {
    toolbarEl.classList.remove("hidden");
    toolbarEl.innerHTML = `
      <div class="bg-[#f4f1ea] border border-stone-200 rounded-xl px-4 py-2.5 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-stone-700">
          <span class="inline-flex items-center gap-1.5 font-semibold text-stone-900">
            ${gdIcon("message", "w-3.5 h-3.5 text-teal-700")}
            <span>Chat search: ${items.length} matching ${items.length === 1 ? "item" : "items"}</span>
          </span>
          <span class="px-2.5 py-0.5 rounded-full bg-white border border-stone-300 text-stone-800 font-medium text-xs">“${escapeHtml(queryText)}”</span>
        </div>
        <button type="button" onclick="clearChatFeedFilter('${ctx}')" class="chat-chip-btn px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-stone-100 text-teal-800 border border-stone-300 transition">
          Show all posts &amp; kudos
        </button>
      </div>
    `;
  }

  if (items.length === 0) {
    container.className = "";
    container.innerHTML = renderEditorialEmptyState(
      "No direct post or kudos matches",
      "Try rephrasing your question above, or restore the full community board.",
      `<button type="button" onclick="clearChatFeedFilter('${ctx}')" class="chat-submit-btn px-5 py-2.5 bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm rounded-full transition">Show all posts &amp; kudos</button>`
    );
    return;
  }

  if (!isLanding) {
    container.className = "gd-bulletin-stream";
  }
  const searchContext = { isCompactSearch: false, query: queryText };
  container.innerHTML = items.map(item => {
    try {
      return renderFeedCard(item, false, searchContext);
    } catch (err) {
      console.error("Failed to render chat-matched card:", err, item);
      return "";
    }
  }).join("");
}
window.applyChatMatchesToFeed = applyChatMatchesToFeed;

function renderChatMatchMiniCard(item) {
  if (!item) return "";
  const isKudos = item.item_type === "KUDOS";
  const itemHref = isKudos ? `/#/kudos/${item.id}` : `/#/post/${item.id}`;
  const subtypes = !isKudos ? getItemSubtypes(item) : [];
  let typeBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f0f8f6] text-teal-900 border border-teal-200/70">${gdIcon("pen", "w-3 h-3 text-teal-700")}Post</span>`;
  if (isKudos) {
    typeBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#fdf8ef] text-amber-950 border border-amber-200/80">${gdIcon("star", "w-3 h-3 text-amber-700")}Kudos</span>`;
  } else if (subtypes.includes("EVENT")) {
    typeBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#fdf8ef] text-amber-950 border border-amber-200/80">${gdIcon("calendar", "w-3 h-3 text-amber-700")}Event</span>`;
  }

  const heading = isKudos
    ? `${escapeHtml(item.recipient_name || "Community Member")} ← ${escapeHtml(item.author_name || "Anonymous")}`
    : escapeHtml(item.title || "Community Post");

  const spacePills = (item.groups || []).slice(0, 2).map(g =>
    `<a href="/#/group/${g.id}" class="text-[11px] font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 px-2 py-0.5 rounded-full transition">${escapeHtml(formatSpaceLinkLabel(g.name))}</a>`
  ).join("");

  let urls = [];
  if (item.resource_url) {
    try {
      if (String(item.resource_url).startsWith("[")) urls = JSON.parse(item.resource_url);
      else urls = String(item.resource_url).split("\n").filter(Boolean);
    } catch (_) {
      urls = [item.resource_url];
    }
  }
  const attachmentButtons = urls.slice(0, 2).map((u, idx) => {
    const cacheKey = `attachment_${item.id}_${idx}`;
    window._attachmentCache[cacheKey] = u;
    return `<button type="button" onclick="window.openAttachment(window._attachmentCache['${cacheKey}'], 'attachment_${item.id}_${idx}')" class="chat-chip-btn px-2 py-0.5 rounded-md bg-white hover:bg-stone-100 text-stone-800 border border-stone-200 text-[11px] font-medium transition">${formatAttachmentLabel(u, idx, urls.length)}</button>`;
  }).join("");

  const rawContent = String(item.content || "")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, "$1")
    .replace(/[*_`>#~]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const contentSnippet = rawContent.length > 120 ? `${rawContent.slice(0, 117).trim()}...` : rawContent;
  const snippetHtml = contentSnippet
    ? `<p class="text-xs text-stone-600 line-clamp-1">${escapeHtml(contentSnippet)}</p>`
    : "";

  return `
    <div class="bg-[#faf8f4] hover:bg-stone-100/80 border border-stone-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 transition">
      <div class="min-w-0 flex-1 space-y-0.5">
        <div class="flex flex-wrap items-center gap-1.5">
          ${typeBadge}
          <a href="${itemHref}" class="font-semibold text-xs sm:text-sm text-stone-900 hover:text-teal-800 hover:underline truncate">${heading}</a>
          ${spacePills}
        </div>
        ${snippetHtml}
        <div class="flex flex-wrap items-center gap-2 text-[11px] text-stone-500 font-medium">
          ${!isKudos && item.event_date ? `<span class="text-amber-900 font-semibold inline-flex items-center gap-1">${gdIcon("calendar", "w-3 h-3 text-amber-700")}${escapeHtml(item.event_date)}${item.event_time ? ` · ${escapeHtml(item.event_time)}` : ""}</span>` : ""}
          ${!isKudos && item.contact_info ? `<span class="inline-flex items-center gap-1">${gdIcon("contact", "w-3 h-3 text-stone-400")}${escapeHtml(item.contact_info)}</span>` : ""}
          ${attachmentButtons}
        </div>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="scrollToFeedCard(${Number(item.id)})" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-white hover:bg-stone-100 text-stone-700 border border-stone-200 text-xs font-semibold transition" title="Scroll to card below">Jump ↓</button>
        <a href="${itemHref}" class="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition">Open →</a>
      </div>
    </div>
  `;
}

function askChatPromptChip(context, promptText) {
  const ctx = context === "landing" ? "landing" : "feed";
  const text = String(promptText || "").trim();
  if (!text) return;
  switchSearchMode(ctx, "chat");
  const inputEl = document.getElementById(`${ctx}-chat-input`);
  if (inputEl) inputEl.value = text;
  submitChatSearch(null, ctx, text);
}
window.askChatPromptChip = askChatPromptChip;

async function submitChatSearch(event, context, presetMessage = null) {
  if (event && typeof event.preventDefault === "function") {
    event.preventDefault();
  }
  const ctx = context === "landing" ? "landing" : "feed";
  if (isChatSubmitting[ctx]) return;

  const inputEl = document.getElementById(`${ctx}-chat-input`);
  const submitBtn = document.getElementById(`btn-${ctx}-chat-submit`);
  const messagesEl = document.getElementById(`${ctx}-chat-messages`);
  const rawMessage = presetMessage !== null ? String(presetMessage).trim() : (inputEl ? inputEl.value.trim() : "");

  if (!rawMessage) {
    if (inputEl) inputEl.focus();
    return;
  }
  if (!messagesEl) return;

  if (inputEl) inputEl.value = "";
  isChatSubmitting[ctx] = true;
  if (submitBtn) submitBtn.disabled = true;

  // Append user bubble
  const userBubbleId = `chat-user-${ctx}-${Date.now()}`;
  const userBubbleHtml = `
    <div id="${userBubbleId}" class="flex justify-end">
      <div class="bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-3.5 py-2 text-sm font-semibold shadow-xs max-w-xl break-words">
        ${escapeHtml(rawMessage)}
      </div>
    </div>
  `;
  messagesEl.insertAdjacentHTML("beforeend", userBubbleHtml);

  // Append temporary thinking bubble
  const pendingId = `chat-pending-${ctx}-${Date.now()}`;
  messagesEl.insertAdjacentHTML("beforeend", `
    <div id="${pendingId}" class="flex items-start gap-2.5">
      <div class="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0 shadow-xs">💬</div>
      <div class="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs font-bold text-slate-500 shadow-2xs">
        Searching community Posts, Events, Resources, Kudos &amp; Spaces...
      </div>
    </div>
  `);
  messagesEl.scrollTop = messagesEl.scrollHeight;

  const historyArr = ctx === "landing" ? landingChatHistory : feedChatHistory;
  const scopeVal = "all";

  try {
    const res = await apiFetch("/chat_search", {
      method: "POST",
      body: {
        message: rawMessage,
        history: historyArr.slice(-6),
        scope: scopeVal
      }
    });

    const pendingEl = document.getElementById(pendingId);
    if (pendingEl) pendingEl.remove();

    const matchedItems = Array.isArray(res.matched_items) ? res.matched_items : [];
    const matchedSpaces = Array.isArray(res.matched_spaces) ? res.matched_spaces : [];
    const followups = Array.isArray(res.suggested_followups) ? res.suggested_followups : [];
    const engineBadge = res.engine === "gemini_rag"
      ? `<span class="text-[10px] font-extrabold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-full">✨ Grounded AI Answer</span>`
      : `<span class="text-[10px] font-extrabold uppercase tracking-wider text-teal-800 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">🧭 Smart Community Search</span>`;

    const miniCardsHtml = matchedItems.length > 0
      ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-100">${matchedItems.slice(0, 4).map(renderChatMatchMiniCard).join("")}</div>`
      : "";

    const spacesHtml = matchedSpaces.length > 0
      ? `
        <div class="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider mr-1">Related Spaces:</span>
          ${matchedSpaces.map(sp => `<a href="/#/group/${sp.id}" class="px-2.5 py-1 rounded-full text-xs font-extrabold bg-stone-100 hover:bg-teal-50 text-stone-800 hover:text-teal-900 border border-stone-200 transition">👥 ${escapeHtml(sp.name)}</a>`).join("")}
        </div>
      `
      : "";

    const followupsHtml = followups.length > 0
      ? `
        <div class="pt-2 flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] font-bold text-slate-400">Follow up:</span>
          ${followups.map(q => `<button type="button" data-prompt="${escapeHtml(q)}" onclick="askChatPromptChip('${ctx}', this.dataset.prompt)" class="chat-chip-btn px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-800 border border-slate-200 transition">${escapeHtml(q)}</button>`).join("")}
        </div>
      `
      : "";

    const rawAnswerText = String(res.answer || "Here is what I found in the community.");
    const displayAnswerText = (res.engine !== "gemini_rag" && matchedItems.length > 0)
      ? rawAnswerText.split("\n")[0]
      : rawAnswerText;

    const assistantHtml = `
      <div class="flex items-start gap-2.5">
        <div class="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-black shrink-0 shadow-xs">💬</div>
        <div class="bg-white border border-slate-200/90 rounded-2xl rounded-tl-sm px-4 py-3 text-sm text-slate-800 shadow-2xs flex-1 w-full space-y-2">
          <div class="flex items-center justify-between gap-2">
            ${engineBadge}
            ${matchedItems.length > 0 ? `<span class="text-[11px] font-bold text-slate-400">Updated feed below (${matchedItems.length})</span>` : ""}
          </div>
          <div class="post-rich-content text-sm leading-relaxed text-slate-800">
            ${renderFormattedPostContent(escapeHtml(displayAnswerText))}
          </div>
          ${miniCardsHtml}
          ${spacesHtml}
          ${followupsHtml}
        </div>
      </div>
    `;
    messagesEl.insertAdjacentHTML("beforeend", assistantHtml);
    const userBubbleEl = document.getElementById(userBubbleId);
    if (userBubbleEl) {
      messagesEl.scrollTop = Math.max(0, userBubbleEl.offsetTop - messagesEl.offsetTop - 8);
    } else {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    historyArr.push({ role: "user", content: rawMessage });
    historyArr.push({ role: "assistant", content: String(res.answer || "") });
    if (historyArr.length > 12) {
      historyArr.splice(0, historyArr.length - 12);
    }

    applyChatMatchesToFeed(ctx, rawMessage, matchedItems, matchedSpaces);
  } catch (err) {
    const pendingEl = document.getElementById(pendingId);
    if (pendingEl) pendingEl.remove();
    messagesEl.insertAdjacentHTML("beforeend", `
      <div class="flex items-start gap-2.5">
        <div class="w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center text-xs font-black shrink-0">!</div>
        <div class="bg-red-50 border border-red-200 rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs font-bold text-red-800">
          Sorry, search encountered an error: ${escapeHtml(err.message || "Please try again.")}
        </div>
      </div>
    `);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  } finally {
    isChatSubmitting[ctx] = false;
    if (submitBtn) submitBtn.disabled = false;
  }
}
window.submitChatSearch = submitChatSearch;

/* ================= SAFE URL HELPER & COMMUNITY VOLUNTEER DIRECTORY ================= */

function sanitizeSafeHttpUrl(rawUrl, fallback = "") {
  const s = String(rawUrl || "").trim();
  if (!s) return fallback;
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) {
    return s;
  }
  if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(s)) {
    return s;
  }
  return fallback;
}
window.sanitizeSafeHttpUrl = sanitizeSafeHttpUrl;

function handleAvatarFileUpload(inputEl, targetInputId) {
  const file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  const allowedMimes = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
  if (!allowedMimes.has(file.type)) {
    showToast("❌ Please choose a PNG, JPEG, WebP, or GIF image.");
    inputEl.value = "";
    return;
  }
  if (file.size > 3 * 1024 * 1024) {
    showToast("❌ Photo must be under 3 MB.");
    inputEl.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const size = 160;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      const minSide = Math.min(img.width, img.height);
      const sx = Math.floor((img.width - minSide) / 2);
      const sy = Math.floor((img.height - minSide) / 2);
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      const dataUri = canvas.toDataURL("image/jpeg", 0.84);
      const targetEl = document.getElementById(targetInputId);
      if (targetEl) targetEl.value = dataUri;
      showToast("📷 Photo ready! Save to apply your self-hosted avatar.");
    };
    img.onerror = () => showToast("❌ Could not read image file.");
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}
window.handleAvatarFileUpload = handleAvatarFileUpload;

async function populateVolunteerSpaceDropdown() {
  const sel = document.getElementById("volunteer-space-select");
  if (!sel) return;
  const prevVal = sel.value || "";
  try {
    const res = await apiFetch("/groups");
    const groups = (res && Array.isArray(res.groups)) ? res.groups : [];
    sel.innerHTML = `<option value="">All Community Spaces</option>` + groups.map(g =>
      `<option value="${Number(g.id)}">${escapeHtml(g.name)}</option>`
    ).join("");
    if (prevVal) sel.value = prevVal;
  } catch (_) {}
}

function renderVolunteerCategoryPills() {
  const box = document.getElementById("volunteer-category-pills");
  if (!box) return;
  const cats = ["All", ...(volunteerCategoriesCache || [])];
  box.innerHTML = cats.map(cat => {
    const isSelected = cat.toLowerCase() === String(volunteerActiveCategory || "All").toLowerCase();
    const cls = isSelected
      ? "volunteer-cat-pill px-3 py-1 rounded-full text-xs font-extrabold bg-teal-700 text-white shadow-xs transition"
      : "volunteer-cat-pill px-3 py-1 rounded-full text-xs font-bold bg-stone-100 hover:bg-teal-50 text-stone-700 hover:text-teal-900 border border-stone-200/80 transition";
    return `<button type="button" data-vcat="${escapeHtml(cat)}" onclick="setVolunteerCategoryFilter(this.dataset.vcat)" class="${cls}">${escapeHtml(cat)}</button>`;
  }).join("");
}

function setVolunteerCategoryFilter(cat) {
  volunteerActiveCategory = cat || "All";
  renderVolunteerCategoryPills();
  loadVolunteersDirectory();
}
window.setVolunteerCategoryFilter = setVolunteerCategoryFilter;

function setVolunteerModeFilter(mode) {
  volunteerActiveMode = mode || "all";
  document.querySelectorAll(".volunteer-mode-pill").forEach(btn => {
    const active = btn.getAttribute("data-vmode") === volunteerActiveMode;
    btn.className = active
      ? "volunteer-mode-pill flex-1 px-2.5 py-1.5 rounded-lg text-xs font-extrabold bg-white text-teal-900 shadow-xs transition"
      : "volunteer-mode-pill flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-stone-600 hover:text-stone-900 transition";
  });
  loadVolunteersDirectory();
}
window.setVolunteerModeFilter = setVolunteerModeFilter;

function scheduleVolunteersSearch() {
  if (volunteerSearchDebounceTimer) clearTimeout(volunteerSearchDebounceTimer);
  volunteerSearchDebounceTimer = setTimeout(() => {
    loadVolunteersDirectory();
  }, 220);
}
window.scheduleVolunteersSearch = scheduleVolunteersSearch;

async function loadVolunteersDirectory() {
  const grid = document.getElementById("volunteers-grid");
  const countBadge = document.getElementById("volunteers-count-badge");
  const ctaLabel = document.getElementById("btn-open-volunteer-profile-label");
  const connPanel = document.getElementById("volunteer-connections-panel");
  if (!grid) return;

  // Member-only privacy gate: require login before fetching volunteer listings
  if (!currentUser) {
    if (connPanel) connPanel.classList.add("hidden");
    if (countBadge) countBadge.textContent = "🔒 Members-Only Volunteer Directory";
    if (ctaLabel) ctaLabel.textContent = "Sign In to Volunteer";
    renderVolunteerCategoryPills();
    grid.innerHTML = `
      <div id="volunteers-login-gate" class="col-span-full gd-surface-card p-8 sm:p-10 text-center space-y-4">
        <div class="text-4xl" aria-hidden="true">🔒</div>
        <div class="space-y-1.5">
          <h2 class="text-2xl font-black text-stone-900">Sign in to browse Community Volunteers</h2>
          <p class="text-sm sm:text-base text-stone-600 font-medium max-w-lg mx-auto leading-relaxed">
            To protect community member privacy and keep volunteer connections respectful and safe, the Volunteer Directory is visible to signed-in members only.
          </p>
        </div>
        <div class="flex flex-wrap justify-center gap-3 pt-1">
          <button type="button" onclick="pendingAfterAuthRoute='/volunteers'; openModal('modal-login');" class="px-6 py-3 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-black text-sm shadow-sm transition touch-target">Log In to Browse Volunteers</button>
          <a href="/signup" onclick="pendingAfterAuthRoute='/volunteers'; openSignupPage(); return false;" class="px-6 py-3 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 font-extrabold text-sm transition touch-target inline-flex items-center justify-center">Create Account</a>
        </div>
      </div>
    `;
    return;
  }

  populateVolunteerSpaceDropdown();

  const qVal = (document.getElementById("volunteer-search-input")?.value || "").trim();
  const spaceVal = (document.getElementById("volunteer-space-select")?.value || "").trim();
  const params = new URLSearchParams();
  if (qVal) params.set("q", qVal);
  if (volunteerActiveCategory && volunteerActiveCategory !== "All") params.set("category", volunteerActiveCategory);
  if (volunteerActiveMode && volunteerActiveMode !== "all") params.set("mode", volunteerActiveMode);
  if (spaceVal) params.set("space_id", spaceVal);

  try {
    const qs = params.toString();
    const res = await apiFetch(`/volunteers${qs ? `?${qs}` : ""}`);
    const list = (res && Array.isArray(res.volunteers)) ? res.volunteers : [];
    if (res && Array.isArray(res.categories) && res.categories.length > 0) {
      volunteerCategoriesCache = res.categories;
    }
    volunteerDirectoryCache = list;
    myVolunteerProfileCache = res ? (res.my_profile || null) : null;

    renderVolunteerCategoryPills();

    if (ctaLabel) {
      ctaLabel.textContent = (myVolunteerProfileCache && Number(myVolunteerProfileCache.is_active) === 1)
        ? "Edit My Volunteer Listing"
        : "List Yourself as a Volunteer";
    }
    if (countBadge) {
      countBadge.textContent = list.length > 0
        ? `${list.length} ${list.length === 1 ? "Volunteer" : "Volunteers"} Ready to Help`
        : "Be the first volunteer to offer help";
    }

    renderVolunteersGrid(list);
  } catch (err) {
    grid.innerHTML = `<div class="col-span-full text-center py-10 text-red-600 font-bold">Could not load volunteers: ${escapeHtml(err.message || "Please try again.")}</div>`;
  }
}
window.loadVolunteersDirectory = loadVolunteersDirectory;

function renderVolunteersGrid(list) {
  const grid = document.getElementById("volunteers-grid");
  if (!grid) return;
  if (!list || list.length === 0) {
    const searchVal = (document.getElementById("volunteer-search-input") && document.getElementById("volunteer-search-input").value.trim()) || "";
    const spaceVal = (document.getElementById("volunteer-space-select") && document.getElementById("volunteer-space-select").value) || "";
    const hasActiveFilter = Boolean(searchVal || spaceVal || (volunteerActiveCategory && volunteerActiveCategory !== "All") || (volunteerActiveMode && volunteerActiveMode !== "all"));
    grid.innerHTML = hasActiveFilter ? renderEditorialEmptyState(
      "No matching volunteers yet",
      "Try clearing a filter or be the first to offer help in this area.",
      `<button type="button" onclick="resetVolunteerFilters()" class="px-4 py-2 rounded-full bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 font-semibold text-sm transition">Reset filters</button>
       <button type="button" onclick="openVolunteerProfileModal()" class="px-5 py-2 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm transition">List yourself as a volunteer</button>`
    ) : renderEditorialEmptyState(
      "No volunteers listed yet",
      "Be the first community member to list ways you can lend a hand — tutoring, tech help, errands, or mentoring.",
      `<button type="button" onclick="openVolunteerProfileModal()" class="px-5 py-2 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm transition">List yourself as a volunteer</button>`
    );
    return;
  }

  grid.innerHTML = list.map(v => {
    const safeAvatar = escapeHtml(sanitizeSafeHttpUrl(v.avatar_url, "/assets/avatars/avatar-1.svg"));
    const isSelf = Boolean(currentUser && currentUser.id === v.user_id);
    const catsHtml = (v.help_categories || []).map(c =>
      `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[#f0f8f6] text-teal-900 border border-teal-200/70">${escapeHtml(c)}</span>`
    ).join("");
    const spacePills = (v.spaces || []).slice(0, 2).map(sp =>
      `<a href="/#/group/${Number(sp.id)}" class="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-stone-100 hover:bg-stone-200 text-stone-700 transition truncate max-w-[160px]">${escapeHtml(formatSpaceLinkLabel(sp.name))}</a>`
    ).join("");
    const modes = [];
    if (Number(v.remote_ok) === 1) modes.push(`<span class="inline-flex items-center gap-1">${gdIcon("laptop", "w-3 h-3 text-stone-400")}Remote</span>`);
    if (Number(v.in_person_ok) === 1) modes.push(`<span class="inline-flex items-center gap-1">${gdIcon("pin", "w-3 h-3 text-stone-400")}In-person</span>`);
    const ctaHtml = isSelf
      ? `<button type="button" onclick="openVolunteerProfileModal()" class="w-full py-2.5 px-4 rounded-full bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 font-semibold text-sm transition inline-flex items-center justify-center gap-1.5">${gdIcon("pen", "w-4 h-4 text-stone-500")}<span>Edit my listing</span></button>`
      : `<button type="button" onclick="openVolunteerConnectModal(${Number(v.user_id)})" class="w-full py-2.5 px-4 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm transition inline-flex items-center justify-center gap-1.5">${gdIcon("message", "w-4 h-4")}<span>Message ${escapeHtml(v.username)}</span></button>`;

    return `
      <article class="volunteer-card p-5 flex flex-col justify-between gap-4">
        <div class="space-y-3.5">
          <div class="flex items-start justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <a href="/#/user/${Number(v.user_id)}" class="shrink-0">
                ${renderMemberAvatar(v.avatar_url, v.username, "w-11 h-11 text-sm")}
              </a>
              <div class="min-w-0">
                <a href="/#/user/${Number(v.user_id)}" class="font-semibold text-base text-stone-900 hover:text-teal-800 transition block truncate">${escapeHtml(v.username)}</a>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-stone-500 mt-0.5">
                  ${Number(v.kudos_count) > 0 ? `<span class="text-amber-800 inline-flex items-center gap-1">${gdIcon("star", "w-3 h-3 text-amber-700")}${Number(v.kudos_count)} Kudos</span>` : `<span>Community member</span>`}
                  ${modes.length ? `<span class="text-stone-300">·</span>${modes.join('<span class="text-stone-300">·</span>')}` : ""}
                </div>
              </div>
            </div>
          </div>

          <div class="space-y-1.5">
            <h2 class="font-semibold text-base text-stone-900 leading-snug font-heading">${escapeHtml(v.headline || "Available to Help")}</h2>
            <p class="text-sm text-stone-600 leading-relaxed">${escapeHtml(v.skills_summary || "")}</p>
          </div>

          <div class="flex flex-wrap gap-1.5">${catsHtml}</div>

          <div class="space-y-1 text-xs font-medium text-stone-600 pt-1.5 border-t border-stone-100">
            ${v.availability ? `<div class="flex items-center gap-1.5">${gdIcon("clock", "w-3.5 h-3.5 text-stone-400")}<span class="truncate">${escapeHtml(v.availability)}</span></div>` : ""}
            ${v.location_area ? `<div class="flex items-center gap-1.5">${gdIcon("pin", "w-3.5 h-3.5 text-stone-400")}<span class="truncate">${escapeHtml(v.location_area)}</span></div>` : ""}
            ${v.preferred_contact_note ? `<div class="text-[11px] text-stone-500 italic pt-0.5">“${escapeHtml(v.preferred_contact_note)}”</div>` : ""}
          </div>

          ${spacePills ? `<div class="flex flex-wrap gap-1.5 pt-0.5">${spacePills}</div>` : ""}
        </div>

        <div class="pt-1 space-y-1.5">
          ${ctaHtml}
          ${isSelf ? "" : `<button type="button" onclick="openReportModal('VOLUNTEER', ${Number(v.user_id)})" class="w-full text-xs font-medium text-stone-500 hover:text-red-700 inline-flex items-center justify-center gap-1 touch-target" aria-label="Report ${escapeHtml(v.username)}'s volunteer listing">${gdIcon("flag", "w-3.5 h-3.5")}<span>Report this listing</span></button>`}
        </div>
      </article>
    `;
  }).join("");
}

function resetVolunteerFilters() {
  const input = document.getElementById("volunteer-search-input");
  if (input) input.value = "";
  const spSel = document.getElementById("volunteer-space-select");
  if (spSel) spSel.value = "";
  volunteerActiveCategory = "All";
  volunteerActiveMode = "all";
  setVolunteerModeFilter("all");
}
window.resetVolunteerFilters = resetVolunteerFilters;

async function loadMyVolunteerConnections() {
  const panel = document.getElementById("volunteer-connections-panel");
  const listEl = document.getElementById("volunteer-connections-list");
  if (!panel || !listEl || !currentUser) return;
  try {
    const res = await apiFetch("/volunteers/me");
    if (res && res.profile) {
      myVolunteerProfileCache = res.profile;
    }
    const incoming = (res && Array.isArray(res.incoming_requests)) ? res.incoming_requests : [];
    const outgoing = (res && Array.isArray(res.outgoing_requests)) ? res.outgoing_requests : [];
    if (incoming.length === 0 && outgoing.length === 0) {
      panel.classList.add("hidden");
      return;
    }
    panel.classList.remove("hidden");
    const statusPill = (st) => {
      const s = String(st || "PENDING").toUpperCase();
      if (s === "ACCEPTED") return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">Accepted</span>`;
      if (s === "COMPLETED") return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-teal-100 text-teal-900">Completed</span>`;
      if (s === "DECLINED") return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-stone-200 text-stone-700">Declined</span>`;
      return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900">Pending</span>`;
    };

    const incomingHtml = incoming.map(c => `
      <div class="p-4 rounded-2xl border border-teal-200/80 bg-teal-50/30 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-teal-900">📥 Request from <a href="/#/user/${Number(c.requester_user_id)}" class="underline">${escapeHtml(c.requester_name)}</a></div>
          ${statusPill(c.status)}
        </div>
        <div class="text-xs font-bold text-stone-700">${escapeHtml(c.help_category || "Community Support")}</div>
        <p class="text-xs text-stone-600 leading-relaxed">${escapeHtml(c.message)}</p>
        ${c.preferred_reply ? `<p class="text-[11px] font-semibold text-stone-500">Reply preference: ${escapeHtml(c.preferred_reply)}</p>` : ""}
        <div class="flex flex-wrap gap-2 pt-1">
          ${c.status === "PENDING" ? `
            <button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'accept')" class="chat-chip-btn px-3 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs transition">✓ Accept</button>
            <button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'decline')" class="chat-chip-btn px-3 py-1 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 font-bold text-xs transition">Decline</button>
          ` : ""}
          ${c.status === "ACCEPTED" ? `
            <button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'complete')" class="chat-chip-btn px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs transition">✅ Mark Completed</button>
          ` : ""}
          ${c.dm_thread_id ? `
            <a href="/#/messages/${Number(c.dm_thread_id)}" class="chat-chip-btn px-3 py-1 rounded-lg bg-white hover:bg-teal-100 text-teal-800 border border-teal-300 font-extrabold text-xs transition inline-flex items-center gap-1">💬 Open Chat</a>
          ` : ""}
          <button type="button" onclick="openReportModal('VOLUNTEER_REQUEST', ${Number(c.id)})" class="ml-auto text-xs font-bold text-stone-600 hover:text-red-700 inline-flex items-center gap-1 touch-target" aria-label="Report this request"><span aria-hidden="true">🚩</span><span>Report</span></button>
        </div>
      </div>
    `).join("");

    const outgoingHtml = outgoing.map(c => `
      <div class="p-4 rounded-2xl border border-stone-200 bg-stone-50/60 space-y-2">
        <div class="flex items-center justify-between gap-2">
          <div class="text-xs font-extrabold text-stone-800">📤 Sent to <a href="/#/user/${Number(c.volunteer_user_id)}" class="underline">${escapeHtml(c.volunteer_name)}</a></div>
          ${statusPill(c.status)}
        </div>
        <div class="text-xs font-bold text-stone-700">${escapeHtml(c.help_category || "Community Support")}</div>
        <p class="text-xs text-stone-600 leading-relaxed">${escapeHtml(c.message)}</p>
        <div class="flex flex-wrap gap-2 pt-1">
          ${c.dm_thread_id ? `
            <a href="/#/messages/${Number(c.dm_thread_id)}" class="chat-chip-btn px-3 py-1 rounded-lg bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 font-extrabold text-xs transition inline-flex items-center gap-1">💬 Open Chat</a>
          ` : ""}
          ${c.status === "ACCEPTED" ? `
            <button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'complete')" class="chat-chip-btn px-3 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs transition">🌟 Mark Completed</button>
          ` : ""}
          ${c.status === "COMPLETED" ? `
            <a href="/#/give-kudos?recipient_id=${Number(c.volunteer_user_id)}" class="chat-chip-btn px-3 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-xs transition inline-flex items-center gap-1">✨ Send Kudos</a>
          ` : ""}
        </div>
      </div>
    `).join("");

    listEl.innerHTML = incomingHtml + outgoingHtml;
  } catch (_) {}
}

async function respondVolunteerConnection(connId, action) {
  try {
    await apiFetch(`/volunteers/connections/${Number(connId)}/respond`, {
      method: "POST",
      body: { action }
    });
    showToast("✅ Volunteer connection updated!");
    loadMyVolunteerConnections();
    if (window.location.hash.startsWith("#/volunteer-details") || window.location.hash.startsWith("#/service-hours")) {
      loadMyVolunteerListingCard();
    }
  } catch (err) {
    showToast("❌ " + (err.message || "Could not update request."));
  }
}
window.respondVolunteerConnection = respondVolunteerConnection;

function openVolunteerProfileModal() {
  if (!currentUser) {
    pendingAfterAuthRoute = "/volunteer-listing";
    showToast("Please log in or sign up to list yourself as a volunteer.");
    openModal("modal-login");
    return;
  }
  const curHash = (window.location.hash || "").replace(/^#/, "").split("?")[0];
  if (curHash && curHash !== "/volunteer-listing" && curHash !== "/volunteer-profile") {
    volunteerProfileReturnRoute = curHash;
  } else if (!volunteerProfileReturnRoute) {
    volunteerProfileReturnRoute = "/volunteer-details";
  }
  navigateTo("/volunteer-listing");
}
window.openVolunteerProfileModal = openVolunteerProfileModal;

function cancelVolunteerProfileEdit() {
  navigateTo(volunteerProfileReturnRoute || "/volunteer-details");
}
window.cancelVolunteerProfileEdit = cancelVolunteerProfileEdit;

async function populateVolunteerProfilePage() {
  if (!currentUser) return;
  const backLabel = document.getElementById("btn-back-volunteer-profile-label");
  if (backLabel) {
    const ret = volunteerProfileReturnRoute || "/volunteer-details";
    if (ret.startsWith("/volunteers")) backLabel.textContent = "← Back to Community Volunteers";
    else if (ret.startsWith("/profile") || ret.startsWith("/user/")) backLabel.textContent = "← Back to Profile";
    else if (ret === "/feed") backLabel.textContent = "← Back to Feed";
    else backLabel.textContent = "← Back to My Volunteer Details";
  }

  let myJoinedSpaces = [];
  try {
    const res = await apiFetch("/volunteers/me");
    if (res && Array.isArray(res.categories) && res.categories.length > 0) {
      volunteerCategoriesCache = res.categories;
    }
    myVolunteerProfileCache = res ? (res.profile || null) : null;
    myJoinedSpaces = (res && Array.isArray(res.my_joined_spaces)) ? res.my_joined_spaces : [];
  } catch (_) {}

  const p = myVolunteerProfileCache;
  const titleEl = document.getElementById("vol-profile-modal-title");
  if (titleEl) {
    titleEl.textContent = p ? "🤝 Edit Your Volunteer Listing" : "🤝 List Yourself as a Volunteer";
  }
  const activeCb = document.getElementById("vol-input-active");
  if (activeCb) activeCb.checked = p ? (Number(p.is_active) === 1) : true;
  const headlineEl = document.getElementById("vol-input-headline");
  if (headlineEl) headlineEl.value = p ? (p.headline || "") : "";
  const summaryEl = document.getElementById("vol-input-summary");
  if (summaryEl) summaryEl.value = p ? (p.skills_summary || "") : "";
  const availEl = document.getElementById("vol-input-availability");
  if (availEl) availEl.value = p ? (p.availability || "") : "";
  const locEl = document.getElementById("vol-input-location");
  if (locEl) locEl.value = p ? (p.location_area || "") : "";
  const remoteCb = document.getElementById("vol-input-remote");
  if (remoteCb) remoteCb.checked = p ? (Number(p.remote_ok) === 1) : true;
  const inPersonCb = document.getElementById("vol-input-inperson");
  if (inPersonCb) inPersonCb.checked = p ? (Number(p.in_person_ok) === 1) : true;
  const noteEl = document.getElementById("vol-input-contact-note");
  if (noteEl) noteEl.value = p ? (p.preferred_contact_note || "") : "";

  const selectedSet = new Set((p && Array.isArray(p.help_categories)) ? p.help_categories.map(c => c.toLowerCase()) : []);
  const catsBox = document.getElementById("vol-input-categories-box");
  if (catsBox) {
    catsBox.innerHTML = (volunteerCategoriesCache || []).map((cat, idx) => {
      const checked = selectedSet.has(cat.toLowerCase()) ? "checked" : "";
      return `
        <label class="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border border-stone-200 hover:border-teal-400 bg-stone-50/70 hover:bg-teal-50/40 cursor-pointer transition text-xs sm:text-sm font-bold text-stone-800">
          <input type="checkbox" name="vol_category" value="${escapeHtml(cat)}" id="vol-cat-${idx}" ${checked} class="w-4 h-4 accent-teal-700 rounded">
          <span>${escapeHtml(cat)}</span>
        </label>
      `;
    }).join("");
  }

  const listedSpaceSet = new Set(
    (p && Array.isArray(p.listed_space_ids))
      ? p.listed_space_ids.map(id => Number(id))
      : ((p && Array.isArray(p.spaces)) ? p.spaces.map(sp => Number(sp.id)) : [])
  );
  const spacesBox = document.getElementById("vol-input-spaces-box");
  if (spacesBox) {
    if (myJoinedSpaces.length === 0) {
      spacesBox.innerHTML = `<p class="col-span-full text-xs font-medium text-stone-500">You haven't joined any Spaces yet — your listing will show without Space badges.</p>`;
    } else {
      spacesBox.innerHTML = myJoinedSpaces.map((sp, idx) => {
        const checked = listedSpaceSet.has(Number(sp.id)) ? "checked" : "";
        return `
          <label class="flex items-center gap-2 px-3 py-2 rounded-xl border border-stone-200 hover:border-teal-400 bg-white cursor-pointer transition text-xs font-bold text-stone-800">
            <input type="checkbox" name="vol_listed_space" value="${Number(sp.id)}" id="vol-space-${idx}" ${checked} class="w-4 h-4 accent-teal-700 rounded shrink-0">
            <span class="truncate">${escapeHtml(sp.name)}</span>
          </label>
        `;
      }).join("");
    }
  }
}
window.populateVolunteerProfilePage = populateVolunteerProfilePage;

async function handleVolunteerProfileSubmit(event) {
  event.preventDefault();
  const is_active = Boolean(document.getElementById("vol-input-active")?.checked);
  const headline = (document.getElementById("vol-input-headline")?.value || "").trim();
  const skills_summary = (document.getElementById("vol-input-summary")?.value || "").trim();
  const availability = (document.getElementById("vol-input-availability")?.value || "").trim();
  const location_area = (document.getElementById("vol-input-location")?.value || "").trim();
  const remote_ok = Boolean(document.getElementById("vol-input-remote")?.checked);
  const in_person_ok = Boolean(document.getElementById("vol-input-inperson")?.checked);
  const preferred_contact_note = (document.getElementById("vol-input-contact-note")?.value || "").trim();
  const help_categories = Array.from(document.querySelectorAll('input[name="vol_category"]:checked')).map(el => el.value);
  const listed_space_ids = Array.from(document.querySelectorAll('input[name="vol_listed_space"]:checked')).map(el => Number(el.value)).filter(n => !isNaN(n) && n > 0);

  const btn = document.getElementById("btn-save-volunteer-profile");
  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch("/volunteers/me", {
      method: "PUT",
      body: {
        is_active,
        headline,
        help_categories,
        skills_summary,
        availability,
        location_area,
        remote_ok,
        in_person_ok,
        preferred_contact_note,
        listed_space_ids
      }
    });
    myVolunteerProfileCache = res.profile || null;
    showToast(is_active ? "🤝 Your volunteer listing is live!" : "⏸️ Your volunteer listing has been paused.");
    const dest = volunteerProfileReturnRoute || "/volunteer-details";
    navigateTo(dest);
  } catch (err) {
    showToast("❌ " + (err.message || "Could not save volunteer listing."));
  } finally {
    if (btn) btn.disabled = false;
  }
}
window.handleVolunteerProfileSubmit = handleVolunteerProfileSubmit;

async function openVolunteerConnectModal(volunteerUserId) {
  if (!currentUser) {
    showToast("Please log in to message community volunteers.");
    openModal("modal-login");
    return;
  }
  const targetId = Number(volunteerUserId);
  let vol = volunteerDirectoryCache.find(v => Number(v.user_id) === targetId);
  if (!vol) {
    try {
      const data = await apiFetch(`/users/${targetId}`);
      if (data && data.user && data.volunteer_profile) {
        vol = {
          user_id: data.user.id,
          username: data.user.username,
          avatar_url: data.user.avatar_url,
          headline: data.volunteer_profile.headline,
          help_categories: data.volunteer_profile.help_categories || [],
          availability: data.volunteer_profile.availability || ""
        };
      }
    } catch (_) {}
  }
  if (!vol) {
    showToast("❌ Could not load volunteer details.");
    return;
  }
  openNewDmModal(vol.user_id, vol.username, {
    headline: vol.headline || "Community Volunteer",
    help_categories: Array.isArray(vol.help_categories) ? vol.help_categories : [],
    availability: vol.availability || "",
    avatar_url: vol.avatar_url || "/assets/avatars/avatar-1.svg"
  });
}
window.openVolunteerConnectModal = openVolunteerConnectModal;

async function handleVolunteerConnectSubmit(event) {
  event.preventDefault();
  const targetId = Number(document.getElementById("vol-connect-target-id")?.value);
  const help_category = (document.getElementById("vol-connect-category")?.value || "").trim();
  const message = (document.getElementById("vol-connect-message")?.value || "").trim();
  const preferred_reply = (document.getElementById("vol-connect-reply")?.value || "").trim();
  if (!targetId || !message) {
    showToast("❌ Please enter a short message first.");
    return;
  }

  const btn = document.getElementById("btn-submit-volunteer-connect");
  if (btn) btn.disabled = true;
  try {
    const res = await apiFetch(`/volunteers/${targetId}/connect`, {
      method: "POST",
      body: { help_category, message, preferred_reply }
    });
    closeModal("modal-volunteer-connect");
    showToast(`🤝 ${res.message || "Connection request sent!"}`);
    if (window.location.hash.startsWith("#/volunteers")) {
      loadMyVolunteerConnections();
    }
  } catch (err) {
    showToast("❌ " + (err.message || "Could not send volunteer connection request."));
  } finally {
    if (btn) btn.disabled = false;
  }
}
window.handleVolunteerConnectSubmit = handleVolunteerConnectSubmit;

/* ================= FIRST-PARTY PRIVACY-FIRST ANALYTICS & ADMIN DASHBOARD ================= */

function normalizeClientMetricRoute(rawRoute) {
  let s = String(rawRoute || "/").trim();
  if (s.startsWith("#")) s = s.slice(1);
  const qIdx = s.indexOf("?");
  if (qIdx !== -1) s = s.slice(0, qIdx);
  if (!s.startsWith("/")) s = "/" + s;
  if (s.length > 1) s = s.replace(/\/+$/, "");
  return s || "/";
}

function recordSiteActivity(eventType, route, metadata = {}) {
  try {
    const cleanRoute = normalizeClientMetricRoute(route || window.location.hash || "/");
    fetch("/api/metrics/event", {
      method: "POST",
      keepalive: true,
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "GoodDeedsSPA"
      },
      body: JSON.stringify({
        event_type: eventType,
        route: cleanRoute,
        referrer: (typeof document !== "undefined" && document.referrer) ? document.referrer : "",
        metadata: metadata || {}
      })
    }).catch(() => {});
  } catch (_) {}
}
window.recordSiteActivity = recordSiteActivity;

function recordSitePageView(route) {
  const cleanRoute = normalizeClientMetricRoute(route);
  const now = Date.now();
  // Deduplicate rapid double-triggers on the same route within 1.5s
  if (cleanRoute === lastRecordedPageViewRoute && (now - lastRecordedPageViewTs) < 1500) {
    return;
  }
  lastRecordedPageViewRoute = cleanRoute;
  lastRecordedPageViewTs = now;
  recordSiteActivity("page_view", cleanRoute);
}
window.recordSitePageView = recordSitePageView;

function formatAnalyticsDelta(currentVal, prevVal) {
  const cur = Number(currentVal || 0);
  const prev = Number(prevVal || 0);
  if (prev === 0 && cur === 0) {
    return `<span class="text-[11px] font-bold text-stone-400">0% vs prior period</span>`;
  }
  if (prev === 0 && cur > 0) {
    return `<span class="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">New activity</span>`;
  }
  const pct = Math.round(((cur - prev) * 100) / prev);
  if (pct > 0) {
    return `<span class="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">▲ +${pct}%</span>`;
  }
  if (pct < 0) {
    return `<span class="text-[11px] font-extrabold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-full">▼ ${pct}%</span>`;
  }
  return `<span class="text-[11px] font-bold text-stone-500 bg-stone-100 px-2 py-0.5 rounded-full">0% flat</span>`;
}

function setAnalyticsDays(days) {
  const d = Number(days);
  if (![1, 7, 30, 90].includes(d)) return;
  analyticsSelectedDays = d;
  document.querySelectorAll("#analytics-range-group .analytics-range-btn").forEach(btn => {
    const isActive = Number(btn.dataset.days) === d;
    btn.className = isActive
      ? "analytics-range-btn px-3 py-1.5 rounded-lg text-xs font-extrabold bg-teal-700 text-white shadow-xs transition"
      : "analytics-range-btn px-3 py-1.5 rounded-lg text-xs font-extrabold text-stone-600 hover:bg-stone-100 transition";
  });
  loadAnalyticsDashboard();
}
window.setAnalyticsDays = setAnalyticsDays;

function setAnalyticsRecentFilter(mode) {
  analyticsRecentFilter = mode || "all";
  document.querySelectorAll("#analytics-recent-filter-group .analytics-range-btn").forEach(btn => {
    const isActive = btn.dataset.filter === analyticsRecentFilter;
    btn.className = isActive
      ? "analytics-range-btn px-3 py-1 rounded-lg text-xs font-extrabold bg-white text-stone-900 shadow-xs transition"
      : "analytics-range-btn px-3 py-1 rounded-lg text-xs font-extrabold text-stone-600 hover:text-stone-900 transition";
  });
  if (analyticsLatestPayload) {
    renderAnalyticsRecentTable(analyticsLatestPayload.recent_activity || []);
  }
}
window.setAnalyticsRecentFilter = setAnalyticsRecentFilter;

function exportAnalyticsCsv() {
  const url = `/api/admin/metrics/export?days=${encodeURIComponent(analyticsSelectedDays)}`;
  window.open(url, "_blank", "noopener,noreferrer");
}
window.exportAnalyticsCsv = exportAnalyticsCsv;

function downloadAdminDbBackup() {
  showToast("💾 Preparing verified SQLite backup download...");
  window.location.href = "/api/admin/backup";
}
window.downloadAdminDbBackup = downloadAdminDbBackup;

function renderAnalyticsTrendChart(series, days) {
  const el = document.getElementById("analytics-trend-chart");
  if (!el) return;
  if (!series || series.length === 0) {
    el.innerHTML = `<p class="text-sm font-medium text-stone-500 py-6 text-center">No traffic data recorded yet for this window.</p>`;
    return;
  }
  const maxVal = Math.max(1, ...series.map(pt => Math.max(Number(pt.page_views || 0), Number(pt.actions || 0))));
  const chartH = 160;
  const labelEvery = series.length > 35 ? 10 : (series.length > 16 ? 4 : (series.length > 10 ? 2 : 1));
  const barsHtml = series.map((pt, idx) => {
    const pv = Number(pt.page_views || 0);
    const act = Number(pt.actions || 0);
    const pvH = Math.max(pv > 0 ? 4 : 0, Math.round((pv / maxVal) * chartH));
    const actH = Math.max(act > 0 ? 4 : 0, Math.round((act / maxVal) * chartH));
    const showLbl = (idx % labelEvery === 0) || (idx === series.length - 1);
    const tip = `${pt.label} (${pt.bucket}): ${pv} page views, ${act} member actions, ${Number(pt.unique_visitors || 0)} unique visitors`;
    return `
      <div class="flex-1 min-w-[14px] flex flex-col items-center group" title="${escapeHtml(tip)}">
        <div class="w-full flex items-end justify-center gap-0.5" style="height:${chartH}px;">
          <div class="flex-1 max-w-[14px] bg-teal-600/90 group-hover:bg-teal-700 rounded-t-sm transition-all" style="height:${pvH}px;"></div>
          <div class="flex-1 max-w-[14px] bg-amber-500/90 group-hover:bg-amber-600 rounded-t-sm transition-all" style="height:${actH}px;"></div>
        </div>
        <div class="text-[10px] font-semibold text-stone-400 mt-1.5 whitespace-nowrap h-4">
          ${showLbl ? escapeHtml(pt.label) : ""}
        </div>
      </div>
    `;
  }).join("");

  const subEl = document.getElementById("analytics-trend-subtitle");
  if (subEl) {
    subEl.textContent = days === 1
      ? "Hourly page views & member actions over the last 24 hours (UTC)"
      : `Daily page views & member actions over the last ${days} days (UTC)`;
  }
  el.innerHTML = `
    <div class="min-w-[460px] pt-2 pb-1">
      <div class="flex items-end gap-1 border-b border-stone-200 px-1">${barsHtml}</div>
    </div>
  `;
}

function renderAnalyticsRecentTable(items) {
  const el = document.getElementById("analytics-recent-activity");
  if (!el) return;
  const filtered = (items || []).filter(ev => {
    if (analyticsRecentFilter === "views") return ev.event_type === "page_view";
    if (analyticsRecentFilter === "actions") return ev.event_type !== "page_view";
    return true;
  });
  if (filtered.length === 0) {
    el.innerHTML = `<p class="text-sm font-medium text-stone-500 py-4 text-center">No matching activity in this window yet.</p>`;
    return;
  }
  const rows = filtered.map(ev => {
    const isView = ev.event_type === "page_view";
    const badgeCls = isView
      ? "bg-teal-50 text-teal-800 border-teal-200"
      : "bg-amber-50 text-amber-900 border-amber-200";
    const devIcon = ev.device_type === "mobile" ? "📱" : (ev.device_type === "tablet" ? "📲" : "💻");
    return `
      <tr class="border-b border-stone-100 hover:bg-stone-50/70 transition">
        <td class="py-2.5 pr-3 text-xs font-semibold text-stone-500 whitespace-nowrap">${escapeHtml(ev.created_at || "")}</td>
        <td class="py-2.5 pr-3"><span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${badgeCls}">${escapeHtml(ev.label || ev.event_type)}</span></td>
        <td class="py-2.5 pr-3 text-xs font-bold text-stone-800">${escapeHtml(ev.username || "Guest")}</td>
        <td class="py-2.5 pr-3 text-xs font-mono text-stone-600">${escapeHtml(ev.route || "/")}</td>
        <td class="py-2.5 text-xs font-semibold text-stone-500 whitespace-nowrap">${devIcon} ${escapeHtml(ev.device_type || "desktop")}</td>
      </tr>
    `;
  }).join("");

  el.innerHTML = `
    <table class="w-full text-left border-collapse">
      <thead>
        <tr class="border-b border-stone-200 text-[11px] uppercase tracking-wider font-extrabold text-stone-400">
          <th class="pb-2 pr-3">Time (UTC)</th>
          <th class="pb-2 pr-3">Event</th>
          <th class="pb-2 pr-3">Member</th>
          <th class="pb-2 pr-3">Route</th>
          <th class="pb-2">Device</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

async function loadAnalyticsDashboard() {
  const kpiGrid = document.getElementById("analytics-kpi-grid");
  if (!kpiGrid) return;
  kpiGrid.innerHTML = `<div class="col-span-full text-center py-8 text-stone-500 font-bold">Loading 1st-party analytics...</div>`;

  try {
    const data = await apiFetch(`/admin/metrics/summary?days=${encodeURIComponent(analyticsSelectedDays)}`);
    analyticsLatestPayload = data;
    const s = data.summary || {};
    const p = data.previous || {};

    // 1. KPI Cards
    const cards = [
      { label: "Page Views", value: s.page_views || 0, prev: p.page_views || 0, icon: "👁️", accent: "text-teal-700" },
      { label: "Unique Visitors", value: s.unique_visitors || 0, prev: p.unique_visitors || 0, icon: "🧭", accent: "text-indigo-700" },
      { label: "Active Signed-In Members", value: s.active_members || 0, prev: p.active_members || 0, icon: "🙋", accent: "text-emerald-700" },
      { label: "Member Actions", value: s.total_actions || 0, prev: p.total_actions || 0, icon: "⚡", accent: "text-amber-700" },
    ];
    kpiGrid.innerHTML = cards.map(c => `
      <div class="gd-surface-card p-5 rounded-2xl space-y-2">
        <div class="flex items-center justify-between">
          <span class="text-xs font-extrabold uppercase tracking-wider text-stone-500">${escapeHtml(c.label)}</span>
          <span class="text-lg" aria-hidden="true">${c.icon}</span>
        </div>
        <div class="text-3xl font-black font-heading ${c.accent}">${Number(c.value).toLocaleString()}</div>
        <div>${formatAnalyticsDelta(c.value, c.prev)}</div>
      </div>
    `).join("");

    // 2. Secondary highlights strip
    const hlEl = document.getElementById("analytics-highlights-strip");
    if (hlEl) {
      const pills = [
        `✨ ${Number(s.new_signups || 0)} Signups`,
        `🌟 ${Number(s.kudos_created || 0)} Kudos Given`,
        `📝 ${Number(s.posts_created || 0)} Posts Shared`,
        `🔎 ${Number(s.searches || 0)} Searches`,
        `🤝 ${Number(s.volunteer_connects || 0)} Volunteer Connects`,
      ];
      hlEl.innerHTML = pills.map(txt =>
        `<span class="px-3 py-1.5 rounded-full text-xs font-bold bg-white border border-stone-200/90 text-stone-700 shadow-2xs">${escapeHtml(txt)}</span>`
      ).join("");
    }

    // 3. Trend Chart
    renderAnalyticsTrendChart(data.series || [], data.days || analyticsSelectedDays);

    // 4. Top Pages
    const pagesEl = document.getElementById("analytics-top-pages");
    if (pagesEl) {
      const pages = data.top_pages || [];
      const maxViews = Math.max(1, ...pages.map(r => Number(r.views || 0)));
      pagesEl.innerHTML = pages.length === 0
        ? `<p class="text-sm text-stone-500">No page views recorded yet.</p>`
        : pages.map(pg => {
            const pct = Math.max(4, Math.round((Number(pg.views || 0) * 100) / maxViews));
            return `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-xs gap-2">
                  <a href="/#${escapeHtml(pg.route || '/')}" class="font-mono font-bold text-stone-800 hover:text-teal-700 hover:underline truncate">${escapeHtml(pg.route || "/")}</a>
                  <span class="font-extrabold text-stone-700 shrink-0">${Number(pg.views || 0)} <span class="text-stone-400 font-semibold">(${Number(pg.unique_visitors || 0)} uniq)</span></span>
                </div>
                <div class="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div class="h-full bg-teal-600/85 rounded-full" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          }).join("");
    }

    // 5. Activity Breakdown
    const actEl = document.getElementById("analytics-activity-breakdown");
    if (actEl) {
      const acts = data.activity_breakdown || [];
      const maxCnt = Math.max(1, ...acts.map(r => Number(r.count || 0)));
      actEl.innerHTML = acts.length === 0
        ? `<p class="text-sm text-stone-500">No member actions recorded in this period yet.</p>`
        : acts.map(a => {
            const pct = Math.max(4, Math.round((Number(a.count || 0) * 100) / maxCnt));
            return `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-xs gap-2">
                  <span class="font-bold text-stone-800 truncate">${escapeHtml(a.label || a.event_type)}</span>
                  <span class="font-extrabold text-stone-700 shrink-0">${Number(a.count || 0)} <span class="text-stone-400 font-semibold">(${Number(a.unique_actors || 0)} people)</span></span>
                </div>
                <div class="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div class="h-full bg-amber-500/85 rounded-full" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          }).join("");
    }

    // 6. Top Spaces
    const spacesEl = document.getElementById("analytics-top-spaces");
    if (spacesEl) {
      const spaces = data.top_spaces || [];
      const maxTot = Math.max(1, ...spaces.map(r => Number(r.total || 0)));
      spacesEl.innerHTML = spaces.length === 0
        ? `<p class="text-sm text-stone-500">No Space traffic recorded yet in this period.</p>`
        : spaces.map(sp => {
            const pct = Math.max(4, Math.round((Number(sp.total || 0) * 100) / maxTot));
            return `
              <div class="space-y-1">
                <div class="flex items-center justify-between text-xs gap-2">
                  <a href="/#/group/${Number(sp.group_id)}" class="font-bold text-stone-800 hover:text-teal-700 hover:underline truncate">${escapeHtml(sp.name || `Space #${sp.group_id}`)}</a>
                  <span class="font-extrabold text-stone-700 shrink-0">${Number(sp.views || 0)} views · ${Number(sp.actions || 0)} actions</span>
                </div>
                <div class="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div class="h-full bg-indigo-500/80 rounded-full" style="width:${pct}%"></div>
                </div>
              </div>
            `;
          }).join("");
    }

    // 7. Devices & Referrers
    const drEl = document.getElementById("analytics-devices-referrers");
    if (drEl) {
      const devs = data.device_breakdown || [];
      const refs = data.top_referrers || [];
      const devHtml = devs.length === 0
        ? `<p class="text-xs text-stone-500">No device stats yet.</p>`
        : `<div class="flex flex-wrap gap-2">${devs.map(d => {
            const icon = d.device_type === "mobile" ? "📱" : (d.device_type === "tablet" ? "📲" : "💻");
            return `<span class="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-bold text-stone-700">${icon} ${escapeHtml(d.device_type)}: <strong class="text-stone-950">${Number(d.percent || 0)}%</strong> (${Number(d.count || 0)})</span>`;
          }).join("")}</div>`;
      const refHtml = refs.length === 0
        ? `<p class="text-xs text-stone-500">No referrers recorded yet.</p>`
        : `<div class="space-y-1.5">${refs.map(r => `
            <div class="flex items-center justify-between text-xs">
              <span class="font-semibold text-stone-700">${escapeHtml(r.referrer_domain === "direct" ? "Direct / Bookmark" : r.referrer_domain)}</span>
              <span class="font-extrabold text-stone-900">${Number(r.views || 0)} views</span>
            </div>
          `).join("")}</div>`;
      drEl.innerHTML = `
        <div class="space-y-1.5">
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">Devices</div>
          ${devHtml}
        </div>
        <div class="space-y-1.5 pt-2 border-t border-stone-100">
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-stone-400">Traffic Sources</div>
          ${refHtml}
        </div>
      `;
    }

    // 8. Recent Activity Table
    renderAnalyticsRecentTable(data.recent_activity || []);
  } catch (err) {
    kpiGrid.innerHTML = `<div class="col-span-full bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-red-800 font-bold">❌ ${escapeHtml(err.message || "Could not load analytics.")}</div>`;
  }
}
window.loadAnalyticsDashboard = loadAnalyticsDashboard;

/* ================= COMMUNITY SERVICE HOURS LOGGING & VERIFICATION ================= */

function formatHoursNumber(val) {
  const num = Number(val || 0);
  if (!isFinite(num)) return "0";
  const rounded = Math.round(num * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded).replace(/(\.\d*?[1-9])0+$/, "$1");
}
window.formatHoursNumber = formatHoursNumber;

function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getServiceHourStatusBadgeHtml(status) {
  if (status === "VERIFIED") {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-300">✅ Space-Verified</span>`;
  }
  if (status === "PENDING") {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-950 border border-amber-300">⏳ Pending Review</span>`;
  }
  if (status === "DECLINED") {
    return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-900 border border-rose-300">↩️ Needs Update</span>`;
  }
  return `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-black bg-indigo-50 text-indigo-900 border border-indigo-200">📝 Self-Logged</span>`;
}

async function loadMyVolunteerListingCard() {
  const card = document.getElementById("my-volunteer-listing-card");
  const heroBtnLabel = document.getElementById("btn-vd-edit-volunteer-listing-label");
  if (!card || !currentUser) return;
  try {
    const res = await apiFetch("/volunteers/me");
    const p = res ? (res.profile || null) : null;
    myVolunteerProfileCache = p;
    const incoming = (res && Array.isArray(res.incoming_requests)) ? res.incoming_requests : [];
    const outgoing = (res && Array.isArray(res.outgoing_requests)) ? res.outgoing_requests : [];

    if (heroBtnLabel) {
      heroBtnLabel.textContent = p ? "Edit Volunteer Listing" : "List Yourself as a Volunteer";
    }

    let listingHtml = "";
    if (p) {
      const isActive = Number(p.is_active) === 1;
      const statusBadge = isActive
        ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-900 border border-emerald-200">✅ Live in Directory</span>`
        : `<span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-stone-200 text-stone-700 border border-stone-300">⏸️ Paused</span>`;
      const catsHtml = (p.help_categories || [])
        .map(c => `<span class="px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">${escapeHtml(c)}</span>`)
        .join("");
      const spacesHtml = (p.spaces || [])
        .map(sp => `<a href="/#/group/${Number(sp.id)}" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 transition">${escapeHtml(sp.name)}</a>`)
        .join("");
      const modeBadges = [
        Number(p.remote_ok) === 1 ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-700">💻 Remote / Virtual</span>` : "",
        Number(p.in_person_ok) === 1 ? `<span class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-700">📍 In-Person</span>` : ""
      ].filter(Boolean).join("");

      listingHtml = `
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-stone-100 pb-4">
          <div class="space-y-1.5 flex-1 min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-lg sm:text-xl font-black text-stone-900">🤝 My Volunteer Listing</h2>
              ${statusBadge}
            </div>
            <p class="text-base sm:text-lg font-extrabold text-teal-950 break-words">${escapeHtml(p.headline || "Community Volunteer")}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="openVolunteerProfileModal()" class="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs sm:text-sm transition touch-target">✏️ Edit Listing</button>
            <a href="/#/volunteers" class="px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs sm:text-sm transition">Browse Directory ↗</a>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">${catsHtml}</div>
        <p class="text-sm text-stone-700 leading-relaxed">${escapeHtml(p.skills_summary || "")}</p>
        <div class="flex flex-wrap items-center gap-3 text-xs font-bold text-stone-600">
          ${p.availability ? `<span>🕒 ${escapeHtml(p.availability)}</span>` : ""}
          ${p.location_area ? `<span>📌 ${escapeHtml(p.location_area)}</span>` : ""}
          ${modeBadges}
        </div>
        ${p.preferred_contact_note ? `<p class="text-xs italic text-stone-500">“${escapeHtml(p.preferred_contact_note)}”</p>` : ""}
        ${spacesHtml ? `<div class="flex flex-wrap items-center gap-1.5 pt-1"><span class="text-xs font-extrabold text-stone-500 mr-1">Listed Spaces:</span>${spacesHtml}</div>` : ""}
      `;
    } else {
      listingHtml = `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="space-y-1 flex-1 min-w-0">
            <h2 class="text-lg sm:text-xl font-black text-stone-900">🤝 My Volunteer Listing</h2>
            <p class="text-sm text-stone-600 font-medium">You haven't created a volunteer listing yet. Share how you'd like to help neighbors (tutoring, tech help, errands, peer listening, and more) — you can pause or edit anytime.</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" onclick="openVolunteerProfileModal()" class="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-sm shadow-xs transition touch-target">🤝 List Yourself as a Volunteer</button>
            <a href="/#/volunteers" class="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-sm transition">Browse Directory ↗</a>
          </div>
        </div>
      `;
    }

    let connHtml = "";
    if (incoming.length > 0 || outgoing.length > 0) {
      const pendingIn = incoming.filter(c => c.status === "PENDING").length;
      const statusBadge = (st) => {
        const s = String(st || "PENDING").toUpperCase();
        if (s === "ACCEPTED") return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 text-emerald-800">Accepted</span>`;
        if (s === "COMPLETED") return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-teal-100 text-teal-900">Completed</span>`;
        if (s === "DECLINED") return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-stone-200 text-stone-700">Declined</span>`;
        return `<span class="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900">Pending</span>`;
      };
      const allCards = [
        ...incoming.slice(0, 6).map(c => `
          <div class="p-3.5 rounded-2xl border border-teal-200/80 bg-teal-50/30 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="text-xs font-extrabold text-teal-900">📥 Request from <a href="/#/user/${Number(c.requester_user_id)}" class="underline">${escapeHtml(c.requester_name)}</a></div>
              ${statusBadge(c.status)}
            </div>
            <div class="text-xs font-bold text-stone-700">${escapeHtml(c.help_category || "Community Support")}</div>
            <p class="text-xs text-stone-600 line-clamp-2">${escapeHtml(c.message)}</p>
            <div class="flex flex-wrap gap-1.5 pt-1">
              ${c.status === "PENDING" ? `
                <button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'accept')" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs transition">✓ Accept</button>
                <button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'decline')" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-700 font-bold text-xs transition">Decline</button>
              ` : ""}
              ${c.status === "ACCEPTED" ? `<button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'complete')" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs transition">✅ Complete</button>` : ""}
              ${c.dm_thread_id ? `<a href="/#/messages/${Number(c.dm_thread_id)}" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-white hover:bg-teal-100 text-teal-800 border border-teal-300 font-extrabold text-xs transition">💬 Open Chat</a>` : ""}
            </div>
          </div>
        `),
        ...outgoing.slice(0, 6).map(c => `
          <div class="p-3.5 rounded-2xl border border-stone-200 bg-stone-50/70 space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <div class="text-xs font-extrabold text-stone-800">📤 Sent to <a href="/#/user/${Number(c.volunteer_user_id)}" class="underline">${escapeHtml(c.volunteer_name)}</a></div>
              ${statusBadge(c.status)}
            </div>
            <div class="text-xs font-bold text-stone-700">${escapeHtml(c.help_category || "Community Support")}</div>
            <p class="text-xs text-stone-600 line-clamp-2">${escapeHtml(c.message)}</p>
            <div class="flex flex-wrap gap-1.5 pt-1">
              ${c.dm_thread_id ? `<a href="/#/messages/${Number(c.dm_thread_id)}" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-white hover:bg-teal-50 text-teal-800 border border-teal-300 font-extrabold text-xs transition">💬 Open Chat</a>` : ""}
              ${c.status === "ACCEPTED" ? `<button type="button" onclick="respondVolunteerConnection(${Number(c.id)}, 'complete')" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs transition">🌟 Mark Completed</button>` : ""}
              ${c.status === "COMPLETED" ? `<a href="/#/give-kudos?recipient_id=${Number(c.volunteer_user_id)}" class="chat-chip-btn px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-extrabold text-xs transition">✨ Send Kudos</a>` : ""}
            </div>
          </div>
        `)
      ].join("");
      connHtml = `
        <div class="pt-4 border-t border-stone-200/80 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-black text-stone-900">📬 Volunteer Connections ${pendingIn > 0 ? `<span class="ml-1 px-2 py-0.5 rounded-full text-[11px] bg-amber-100 text-amber-900">${pendingIn} pending</span>` : ""}</h3>
            <a href="/#/messages" class="text-xs font-bold text-teal-800 hover:underline">Open All Messages →</a>
          </div>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${allCards}</div>
        </div>
      `;
    }

    card.innerHTML = listingHtml + connHtml;
  } catch (err) {
    card.innerHTML = `<div class="text-xs font-bold text-red-700">❌ Could not load volunteer listing details.</div>`;
  }
}
window.loadMyVolunteerListingCard = loadMyVolunteerListingCard;

async function loadMyServiceHours() {
  const listEl = document.getElementById("service-hours-list");
  if (!listEl) return;
  if (!currentUser) {
    listEl.innerHTML = `<p class="text-center text-stone-600 font-bold py-8">Please log in to track your community service hours.</p>`;
    return;
  }
  listEl.innerHTML = `<p class="text-center text-stone-600 font-bold py-8">Loading your service hours...</p>`;
  try {
    const data = await apiFetch("/service-hours/me");
    serviceHoursCache = data.entries || [];
    serviceHoursMeta = data;
    const summary = data.summary || {};

    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setEl("sh-print-student-name", currentUser.username || "Member");
    setEl("sh-print-date", new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }));
    setEl("sh-stat-verified", formatHoursNumber(summary.verified_hours || 0));
    setEl("sh-stat-verified-count", `${Number(summary.verified_count || 0)} verified ${Number(summary.verified_count || 0) === 1 ? "entry" : "entries"}`);
    setEl("sh-stat-pending", formatHoursNumber(summary.pending_hours || 0));
    setEl("sh-stat-self", formatHoursNumber(summary.self_logged_hours || 0));
    setEl("sh-stat-spaces", (summary.space_breakdown || []).length);

    const badgeToggle = document.getElementById("sh-show-badge-toggle");
    if (badgeToggle) {
      badgeToggle.checked = Boolean(data.show_verified_hours_badge);
    }

    // Verified Space breakdown strip
    const bdEl = document.getElementById("sh-space-breakdown");
    const breakdown = summary.space_breakdown || [];
    if (bdEl) {
      if (breakdown.length > 0) {
        bdEl.classList.remove("hidden");
        bdEl.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <h2 class="text-sm font-black uppercase tracking-wider text-teal-900">🏛️ Space-Verified Hours by Organization</h2>
            <span class="text-xs font-bold text-stone-600">${formatHoursNumber(summary.verified_hours || 0)} total verified hrs</span>
          </div>
          <div class="flex flex-wrap gap-2">
            ${breakdown.map(b => `
              <span class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm font-bold text-emerald-950">
                <span>${escapeHtml(b.space_name)}</span>
                <span class="px-2 py-0.5 rounded-full bg-emerald-700 text-white font-black text-xs">${formatHoursNumber(b.hours)}h</span>
              </span>
            `).join("")}
          </div>
        `;
      } else {
        bdEl.classList.add("hidden");
        bdEl.innerHTML = "";
      }
    }

    // Space Admin Pending Approvals strip
    const adminBanner = document.getElementById("sh-admin-spaces-banner");
    const adminSpaces = data.admin_spaces || [];
    const totalPending = adminSpaces.reduce((acc, sp) => acc + Number(sp.pending_count || 0), 0);
    if (adminBanner) {
      if (adminSpaces.length > 0 && totalPending > 0) {
        adminBanner.classList.remove("hidden");
        const pendingSpaces = adminSpaces.filter(sp => Number(sp.pending_count || 0) > 0);
        adminBanner.innerHTML = `
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 class="text-base font-black text-stone-900">🛡️ Space Admin Queue: ${totalPending} Pending ${totalPending === 1 ? "Submission" : "Submissions"}</h2>
              <p class="text-xs font-medium text-stone-600">Members are waiting for you to verify their volunteer service hours in Spaces you administer.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              ${pendingSpaces.map(sp => `
                <a href="/#/group/${Number(sp.id)}?tab=hours" class="sh-action-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-extrabold text-xs shadow-xs transition">
                  <span>${escapeHtml(sp.name)}</span>
                  <span class="px-1.5 py-0.5 rounded-full bg-white/25 font-black">${Number(sp.pending_count)}</span>
                </a>
              `).join("")}
            </div>
          </div>
        `;
      } else {
        adminBanner.classList.add("hidden");
        adminBanner.innerHTML = "";
      }
    }

    renderServiceHoursShareBox();
    renderServiceHoursList();
  } catch (err) {
    listEl.innerHTML = `<div class="p-6 rounded-2xl bg-red-50 border border-red-200 text-center text-red-800 font-bold">❌ ${escapeHtml(err.message || "Failed to load service hours.")}</div>`;
  }
}
window.loadMyServiceHours = loadMyServiceHours;

function renderServiceHoursShareBox() {
  const box = document.getElementById("sh-share-link-box");
  if (!box) return;
  const shareUrl = serviceHoursMeta.share_url || "";
  if (!shareUrl) {
    box.innerHTML = `
      <div class="flex flex-wrap items-center gap-2.5 pt-1">
        <button id="btn-generate-sh-share-link" type="button" onclick="generateServiceHoursShareLink(false)" class="sh-action-btn px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs sm:text-sm shadow-xs transition inline-flex items-center gap-1.5">
          <span>🔗</span><span>Generate Counselor Verification Link</span>
        </button>
      </div>
    `;
    return;
  }
  box.innerHTML = `
    <div class="flex flex-col sm:flex-row gap-2">
      <input type="text" id="sh-share-url-input" readonly value="${escapeHtml(shareUrl)}" aria-label="Shareable counselor verification link" class="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-stone-50 font-mono text-xs text-stone-800 select-all">
      <button type="button" onclick="copyServiceHoursShareLink()" class="sh-action-btn px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs transition shrink-0">📋 Copy</button>
      <a href="${escapeHtml(shareUrl)}" target="_blank" rel="noopener noreferrer" class="sh-action-btn px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-extrabold text-xs transition inline-flex items-center justify-center shrink-0">👁️ Preview ↗</a>
    </div>
    <div class="flex flex-wrap items-center gap-2 text-xs">
      <button type="button" onclick="generateServiceHoursShareLink(true)" class="sh-action-btn px-3 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold transition">↻ Rotate Link</button>
      <button type="button" onclick="revokeServiceHoursShareLink()" class="sh-action-btn px-3 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold transition">🗑️ Revoke Link</button>
    </div>
  `;
}

function setServiceHoursFilter(status) {
  serviceHoursStatusFilter = status || "all";
  document.querySelectorAll(".sh-filter-pill").forEach(btn => {
    const isActive = btn.dataset.shFilter === serviceHoursStatusFilter;
    btn.className = isActive
      ? "sh-filter-pill px-3 py-1.5 rounded-full text-xs font-extrabold bg-stone-900 text-white transition"
      : "sh-filter-pill px-3 py-1.5 rounded-full text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 transition";
  });
  renderServiceHoursList();
}
window.setServiceHoursFilter = setServiceHoursFilter;

function renderServiceHoursList() {
  const container = document.getElementById("service-hours-list");
  if (!container) return;
  const rows = serviceHoursStatusFilter === "all"
    ? serviceHoursCache
    : serviceHoursCache.filter(e => e.status === serviceHoursStatusFilter);

  if (rows.length === 0) {
    const emptyMsg = serviceHoursCache.length === 0
      ? "You haven't logged any community service hours yet. Log your first shift to start building a verified transcript!"
      : "No service hours entries match this status filter.";
    container.innerHTML = `
      <div class="text-center py-10 px-4 space-y-3 bg-stone-50 rounded-2xl border border-stone-200/80">
        <div class="text-4xl" aria-hidden="true">⏱️</div>
        <p class="font-extrabold text-stone-800 text-base">${escapeHtml(emptyMsg)}</p>
        ${serviceHoursCache.length === 0 ? `
          <button type="button" onclick="openLogServiceHoursModal()" class="no-print px-5 py-2.5 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-black text-sm shadow-sm transition touch-target">+ Log Your First Service Hours</button>
        ` : `
          <button type="button" onclick="setServiceHoursFilter('all')" class="no-print sh-action-btn px-4 py-2 rounded-full bg-stone-800 text-white font-bold text-xs">Show All Entries</button>
        `}
      </div>
    `;
    return;
  }

  container.innerHTML = rows.map(e => {
    const isVerified = e.status === "VERIFIED";
    const isDeclined = e.status === "DECLINED";
    const spaceBadge = e.group_id
      ? `<a href="/#/group/${Number(e.group_id)}" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-900 border border-teal-200 hover:bg-teal-100 transition">👥 ${escapeHtml(e.space_name || "Community Space")}</a>`
      : `<span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-stone-100 text-stone-700 border border-stone-200">🌱 Independent Service</span>`;

    const reviewerBox = (e.verifier_username || e.verifier_note) ? `
      <div class="mt-2 p-3 rounded-xl ${isDeclined ? "bg-rose-50 border border-rose-200 text-rose-950" : "bg-emerald-50/70 border border-emerald-200 text-emerald-950"} text-xs space-y-0.5">
        <div class="font-extrabold">
          ${isVerified ? "✅ Verified" : "↩️ Reviewed"} by @${escapeHtml(e.verifier_username || "Space Admin")}${e.verified_at ? ` • ${renderFormattedTimeTag(e.verified_at)}` : ""}
        </div>
        ${e.verifier_note ? `<p class="font-medium leading-relaxed">“${escapeHtml(e.verifier_note)}”</p>` : ""}
      </div>
    ` : "";

    const actionsHtml = isVerified
      ? `<span class="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold" title="Verified hours are locked to preserve transcript integrity">🔒 Verified &amp; Locked</span>`
      : `
        <div class="no-print flex items-center gap-1.5">
          <button type="button" onclick="openLogServiceHoursModal({ entryId: ${Number(e.id)} })" class="sh-action-btn px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-indigo-50 text-stone-800 hover:text-indigo-800 border border-stone-200 font-bold text-xs transition">${isDeclined ? "✏️ Edit & Resubmit" : "✏️ Edit"}</button>
          <button type="button" onclick="deleteServiceHoursEntry(${Number(e.id)})" class="sh-action-btn px-3 py-1.5 rounded-lg bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-800 border border-stone-200 font-bold text-xs transition">🗑️ Delete</button>
        </div>
      `;

    return `
      <article class="sh-entry-card p-4 sm:p-5 rounded-2xl border ${isVerified ? "border-emerald-200/90 bg-white" : (isDeclined ? "border-rose-200 bg-rose-50/20" : "border-stone-200 bg-white")} shadow-2xs flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div class="space-y-1.5 flex-1 min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            ${getServiceHourStatusBadgeHtml(e.status)}
            ${spaceBadge}
            ${e.category ? `<span class="text-xs font-bold text-stone-600">🏷️ ${escapeHtml(e.category)}</span>` : ""}
          </div>
          <h3 class="text-base sm:text-lg font-black text-stone-900 break-words">${escapeHtml(e.activity_title || "Community Service")}</h3>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-stone-600">
            <span>📅 ${escapeHtml(e.service_date || "")}</span>
            <span class="px-2 py-0.5 rounded-md bg-stone-100 text-stone-900 font-black">⏱️ ${formatHoursNumber(e.hours)} ${Number(e.hours) === 1 ? "hour" : "hours"}</span>
            ${e.event_item_id ? `<a href="/#/post/${Number(e.event_item_id)}" class="text-indigo-700 hover:underline">🔗 Linked Event</a>` : ""}
          </div>
          ${e.description ? `<p class="text-sm text-stone-700 font-medium leading-relaxed pt-0.5 break-words">${escapeHtml(e.description)}</p>` : ""}
          ${reviewerBox}
        </div>
        <div class="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
          <div class="text-right">
            <div class="text-2xl font-black ${isVerified ? "text-emerald-800" : "text-stone-900"}">${formatHoursNumber(e.hours)}<span class="text-xs font-bold text-stone-500 ml-0.5">hrs</span></div>
          </div>
          ${actionsHtml}
        </div>
      </article>
    `;
  }).join("");
}

function updateServiceHoursVerificationHint() {
  const sel = document.getElementById("sh-space-select");
  const hint = document.getElementById("sh-verification-mode-hint");
  if (!sel || !hint) return;
  if (sel.value) {
    const label = sel.options[sel.selectedIndex] ? sel.options[sel.selectedIndex].textContent : "the selected Space";
    hint.className = "p-3 rounded-xl bg-teal-50 border border-teal-200 text-xs font-semibold text-teal-950 leading-relaxed";
    hint.innerHTML = `✅ Will be submitted as <strong>Pending Review</strong> — Space Admins of <strong>${escapeHtml(label)}</strong> will receive an <strong>email &amp; in-app notification</strong> to verify your hours.`;
  } else {
    hint.className = "p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700 leading-relaxed";
    hint.innerHTML = `📝 Will be saved as <strong>Self-Logged</strong> (independent service — clearly distinguished from Space-verified hours on your transcript).`;
  }
}
window.updateServiceHoursVerificationHint = updateServiceHoursVerificationHint;

async function openLogServiceHoursModal(opts = {}) {
  if (!currentUser) {
    showToast("Please log in to log community service hours.");
    openModal("modal-login");
    return;
  }

  // Ensure Space list is populated
  let groups = allGroupsCache || [];
  if (!groups.length) {
    try {
      const gData = await apiFetch("/groups");
      groups = gData.groups || [];
      allGroupsCache = groups;
    } catch (_) {
      groups = [];
    }
  }

  const sel = document.getElementById("sh-space-select");
  if (sel) {
    const joined = groups.filter(g => g.is_joined);
    const others = groups.filter(g => !g.is_joined);
    let html = `<option value="">Independent (Self-Logged — no Space verification)</option>`;
    if (joined.length > 0) {
      html += `<optgroup label="My Joined Spaces">` + joined.map(g => `<option value="${Number(g.id)}">${escapeHtml(g.name)}</option>`).join("") + `</optgroup>`;
    }
    if (others.length > 0) {
      html += `<optgroup label="Other Community Spaces">` + others.map(g => `<option value="${Number(g.id)}">${escapeHtml(g.name)}</option>`).join("") + `</optgroup>`;
    }
    sel.innerHTML = html;
  }

  const todayIso = getTodayIsoDate();
  const dateEl = document.getElementById("sh-date");
  if (dateEl) dateEl.max = todayIso;

  const entryIdEl = document.getElementById("sh-entry-id");
  const evIdEl = document.getElementById("sh-event-item-id");
  const titleEl = document.getElementById("sh-activity-title");
  const hoursEl = document.getElementById("sh-hours");
  const catEl = document.getElementById("sh-category");
  const descEl = document.getElementById("sh-description");
  const modalTitle = document.getElementById("sh-modal-title");
  const submitBtn = document.getElementById("btn-submit-service-hours");

  const existing = opts.entryId ? serviceHoursCache.find(x => Number(x.id) === Number(opts.entryId)) : null;
  if (existing) {
    if (entryIdEl) entryIdEl.value = String(existing.id);
    if (evIdEl) evIdEl.value = existing.event_item_id ? String(existing.event_item_id) : "";
    if (sel) sel.value = existing.group_id ? String(existing.group_id) : "";
    if (titleEl) titleEl.value = existing.activity_title || "";
    if (dateEl) dateEl.value = existing.service_date || todayIso;
    if (hoursEl) hoursEl.value = String(existing.hours || 1);
    if (catEl) catEl.value = existing.category || "Community Support";
    if (descEl) descEl.value = existing.description || "";
    if (modalTitle) modalTitle.textContent = existing.status === "DECLINED" ? "✏️ Edit & Resubmit Service Hours" : "✏️ Edit Service Hours";
    if (submitBtn) submitBtn.textContent = existing.status === "DECLINED" ? "Save & Resubmit for Review ↗" : "Save Changes ↗";
  } else {
    if (entryIdEl) entryIdEl.value = "";
    if (evIdEl) evIdEl.value = opts.eventItemId ? String(opts.eventItemId) : "";
    if (sel) sel.value = opts.groupId ? String(opts.groupId) : "";
    if (titleEl) titleEl.value = opts.activityTitle || "";
    const prefDate = (opts.serviceDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.serviceDate) && opts.serviceDate <= todayIso)
      ? opts.serviceDate
      : todayIso;
    if (dateEl) dateEl.value = prefDate;
    if (hoursEl) hoursEl.value = opts.hours ? String(opts.hours) : "2";
    if (catEl) catEl.value = opts.category || "Community Support";
    if (descEl) descEl.value = opts.description || "";
    if (modalTitle) modalTitle.textContent = "⏱️ Log Service Hours";
    if (submitBtn) submitBtn.textContent = "Save Service Hours ↗";
  }

  updateServiceHoursVerificationHint();
  const dlg = document.getElementById("modal-service-hours");
  if (dlg) dlg.showModal();
}
window.openLogServiceHoursModal = openLogServiceHoursModal;

function openLogServiceHoursFromEventBtn(btn) {
  if (!btn) return;
  openLogServiceHoursModal({
    eventItemId: btn.dataset.evId || "",
    groupId: btn.dataset.evGid || "",
    activityTitle: btn.dataset.evTitle || "",
    serviceDate: btn.dataset.evDate || ""
  });
}
window.openLogServiceHoursFromEventBtn = openLogServiceHoursFromEventBtn;

async function handleServiceHoursSubmit(e) {
  e.preventDefault();
  const entryId = (document.getElementById("sh-entry-id") || {}).value || "";
  const eventItemId = (document.getElementById("sh-event-item-id") || {}).value || "";
  const groupId = (document.getElementById("sh-space-select") || {}).value || "";
  const activityTitle = ((document.getElementById("sh-activity-title") || {}).value || "").trim();
  const serviceDate = ((document.getElementById("sh-date") || {}).value || "").trim();
  const hours = parseFloat((document.getElementById("sh-hours") || {}).value || "0");
  const category = (document.getElementById("sh-category") || {}).value || "Community Support";
  const description = ((document.getElementById("sh-description") || {}).value || "").trim();

  if (!activityTitle || !serviceDate || !isFinite(hours) || hours < 0.25 || hours > 24) {
    showToast("❌ Please enter an activity title, valid date, and hours between 0.25 and 24.");
    return;
  }

  const submitBtn = document.getElementById("btn-submit-service-hours");
  if (submitBtn) submitBtn.disabled = true;
  try {
    const payload = {
      group_id: groupId ? Number(groupId) : null,
      event_item_id: eventItemId ? Number(eventItemId) : null,
      activity_title: activityTitle,
      service_date: serviceDate,
      hours: hours,
      category: category,
      description: description
    };
    const res = entryId
      ? await apiFetch(`/service-hours/${Number(entryId)}`, { method: "PUT", body: JSON.stringify(payload) })
      : await apiFetch("/service-hours", { method: "POST", body: JSON.stringify(payload) });
    closeModal("modal-service-hours");
    const statusCreated = res && res.entry ? res.entry.status : "";
    const notifiedAdmins = Number((res && res.notified_admins_count) || 0);
    if (statusCreated === "PENDING") {
      showToast(notifiedAdmins > 0
        ? `✅ Service hours submitted! Emailed ${notifiedAdmins} Space ${notifiedAdmins === 1 ? "Admin" : "Admins"} to verify your hours.`
        : "✅ Service hours submitted! Space Admins have been notified to verify them.");
    } else {
      showToast("✅ Service hours saved to your log!");
    }
    if (window.location.hash.startsWith("#/service-hours")) {
      await loadMyServiceHours();
    } else if (window.location.hash.startsWith("#/group/") && activeGroupId) {
      await loadGroupDetail(activeGroupId);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}
window.handleServiceHoursSubmit = handleServiceHoursSubmit;

async function deleteServiceHoursEntry(entryId) {
  if (!confirm("Delete this service hours entry? This cannot be undone.")) return;
  try {
    await apiFetch(`/service-hours/${Number(entryId)}`, { method: "DELETE" });
    showToast("🗑️ Service hours entry deleted.");
    await loadMyServiceHours();
  } catch (err) {
    showToast("❌ " + err.message);
  }
}
window.deleteServiceHoursEntry = deleteServiceHoursEntry;

async function toggleServiceHoursBadgePref(checked) {
  try {
    await apiFetch("/service-hours/preferences", {
      method: "PUT",
      body: JSON.stringify({ show_verified_hours_badge: Boolean(checked) })
    });
    serviceHoursMeta.show_verified_hours_badge = Boolean(checked);
    showToast(checked ? "🏅 Verified Service Hours badge is now shown on your public profile." : "🔒 Verified Service Hours badge hidden from your public profile.");
  } catch (err) {
    showToast("❌ " + err.message);
  }
}
window.toggleServiceHoursBadgePref = toggleServiceHoursBadgePref;

async function generateServiceHoursShareLink(isRotate = false) {
  if (isRotate && !confirm("Rotate your counselor verification link? Any previous link you shared will stop working immediately.")) {
    return;
  }
  try {
    const data = await apiFetch("/service-hours/share-token", { method: "POST", body: "{}" });
    serviceHoursMeta.share_token = data.share_token || "";
    serviceHoursMeta.share_url = data.share_url || "";
    renderServiceHoursShareBox();
    showToast(isRotate ? "↻ New counselor verification link generated (previous link revoked)." : "🔗 Shareable counselor verification link created!");
  } catch (err) {
    showToast("❌ " + err.message);
  }
}
window.generateServiceHoursShareLink = generateServiceHoursShareLink;

async function revokeServiceHoursShareLink() {
  if (!confirm("Revoke your counselor verification link? Anyone visiting the current URL will no longer see your transcript.")) {
    return;
  }
  try {
    await apiFetch("/service-hours/share-token", { method: "DELETE" });
    serviceHoursMeta.share_token = "";
    serviceHoursMeta.share_url = "";
    renderServiceHoursShareBox();
    showToast("🔒 Counselor verification link revoked.");
  } catch (err) {
    showToast("❌ " + err.message);
  }
}
window.revokeServiceHoursShareLink = revokeServiceHoursShareLink;

async function copyServiceHoursShareLink() {
  const url = serviceHoursMeta.share_url || ((document.getElementById("sh-share-url-input") || {}).value || "");
  if (!url) return;
  try {
    await navigator.clipboard.writeText(url);
    showToast("📋 Counselor verification link copied to clipboard!");
  } catch (_) {
    const inp = document.getElementById("sh-share-url-input");
    if (inp) {
      inp.focus();
      inp.select();
    }
    showToast("📋 Link selected — press Ctrl+C / Cmd+C to copy.");
  }
}
window.copyServiceHoursShareLink = copyServiceHoursShareLink;

async function exportServiceHoursCsv() {
  try {
    const res = await fetch(`${API_BASE}/service-hours/export`, {
      method: "GET",
      credentials: "same-origin",
      headers: { "X-Requested-With": "GoodDeedsSPA" }
    });
    if (!res.ok) throw new Error("Failed to export CSV.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gooddeeds-service-hours-${(currentUser && currentUser.username) || "log"}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("📥 Service hours CSV downloaded!");
  } catch (err) {
    showToast("❌ " + err.message);
  }
}
window.exportServiceHoursCsv = exportServiceHoursCsv;

function printServiceHoursTranscript() {
  const dtEl = document.getElementById("sh-print-date");
  if (dtEl) dtEl.textContent = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  window.print();
}
window.printServiceHoursTranscript = printServiceHoursTranscript;

/* ---- Space Admin Verification Queue ---- */

async function loadGroupServiceHours(gid) {
  const listEl = document.getElementById("group-service-hours-list");
  const statsEl = document.getElementById("group-service-hours-stats");
  if (!listEl || !gid) return;
  listEl.innerHTML = `<p class="text-center text-stone-600 font-bold py-8">Loading Space service hours...</p>`;
  try {
    const data = await apiFetch(`/groups/${Number(gid)}/service-hours`);
    activeGroupServiceHours = data.entries || [];
    const pendingCnt = Number(data.pending_count || 0);
    const verifiedHrs = Number(data.verified_total_hours || 0);

    const badgeEl = document.getElementById("gtab-hours-badge");
    if (badgeEl) {
      badgeEl.textContent = String(pendingCnt);
      badgeEl.classList.toggle("hidden", pendingCnt <= 0);
    }

    if (statsEl) {
      statsEl.innerHTML = `
        <div class="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 text-center">
          <div class="text-[11px] font-extrabold uppercase text-amber-800">Pending</div>
          <div class="text-xl font-black text-amber-950">${pendingCnt}</div>
        </div>
        <div class="px-4 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center">
          <div class="text-[11px] font-extrabold uppercase text-emerald-800">Verified Total</div>
          <div class="text-xl font-black text-emerald-950">${formatHoursNumber(verifiedHrs)}h</div>
        </div>
      `;
    }

    if (activeGroupServiceHours.length === 0) {
      listEl.innerHTML = `
        <div class="gd-surface-card p-10 text-center space-y-2">
          <div class="text-4xl" aria-hidden="true">✅</div>
          <h3 class="text-xl font-black text-stone-900">No service hours submitted yet</h3>
          <p class="text-sm text-stone-600 font-medium max-w-md mx-auto">When members log volunteer hours associated with this Space, their requests will appear here for one-click verification.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = activeGroupServiceHours.map(e => {
      const isPending = e.status === "PENDING";
      const isSelfEntry = Boolean(currentUser && Number(e.user_id) === Number(currentUser.id));
      const reviewControls = isPending
        ? (isSelfEntry
            ? `<div class="px-3.5 py-2 rounded-xl bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700">🔒 Your own entry — ask another Space Admin to verify</div>`
            : `
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="openReviewServiceHoursModal(${Number(e.id)}, 'verify')" class="sh-action-btn px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-xs sm:text-sm shadow-xs transition">✅ Verify Hours</button>
                <button type="button" onclick="openReviewServiceHoursModal(${Number(e.id)}, 'decline')" class="sh-action-btn px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 font-bold text-xs sm:text-sm transition">↩️ Request Updates</button>
              </div>
            `)
        : `
          <div class="text-xs font-bold text-stone-600 text-right">
            ${e.verifier_username ? `Reviewed by @${escapeHtml(e.verifier_username)}` : ""}
            ${e.verified_at ? `<div>${renderFormattedTimeTag(e.verified_at)}</div>` : ""}
          </div>
        `;

      return `
        <article class="gd-surface-card p-5 border ${isPending ? "border-amber-300 bg-amber-50/20" : "border-stone-200"} flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div class="flex items-start gap-3.5 flex-1 min-w-0">
            <a href="/#/user/${Number(e.user_id)}" class="shrink-0">
              <img src="${escapeHtml(sanitizeSafeHttpUrl(e.student_avatar))}" alt="${escapeHtml(e.student_username || "Member")}" class="w-11 h-11 rounded-full object-cover border-2 border-teal-600">
            </a>
            <div class="space-y-1.5 flex-1 min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                ${getServiceHourStatusBadgeHtml(e.status)}
                <a href="/#/user/${Number(e.user_id)}" class="font-black text-sm text-stone-900 hover:text-teal-700 hover:underline">@${escapeHtml(e.student_username || "Member")}</a>
                <span class="px-2 py-0.5 rounded-md bg-stone-900 text-white text-xs font-black">${formatHoursNumber(e.hours)} hrs</span>
                <span class="text-xs font-bold text-stone-600">📅 ${escapeHtml(e.service_date || "")}</span>
              </div>
              <h3 class="text-base sm:text-lg font-black text-stone-900 break-words">${escapeHtml(e.activity_title || "")}</h3>
              ${e.category ? `<div class="text-xs font-bold text-stone-600">🏷️ ${escapeHtml(e.category)}</div>` : ""}
              ${e.description ? `<p class="text-sm text-stone-700 font-medium leading-relaxed break-words">${escapeHtml(e.description)}</p>` : ""}
              ${e.verifier_note ? `<p class="text-xs font-semibold text-stone-700 bg-stone-100 px-3 py-1.5 rounded-lg inline-block">💬 Note: “${escapeHtml(e.verifier_note)}”</p>` : ""}
            </div>
          </div>
          <div class="shrink-0 flex md:flex-col items-center md:items-end justify-end gap-2">
            ${reviewControls}
          </div>
        </article>
      `;
    }).join("");
  } catch (err) {
    listEl.innerHTML = `<div class="p-6 rounded-2xl bg-red-50 border border-red-200 text-center text-red-800 font-bold">❌ ${escapeHtml(err.message || "Could not load Space service hours.")}</div>`;
  }
}
window.loadGroupServiceHours = loadGroupServiceHours;

function openReviewServiceHoursModal(entryId, action) {
  const entry = activeGroupServiceHours.find(x => Number(x.id) === Number(entryId));
  if (!entry) return;
  pendingReviewServiceHour = { entryId: Number(entryId), action: action === "decline" ? "decline" : "verify" };

  const isVerify = pendingReviewServiceHour.action === "verify";
  const headerEl = document.getElementById("sh-review-modal-header");
  const titleEl = document.getElementById("sh-review-modal-title");
  const subEl = document.getElementById("sh-review-modal-subtitle");
  const summaryEl = document.getElementById("sh-review-entry-summary");
  const noteEl = document.getElementById("sh-review-note");
  const noteHint = document.getElementById("sh-review-note-hint");
  const btnEl = document.getElementById("btn-confirm-review-service-hours");

  if (headerEl) {
    headerEl.className = isVerify
      ? "bg-gradient-to-r from-emerald-700 to-teal-700 px-6 py-5 text-white flex justify-between items-center"
      : "bg-gradient-to-r from-rose-700 to-amber-700 px-6 py-5 text-white flex justify-between items-center";
  }
  if (titleEl) titleEl.textContent = isVerify ? "✅ Verify Service Hours" : "↩️ Request Updates on Hours";
  if (subEl) subEl.textContent = isVerify
    ? "Verified hours will be locked and added to the member's official transcript."
    : "Let the member know what needs clarification so they can edit and resubmit.";
  if (summaryEl) {
    summaryEl.innerHTML = `
      <div class="font-black text-stone-900">@${escapeHtml(entry.student_username || "Member")} • ${formatHoursNumber(entry.hours)} hrs (${escapeHtml(entry.service_date || "")})</div>
      <div class="font-bold text-stone-800">${escapeHtml(entry.activity_title || "")}</div>
      ${entry.description ? `<p class="text-xs text-stone-600 pt-1">${escapeHtml(entry.description)}</p>` : ""}
    `;
  }
  if (noteEl) {
    noteEl.value = "";
    noteEl.required = !isVerify;
    noteEl.placeholder = isVerify
      ? "e.g., Thank you for helping lead our Eastside youth workshop!"
      : "e.g., Please confirm the session date or adjust hours to match the 2-hour shift.";
  }
  if (noteHint) {
    noteHint.textContent = isVerify ? "(optional — shown on the verified transcript)" : "(required — helps the member fix and resubmit)";
  }
  if (btnEl) {
    btnEl.textContent = isVerify ? "✅ Confirm Verification" : "↩️ Send Back for Updates";
    btnEl.className = isVerify
      ? "px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm shadow-md transition touch-target"
      : "px-6 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-black text-sm shadow-md transition touch-target";
  }

  const dlg = document.getElementById("modal-review-service-hours");
  if (dlg) dlg.showModal();
}
window.openReviewServiceHoursModal = openReviewServiceHoursModal;

async function handleReviewServiceHoursSubmit(e) {
  e.preventDefault();
  if (!pendingReviewServiceHour) return;
  const note = ((document.getElementById("sh-review-note") || {}).value || "").trim();
  const btnEl = document.getElementById("btn-confirm-review-service-hours");
  if (btnEl) btnEl.disabled = true;
  try {
    await apiFetch(`/service-hours/${pendingReviewServiceHour.entryId}/review`, {
      method: "POST",
      body: JSON.stringify({ action: pendingReviewServiceHour.action, note })
    });
    closeModal("modal-review-service-hours");
    showToast(pendingReviewServiceHour.action === "verify"
      ? "✅ Service hours verified! The member has been notified."
      : "↩️ Sent back to member with your note.");
    pendingReviewServiceHour = null;
    if (activeGroupId) {
      await loadGroupServiceHours(activeGroupId);
    }
  } catch (err) {
    showToast("❌ " + err.message);
  } finally {
    if (btnEl) btnEl.disabled = false;
  }
}
window.handleReviewServiceHoursSubmit = handleReviewServiceHoursSubmit;

/* ---- Public Read-Only Counselor Verification Transcript ---- */

async function loadPublicVerifyHours(token) {
  const errBox = document.getElementById("verify-hours-error");
  const errMsg = document.getElementById("verify-hours-error-msg");
  const contentBox = document.getElementById("verify-hours-content");
  const entriesBox = document.getElementById("vh-entries-container");
  if (!contentBox || !errBox) return;

  errBox.classList.add("hidden");
  contentBox.classList.remove("hidden");
  if (entriesBox) entriesBox.innerHTML = `<p class="text-center text-stone-600 font-bold py-8">Loading verified transcript...</p>`;

  try {
    const data = await apiFetch(`/service-hours/verify/${encodeURIComponent(token || "")}`);
    const st = data.student || {};
    const entries = data.entries || [];
    const breakdown = data.space_breakdown || [];

    setPageTitle(`${st.username || "Member"} — Verified Service Hours`);
    const av = document.getElementById("vh-student-avatar");
    if (av) {
      if (st.avatar_url) {
        av.src = sanitizeSafeHttpUrl(st.avatar_url);
        av.classList.remove("hidden");
      } else {
        av.classList.add("hidden");
      }
    }
    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(val);
    };
    setEl("vh-student-username", st.username || "Member");
    setEl("vh-verified-as-of", data.verified_as_of || "");
    setEl("vh-total-hours", formatHoursNumber(data.verified_hours || 0));
    setEl("vh-verified-count", `${Number(data.verified_count || 0)} verified ${Number(data.verified_count || 0) === 1 ? "activity" : "activities"}`);

    const bdEl = document.getElementById("vh-space-breakdown");
    if (bdEl) {
      if (breakdown.length > 0) {
        bdEl.innerHTML = `
          <div class="text-xs font-extrabold uppercase tracking-wider text-stone-600">Verified Breakdown by Space / Organization</div>
          <div class="flex flex-wrap gap-2">
            ${breakdown.map(b => `
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-50 border border-teal-200 text-xs font-bold text-teal-950">
                <span>${escapeHtml(b.space_name)}</span>
                <span class="px-1.5 py-0.5 rounded-full bg-teal-700 text-white font-black">${formatHoursNumber(b.hours)}h</span>
              </span>
            `).join("")}
          </div>
        `;
      } else {
        bdEl.innerHTML = "";
      }
    }

    if (entriesBox) {
      if (entries.length === 0) {
        entriesBox.innerHTML = `<p class="text-center text-stone-600 font-semibold py-6 bg-stone-50 rounded-2xl border border-stone-200">No Space-verified service hours are currently recorded on this transcript.</p>`;
      } else {
        entriesBox.innerHTML = `
          <table class="w-full text-left border-collapse text-sm">
            <thead>
              <tr class="border-b-2 border-stone-200 text-xs uppercase tracking-wider text-stone-600">
                <th class="py-2.5 pr-3 font-extrabold">Date</th>
                <th class="py-2.5 px-3 font-extrabold">Organization / Space</th>
                <th class="py-2.5 px-3 font-extrabold">Activity &amp; Notes</th>
                <th class="py-2.5 px-3 font-extrabold text-right">Hours</th>
                <th class="py-2.5 pl-3 font-extrabold">Verified By</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-100">
              ${entries.map(e => `
                <tr class="sh-transcript-row align-top">
                  <td class="py-3 pr-3 font-bold text-stone-800 whitespace-nowrap">${escapeHtml(e.service_date || "")}</td>
                  <td class="py-3 px-3 font-bold text-teal-900">${escapeHtml(e.space_name || "Community Space")}</td>
                  <td class="py-3 px-3">
                    <div class="font-extrabold text-stone-900">${escapeHtml(e.activity_title || "")}</div>
                    ${e.category ? `<div class="text-xs font-semibold text-stone-500">${escapeHtml(e.category)}</div>` : ""}
                    ${e.description ? `<div class="text-xs text-stone-700 mt-0.5">${escapeHtml(e.description)}</div>` : ""}
                    ${e.verifier_note ? `<div class="text-xs text-emerald-800 font-semibold mt-1">Verifier note: “${escapeHtml(e.verifier_note)}”</div>` : ""}
                  </td>
                  <td class="py-3 px-3 text-right font-black text-emerald-900 whitespace-nowrap">${formatHoursNumber(e.hours)}h</td>
                  <td class="py-3 pl-3 text-xs font-semibold text-stone-700 whitespace-nowrap">
                    <div class="font-extrabold text-stone-900">@${escapeHtml(e.verifier_username || "Space Admin")}</div>
                    ${e.verified_at ? `<div class="text-stone-500">${escapeHtml(String(e.verified_at).slice(0, 10))}</div>` : ""}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        `;
      }
    }
  } catch (err) {
    contentBox.classList.add("hidden");
    errBox.classList.remove("hidden");
    if (errMsg) errMsg.textContent = err.message || "This service hours verification link is invalid or has been revoked.";
  }
}
window.loadPublicVerifyHours = loadPublicVerifyHours;

/* ================= IN-APP DIRECT MESSAGES & USER BLOCKING ================= */

function updateMessagesUnreadBadge(count) {
  const badge = document.getElementById("messages-unread-badge");
  if (!badge) return;
  const n = Number(count || 0);
  if (n > 0) {
    badge.textContent = n > 99 ? "99+" : String(n);
    badge.classList.remove("hidden");
  } else {
    badge.classList.add("hidden");
  }
}
window.updateMessagesUnreadBadge = updateMessagesUnreadBadge;

function stopDmPolling() {
  if (dmPollTimer) {
    clearInterval(dmPollTimer);
    dmPollTimer = null;
  }
}
window.stopDmPolling = stopDmPolling;

function startDmPolling() {
  stopDmPolling();
  dmPollTimer = setInterval(() => {
    if (!currentUser || document.hidden) return;
    const viewEl = document.getElementById("view-messages");
    if (!viewEl || viewEl.classList.contains("hidden")) {
      stopDmPolling();
      return;
    }
    if (activeDmThreadId) {
      pollActiveDmMessages();
    } else {
      loadDmInbox(null, null, true);
    }
  }, 6000);
}

function setDmInboxTab(tab) {
  dmInboxTab = tab === "requests" ? "requests" : "all";
  const tabAll = document.getElementById("dm-tab-all");
  const tabReq = document.getElementById("dm-tab-requests");
  if (tabAll) {
    tabAll.className = dmInboxTab === "all"
      ? "flex-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-teal-700 text-white transition"
      : "flex-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-stone-100 text-stone-700 hover:bg-stone-200 transition";
  }
  if (tabReq) {
    tabReq.className = dmInboxTab === "requests"
      ? "flex-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-teal-700 text-white transition inline-flex items-center justify-center gap-1.5"
      : "flex-1 px-3 py-2 rounded-xl text-xs font-extrabold bg-stone-100 text-stone-700 hover:bg-stone-200 transition inline-flex items-center justify-center gap-1.5";
  }
  renderDmThreadsList();
}
window.setDmInboxTab = setDmInboxTab;

function backToDmInboxMobile() {
  const inboxPane = document.getElementById("dm-inbox-pane");
  const threadPane = document.getElementById("dm-thread-pane");
  if (inboxPane) inboxPane.classList.remove("hidden");
  if (threadPane) {
    threadPane.classList.add("hidden");
    threadPane.classList.remove("flex");
  }
  activeDmThreadId = null;
  activeDmThreadMeta = null;
  activeDmLastMsgId = 0;
  try { window.history.replaceState(null, "", "/#/messages"); } catch (_) {}
  loadDmInbox(null, null, true);
}
window.backToDmInboxMobile = backToDmInboxMobile;

function renderDmThreadsList() {
  const container = document.getElementById("dm-threads-list");
  if (!container) return;
  const reqCount = dmThreadsCache.filter(t => t.is_incoming_request && !t.is_blocked_by_me).length;
  const reqBadge = document.getElementById("dm-requests-tab-badge");
  if (reqBadge) {
    if (reqCount > 0) {
      reqBadge.textContent = String(reqCount);
      reqBadge.classList.remove("hidden");
    } else {
      reqBadge.classList.add("hidden");
    }
  }

  const filtered = dmInboxTab === "requests"
    ? dmThreadsCache.filter(t => t.is_incoming_request)
    : dmThreadsCache;

  if (filtered.length === 0) {
    container.innerHTML = dmInboxTab === "requests"
      ? `<div class="p-6 text-center space-y-1"><p class="text-sm font-bold text-stone-600">No pending message requests</p><p class="text-xs text-stone-500">First-time messages from new members appear here for your approval.</p></div>`
      : `<div class="p-6 text-center space-y-2"><p class="text-sm font-bold text-stone-600">No direct messages yet</p><p class="text-xs text-stone-500">Start a private conversation with any member or community volunteer.</p><button type="button" onclick="openNewDmModal()" class="mt-2 px-4 py-2 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs transition">✏️ New Message</button></div>`;
    return;
  }

  container.innerHTML = filtered.map(t => {
    const other = t.other_user || {};
    const isActive = Number(t.id) === Number(activeDmThreadId);
    const safeAv = escapeHtml(sanitizeSafeHttpUrl(other.avatar_url, "/assets/avatars/avatar-1.svg"));
    const preview = t.last_message ? String(t.last_message.body || "").replace(/\s+/g, " ").trim() : "No messages yet";
    const previewShort = preview.length > 68 ? preview.slice(0, 68) + "…" : preview;
    const whenText = typeof formatRelativeTimestamp === "function"
      ? formatRelativeTimestamp(t.last_message_at || t.created_at)
      : escapeHtml(String(t.last_message_at || "").slice(0, 16));
    let pill = "";
    if (t.is_blocked_by_me) {
      pill = `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-red-100 text-red-800">Blocked</span>`;
    } else if (t.is_incoming_request) {
      pill = `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900">Request</span>`;
    } else if (t.is_outgoing_request) {
      pill = `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-stone-200 text-stone-700">Pending</span>`;
    } else if (Number(t.unread_count || 0) > 0) {
      pill = `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-teal-700 text-white">${Number(t.unread_count)}</span>`;
    }

    return `
      <button type="button" onclick="openDmThread(${Number(t.id)})" class="w-full text-left px-4 py-3.5 hover:bg-teal-50/50 transition flex items-start gap-3 ${isActive ? "bg-teal-50/90 border-l-4 border-teal-700" : (Number(t.unread_count || 0) > 0 ? "bg-white font-semibold" : "bg-transparent")}">
        <img src="${safeAv}" alt="${escapeHtml(other.username || "Member")}" class="w-10 h-10 rounded-full object-cover border border-stone-200 shrink-0 mt-0.5">
        <div class="flex-1 min-w-0 space-y-0.5">
          <div class="flex items-center justify-between gap-2">
            <span class="font-extrabold text-sm text-stone-900 truncate">@${escapeHtml(other.username || "member")}</span>
            <span class="text-[11px] font-semibold text-stone-500 shrink-0">${escapeHtml(whenText)}</span>
          </div>
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs text-stone-600 truncate">${escapeHtml(previewShort)}</p>
            ${pill}
          </div>
        </div>
      </button>
    `;
  }).join("");
}

async function loadDmInbox(selectThreadId = null, prefillUserId = null, silent = false) {
  if (!currentUser) return;
  try {
    const data = await apiFetch("/messages/threads");
    dmThreadsCache = (data && Array.isArray(data.threads)) ? data.threads : [];
    updateMessagesUnreadBadge(data ? data.total_badge : 0);
    renderDmThreadsList();

    if (selectThreadId) {
      await openDmThread(Number(selectThreadId));
    } else if (prefillUserId) {
      const existing = dmThreadsCache.find(t => t.other_user && Number(t.other_user.id) === Number(prefillUserId));
      if (existing) {
        await openDmThread(Number(existing.id));
      } else {
        openNewDmModal(Number(prefillUserId));
      }
    } else if (activeDmThreadId && dmThreadsCache.some(t => Number(t.id) === Number(activeDmThreadId))) {
      // keep active thread displayed
    } else {
      const emptyEl = document.getElementById("dm-empty-state");
      const activeEl = document.getElementById("dm-active-thread");
      if (emptyEl) emptyEl.classList.remove("hidden");
      if (activeEl) activeEl.classList.add("hidden");
    }
    startDmPolling();
  } catch (err) {
    if (!silent) showToast("❌ " + (err.message || "Could not load direct messages."));
  }
}
window.loadDmInbox = loadDmInbox;

function renderDmMessageBubble(m) {
  const isMine = currentUser && Number(m.sender_id) === Number(currentUser.id);
  const whenText = typeof formatRelativeTimestamp === "function"
    ? formatRelativeTimestamp(m.created_at)
    : escapeHtml(String(m.created_at || "").slice(0, 16));
  const reportBtn = !isMine
    ? `<button type="button" onclick="openReportModal('DM', ${Number(m.id)})" class="text-[11px] font-bold text-stone-500 hover:text-red-700 inline-flex items-center gap-0.5 ml-2" aria-label="Report this direct message" title="Report message">🚩 Report</button>`
    : "";
  return `
    <div class="flex flex-col ${isMine ? "items-end" : "items-start"}" data-dm-msg-id="${Number(m.id)}">
      <div class="max-w-[85%] sm:max-w-[75%] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-2xs ${isMine ? "dm-bubble-mine" : "dm-bubble-theirs"}">${escapeHtml(m.body || "")}</div>
      <div class="mt-1 px-1 flex items-center text-[11px] font-semibold text-stone-500">
        <span>${isMine ? "You" : "@" + escapeHtml(m.sender_name || "member")} • ${escapeHtml(whenText)}</span>
        ${reportBtn}
      </div>
    </div>
  `;
}

function syncActiveDmThreadChrome(thread) {
  activeDmThreadMeta = thread;
  const other = thread.other_user || {};
  const avEl = document.getElementById("dm-partner-avatar");
  if (avEl) {
    avEl.src = sanitizeSafeHttpUrl(other.avatar_url, "/assets/avatars/avatar-1.svg");
    avEl.alt = other.username || "Member";
  }
  const linkEl = document.getElementById("dm-partner-link");
  if (linkEl) {
    linkEl.textContent = `@${other.username || "member"}`;
    linkEl.href = `/#/user/${Number(other.id || 0)}`;
  }
  const subEl = document.getElementById("dm-partner-sub");
  if (subEl) {
    if (thread.volunteer_connection) {
      subEl.textContent = `🤝 Volunteer Connection • ${thread.volunteer_connection.help_category || "Community Support"} (${thread.volunteer_connection.status || "PENDING"})`;
    } else if (thread.status === "PENDING_REQUEST") {
      subEl.textContent = thread.is_incoming_request ? "Incoming message request" : "Pending acceptance";
    } else {
      subEl.textContent = "Private conversation • Personal emails stay hidden";
    }
  }

  const blockBtn = document.getElementById("btn-dm-block-toggle");
  if (blockBtn) {
    if (thread.is_blocked_by_me) {
      blockBtn.textContent = "✓ Unblock";
      blockBtn.className = "px-3 py-1.5 rounded-xl border border-stone-300 bg-stone-200 hover:bg-stone-300 text-stone-800 font-extrabold text-xs transition touch-target";
    } else {
      blockBtn.textContent = "🚫 Block";
      blockBtn.className = "px-3 py-1.5 rounded-xl border border-stone-300 bg-white hover:bg-red-50 hover:border-red-300 hover:text-red-700 text-stone-700 font-bold text-xs transition touch-target";
    }
  }

  const reqBanner = document.getElementById("dm-request-banner");
  if (reqBanner) {
    if (thread.is_incoming_request && !thread.is_blocked_by_me) {
      reqBanner.classList.remove("hidden");
      reqBanner.innerHTML = `
        <div class="text-xs sm:text-sm font-bold text-amber-950">
          ✉️ <strong>@${escapeHtml(other.username || "member")}</strong> sent you a message request. They can't send more messages until you accept.
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" id="btn-dm-accept-request" onclick="respondDmRequest(${Number(thread.id)}, 'accept')" class="px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-extrabold text-xs transition touch-target">✓ Accept</button>
          <button type="button" id="btn-dm-decline-request" onclick="respondDmRequest(${Number(thread.id)}, 'decline')" class="px-4 py-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-bold text-xs transition touch-target">Decline</button>
          <button type="button" onclick="toggleBlockActiveDmPartner()" class="px-3.5 py-1.5 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 font-bold text-xs transition touch-target">🚫 Block</button>
        </div>
      `;
    } else if (thread.is_outgoing_request && !thread.is_blocked_by_me && !thread.is_blocked_by_other) {
      reqBanner.classList.remove("hidden");
      reqBanner.innerHTML = `
        <div class="text-xs sm:text-sm font-semibold text-stone-700">
          ⏳ Message request sent to <strong>@${escapeHtml(other.username || "member")}</strong>. You can send follow-up messages as soon as they accept.
        </div>
      `;
    } else {
      reqBanner.classList.add("hidden");
      reqBanner.innerHTML = "";
    }
  }

  const statusBanner = document.getElementById("dm-status-banner");
  if (statusBanner) {
    if (thread.is_blocked_by_me) {
      statusBanner.classList.remove("hidden");
      statusBanner.innerHTML = `🚫 You have blocked @${escapeHtml(other.username || "member")}. <button type="button" onclick="toggleBlockActiveDmPartner()" class="underline font-black text-teal-800 ml-1">Unblock</button> to message again.`;
    } else if (thread.is_blocked_by_other || (other && Number(other.is_banned || 0) === 1)) {
      statusBanner.classList.remove("hidden");
      statusBanner.textContent = "This conversation is currently unavailable for new messages.";
    } else if (thread.status === "DECLINED" && !thread.can_send) {
      statusBanner.classList.remove("hidden");
      statusBanner.textContent = "This message request was declined.";
    } else {
      statusBanner.classList.add("hidden");
      statusBanner.textContent = "";
    }
  }

  const replyForm = document.getElementById("dm-reply-form");
  if (replyForm) {
    replyForm.classList.toggle("hidden", !thread.can_send);
  }
}

async function openDmThread(threadId) {
  if (!currentUser || !threadId) return;
  activeDmThreadId = Number(threadId);
  activeDmLastMsgId = 0;

  // Responsive mobile switch: show thread pane, hide inbox pane on narrow screens (<1024px)
  const inboxPane = document.getElementById("dm-inbox-pane");
  const threadPane = document.getElementById("dm-thread-pane");
  if (threadPane) {
    threadPane.classList.remove("hidden");
    threadPane.classList.add("flex");
  }
  if (inboxPane && window.innerWidth < 1024) {
    inboxPane.classList.add("hidden");
  }

  const emptyEl = document.getElementById("dm-empty-state");
  const activeEl = document.getElementById("dm-active-thread");
  if (emptyEl) emptyEl.classList.add("hidden");
  if (activeEl) activeEl.classList.remove("hidden");

  try {
    window.history.replaceState(null, "", `/#/messages/${activeDmThreadId}`);
  } catch (_) {}

  try {
    const data = await apiFetch(`/messages/threads/${activeDmThreadId}`);
    if (!data || !data.thread) return;
    syncActiveDmThreadChrome(data.thread);

    const msgs = Array.isArray(data.messages) ? data.messages : [];
    const listEl = document.getElementById("dm-messages-list");
    if (listEl) {
      if (msgs.length === 0) {
        listEl.innerHTML = `<p class="text-center text-sm text-stone-400 font-semibold py-8">No messages in this thread yet.</p>`;
      } else {
        listEl.innerHTML = msgs.map(renderDmMessageBubble).join("");
        activeDmLastMsgId = Number(msgs[msgs.length - 1].id || 0);
        listEl.scrollTop = listEl.scrollHeight;
      }
    }

    // Clear unread count locally in inbox list & refresh badges
    const idx = dmThreadsCache.findIndex(t => Number(t.id) === activeDmThreadId);
    if (idx !== -1) dmThreadsCache[idx].unread_count = 0;
    renderDmThreadsList();
    loadNotifications(false);
    startDmPolling();
  } catch (err) {
    showToast("❌ " + (err.message || "Could not open conversation."));
  }
}
window.openDmThread = openDmThread;

async function pollActiveDmMessages() {
  if (!currentUser || !activeDmThreadId) return;
  try {
    const data = await apiFetch(`/messages/threads/${activeDmThreadId}?after_id=${activeDmLastMsgId}`);
    if (!data || !data.thread) return;
    syncActiveDmThreadChrome(data.thread);
    const newMsgs = Array.isArray(data.messages) ? data.messages : [];
    if (newMsgs.length > 0) {
      const listEl = document.getElementById("dm-messages-list");
      if (listEl) {
        const atBottom = (listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight) < 80;
        newMsgs.forEach(m => {
          if (!listEl.querySelector(`[data-dm-msg-id="${Number(m.id)}"]`)) {
            listEl.insertAdjacentHTML("beforeend", renderDmMessageBubble(m));
          }
          activeDmLastMsgId = Math.max(activeDmLastMsgId, Number(m.id || 0));
        });
        if (atBottom) listEl.scrollTop = listEl.scrollHeight;
      }
      loadDmInbox(null, null, true);
    }
  } catch (_) {}
}

function handleDmInputKeydown(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    const form = document.getElementById("dm-reply-form");
    if (form) form.requestSubmit();
  }
}
window.handleDmInputKeydown = handleDmInputKeydown;

async function handleDmReplySubmit(event) {
  event.preventDefault();
  if (!activeDmThreadId) return;
  const input = document.getElementById("dm-reply-input");
  const btn = document.getElementById("btn-dm-send");
  const body = (input ? input.value : "").trim();
  if (!body) return;
  if (btn) btn.disabled = true;
  try {
    const data = await apiFetch(`/messages/threads/${activeDmThreadId}/messages`, {
      method: "POST",
      body: { body }
    });
    if (input) input.value = "";
    if (data && data.message) {
      const listEl = document.getElementById("dm-messages-list");
      if (listEl) {
        if (!listEl.querySelector(`[data-dm-msg-id="${Number(data.message.id)}"]`)) {
          listEl.insertAdjacentHTML("beforeend", renderDmMessageBubble(data.message));
        }
        activeDmLastMsgId = Math.max(activeDmLastMsgId, Number(data.message.id || 0));
        listEl.scrollTop = listEl.scrollHeight;
      }
    }
    await openDmThread(activeDmThreadId);
    loadDmInbox(null, null, true);
  } catch (err) {
    showToast("❌ " + (err.message || "Could not send message."));
  } finally {
    if (btn) btn.disabled = false;
  }
}
window.handleDmReplySubmit = handleDmReplySubmit;

async function respondDmRequest(threadId, action) {
  try {
    const data = await apiFetch(`/messages/threads/${Number(threadId)}/respond`, {
      method: "POST",
      body: { action }
    });
    showToast(action === "accept" ? "✅ " + (data.message || "Message request accepted!") : "Message request declined.");
    if (action === "decline") {
      activeDmThreadId = null;
      activeDmThreadMeta = null;
      await loadDmInbox(null, null, true);
      backToDmInboxMobile();
    } else {
      await loadDmInbox(Number(threadId), null, true);
    }
    loadNotifications(false);
  } catch (err) {
    showToast("❌ " + (err.message || "Could not update message request."));
  }
}
window.respondDmRequest = respondDmRequest;

async function toggleBlockActiveDmPartner() {
  if (!activeDmThreadMeta || !activeDmThreadMeta.other_user) return;
  const other = activeDmThreadMeta.other_user;
  const shouldBlock = !activeDmThreadMeta.is_blocked_by_me;
  if (shouldBlock && !confirm(`Block @${other.username}? They will no longer be able to send you direct messages or volunteer requests.`)) {
    return;
  }
  try {
    const data = await apiFetch(`/users/${Number(other.id)}/block`, {
      method: shouldBlock ? "POST" : "DELETE"
    });
    showToast(shouldBlock ? `🚫 ${data.message || "Member blocked."}` : `✓ ${data.message || "Member unblocked."}`);
    await openDmThread(activeDmThreadId);
    loadDmInbox(null, null, true);
    loadNotifications(false);
  } catch (err) {
    showToast("❌ " + (err.message || "Could not update block status."));
  }
}
window.toggleBlockActiveDmPartner = toggleBlockActiveDmPartner;

async function toggleBlockUserFromProfile(targetUid, username, shouldBlock) {
  if (!currentUser) return;
  if (shouldBlock && !confirm(`Block @${username}? They will no longer be able to send you direct messages or volunteer requests.`)) {
    return;
  }
  try {
    const data = await apiFetch(`/users/${Number(targetUid)}/block`, {
      method: shouldBlock ? "POST" : "DELETE"
    });
    showToast(shouldBlock ? `🚫 ${data.message || "Member blocked."}` : `✓ ${data.message || "Member unblocked."}`);
    loadUserProfile(targetUid);
    loadNotifications(false);
  } catch (err) {
    showToast("❌ " + (err.message || "Could not update block status."));
  }
}
window.toggleBlockUserFromProfile = toggleBlockUserFromProfile;

async function loadBlockedUsersInEditProfile() {
  const listEl = document.getElementById("eprof-blocked-users-list");
  if (!listEl || !currentUser) return;
  try {
    const data = await apiFetch("/blocks");
    const blocked = (data && Array.isArray(data.blocked_users)) ? data.blocked_users : [];
    if (blocked.length === 0) {
      listEl.innerHTML = `<p class="text-stone-400">No blocked members.</p>`;
      return;
    }
    listEl.innerHTML = blocked.map(b => `
      <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200">
        <span class="font-bold text-stone-800">@${escapeHtml(b.username)}</span>
        <button type="button" onclick="unblockFromEditProfile(${Number(b.id)})" class="px-3 py-1 rounded-lg bg-white hover:bg-stone-200 border border-stone-300 text-stone-700 font-bold text-xs transition">Unblock</button>
      </div>
    `).join("");
  } catch (_) {}
}

async function unblockFromEditProfile(targetUid) {
  try {
    const data = await apiFetch(`/users/${Number(targetUid)}/block`, { method: "DELETE" });
    showToast(`✓ ${data.message || "Member unblocked."}`);
    loadBlockedUsersInEditProfile();
  } catch (err) {
    showToast("❌ " + (err.message || "Could not unblock member."));
  }
}
window.unblockFromEditProfile = unblockFromEditProfile;

async function startOrOpenDmWithUser(targetUid, username = "") {
  if (!currentUser) {
    showToast("Please log in to send direct messages.");
    openModal("modal-login");
    return;
  }
  try {
    const data = await apiFetch("/messages/threads");
    const threads = (data && Array.isArray(data.threads)) ? data.threads : [];
    const existing = threads.find(t => t.other_user && Number(t.other_user.id) === Number(targetUid));
    if (existing) {
      navigateTo(`/messages/${Number(existing.id)}`);
      return;
    }
  } catch (_) {}
  openNewDmModal(Number(targetUid), username);
}
window.startOrOpenDmWithUser = startOrOpenDmWithUser;

function selectNewDmVolunteerTopic(btnEl) {
  const topicInput = document.getElementById("new-dm-volunteer-topic");
  const chipsWrap = document.getElementById("new-dm-volunteer-topic-chips");
  if (!topicInput || !btnEl) return;
  const val = String(btnEl.dataset.topic || "").trim();
  const nextVal = (topicInput.value === val) ? "" : val;
  topicInput.value = nextVal;
  if (chipsWrap) {
    chipsWrap.querySelectorAll("button[data-topic]").forEach(el => {
      const active = (el.dataset.topic === nextVal && nextVal !== "");
      el.className = active
        ? "px-2.5 py-1 rounded-full text-xs font-extrabold bg-teal-700 text-white border border-teal-700 transition"
        : "px-2.5 py-1 rounded-full text-xs font-bold bg-white hover:bg-teal-50 text-teal-900 border border-teal-200 transition";
    });
  }
}
window.selectNewDmVolunteerTopic = selectNewDmVolunteerTopic;

function clearNewDmVolunteerContext() {
  const ctxBox = document.getElementById("new-dm-volunteer-context");
  const topicsWrap = document.getElementById("new-dm-volunteer-topics-wrap");
  const chipsWrap = document.getElementById("new-dm-volunteer-topic-chips");
  const topicInput = document.getElementById("new-dm-volunteer-topic");
  const titleEl = document.getElementById("new-dm-modal-title");
  const bodyEl = document.getElementById("new-dm-body");
  if (ctxBox) ctxBox.classList.add("hidden");
  if (topicsWrap) topicsWrap.classList.add("hidden");
  if (chipsWrap) chipsWrap.innerHTML = "";
  if (topicInput) topicInput.value = "";
  if (titleEl) titleEl.textContent = "💬 New Direct Message";
  if (bodyEl) bodyEl.placeholder = "Say hello or share how you'd like to connect...";
}

async function openNewDmModal(preselectUid = null, preselectUsername = "", volunteerContext = null) {
  if (!currentUser) {
    showToast("Please log in to send direct messages.");
    openModal("modal-login");
    return;
  }
  const hiddenId = document.getElementById("new-dm-recipient-id");
  const pickerWrap = document.getElementById("new-dm-picker-wrap");
  const selWrap = document.getElementById("new-dm-selected-recipient");
  const searchEl = document.getElementById("new-dm-search");
  const bodyEl = document.getElementById("new-dm-body");
  if (hiddenId) hiddenId.value = "";
  if (searchEl) searchEl.value = "";
  if (bodyEl) bodyEl.value = "";
  if (pickerWrap) pickerWrap.classList.remove("hidden");
  if (selWrap) {
    selWrap.classList.add("hidden");
    selWrap.innerHTML = "";
  }
  clearNewDmVolunteerContext();

  try {
    const res = await apiFetch("/users");
    dmMemberDirectoryCache = ((res && Array.isArray(res.users)) ? res.users : [])
      .filter(u => Number(u.id) !== Number(currentUser.id));
  } catch (_) {
    dmMemberDirectoryCache = [];
  }

  if (preselectUid) {
    const found = dmMemberDirectoryCache.find(u => Number(u.id) === Number(preselectUid));
    const displayName = found ? found.username : (preselectUsername || `member_${preselectUid}`);
    const displayAv = (volunteerContext && volunteerContext.avatar_url)
      || (found && found.avatar_url)
      || "/assets/avatars/avatar-1.svg";
    selectNewDmRecipient(Number(preselectUid), displayName, displayAv);

    if (volunteerContext && typeof volunteerContext === "object") {
      const ctxBox = document.getElementById("new-dm-volunteer-context");
      const headlineEl = document.getElementById("new-dm-volunteer-headline");
      const topicsWrap = document.getElementById("new-dm-volunteer-topics-wrap");
      const chipsWrap = document.getElementById("new-dm-volunteer-topic-chips");
      const titleEl = document.getElementById("new-dm-modal-title");
      if (titleEl) titleEl.textContent = `💬 Message ${displayName}`;
      if (headlineEl) {
        const availStr = volunteerContext.availability ? ` · 🕒 ${volunteerContext.availability}` : "";
        headlineEl.textContent = `${volunteerContext.headline || "Community Volunteer"}${availStr}`;
      }
      if (ctxBox) ctxBox.classList.remove("hidden");
      const cats = Array.isArray(volunteerContext.help_categories) ? volunteerContext.help_categories.filter(Boolean) : [];
      if (cats.length > 0 && topicsWrap && chipsWrap) {
        topicsWrap.classList.remove("hidden");
        chipsWrap.innerHTML = cats.map(c => `
          <button type="button" data-topic="${escapeHtml(c)}" onclick="selectNewDmVolunteerTopic(this)" class="px-2.5 py-1 rounded-full text-xs font-bold bg-white hover:bg-teal-50 text-teal-900 border border-teal-200 transition">${escapeHtml(c)}</button>
        `).join("");
      }
      if (bodyEl) {
        bodyEl.placeholder = "Share a quick note about how they can help and your preferred timing...";
      }
    }
  } else {
    filterNewDmRecipients("");
  }
  openModal("modal-new-dm");
}
window.openNewDmModal = openNewDmModal;

function filterNewDmRecipients(query) {
  const resultsEl = document.getElementById("new-dm-results");
  if (!resultsEl) return;
  const q = String(query || "").trim().toLowerCase().replace(/^@/, "");
  const matches = dmMemberDirectoryCache
    .filter(u => !q || String(u.username || "").toLowerCase().includes(q))
    .slice(0, 12);
  if (matches.length === 0) {
    resultsEl.innerHTML = `<p class="px-3.5 py-3 text-xs font-semibold text-stone-400">No matching members found.</p>`;
    return;
  }
  resultsEl.innerHTML = matches.map(u => {
    const safeAv = escapeHtml(sanitizeSafeHttpUrl(u.avatar_url, "/assets/avatars/avatar-1.svg"));
    return `
      <button type="button" data-uid="${Number(u.id)}" data-uname="${escapeHtml(u.username || "")}" data-av="${safeAv}" onclick="selectNewDmRecipient(Number(this.dataset.uid), this.dataset.uname, this.dataset.av)" class="w-full text-left px-3.5 py-2.5 hover:bg-teal-50 flex items-center gap-2.5 transition">
        <img src="${safeAv}" alt="${escapeHtml(u.username || "")}" class="w-8 h-8 rounded-full object-cover border border-stone-200 shrink-0">
        <div class="min-w-0">
          <div class="text-sm font-extrabold text-stone-900 truncate">@${escapeHtml(u.username || "")}</div>
          ${u.bio ? `<div class="text-xs text-stone-500 truncate">${escapeHtml(u.bio)}</div>` : ""}
        </div>
      </button>
    `;
  }).join("");
}
window.filterNewDmRecipients = filterNewDmRecipients;

function selectNewDmRecipient(uid, username, avatarUrl) {
  const hiddenId = document.getElementById("new-dm-recipient-id");
  const pickerWrap = document.getElementById("new-dm-picker-wrap");
  const selWrap = document.getElementById("new-dm-selected-recipient");
  if (hiddenId) hiddenId.value = String(uid);
  if (pickerWrap) pickerWrap.classList.add("hidden");
  if (selWrap) {
    const safeAv = escapeHtml(sanitizeSafeHttpUrl(avatarUrl, "/assets/avatars/avatar-1.svg"));
    selWrap.classList.remove("hidden");
    selWrap.innerHTML = `
      <div class="flex items-center gap-2.5 min-w-0">
        <img src="${safeAv}" alt="${escapeHtml(username)}" class="w-9 h-9 rounded-full object-cover border border-teal-300 shrink-0">
        <div class="min-w-0">
          <div class="text-xs font-bold text-teal-800 uppercase tracking-wider">Sending to</div>
          <div class="text-sm font-black text-stone-900 truncate">@${escapeHtml(username)}</div>
        </div>
      </div>
      <button type="button" onclick="clearNewDmRecipient()" class="text-xs font-bold text-stone-600 hover:text-stone-900 underline shrink-0">Change</button>
    `;
  }
}
window.selectNewDmRecipient = selectNewDmRecipient;

function clearNewDmRecipient() {
  const hiddenId = document.getElementById("new-dm-recipient-id");
  const pickerWrap = document.getElementById("new-dm-picker-wrap");
  const selWrap = document.getElementById("new-dm-selected-recipient");
  if (hiddenId) hiddenId.value = "";
  if (pickerWrap) pickerWrap.classList.remove("hidden");
  if (selWrap) {
    selWrap.classList.add("hidden");
    selWrap.innerHTML = "";
  }
  clearNewDmVolunteerContext();
  filterNewDmRecipients(document.getElementById("new-dm-search")?.value || "");
}
window.clearNewDmRecipient = clearNewDmRecipient;

async function handleNewDmSubmit(event) {
  event.preventDefault();
  const recipId = Number(document.getElementById("new-dm-recipient-id")?.value || 0);
  const rawBody = (document.getElementById("new-dm-body")?.value || "").trim();
  const volTopic = (document.getElementById("new-dm-volunteer-topic")?.value || "").trim();
  if (!recipId) {
    showToast("❌ Please select a member to message.");
    return;
  }
  if (!rawBody) {
    showToast("❌ Please enter a message.");
    return;
  }
  const body = volTopic ? `🤝 Regarding: ${volTopic}\n\n${rawBody}` : rawBody;
  const btn = document.getElementById("btn-submit-new-dm");
  if (btn) btn.disabled = true;
  try {
    const data = await apiFetch("/messages/threads", {
      method: "POST",
      body: { recipient_id: recipId, body }
    });
    closeModal("modal-new-dm");
    showToast(data.is_request ? "💬 Message request sent!" : "💬 Message sent!");
    navigateTo(`/messages/${Number(data.thread_id)}`);
  } catch (err) {
    showToast("❌ " + (err.message || "Could not send message."));
  } finally {
    if (btn) btn.disabled = false;
  }
}
window.handleNewDmSubmit = handleNewDmSubmit;

/* ================= COPY LINK & FIRST-RUN ONBOARDING CHECKLIST ================= */

function copyItemShareLink(relativeLink) {
  const rel = String(relativeLink || "/#/feed");
  const fullUrl = rel.startsWith("http") ? rel : `${window.location.origin}${rel.startsWith("/") ? rel : "/" + rel}`;
  const fallbackCopy = () => {
    try {
      const ta = document.createElement("textarea");
      ta.value = fullUrl;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast("🔗 Link copied to clipboard!");
    } catch (_) {
      window.location.hash = rel.replace(/^\/#/, "#");
    }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(fullUrl).then(
      () => showToast("🔗 Link copied to clipboard!"),
      () => fallbackCopy()
    );
  } else {
    fallbackCopy();
  }
}
window.copyItemShareLink = copyItemShareLink;

function _getOnboardingDismissKey() {
  return currentUser ? `gd_onboarding_dismissed_${currentUser.id}` : "";
}

function dismissOnboardingChecklist() {
  const key = _getOnboardingDismissKey();
  if (key) {
    try { localStorage.setItem(key, "1"); } catch (_) {}
  }
  const card = document.getElementById("onboarding-checklist-card");
  if (card) {
    card.classList.add("hidden");
    card.innerHTML = "";
  }
}
window.dismissOnboardingChecklist = dismissOnboardingChecklist;

async function loadOnboardingChecklist() {
  const card = document.getElementById("onboarding-checklist-card");
  if (!card) return;
  if (!currentUser) {
    card.classList.add("hidden");
    card.innerHTML = "";
    return;
  }
  const key = _getOnboardingDismissKey();
  try {
    if (key && localStorage.getItem(key) === "1") {
      card.classList.add("hidden");
      return;
    }
  } catch (_) {}

  try {
    const data = await apiFetch("/onboarding/status");
    if (!data || !data.steps || data.all_done) {
      card.classList.add("hidden");
      card.innerHTML = "";
      return;
    }
    const st = data.steps;
    const items = [
      {
        done: Boolean(st.customize_profile),
        title: data.is_generic_handle ? `Pick your display name & photo` : "Personalize your profile",
        sub: data.is_generic_handle ? `Currently @${currentUser.username} — choose any name you like.` : "Username & bio look great!",
        action: "openEditProfileModal()",
        cta: "Edit Profile"
      },
      {
        done: Boolean(st.join_space),
        title: "Join a Community Space",
        sub: "Connect with neighbors around causes you care about.",
        action: "navigateTo('/groups')",
        cta: "Browse Spaces"
      },
      {
        done: Boolean(st.give_kudos),
        title: "Give one Public Kudos",
        sub: "Celebrate someone who brightened your day.",
        action: "openModal('modal-kudos')",
        cta: "Give Kudos"
      },
      {
        done: Boolean(st.volunteer_listing),
        title: "List how you can help",
        sub: "Optional — share a skill or lend a hand when you can.",
        action: "openVolunteerProfileModal()",
        cta: "List Skills"
      }
    ];
    const doneCnt = Number(data.completed_count || 0);
    const totalCnt = Number(data.total_steps || items.length);
    const pct = Math.round((doneCnt / Math.max(1, totalCnt)) * 100);

    card.classList.remove("hidden");
    card.innerHTML = `
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-xs font-semibold text-teal-800">Welcome to GoodDeeds</span>
            <span class="text-stone-300" aria-hidden="true">·</span>
            <span class="text-xs font-medium text-stone-600">${doneCnt} of ${totalCnt} completed</span>
          </div>
          <h2 class="text-lg sm:text-xl font-semibold text-stone-900 font-heading">Get started in a few quick steps</h2>
        </div>
        <button type="button" id="btn-dismiss-onboarding" onclick="dismissOnboardingChecklist()" class="px-3 py-1 rounded-full text-xs font-medium text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition" aria-label="Dismiss getting started checklist">Dismiss ✕</button>
      </div>
      <div class="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden" aria-hidden="true">
        <div class="h-full rounded-full bg-teal-700 transition-all duration-300" style="width:${pct}%"></div>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        ${items.map(it => `
          <div class="p-3.5 rounded-xl border ${it.done ? "bg-[#f0f8f6] border-teal-200/70" : "bg-[#faf8f4] border-stone-200"} flex flex-col justify-between gap-2.5">
            <div class="flex items-start gap-2.5">
              <span class="shrink-0 mt-0.5 ${it.done ? "text-teal-700" : "text-stone-400"}" aria-hidden="true">${it.done ? gdIcon("check", "w-4 h-4") : gdIcon("circle", "w-4 h-4")}</span>
              <div class="min-w-0 space-y-0.5">
                <div class="text-sm font-semibold ${it.done ? "text-teal-900 line-through decoration-teal-700/40" : "text-stone-900"}">${escapeHtml(it.title)}</div>
                <p class="text-xs text-stone-600 leading-snug">${escapeHtml(it.sub)}</p>
              </div>
            </div>
            ${it.done ? "" : `<button type="button" onclick="${it.action}" class="self-start px-3 py-1.5 rounded-full bg-teal-700 hover:bg-teal-800 text-white font-semibold text-xs transition">${escapeHtml(it.cta)} →</button>`}
          </div>
        `).join("")}
      </div>
    `;
  } catch (_) {}
}
window.loadOnboardingChecklist = loadOnboardingChecklist;




