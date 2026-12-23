"use strict";
/* أركان — الصوت: تعرّف صوتي (Web Speech) + تقييم نطق بالمقارنة + TTS.
   وحدة نقية قابلة للاختبار في Node وبالمتصفح (window.ArqenVoice). */
(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ArqenVoice = api;
})(typeof self !== "undefined" ? self : this, function () {
  const normalize = (s) => String(s || "").toLowerCase().normalize("NFD")
    .replace(/[̀-ͯ]/g, "").replace(/ß/g, "ss")
    .replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  const words = (s) => normalize(s).split(" ").filter(Boolean);

  function levenshtein(a, b) {
    const m = a.length, n = b.length;
    if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++)
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  const similarity = (a, b) => {
    const x = normalize(a), y = normalize(b);
    if (!x || !y) return 0;
    return 1 - levenshtein(x, y) / Math.max(x.length, y.length);
  };

  /* تقييم نطق: مزيج تشابه الجملة كاملة وتطابق الكلمات (مع تسامح إملائي بسيط). */
  function pronunciationScore(target, heard) {
    const t = words(target), h = words(heard);
    if (!t.length) return { score: 0, matched: 0, total: 0, missing: [], heard: String(heard || "") };
    if (!h.length) return { score: 0, matched: 0, total: t.length, missing: t, heard: "" };
    const used = new Set(); const missing = []; let matched = 0;
    for (const w of t) {
      let best = -1, bestSim = 0;
      h.forEach((hw, i) => { if (!used.has(i)) { const s = similarity(w, hw); if (s > bestSim) { bestSim = s; best = i; } } });
      if (best >= 0 && bestSim >= 0.72) { used.add(best); matched++; }
      else missing.push(w);
    }
    const wordScore = matched / t.length;
    const sentScore = similarity(target, heard);
    const score = Math.round(100 * (0.65 * wordScore + 0.35 * sentScore));
    return { score: Math.max(0, Math.min(100, score)), matched, total: t.length, missing, heard: String(heard || "") };
  }
  const verdict = (score) => score >= 90 ? "ممتاز! نطقك قريب جدًا من الصواب."
    : score >= 75 ? "جيد جدًا! واصل التكرار لتصل إلى الإتقان."
    : score >= 50 ? "محاولة طيبة. استمع إلى العبارة ثم كرّرها ببطء."
    : "لا بأس، البداية صعبة. استمع أولًا ثم كرّر كلمة كلمة.";

  /* تعرّف صوتي: يرجع Promise بالنص، أو يرفض بسبب واضح بالفصحى. */
  function recognize(langTag) {
    return new Promise((resolve, reject) => {
      const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
      if (!SR) return reject(new Error("التعرّف الصوتي غير متاح في هذا المتصفح. جرّب Chrome على أندرويد أو الحاسوب."));
      const rec = new SR();
      rec.lang = langTag; rec.interimResults = false; rec.maxAlternatives = 3;
      let done = false;
      const finish = (fn, v) => { if (!done) { done = true; fn(v); } };
      rec.onresult = (e) => {
        const alts = [...e.results[0]].map((r) => r.transcript).filter(Boolean);
        finish(resolve, alts[0] || "");
      };
      rec.onerror = (e) => finish(reject, new Error(
        e.error === "not-allowed" ? "لم يُسمح باستخدام الميكروفون. فعّل الإذن من إعدادات المتصفح ثم حاول مجددًا."
        : e.error === "no-speech" ? "لم أسمع شيئًا. اقترب من الميكروفون وحاول مجددًا."
        : "تعذّر التعرّف الصوتي الآن. تحقّق من الاتصال وحاول مجددًا."));
      rec.onend = () => finish(reject, new Error("انتهى التسجيل دون نتيجة. حاول مجددًا."));
      try { rec.start(); } catch { finish(reject, new Error("تعذّر بدء التسجيل. حاول مجددًا.")); }
      setTimeout(() => { try { rec.stop(); } catch { /* */ } }, 12000);
    });
  }
  const recognitionSupported = () =>
    typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  /* TTS: اختيار أفضل صوت متاح للغة، مع انتظار تحميل الأصوات. */
  function speak(text, langTag, rate = 0.85) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
    const clean = String(text || "").replace(/—.*$/, "").trim();
    if (!clean) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = langTag; u.rate = rate;
    const pick = () => {
      const vs = speechSynthesis.getVoices();
      u.voice = vs.find((v) => v.lang === langTag) ||
        vs.find((v) => v.lang && v.lang.startsWith(langTag.slice(0, 2))) || null;
      speechSynthesis.speak(u);
    };
    if (speechSynthesis.getVoices().length) pick();
    else { speechSynthesis.onvoiceschanged = () => { speechSynthesis.onvoiceschanged = null; pick(); };
      setTimeout(() => { if (!speechSynthesis.speaking) pick(); }, 600); }
    return true;
  }

  return { normalize, words, levenshtein, similarity, pronunciationScore, verdict, recognize, recognitionSupported, speak };
});
