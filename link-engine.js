(() => {
  "use strict";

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
    shortener: "لینک کوتاه‌شده"
  };

  const ACTIONS = {
    messaging: { text: "مسدودسازی آزمایشی", css: "blocked" },
    social: { text: "مسدودسازی آزمایشی", css: "blocked" },
    website: { text: "مسدودسازی آزمایشی", css: "blocked" },
    shortener: { text: "ارسال برای بررسی مدیر", css: "review" }
  };

  // دامنه‌های بین‌المللی و پسوندهای جدید را هم می‌پذیرد.
  // آدرس ایمیل به‌عنوان لینک استخراج نمی‌شود.
  const URL_PATTERN =
    /(?:https?:\/\/|www\.)[^\s<>"'«»]+|(?<![@\p{L}\p{N}_-])(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+(?:[\p{L}]{2,63}|xn--[a-z0-9-]{2,59})(?::\d{1,5})?(?:\/[^\s<>"'«»]*)?/giu;

  function cleanCandidate(value) {
    let result = value.replace(/[.,،؛!?؟:]+$/u, "");
    // پرانتز یا کروشه پایانی فقط وقتی حذف می‌شود که جفت باز آن در لینک نباشد.
    const pairs = [[")", "("], ["]", "["], ["}", "{"]];
    for (const [close, open] of pairs) {
      while (result.endsWith(close)) {
        const closingCount = [...result].filter(ch => ch === close).length;
        const openingCount = [...result].filter(ch => ch === open).length;
        if (closingCount <= openingCount) break;
        result = result.slice(0, -1);
      }
    }
    return result;
  }

  function normalizeHost(host) {
    return host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  }

  function matchesDomain(host, domain) {
    return host === domain || host.endsWith("." + domain);
  }

  function classify(host) {
    const normalized = normalizeHost(host);
    for (const domain of GROUPS.messaging) {
      if (matchesDomain(normalized, domain)) return "messaging";
    }
    for (const domain of GROUPS.social) {
      if (matchesDomain(normalized, domain)) return "social";
    }
    for (const domain of GROUPS.shorteners) {
      if (matchesDomain(normalized, domain)) return "shortener";
    }
    return "website";
  }

  function extractCandidates(text) {
    URL_PATTERN.lastIndex = 0;
    const matches = String(text || "").match(URL_PATTERN) || [];
    const unique = new Map();

    for (const raw of matches) {
      const candidate = cleanCandidate(raw);
      if (!candidate) continue;
      const key = candidate.toLocaleLowerCase();
      if (!unique.has(key)) unique.set(key, candidate);
    }
    return [...unique.values()];
  }

  function parseCandidate(candidate) {
    const withProtocol = /^https?:\/\//i.test(candidate)
      ? candidate
      : "https://" + candidate;

    try {
      const parsed = new URL(withProtocol);
      if (!["http:", "https:"].includes(parsed.protocol)) return null;
      if (!parsed.hostname || !parsed.hostname.includes(".")) return null;

      const labels = parsed.hostname.split(".");
      if (labels.some(label =>
        !label || label.length > 63 || label.startsWith("-") || label.endsWith("-")
      )) return null;

      return {
        url: candidate,
        host: normalizeHost(parsed.hostname)
      };
    } catch {
      return null;
    }
  }

  function analyze(text) {
    return extractCandidates(text).flatMap(candidate => {
      const parsed = parseCandidate(candidate);
      if (!parsed) return [];

      const category = classify(parsed.host);
      const action = ACTIONS[category];

      return [{
        url: parsed.url,
        host: parsed.host,
        category,
        label: LABELS[category],
        action: action.text,
        css: action.css
      }];
    });
  }

  // رابط عمومی برای آزمایش مستقل و استفاده احتمالی در نسخه‌های بعدی
  window.GuardianLinkEngine = Object.freeze({
    analyze,
    extractCandidates,
    classify
  });

  const input = document.getElementById("messageInput");
  const resultsBox = document.getElementById("results");
  const countAll = document.getElementById("countAll");
  const countBlocked = document.getElementById("countBlocked");
  const countReview = document.getElementById("countReview");

  // در صفحه آزمایش مستقل ممکن است عناصر داشبورد وجود نداشته باشند.
  if (!input || !resultsBox || !countAll || !countBlocked || !countReview) return;

  const escapeHtml = value => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[ch]);

  function render(items) {
    countAll.textContent = String(items.length);
    countBlocked.textContent = String(items.filter(x => x.css === "blocked").length);
    countReview.textContent = String(items.filter(x => x.css !== "blocked").length);

    if (!items.length) {
      resultsBox.innerHTML =
        '<div class="empty-state">پیوند قابل‌شناسایی در متن پیدا نشد.</div>';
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

  document.getElementById("analyzeBtn")?.addEventListener("click", () => {
    render(analyze(input.value));
  });

  document.getElementById("sampleBtn")?.addEventListener("click", () => {
    input.value =
      "اینستاگرام: https://instagram.com/example ؛ تلگرام: t.me/example ؛ " +
      "وب‌سایت: example.org ؛ لینک کوتاه: bit.ly/example ؛ " +
      "زیر دامنه: m.instagram.com ؛ ایمیل: name@example.com";
    render(analyze(input.value));
  });

  document.getElementById("clearBtn")?.addEventListener("click", () => {
    input.value = "";
    countAll.textContent = "۰";
    countBlocked.textContent = "۰";
    countReview.textContent = "۰";
    resultsBox.innerHTML =
      '<div class="empty-state">هنوز متنی بررسی نشده است.</div>';
  });
})();
