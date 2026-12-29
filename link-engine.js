(() => {
  "use strict";

  // فهرست‌های اولیه‌اند و بعداً از بخش تنظیمات قابل مدیریت می‌شوند.
  const GROUPS = {
    messaging: [
      "t.me", "telegram.me", "telegram.dog", "wa.me",
      "whatsapp.com", "chat.whatsapp.com", "signal.me",
      "discord.gg", "discord.com", "eitaa.com", "rubika.ir",
      "ble.ir", "splus.ir", "bale.ai"
    ],
    social: [
      "instagram.com", "instagr.am", "facebook.com", "fb.com",
      "x.com", "twitter.com", "tiktok.com", "youtube.com",
      "youtu.be", "linkedin.com", "pinterest.com", "threads.net",
      "snapchat.com"
    ],
    shorteners: [
      "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd",
      "cutt.ly", "shorturl.at", "rb.gy", "rebrand.ly"
    ]
  };

  const LABELS = {
    messaging: "پیام‌رسان",
    social: "شبکه اجتماعی",
    website: "وب‌سایت",
    shortener: "لینک کوتاه‌شده",
    unknown: "دامنه ناشناخته"
  };

  const ACTIONS = {
    messaging: {text: "مسدودسازی آزمایشی", css: "blocked"},
    social: {text: "مسدودسازی آزمایشی", css: "blocked"},
    website: {text: "مسدودسازی آزمایشی", css: "blocked"},
    shortener: {text: "ارسال برای بررسی مدیر", css: "review"},
    unknown: {text: "ارسال برای بررسی مدیر", css: "unknown"}
  };

  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);

  function normalizeHost(host) {
    return host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  }

  function matchesDomain(host, domain) {
    return host === domain || host.endsWith("." + domain);
  }

  function classify(host) {
    const h = normalizeHost(host);
    for (const domain of GROUPS.messaging) if (matchesDomain(h, domain)) return "messaging";
    for (const domain of GROUPS.social) if (matchesDomain(h, domain)) return "social";
    for (const domain of GROUPS.shorteners) if (matchesDomain(h, domain)) return "shortener";
    return "website";
  }

  function extractCandidates(text) {
    // URLهای کامل، www و دامنه‌های متداول بدون پروتکل
    const pattern = /(?:https?:\/\/|www\.)[^\s<>"'«»]+|(?:[\p{L}\p{N}-]+\.)+(?:com|net|org|ir|io|co|me|ai|app|info|biz|dev|edu|gov)(?:\/[^\s<>"'«»]*)?/giu;
    const matches = text.match(pattern) || [];
    return [...new Set(matches.map(item => item.replace(/[)\]،,؛.!؟?]+$/u, "")))];
  }

  function parseCandidate(candidate) {
    const withProtocol = /^https?:\/\//i.test(candidate) ? candidate : "https://" + candidate;
    try {
      const parsed = new URL(withProtocol);
      if (!parsed.hostname || !parsed.hostname.includes(".")) return null;
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
      return {url: candidate, host: normalizeHost(parsed.hostname)};
    } catch {
      return null;
    }
  }

  function analyze(text) {
    const candidates = extractCandidates(text);
    const results = [];
    for (const candidate of candidates) {
      const parsed = parseCandidate(candidate);
      if (!parsed) continue;
      const category = classify(parsed.host);
      const action = ACTIONS[category];
      results.push({
        url: parsed.url,
        host: parsed.host,
        category,
        label: LABELS[category],
        action: action.text,
        css: action.css
      });
    }
    return results;
  }

  const input = document.getElementById("messageInput");
  const resultsBox = document.getElementById("results");
  const countAll = document.getElementById("countAll");
  const countBlocked = document.getElementById("countBlocked");
  const countReview = document.getElementById("countReview");

  function render(items) {
    countAll.textContent = String(items.length);
    countBlocked.textContent = String(items.filter(x => x.css === "blocked").length);
    countReview.textContent = String(items.filter(x => x.css !== "blocked").length);

    if (!items.length) {
      resultsBox.innerHTML = '<div class="empty-state">پیوند قابل‌شناسایی در متن پیدا نشد.</div>';
      return;
    }

    resultsBox.innerHTML = items.map(item => `
      <article class="result">
        <div class="result-top">
          <span class="result-url">${escapeHtml(item.url)}</span>
          <span class="status ${item.css}">${escapeHtml(item.action)}</span>
        </div>
        <div class="result-meta">دامنه: <bdi>${escapeHtml(item.host)}</bdi> · دسته‌بندی: ${escapeHtml(item.label)}</div>
      </article>
    `).join("");
  }

  document.getElementById("analyzeBtn").addEventListener("click", () => {
    render(analyze(input.value));
  });

  document.getElementById("sampleBtn").addEventListener("click", () => {
    input.value = "برای ارتباط با ما به اینستاگرام https://instagram.com/example سر بزنید. کانال تلگرام: t.me/example و وب‌سایت ما example.org است. لینک کوتاه: bit.ly/example";
    render(analyze(input.value));
  });

  document.getElementById("clearBtn").addEventListener("click", () => {
    input.value = "";
    countAll.textContent = "۰";
    countBlocked.textContent = "۰";
    countReview.textContent = "۰";
    resultsBox.innerHTML = '<div class="empty-state">هنوز متنی بررسی نشده است.</div>';
  });
})();