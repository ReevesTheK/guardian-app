(() => {
  "use strict";

  const DEFAULT_RULES = {
    blocked: [],
    review: [],
    allowed: []
  };
  const STORAGE_KEY = "guardian-domain-rules-v1";
  const GROUPS = {
    messaging: ["t.me", "telegram.me", "telegram.dog", "wa.me", "whatsapp.com", "chat.whatsapp.com", "signal.me", "discord.gg", "discord.com", "eitaa.com", "rubika.ir", "ble.ir", "splus.ir", "bale.ai"],
    social: ["instagram.com", "instagr.am", "facebook.com", "fb.com", "x.com", "twitter.com", "tiktok.com", "youtube.com", "youtu.be", "linkedin.com", "pinterest.com", "threads.net", "snapchat.com"],
    shorteners: ["bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "shorturl.at", "rb.gy", "rebrand.ly"]
  };
  const LABELS = { messaging: "پیام‌رسان", social: "شبکه اجتماعی", website: "وب‌سایت", shortener: "لینک کوتاه‌شده" };
  const URL_PATTERN = /(?:https?:\/\/|www\.)[^\s<>"'«»]+|(?:[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF](?:[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF-]{0,61}[A-Za-z0-9\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF])?\.)+(?:[A-Za-z\u00C0-\u024F\u0400-\u04FF\u0600-\u06FF]{2,63}|xn--[a-z0-9-]{2,59})(?::\d{1,5})?(?:\/[^\s<>"'«»]*)?/gi;

  function cleanCandidate(value) {
    let result = value.replace(/[.,،؛!?؟:]+$/g, "");
    [[")", "("], ["]", "["], ["}", "{"]].forEach(([close, open]) => {
      while (result.endsWith(close)) {
        const closes = result.split(close).length - 1;
        const opens = result.split(open).length - 1;
        if (closes <= opens) break;
        result = result.slice(0, -1);
      }
    });
    return result;
  }
  const normalizeHost = host => host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  const matchesDomain = (host, domain) => host === domain || host.endsWith("." + domain);

  function classify(host) {
    const h = normalizeHost(host);
    for (const d of GROUPS.messaging) if (matchesDomain(h, d)) return "messaging";
    for (const d of GROUPS.social) if (matchesDomain(h, d)) return "social";
    for (const d of GROUPS.shorteners) if (matchesDomain(h, d)) return "shortener";
    return "website";
  }

  function extractCandidates(text) {
    URL_PATTERN.lastIndex = 0;
    const source = String(text || "");
    const matches = source.match(URL_PATTERN) || [];
    const unique = new Map();
    matches.forEach(raw => {
      const candidate = cleanCandidate(raw);
      const index = source.indexOf(raw);
      if (!candidate || (index > 0 && source.charAt(index - 1) === "@")) return;
      if (!unique.has(candidate.toLowerCase())) unique.set(candidate.toLowerCase(), candidate);
    });
    return Array.from(unique.values());
  }

  function parseCandidate(candidate) {
    try {
      const parsed = new URL(/^https?:\/\//i.test(candidate) ? candidate : "https://" + candidate);
      if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname.includes(".")) return null;
      const labels = parsed.hostname.split(".");
      if (labels.some(x => !x || x.length > 63 || x.startsWith("-") || x.endsWith("-"))) return null;
      return { url: candidate, host: normalizeHost(parsed.hostname) };
    } catch (_) { return null; }
  }

  function cleanDomain(value) {
    let raw = String(value || "").trim().toLowerCase();
    if (!raw) return "";
    try {
      if (raw.indexOf("://") >= 0) raw = new URL(raw).hostname;
      else raw = raw.split(/[/?#]/)[0].split(":")[0];
    } catch (_) { return ""; }
    raw = raw.replace(/^www\./, "").replace(/\.$/, "");
    if (!/^[a-z0-9\u00c0-\u024f\u0400-\u04ff\u0600-\u06ff-]+(?:\.[a-z0-9\u00c0-\u024f\u0400-\u04ff\u0600-\u06ff-]+)+$/i.test(raw)) return "";
    if (raw.split(".").some(x => !x || x.startsWith("-") || x.endsWith("-"))) return "";
    return raw;
  }

  function getRules() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return { blocked: [], review: [], allowed: [] };
      return {
        blocked: Array.isArray(saved.blocked) ? saved.blocked.map(cleanDomain).filter(Boolean) : [],
        review: Array.isArray(saved.review) ? saved.review.map(cleanDomain).filter(Boolean) : [],
        allowed: Array.isArray(saved.allowed) ? saved.allowed.map(cleanDomain).filter(Boolean) : []
      };
    } catch (_) { return { blocked: [], review: [], allowed: [] }; }
  }
  function saveRules(rules) { localStorage.setItem(STORAGE_KEY, JSON.stringify(rules)); }
  function hasDomain(host, list) { return list.some(d => matchesDomain(host, d)); }

  function decide(host, rules) {
    const h = normalizeHost(host);
    if (hasDomain(h, rules.allowed)) return { policy: "allowed", action: "مجاز", css: "allowed" };
    if (hasDomain(h, rules.blocked)) return { policy: "blocked", action: "ممنوع قطعی", css: "blocked" };
    if (hasDomain(h, rules.review)) return { policy: "review", action: "بررسی مدیر", css: "review" };
    const category = classify(h);
    if (category === "messaging" || category === "social") return { policy: "blocked", action: "ممنوع قطعی", css: "blocked" };
    return { policy: "review", action: "بررسی مدیر", css: "review" };
  }

  function analyze(text) {
    const rules = getRules();
    return extractCandidates(text).reduce((out, candidate) => {
      const parsed = parseCandidate(candidate);
      if (!parsed) return out;
      const category = classify(parsed.host);
      const decision = decide(parsed.host, rules);
      out.push({ url: parsed.url, host: parsed.host, category, label: LABELS[category], policy: decision.policy, action: decision.action, css: decision.css });
      return out;
    }, []);
  }

  const api = Object.freeze({ analyze, extractCandidates, classify, getRules, saveRules, cleanDomain });
  window.GuardianLinkEngine = api;

  const input = document.getElementById("messageInput");
  const resultsBox = document.getElementById("results");
  const countAll = document.getElementById("countAll");
  const countBlocked = document.getElementById("countBlocked");
  const countReview = document.getElementById("countReview");
  if (!input || !resultsBox || !countAll || !countBlocked || !countReview) return;

  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  function render(items) {
    countAll.textContent = String(items.length);
    countBlocked.textContent = String(items.filter(x => x.policy === "blocked").length);
    countReview.textContent = String(items.filter(x => x.policy === "review").length);
    if (!items.length) { resultsBox.innerHTML = '<div class="empty-state">پیوند قابل‌شناسایی در متن پیدا نشد.</div>'; return; }
    resultsBox.innerHTML = items.map(x => `<article class="result"><div class="result-top"><span class="result-url">${escapeHtml(x.url)}</span><span class="status ${x.css}">${escapeHtml(x.action)}</span></div><div class="result-meta">دامنه: <bdi>${escapeHtml(x.host)}</bdi> · دسته‌بندی: ${escapeHtml(x.label)}</div></article>`).join("");
  }
  document.getElementById("analyzeBtn")?.addEventListener("click", () => render(analyze(input.value)));
  document.getElementById("sampleBtn")?.addEventListener("click", () => {
    input.value = "اینستاگرام: https://instagram.com/example ؛ تلگرام: t.me/example ؛ وب‌سایت: example.org ؛ لینک کوتاه: bit.ly/example ؛ زیر دامنه: m.instagram.com ؛ ایمیل: name@example.com";
    render(analyze(input.value));
  });
  document.getElementById("clearBtn")?.addEventListener("click", () => {
    input.value = ""; countAll.textContent = "۰"; countBlocked.textContent = "۰"; countReview.textContent = "۰";
    resultsBox.innerHTML = '<div class="empty-state">هنوز متنی بررسی نشده است.</div>';
  });

  const domainInput = document.getElementById("domainInput");
  const policySelect = document.getElementById("policySelect");
  const addDomainBtn = document.getElementById("addDomainBtn");
  const policyLists = document.getElementById("policyLists");
  const policyMessage = document.getElementById("policyMessage");
  if (!domainInput || !policySelect || !addDomainBtn || !policyLists) return;

  const policyNames = { blocked: "ممنوع قطعی", review: "بررسی مدیر", allowed: "مجاز" };
  function renderRules() {
    const rules = getRules();
    policyLists.innerHTML = ["blocked", "review", "allowed"].map(key => {
      const entries = rules[key].length ? rules[key].map(domain => `<div class="rule"><span class="domain">${escapeHtml(domain)}</span><button type="button" class="secondary remove-domain" data-policy="${key}" data-domain="${escapeHtml(domain)}">حذف</button></div>`).join("") : '<p class="empty">موردی ثبت نشده است.</p>';
      return `<section class="policy-group"><h3>${policyNames[key]}</h3>${entries}</section>`;
    }).join("");
    policyLists.querySelectorAll(".remove-domain").forEach(button => button.addEventListener("click", () => {
      const current = getRules();
      current[button.dataset.policy] = current[button.dataset.policy].filter(x => x !== button.dataset.domain);
      saveRules(current); renderRules();
      if (policyMessage) policyMessage.textContent = "دامنه از فهرست حذف شد.";
    }));
  }
  addDomainBtn.addEventListener("click", () => {
    const domain = cleanDomain(domainInput.value);
    if (!domain) { if (policyMessage) policyMessage.textContent = "دامنه معتبر وارد کنید؛ مانند example.com"; return; }
    const rules = getRules();
    ["blocked", "review", "allowed"].forEach(k => { rules[k] = rules[k].filter(x => x !== domain); });
    rules[policySelect.value].push(domain);
    saveRules(rules); domainInput.value = ""; renderRules();
    if (policyMessage) policyMessage.textContent = `${domain} به فهرست «${policyNames[policySelect.value]}» اضافه شد.`;
  });
  renderRules();
})();
