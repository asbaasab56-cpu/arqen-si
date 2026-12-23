"use strict";
/* أركان Arqen — واجهة عربية RTL بالفصحى.
   الحساب: Supabase Auth عبر REST إن مُلئ config.js، وإلا حساب محلي واضح.
   التقدّم: محلي دائمًا + مزامنة سحابية عند توفر Supabase. */

const CFG = window.ARQEN_CONFIG || {};
const SUPABASE_URL = (CFG.supabaseUrl || "").replace(/\/+$/, "");
const SUPABASE_ANON = CFG.supabaseAnonKey || "";
const API_BASE = (CFG.apiBase || "").replace(/\/+$/, "");
const CLOUD = Boolean(SUPABASE_URL && SUPABASE_ANON);
const VERSION = "1.0.0";

/* هذا التطبيق للهولندية فقط (قرار أمير 23/12): لا اختيار لغة ولا دروس
   ألمانية في الواجهة. محتوى الألمانية محفوظ في content/lessons.json
   لتطبيق مستقل لاحقًا، ويُحجب هنا لا يُحذف. */
const APP_LANG = "nl";
const LANGS = {
  nl: { name: "الهولندية", flag: "NL", tts: "nl-NL", hello: "Hallo" }
};
const ASSISTANTS = {
  rami: { name: "رامي", desc: "مساعدك الشخصي: يشرح بهدوء ويصحّح جملك خطوة بعد خطوة." },
  lian: { name: "ليان", desc: "مساعدتك الشخصية: تشجّعك وتصحّح جملك بأسلوب لطيف وواضح." }
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get(k, d = null) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ممتلئ */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } }
};
const today = () => new Date().toISOString().slice(0, 10);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const normLatin = (s) => String(s || "").toLowerCase().normalize("NFD")
  .replace(/[̀-ͯ]/g, "").replace(/[.!?؟،,;:—\-/]/g, " ").replace(/\s+/g, " ").trim();
const normAr = (s) => String(s || "").replace(/[ً-ٰٟ]/g, "").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").trim();

function toast(msg, ms = 3400) {
  const t = $("#toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.add("hidden"), ms);
}

/* ---------- صور المساعدين (روبوت ذكر/أنثى، SVG مدمج) ---------- */
function robotSVG(who) {
  const female = who === "lian";
  const main = female ? "#F97316" : "#0E7C86";
  const soft = female ? "#FFD9BE" : "#BFE6EB";
  return `<img class="avatar" src="assets/${female ? "lian-light" : "rami-dark"}.webp" alt="${esc(ASSISTANTS[who].name)}" loading="lazy">`;
}

/* ---------- الحالة ---------- */
let user = null;               // {id,email,name,mode}
let session = null;            // جلسة Supabase
let lessons = { nl: [], de: [] };
let P = null;                  // التقدّم
let view = "home";
let currentLesson = null;
let quiz = null;
let chatPending = null;        // سؤال دردشة بانتظار جواب
let reportTarget = null;
let installPrompt = null;

function freshProgress() {
  return {
    assistant: "rami", lang: "nl", onboarded: false, points: 0,
    learned: {}, completed: {}, quizBest: {}, pronBest: {}, srs: {}, premium: null,
    daily: { date: "", points: 0 },
    streak: { count: 0, last: "" },
    settings: { tts: true, theme: "light" },
    chat: [], reports: [], updatedAt: ""
  };
}
const progressKey = () => "arqen-progress-" + (user ? user.id : "guest");
function loadProgress() {
  P = Object.assign(freshProgress(), store.get(progressKey(), {}));
  P.settings = Object.assign({ tts: true, theme: "light" }, P.settings || {});
  P.srs = P.srs || {}; P.learned = P.learned || {}; P.completed = P.completed || {};
  P.lang = APP_LANG; // أي تقدّم قديم بلغة أخرى يُعاد للهولندية في هذا التطبيق
  applyTheme(P.settings.theme);
}
function applyTheme(theme) {
  const dark = theme === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  store.set("arqen-theme", dark ? "dark" : "light");
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? "#050B22" : "#FFF8EC";
  $$(".theme-toggle").forEach((b) => { b.textContent = dark ? "☀" : "☾"; b.setAttribute("aria-pressed", String(dark)); });
  const robot = $("#auth-robot");
  if (robot) { robot.src = dark ? "assets/rami-dark.webp" : "assets/lian-light.webp";
    robot.alt = dark ? "رامي، مدربك في أركان" : "ليان، مساعدتك في أركان"; }
}
let syncTimer = null;
function saveProgress(sync = true) {
  P.updatedAt = new Date().toISOString();
  store.set(progressKey(), P);
  renderTopStats();
  if (sync && CLOUD && user && user.mode === "cloud") {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(syncProgressUp, 900);
  } else renderSyncPill();
}
function renderSyncPill(state) {
  const el = $("#sync-pill"); if (!el) return;
  if (!user || user.mode === "guest") el.textContent = "محفوظ على الجهاز";
  else if (user.mode === "local") el.textContent = "حساب محلي";
  else el.textContent = state === "ok" ? "متزامن" : state === "err" ? "تعذّرت المزامنة" : "سحابي";
}
function renderTopStats() {
  if (!P) return;
  $("#stat-points").textContent = P.points;
  $("#stat-streak").textContent = P.streak.count;
  renderSyncPill();
}
function touchStreak() {
  const t = today();
  if (P.streak.last === t) return;
  const y = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  P.streak.count = P.streak.last === y ? P.streak.count + 1 : 1;
  P.streak.last = t;
}
function addPoints(n, why) {
  P.points += n; touchStreak();
  if (!P.daily || P.daily.date !== today()) P.daily = { date: today(), points: 0 };
  P.daily.points += n;
  if (why) toast(`+${n} نقطة — ${why}`);
}

/* ---------- الدروس: تحميل وتطبيع الصيغتين ---------- */
function normalizeLessons(raw) {
  const src = (raw && raw.lessons) ? raw.lessons : raw || {};
  const out = { nl: [], de: [] };
  for (const lang of ["nl", "de"]) {
    out[lang] = (src[lang] || []).map((l, i) => ({
      id: l.id || `${lang}-${i}`,
      title: l.title || l.title_ar || `الدرس ${i + 1}`,
      level: l.level || "A1",
      premium: l.premium === true || (l.free !== true && String(l.level || "A1").toUpperCase() !== "A1"),
      items: (l.items || l.sentences || []).map((it, j) => ({
        id: it.id || `${l.id || lang + "-" + i}-${j + 1}`,
        phrase: it.phrase || it.text || "",
        pron: it.pron_ar || it.pron || "",
        meaning: it.meaning_ar || it.meaning || ""
      })).filter((it) => it.phrase)
    })).filter((l) => l.items.length);
  }
  return out;
}
async function loadLessons() {
  try {
    const res = await fetch("content/lessons.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    lessons = normalizeLessons(await res.json());
  } catch {
    lessons = { nl: [], de: [] };
    toast("تعذّر تحميل الدروس. تحقّق من الاتصال ثم أعد فتح التطبيق.", 5000);
  }
}
const allItems = (lang) => lessons[lang].flatMap((l) => l.items.map((it) => ({ ...it, lesson: l })));
const lessonDone = (l) => Boolean(P.completed[l.id]);

/* ---------- بريميوم: A1 مجاني كاملًا، الدروس المتقدمة للمشتركين ----------
   الاستحقاق يأتي من الخادم فقط: جدول subscriptions في Supabase (قراءة
   اشتراكي) أو رد /api/billing/verify. لا منح بريميوم من العميل وحده.
   shortcut: البوابة في الواجهة؛ المحتوى نفسه ملف عام، فهي بوابة منتج
   لا حماية محتوى — عند الحاجة لحماية حقيقية تُنقل الدروس المتقدمة خلف API. */
const isPremium = () => Boolean(P && P.premium && P.premium.until && new Date(P.premium.until) > new Date());
const premiumLocked = (l) => Boolean(l && l.premium && !isPremium() && !lessonDone(l));
const lockedPremiumCount = (lang) => lessons[lang].filter(premiumLocked).length;
function lessonUnlocked(lang, idx) {
  const l = lessons[lang][idx];
  if (!l || premiumLocked(l)) return false;
  return idx === 0 || lessonDone(lessons[lang][idx - 1]) || lessonDone(l);
}
function nextLesson(lang) {
  const list = lessons[lang];
  const i = list.findIndex((l, idx) => !lessonDone(l) && lessonUnlocked(lang, idx));
  return i === -1 ? null : { lesson: list[i], idx: i };
}
function applyEntitlement(v, source) {
  if (v && v.premium && (v.expires_at || v.expires)) {
    P.premium = { until: v.expires_at || v.expires, productId: v.product_id || "", source };
    saveProgress(false);
    return true;
  }
  return false;
}

/* ---------- مراجعة متباعدة SRS: صناديق 0..5 وفواصل بالأيام ----------
   shortcut: حالة SRS محلية على الجهاز (لا عمود لها في مخطط Supabase بعد)؛
   العبارات المتعلمة نفسها تُزامَن، فعلى جهاز جديد تبدأ المراجعة من الغد. */
const SRS_INTERVALS = [1, 2, 4, 7, 14, 30];
const addDays = (dateStr, n) => {
  const d = new Date(dateStr + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
function seedSrs(id) { if (!P.srs[id]) P.srs[id] = { box: 0, due: addDays(today(), 1), last: "" }; }
function srsDueDate(it) {
  if (P.srs[it.id] && P.srs[it.id].due) return P.srs[it.id].due;
  const learnedAt = String(P.learned[it.id] || "");
  return addDays(/^\d{4}-\d{2}-\d{2}/.test(learnedAt) ? learnedAt.slice(0, 10) : today(), 1);
}
function dueReviewItems(lang) {
  const t = today();
  return allItems(lang)
    .filter((it) => P.learned[it.id] && srsDueDate(it) <= t)
    .sort((a, b) => srsDueDate(a).localeCompare(srsDueDate(b)));
}
function nextReviewDate(lang) {
  const dates = allItems(lang).filter((it) => P.learned[it.id])
    .map(srsDueDate).filter((d) => d > today()).sort();
  return dates[0] || "";
}
function gradeReview(id, ok) {
  const box = ok ? Math.min(SRS_INTERVALS.length - 1, ((P.srs[id] || {}).box || 0) + 1) : 0;
  P.srs[id] = { box, due: addDays(today(), SRS_INTERVALS[box]), last: today() };
}

/* ---------- مشاركة التطبيق والنتيجة: Web Share ثم نسخ الرابط ---------- */
const APP_URL = "https://arqen.si/app/";
async function shareApp(text) {
  const url = location.protocol.startsWith("http") && !/localhost|127\.0\.0\.1/.test(location.hostname)
    ? location.origin + location.pathname : APP_URL;
  const payload = {
    title: "أركان Arqen",
    text: text || "تعلّم الهولندية بالعربية الفصحى مع أركان: دروس قصيرة، نطق بالحروف العربية، ومراجعة ذكية قبل أن تنسى.",
    url
  };
  const capShare = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Share;
  try {
    if (capShare) { await capShare.share(payload); return; }
    if (navigator.share) { await navigator.share(payload); return; }
    throw new Error("no-share");
  } catch (e) {
    if (e && e.name === "AbortError") return;
  }
  try {
    await navigator.clipboard.writeText(payload.text + "\n" + url);
    toast("نُسخ رابط أركان — الصقه أينما تريد مشاركته");
  } catch { toast("رابط أركان: " + url, 6000); }
}
/* حالة روبوت الدردشة: idle/listening/thinking/speaking — تقود النبض والموجة CSS */
let chatStateTimer = null;
function setChatState(state, holdMs = 0) {
  const stage = $("#chat-stage"); if (!stage) return;
  stage.dataset.state = state;
  const lbl = $("#chat-state-label");
  if (lbl) lbl.textContent = { idle: "جاهز للحديث", listening: "أستمع إليك…",
    thinking: "يفكّر في ردّه…", speaking: "يتحدّث الآن…" }[state] || state;
  clearTimeout(chatStateTimer);
  if (holdMs) chatStateTimer = setTimeout(() => setChatState("idle"), holdMs);
}
function speak(text, lang) {
  if (!P.settings.tts) return false;
  if (window.ArqenVoice && ArqenVoice.speak(text, LANGS[lang].tts)) {
    setChatState("speaking", Math.min(7000, Math.max(1800, String(text).length * 95)));
    return true;
  }
  return false;
}

/* ---------- الحساب: Supabase REST أو محلي ---------- */
async function sbFetch(path, opts = {}) {
  const headers = { apikey: SUPABASE_ANON, "Content-Type": "application/json", ...(opts.headers || {}) };
  if (session && session.access_token) headers.Authorization = "Bearer " + session.access_token;
  const res = await fetch(SUPABASE_URL + path, { ...opts, headers });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.msg || body.message || body.error_description || body.error || ("خطأ " + res.status));
  return body;
}
async function refreshSessionIfNeeded() {
  if (!CLOUD || !session || !session.refresh_token) return;
  try {
    const payload = JSON.parse(atob(session.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (payload.exp * 1000 > Date.now() + 60000) return;
  } catch { /* تابع إلى التجديد */ }
  try {
    const s = await sbFetch("/auth/v1/token?grant_type=refresh_token", {
      method: "POST", body: JSON.stringify({ refresh_token: session.refresh_token })
    });
    if (s.access_token) { session = s; store.set("arqen-session", session); }
  } catch { /* ستبقى الجلسة القديمة وتظهر رسالة عند الفشل */ }
}
async function syncProgressUp() {
  try {
    await refreshSessionIfNeeded();
    const rows = ["nl","de"].map((lang)=>({
      user_id:user.id, lang,
      lesson:Object.keys(P.completed||{}).filter((id)=>id.startsWith(lang)).length,
      xp:P.points||0, streak:(P.streak&&P.streak.count)||0,
      mastered:Object.keys(P.completed||{}).filter((id)=>id.startsWith(lang)),
      known_cards:Object.keys(P.learned||{}),
      last_active_day:(P.streak&&P.streak.last)||null,
      today_date:today(), updated_at:new Date().toISOString()
    }));
    await sbFetch("/rest/v1/progress?on_conflict=user_id,lang",{method:"POST",
      headers:{Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify(rows)});
    await sbFetch("/rest/v1/profiles?id=eq."+encodeURIComponent(user.id),{method:"PATCH",
      headers:{Prefer:"return=minimal"},body:JSON.stringify({
        display_name:user.name||"", assistant_kind:P.assistant==="lian"?"female":"male",
        target_lang:P.lang, updated_at:new Date().toISOString()})});
    renderSyncPill("ok");
  } catch { renderSyncPill("err"); }
}
async function syncProgressDown() {
  if (!CLOUD || !user || user.mode !== "cloud") return;
  try {
    await refreshSessionIfNeeded();
    const rows = await sbFetch(`/rest/v1/progress?user_id=eq.${encodeURIComponent(user.id)}&select=lang,lesson,xp,streak,mastered,known_cards,last_active_day`);
    if (Array.isArray(rows)) for (const r of rows) {
      P.points = Math.max(P.points||0, r.xp||0);
      if ((r.streak||0) > ((P.streak&&P.streak.count)||0)) P.streak={count:r.streak,last:r.last_active_day||P.streak.last};
      for (const id of (r.mastered||[])) P.completed[id]=P.completed[id]||true;
      for (const id of (r.known_cards||[])) P.learned[id]=P.learned[id]||today();
    }
    const prof = await sbFetch(`/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=display_name,assistant_kind,target_lang`);
    if (Array.isArray(prof)&&prof[0]) {
      if (prof[0].assistant_kind) P.assistant = prof[0].assistant_kind==="female"?"lian":"rami";
      P.lang = APP_LANG; // target_lang في الخادم لا يغيّر لغة هذا التطبيق
      if (prof[0].display_name) user.name = prof[0].display_name;
      if (rows.length && (P.points>0 || Object.keys(P.completed).length)) P.onboarded = true;
    }
    try {
      const subs = await sbFetch(`/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=status,expires_at,product_id`);
      const active = (Array.isArray(subs) ? subs : [])
        .filter((x) => ["active", "in_grace_period", "canceled"].includes(x.status)
          && x.expires_at && new Date(x.expires_at) > new Date())
        .sort((a, b) => new Date(b.expires_at) - new Date(a.expires_at))[0];
      if (active) P.premium = { until: active.expires_at, productId: active.product_id, source: "supabase" };
      else if (P.premium && P.premium.source === "supabase") P.premium = null;
    } catch { /* جدول الاشتراكات غير منشور بعد: تبقى البوابة على حالها */ }
    store.set(progressKey(), P);
    renderSyncPill("ok");
  } catch { renderSyncPill("err"); }
}

async function hashPassword(password, salt) {
  const text = salt + ":" + password;
  if (crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 5381; for (const c of text) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return "fallback-" + h.toString(16);
}
const localUsers = () => store.get("arqen-users", {});
async function localAuth(mode, name, email, password) {
  const users = localUsers();
  const key = email.toLowerCase();
  if (mode === "signup") {
    if (users[key]) throw new Error("يوجد حساب محلي بهذا البريد على هذا الجهاز. سجّل الدخول.");
    const salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    users[key] = { id: "local-" + key, name: name || key.split("@")[0], email: key, salt, hash: await hashPassword(password, salt) };
    store.set("arqen-users", users);
    return users[key];
  }
  const u = users[key];
  if (!u) throw new Error("لا يوجد حساب محلي بهذا البريد على هذا الجهاز. أنشئ حسابًا أولًا.");
  if (u.hash !== await hashPassword(password, u.salt)) throw new Error("كلمة المرور غير صحيحة.");
  return u;
}

let authMode = "login";
function setAuthMode(mode) {
  authMode = mode;
  $("#tab-login").classList.toggle("active", mode === "login");
  $("#tab-signup").classList.toggle("active", mode === "signup");
  $("#tab-login").setAttribute("aria-selected", mode === "login");
  $("#tab-signup").setAttribute("aria-selected", mode === "signup");
  $("#name-field").classList.toggle("hidden", mode === "login");
  $("#auth-submit").textContent = mode === "login" ? "تسجيل الدخول" : "إنشاء الحساب";
  $("#auth-password").autocomplete = mode === "login" ? "current-password" : "new-password";
  $("#auth-error").classList.add("hidden"); $("#auth-ok").classList.add("hidden");
}
function authError(msg) { const e = $("#auth-error"); e.textContent = msg; e.classList.remove("hidden"); $("#auth-ok").classList.add("hidden"); }
function authOk(msg) { const e = $("#auth-ok"); e.textContent = msg; e.classList.remove("hidden"); $("#auth-error").classList.add("hidden"); }

async function handleAuth(e) {
  e.preventDefault();
  const name = $("#auth-name").value.trim();
  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return authError("أدخل بريدًا إلكترونيًا صحيحًا.");
  if (password.length < 8) return authError("كلمة المرور يجب أن تكون ثمانية أحرف على الأقل.");
  if (authMode === "signup" && !name) return authError("أدخل اسمك لإنشاء الحساب.");
  const btn = $("#auth-submit"); btn.disabled = true; btn.textContent = "جارٍ التنفيذ…";
  try {
    if (CLOUD) {
      if (authMode === "signup") {
        const r = await sbFetch("/auth/v1/signup", {
          method: "POST", body: JSON.stringify({ email, password, data: { display_name: name, name } })
        });
        if (!r.access_token) { // تأكيد البريد مفعّل في مشروع Supabase
          setAuthMode("login");
          return authOk("أُنشئ حسابك. تحقّق من بريدك لتأكيد الحساب، ثم سجّل الدخول.");
        }
        session = r;
      } else {
        session = await sbFetch("/auth/v1/token?grant_type=password", {
          method: "POST", body: JSON.stringify({ email, password })
        });
      }
      store.set("arqen-session", session);
      const u = session.user || {};
      user = { id: u.id, email: u.email || email, name: (u.user_metadata && u.user_metadata.name) || name || email.split("@")[0], mode: "cloud" };
    } else {
      const u = await localAuth(authMode, name, email, password);
      user = { id: u.id, email: u.email, name: u.name, mode: "local" };
      session = null;
    }
    store.set("arqen-user", user);
    await enterApp();
  } catch (err) {
    authError(friendlyAuthError(err));
  } finally {
    btn.disabled = false;
    btn.textContent = authMode === "login" ? "تسجيل الدخول" : "إنشاء الحساب";
  }
}
/* تسجيل الدخول بـGoogle عبر Supabase Auth OAuth */
function signInWithGoogle() {
  if (!CLOUD) return authError("تسجيل الدخول بـGoogle غير متاح حاليًا. استعمل البريد الإلكتروني أو تابع كزائر.");
  const btn = $("#google-btn");
  btn.disabled = true;
  btn.querySelector("span").textContent = "جارٍ التحويل إلى Google…";
  const redirectTo = "https://arqen.si/app/";
  location.assign(SUPABASE_URL + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(redirectTo));
}
/* معالجة عودة OAuth: Supabase يعيد الجلسة في جزء الرابط (#access_token=...) */
async function handleOAuthReturn() {
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const errDesc = hash.get("error_description") || hash.get("error");
  const access = hash.get("access_token");
  if (!errDesc && !access) return false;
  history.replaceState(null, "", location.pathname + location.search);
  if (errDesc) {
    authError(/access_denied|cancel/i.test(errDesc)
      ? "أُلغي تسجيل الدخول بـGoogle. يمكنك المحاولة مجددًا أو استعمال البريد الإلكتروني."
      : "تعذّر تسجيل الدخول بـGoogle. حاول مجددًا أو استعمل البريد الإلكتروني.");
    return false;
  }
  try {
    session = {
      access_token: access,
      refresh_token: hash.get("refresh_token") || "",
      expires_in: Number(hash.get("expires_in") || 3600),
      token_type: hash.get("token_type") || "bearer"
    };
    const u = await sbFetch("/auth/v1/user");
    const meta = u.user_metadata || {};
    user = { id: u.id, email: u.email || "", name: meta.full_name || meta.name || (u.email || "").split("@")[0], mode: "cloud" };
    store.set("arqen-session", session);
    store.set("arqen-user", user);
    return true;
  } catch {
    session = null;
    authError("تعذّر إتمام تسجيل الدخول بـGoogle. تحقّق من الاتصال وحاول مجددًا.");
    return false;
  }
}
function friendlyAuthError(err) {
  const m = String(err && err.message || err);
  if (/invalid login credentials/i.test(m)) return "البريد أو كلمة المرور غير صحيحة.";
  if (/already registered|already exists/i.test(m)) return "هذا البريد مسجّل من قبل. سجّل الدخول.";
  if (/email.*confirm/i.test(m)) return "أكّد بريدك الإلكتروني أولًا من رسالة التأكيد.";
  if (/failed to fetch|network/i.test(m)) return "تعذّر الاتصال بالخادم. تحقّق من الإنترنت وحاول مجددًا.";
  return m;
}
async function logout() {
  if (CLOUD && session) { try { await sbFetch("/auth/v1/logout", { method: "POST" }); } catch { /* */ } }
  user = null; session = null; P = null;
  store.del("arqen-user"); store.del("arqen-session");
  $("#app").classList.add("hidden"); $("#onboard-screen").classList.add("hidden");
  $("#auth-screen").classList.remove("hidden");
  setAuthMode("login");
  toast("سجّلت خروجك. إلى اللقاء قريبًا!");
}

/* ---------- الدخول والتهيئة ---------- */
async function enterApp() {
  loadProgress();
  if (!lessons.nl.length && !lessons.de.length) await loadLessons();
  await syncProgressDown();
  $("#auth-screen").classList.add("hidden");
  if (!P.onboarded) { renderOnboard(); $("#onboard-screen").classList.remove("hidden"); $("#app").classList.add("hidden"); return; }
  $("#onboard-screen").classList.add("hidden");
  $("#app").classList.remove("hidden");
  renderTopStats();
  show("home");
}
let obAssistant = "rami";
function renderOnboard() {
  obAssistant = P.assistant;
  $("#onboard-assistants").innerHTML = Object.entries(ASSISTANTS).map(([k, a]) => `
    <button type="button" class="assistant-card ${k === obAssistant ? "selected" : ""}" data-assistant="${k}" aria-pressed="${k === obAssistant}">
      ${robotSVG(k)}<h3>${a.name}</h3><p>${a.desc}</p>
    </button>`).join("");
  $$("#onboard-assistants [data-assistant]").forEach((b) => b.onclick = () => { obAssistant = b.dataset.assistant; renderOnboard(); });
}

/* ---------- التنقل ---------- */
function show(v) {
  view = v;
  for (const name of ["home", "lessons", "lesson", "quiz", "review", "chat", "subscribe", "settings"])
    $("#view-" + name).classList.toggle("hidden", name !== v);
  $$(".bottom-nav button").forEach((b) =>
    b.classList.toggle("active", b.dataset.nav === v || (v === "lesson" || v === "quiz") && b.dataset.nav === "lessons" || v === "review" && b.dataset.nav === "home"));
  ({ home: renderHome, lessons: renderLessons, review: renderReview, chat: renderChat,
     subscribe: renderSubscribe, settings: renderSettings }[v] || (() => {}))();
  window.scrollTo({ top: 0 });
}

/* ---------- الرئيسية ---------- */
function weekDots() {
  const names = ["ح", "ن", "ث", "ر", "خ", "ج", "س"];
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5);
    const active = P.streak.last && i < P.streak.count;
    out.push(`<span class="day-dot ${active ? "on" : ""} ${i === 0 ? "today" : ""}" title="${d.toLocaleDateString("ar")}">${names[d.getDay()]}</span>`);
  }
  return out.join("");
}
function renderHome() {
  const lang = P.lang, list = lessons[lang];
  const doneCount = list.filter(lessonDone).length;
  const pct = list.length ? Math.round(doneCount / list.length * 100) : 0;
  const nxt = nextLesson(lang);
  const a = ASSISTANTS[P.assistant];
  const goal = 50;
  const due = dueReviewItems(lang);
  const learnedInLang = allItems(lang).filter((it) => P.learned[it.id]).length;
  const lockedPrem = lockedPremiumCount(lang);
  const todayPts = (P.daily && P.daily.date === today()) ? P.daily.points : 0;
  const goalPct = Math.min(100, Math.round(todayPts / goal * 100));
  $("#view-home").innerHTML = `
    <div class="hero">${robotSVG(P.assistant)}
      <div class="hero-copy"><span class="hero-kicker">${LANGS[lang].flag} · ${LANGS[lang].name} · A1</span>
      <h2>مرحبًا ${esc(user.name)}</h2>
      <p>أنا ${a.name}، مساعدك في تعلّم ${LANGS[lang].name}. ${nxt
        ? `درس اليوم: «${esc(nxt.lesson.title)}».`
        : "أحسنت! أكملت كل دروس الهولندية المتاحة، راجعها لترسيخها."}</p>
      <div class="row hero-actions">
        ${nxt ? `<button class="btn primary" id="home-continue">تابِع: ${esc(nxt.lesson.title)}</button>` : ""}
        <button class="btn hero-ghost" id="home-chat">تدرّب مع ${a.name}</button>
      </div></div></div>
    <div class="home-grid">
      <div class="card goal-card">
        <div class="goal-ring" style="--p:${goalPct}" role="img" aria-label="هدف اليوم ${todayPts} من ${goal} نقطة">
          <b>${todayPts}</b><small>من ${goal}</small></div>
        <div><h3>هدف اليوم</h3>
          <p class="muted">${todayPts >= goal ? "أنجزت هدف اليوم. أحسنت!" : `اجمع ${goal - todayPts} نقطة أخرى اليوم: درس، اختبار، أو محادثة صوتية.`}</p>
          <div class="week-dots" aria-label="سلسلة أيامك">${weekDots()}</div>
          <p class="muted streak-line">سلسلة ${P.streak.count} يوم متتالٍ</p></div>
      </div>
      <div class="stat-grid">
        <div class="card stat-card"><div class="num">${P.points}</div><div class="lbl">نقطة</div></div>
        <div class="card stat-card"><div class="num">${doneCount}/${list.length}</div><div class="lbl">درس مكتمل (${LANGS[lang].name})</div></div>
        <div class="card stat-card"><div class="num">${Object.keys(P.learned).length}</div><div class="lbl">عبارة تعلّمتها</div></div>
        <div class="card stat-card"><div class="num">${pct}٪</div><div class="lbl">تقدّم المنهج</div></div>
      </div>
    </div>
    <div class="card" style="margin-bottom:16px">
      <div class="row" style="justify-content:space-between">
        <div class="grow"><h3 style="margin:0">مراجعة اليوم</h3>
          <p class="muted" style="margin:6px 0 0">${due.length
            ? `${due.length} عبارة ${LANGS[lang].name} مستحقة للمراجعة الآن. دقائق قليلة تثبّتها في ذاكرتك قبل أن تُنسى.`
            : learnedInLang
              ? `لا شيء مستحقًا اليوم. مراجعتك القادمة بتاريخ ${nextReviewDate(lang)}.`
              : "أكمل درسًا وعلّم عباراته، وستعود إليك هنا في مراجعة متباعدة قبل أن تنساها."}</p></div>
        ${due.length ? `<button class="btn teal" id="home-review">ابدأ المراجعة (${Math.min(due.length, 10)})</button>` : ""}
      </div>
      <div class="row" style="margin-top:12px">
        <button class="btn ghost" id="home-share">شارك أركان مع صديق</button>
        ${lockedPrem ? `<button class="btn ghost" id="home-premium">${lockedPrem} درسًا متقدمًا في بريميوم — اكتشف الاشتراك</button>` : ""}
      </div>
    </div>
    ${nxt ? `<button type="button" class="card continue-card" id="home-continue-card">
      <span class="lesson-cover cover-${nxt.idx % 3}"><b>${nxt.idx + 1}</b><small>${esc(nxt.lesson.level)}</small></span>
      <span class="grow"><span class="badge teal">الدرس التالي</span>
        <h3>${esc(nxt.lesson.title)}</h3>
        <span class="meta">${nxt.lesson.items.length} عبارات · أولها: <span dir="ltr">${esc(nxt.lesson.items[0].phrase)}</span></span>
        <span class="progressbar slim"><i style="width:${pct}%"></i></span></span>
      <span class="continue-arrow" aria-hidden="true">←</span></button>` : ""}
    <h3 class="section-title">مسار ${LANGS[lang].name}</h3>
    <div class="path-row">
      ${list.map((l, i) => { const done = lessonDone(l), open = lessonUnlocked(lang, i), prem = premiumLocked(l);
        return `<button type="button" class="path-card ${done ? "done" : ""} ${open ? "" : "locked"}" data-path="${i}" ${open || prem ? "" : "disabled"}>
          <span class="lesson-cover cover-${i % 3}"><b>${done ? "✓" : i + 1}</b><small>${esc(l.level)}</small></span>
          <b>${esc(l.title)}</b><small>${done ? "مكتمل" : prem ? "بريميوم" : open ? l.items.length + " عبارات" : "مقفل"}</small></button>`; }).join("")}
    </div>
    <div class="row home-switch">
      <button class="btn teal" id="home-lessons">كل الدروس</button>
    </div>`;
  const cont = $("#home-continue");
  if (cont) cont.onclick = () => openLesson(lang, nxt.idx);
  const cc = $("#home-continue-card");
  if (cc) cc.onclick = () => openLesson(lang, nxt.idx);
  $$("#view-home [data-path]").forEach((b) => b.onclick = () => openLesson(lang, +b.dataset.path));
  $("#home-lessons").onclick = () => show("lessons");
  $("#home-chat").onclick = () => show("chat");
  const hr = $("#home-review"); if (hr) hr.onclick = startReview;
  $("#home-share").onclick = () => shareApp();
  const hp = $("#home-premium"); if (hp) hp.onclick = () => show("subscribe");
}

/* ---------- قائمة الدروس ---------- */
function renderLessons() {
  const lang = P.lang, list = lessons[lang];
  $("#view-lessons").innerHTML = `
    <h2>منهج ${LANGS[lang].name} <span class="badge teal">${LANGS[lang].flag}</span></h2>
    <p class="muted">دروس متدرجة: أكمل اختبار الدرس بنسبة ٦٠٪ على الأقل لفتح الدرس التالي. مستوى A1 مجاني كاملًا، والدروس المتقدمة (A2 فما فوق) لمشتركي بريميوم.</p>
    <div class="lesson-list">
    ${list.length ? list.map((l, i) => {
      const done = lessonDone(l), open = lessonUnlocked(lang, i), prem = premiumLocked(l);
      const best = P.quizBest[l.id];
      return `<button type="button" class="card lesson-item ${done ? "done" : ""} ${open ? "" : "locked"}"
          data-lesson="${i}" ${open || prem ? "" : "disabled aria-disabled='true'"}>
        <span class="lesson-cover cover-${i % 3}"><b>${done ? "✓" : open || prem ? i + 1 : "•"}</b><small>${esc(l.level)}</small></span>
        <span class="grow"><h3>${esc(l.title)}</h3>
          <span class="meta">${l.items.length} عبارات · المستوى ${esc(l.level)}${l.premium ? " · بريميوم" : ""}${best != null ? ` · أفضل نتيجة ${best}٪` : ""}</span></span>
        ${done ? `<span class="badge">مكتمل</span>` : prem ? `<span class="badge">بريميوم</span>` : open ? `<span class="badge teal">ابدأ</span>` : `<span class="badge">مقفل</span>`}
      </button>`;
    }).join("") : `<div class="card">لا توجد دروس محمّلة بعد. تحقّق من الاتصال وأعد فتح التطبيق.</div>`}
    </div>`;
  $$("#view-lessons [data-lesson]").forEach((b) => b.onclick = () => openLesson(lang, +b.dataset.lesson));
}

/* ---------- الدرس ---------- */
function openLesson(lang, idx) {
  if (premiumLocked(lessons[lang][idx])) {
    toast("هذا درس متقدم في أركان بريميوم. مستوى A1 يبقى مجانيًا كاملًا.");
    show("subscribe");
    return;
  }
  currentLesson = { lang, idx, lesson: lessons[lang][idx] };
  renderLesson(); show("lesson");
}
function renderLesson() {
  const { lang, lesson } = currentLesson;
  const learnedCount = lesson.items.filter((it) => P.learned[it.id]).length;
  $("#view-lesson").innerHTML = `
    <button class="ghost-btn" id="lesson-back">→ عودة إلى الدروس</button>
    <h2>${esc(lesson.title)} <span class="badge teal">${LANGS[lang].name} · ${esc(lesson.level)}</span></h2>
    <p class="muted">استمع إلى كل عبارة وكرّرها بصوت مرتفع، ثم علّمها بأنها تعلّمتها. (${learnedCount}/${lesson.items.length})</p>
    ${lesson.items.map((it) => `
      <div class="card sentence">
        <button class="icon-btn speak" data-speak="${esc(it.phrase)}" aria-label="استمع إلى العبارة">▶</button>
        <div class="grow">
          <div class="phrase" dir="ltr">${esc(it.phrase)}</div>
          <div class="pron">النطق: ${esc(it.pron)}</div>
          <div class="meaning">المعنى: ${esc(it.meaning)}</div>
        </div>
        <button class="icon-btn ${P.learned[it.id] ? "learned" : ""}" data-learn="${esc(it.id)}"
          aria-label="${P.learned[it.id] ? "تعلّمتها" : "علّمها كمتعلَّمة"}" aria-pressed="${Boolean(P.learned[it.id])}">${P.learned[it.id] ? "✓" : "+"}</button>
        <div class="pron-row">
          <button class="btn ghost pron-btn" type="button" data-pron="${esc(it.id)}">تدرّب على النطق</button>
          ${P.pronBest && P.pronBest[it.id] ? `<span class="badge">أفضل نطق: ${P.pronBest[it.id]}٪</span>` : ""}
          <span class="pron-result" id="pron-${esc(it.id)}" role="status"></span>
        </div>
      </div>`).join("")}
    <button class="btn primary big" id="lesson-quiz">ابدأ التمرين والاختبار </button>
    <p class="fineprint">نقطتان لكل عبارة تتعلّمها، وخمس نقاط لكل إجابة صحيحة، وعشرون نقطة مكافأة عند إكمال الدرس.</p>`;
  $("#lesson-back").onclick = () => show("lessons");
  $$("#view-lesson [data-speak]").forEach((b) => b.onclick = () => speak(b.dataset.speak, lang));
  $$("#view-lesson [data-learn]").forEach((b) => b.onclick = () => {
    const id = b.dataset.learn;
    if (P.learned[id]) delete P.learned[id];
    else { P.learned[id] = today(); seedSrs(id); addPoints(2, "عبارة جديدة"); }
    saveProgress(); renderLesson();
  });
  $$("#view-lesson [data-pron]").forEach((b) => b.onclick = () => practicePronunciation(lang, lesson, b));
  $("#lesson-quiz").onclick = () => startQuiz(lang, currentLesson.idx);
}

async function practicePronunciation(lang, lesson, btn) {
  const it = lesson.items.find((x) => x.id === btn.dataset.pron);
  const slot = document.getElementById("pron-" + it.id);
  if (!window.ArqenVoice || !ArqenVoice.recognitionSupported()) {
    slot.textContent = "التعرّف الصوتي غير متاح في هذا المتصفح. جرّب Chrome، أو كرّر العبارة بصوت مرتفع بعد الاستماع.";
    return;
  }
  btn.disabled = true; btn.textContent = "أستمع إليك… تكلّم الآن";
  try {
    const heard = await ArqenVoice.recognize(LANGS[lang].tts);
    const r = ArqenVoice.pronunciationScore(it.phrase, heard);
    P.pronBest = P.pronBest || {};
    const firstGood = r.score >= 75 && !(P.pronBest[it.id] >= 75);
    P.pronBest[it.id] = Math.max(P.pronBest[it.id] || 0, r.score);
    if (r.score >= 75 && !P.learned[it.id]) { P.learned[it.id] = today(); seedSrs(it.id); }
    if (firstGood) addPoints(5, "نطق صحيح");
    saveProgress();
    slot.innerHTML = `<b>${r.score}٪</b> — ${esc(ArqenVoice.verdict(r.score))}` +
      (r.missing.length ? ` ركّز على: <span dir="ltr">${esc(r.missing.join(" · "))}</span>` : "") +
      `<br><span class="muted">سمعتك تقول: <span dir="ltr">${esc(heard)}</span></span>`;
  } catch (err) {
    slot.textContent = err.message;
  } finally {
    btn.disabled = false; btn.textContent = "تدرّب على النطق";
  }
}

/* ---------- التمارين والاختبارات ---------- */
function buildQuiz(lang, lesson) {
  const pool = allItems(lang);
  const items = shuffle(lesson.items).slice(0, Math.min(6, lesson.items.length));
  const types = ["meaning", "phrase", "typing", "meaning", "phrase", "pron"];
  return items.map((it, i) => {
    const type = types[i % types.length];
    const others = shuffle(pool.filter((x) => x.id !== it.id)).slice(0, 3);
    if (type === "meaning") return { type, item: it,
      prompt: `ما معنى هذه العبارة؟`, phrase: it.phrase,
      options: shuffle([it, ...others].map((x) => x.meaning)), answer: it.meaning };
    if (type === "phrase") return { type, item: it,
      prompt: `كيف تقول ب${LANGS[lang].name}: «${it.meaning}»؟`,
      options: shuffle([it, ...others].map((x) => x.phrase)), answer: it.phrase, ltr: true };
    if (type === "pron") return { type, item: it,
      prompt: `ما النطق الصحيح لهذه العبارة؟`, phrase: it.phrase,
      options: shuffle([it, ...others].map((x) => x.pron)), answer: it.pron };
    return { type, item: it, prompt: `اكتب ب${LANGS[lang].name}: «${it.meaning}»`, answer: it.phrase };
  });
}
function startQuiz(lang, idx) {
  const lesson = lessons[lang][idx];
  quiz = { lang, idx, lesson, qs: buildQuiz(lang, lesson), i: 0, correct: 0, answered: false };
  renderQuiz(); show("quiz");
}
function renderQuiz() {
  const el = $("#view-quiz");
  if (quiz.i >= quiz.qs.length) return renderQuizResult();
  const q = quiz.qs[quiz.i];
  const pct = Math.round(quiz.i / quiz.qs.length * 100);
  el.innerHTML = `
    <button class="ghost-btn" id="quiz-back">→ عودة إلى الدرس</button>
    <h2>اختبار: ${esc(quiz.lesson.title)}</h2>
    <p class="muted">السؤال ${quiz.i + 1} من ${quiz.qs.length} · إجابات صحيحة: ${quiz.correct}</p>
    <div class="progressbar"><i style="width:${pct}%"></i></div>
    <div class="card" style="margin-top:18px">
      <div class="quiz-q">${esc(q.prompt)}
        ${q.phrase ? `<span class="phrase" dir="ltr">${esc(q.phrase)}</span>
          <button class="icon-btn speak" id="quiz-speak" aria-label="استمع">▶</button>` : ""}
      </div>
      ${q.type === "typing" ? `
        <input class="type-input" id="quiz-input" dir="ltr" autocomplete="off" autocapitalize="off"
          placeholder="اكتب العبارة هنا…" aria-label="إجابتك">
        <button class="btn primary big" id="quiz-check">تحقّق</button>`
      : `<div class="options">${q.options.map((o) =>
          `<button type="button" class="option" data-opt="${esc(o)}" ${q.ltr ? 'dir="ltr" style="text-align:left"' : ""}>${esc(o)}</button>`).join("")}</div>`}
      <div id="quiz-feedback"></div>
    </div>`;
  $("#quiz-back").onclick = () => { openLesson(quiz.lang, quiz.idx); };
  const sp = $("#quiz-speak"); if (sp) sp.onclick = () => speak(q.phrase, quiz.lang);
  quiz.answered = false;
  $$("#view-quiz [data-opt]").forEach((b) => b.onclick = () => answerQuiz(b.dataset.opt, b));
  const check = $("#quiz-check");
  if (check) {
    const input = $("#quiz-input"); input.focus();
    check.onclick = () => answerQuiz(input.value, null);
    input.onkeydown = (e) => { if (e.key === "Enter") answerQuiz(input.value, null); };
  }
}
function answerQuiz(given, btn) {
  if (quiz.answered) return;
  const q = quiz.qs[quiz.i];
  const ok = q.type === "typing"
    ? normLatin(given) === normLatin(q.answer) || normLatin(given) === normLatin(q.answer.split("—")[0])
    : given === q.answer;
  quiz.answered = true;
  if (ok) { quiz.correct++; addPoints(5); }
  $$("#view-quiz [data-opt]").forEach((b) => {
    b.disabled = true;
    if (b.dataset.opt === q.answer) b.classList.add("correct");
    else if (b === btn) b.classList.add("wrong");
  });
  const check = $("#quiz-check"); if (check) check.disabled = true;
  $("#quiz-feedback").innerHTML = `
    <div class="feedback ${ok ? "good" : "bad"}">${ok
      ? "أحسنت! إجابة صحيحة (+٥ نقاط) "
      : `ليست الإجابة الصحيحة. الصواب: <span dir="ltr"><b>${esc(q.type === "meaning" || q.type === "pron" ? q.answer : q.item.phrase)}</b></span>
         — النطق: ${esc(q.item.pron)} · المعنى: ${esc(q.item.meaning)}`}</div>
    <button class="btn primary big" id="quiz-next">${quiz.i + 1 >= quiz.qs.length ? "عرض النتيجة" : "السؤال التالي ←"}</button>`;
  saveProgress();
  $("#quiz-next").onclick = () => { quiz.i++; renderQuiz(); };
  $("#quiz-next").focus();
}
function renderQuizResult() {
  const total = quiz.qs.length;
  const pct = Math.round(quiz.correct / total * 100);
  const pass = pct >= 60;
  const firstPass = pass && !P.completed[quiz.lesson.id];
  if (pass) {
    P.completed[quiz.lesson.id] = { score: pct, at: today() };
    quiz.lesson.items.forEach((it) => { if (!P.learned[it.id]) P.learned[it.id] = today(); seedSrs(it.id); });
    if (firstPass) addPoints(20, "أكملت الدرس");
  }
  P.quizBest[quiz.lesson.id] = Math.max(P.quizBest[quiz.lesson.id] || 0, pct);
  saveProgress();
  const nxt = lessons[quiz.lang][quiz.idx + 1];
  $("#view-quiz").innerHTML = `
    <div class="card" style="text-align:center;padding:34px 22px">
      <div style="font-size:3.4rem">${pass ? "" : ""}</div>
      <h2>${pass ? "مبارك! أكملت الدرس" : "محاولة جيدة، واصل التدريب"}</h2>
      <p class="muted">نتيجتك في «${esc(quiz.lesson.title)}»: <b>${quiz.correct} من ${total} (${pct}٪)</b>
      ${firstPass ? "<br>حصلت على مكافأة إكمال الدرس: +٢٠ نقطة" : ""}
      ${pass && nxt ? (premiumLocked(nxt) ? `<br>الدرس التالي «${esc(nxt.title)}» من دروس بريميوم المتقدمة.` : `<br>فُتح الدرس التالي: «${esc(nxt.title)}» `) : ""}
      ${!pass ? "<br>تحتاج إلى ٦٠٪ على الأقل لفتح الدرس التالي. راجع العبارات ثم أعد الاختبار." : ""}</p>
      <div class="row" style="justify-content:center;margin-top:16px">
        ${pass && nxt ? `<button class="btn primary" id="res-next">الدرس التالي: ${esc(nxt.title)}${premiumLocked(nxt) ? " (بريميوم)" : ""} ←</button>` : ""}
        <button class="btn ${pass ? "ghost" : "primary"}" id="res-retry">إعادة الاختبار</button>
        <button class="btn ghost" id="res-share">شارك نتيجتي</button>
        <button class="btn ghost" id="res-lessons">كل الدروس</button>
      </div>
    </div>`;
  const nb = $("#res-next"); if (nb) nb.onclick = () => openLesson(quiz.lang, quiz.idx + 1);
  $("#res-retry").onclick = () => startQuiz(quiz.lang, quiz.idx);
  $("#res-share").onclick = () => shareApp(
    `${pass ? "أكملت" : "تدرّبت على"} درس «${quiz.lesson.title}» في ${LANGS[quiz.lang].name} على أركان بنتيجة ${quiz.correct} من ${total}. تعلّم معي بالعربية الفصحى:`);
  $("#res-lessons").onclick = () => show("lessons");
}

/* ---------- شاشة المراجعة المتباعدة ---------- */
let review = null;
function startReview() {
  const lang = P.lang;
  review = { lang, queue: dueReviewItems(lang).slice(0, 10), i: 0, correct: 0, answered: false, retried: new Set() };
  if (view !== "review") show("review"); else renderReview();
}
function renderReview() {
  const el = $("#view-review");
  if (!review) {
    const due = dueReviewItems(P.lang);
    const learned = allItems(P.lang).some((it) => P.learned[it.id]);
    el.innerHTML = `
      <button class="ghost-btn" id="rev-back">→ عودة إلى الرئيسية</button>
      <h2>المراجعة المتباعدة</h2>
      <div class="card" style="text-align:center;padding:30px 22px">
        <p class="muted">${due.length
          ? `${due.length} عبارة ${LANGS[P.lang].name} مستحقة الآن. نراجعها قبل أن تُنسى، وكل إجابة صحيحة تباعد موعد عودتها.`
          : learned
            ? `لا شيء مستحقًا اليوم. مراجعتك القادمة بتاريخ ${nextReviewDate(P.lang)}.`
            : "لم تتعلّم عبارات بعد. أكمل درسًا أولًا، وستعود عباراته إليك هنا للمراجعة في مواعيد متباعدة."}</p>
        <div class="row" style="justify-content:center;margin-top:14px">
          ${due.length ? `<button class="btn primary" id="rev-start">ابدأ المراجعة (${Math.min(due.length, 10)})</button>` : ""}
          <button class="btn ghost" id="rev-share">شارك أركان</button>
        </div>
      </div>`;
    $("#rev-back").onclick = () => show("home");
    const st = $("#rev-start"); if (st) st.onclick = startReview;
    $("#rev-share").onclick = () => shareApp();
    return;
  }
  if (review.i >= review.queue.length) return renderReviewResult();
  const it = review.queue[review.i];
  const toPhrase = review.i % 2 === 1;
  const seen = new Set([toPhrase ? it.phrase : it.meaning]);
  const others = [];
  for (const x of shuffle(allItems(review.lang))) {
    const v = toPhrase ? x.phrase : x.meaning;
    if (!seen.has(v)) { seen.add(v); others.push(v); }
    if (others.length === 3) break;
  }
  const options = shuffle([toPhrase ? it.phrase : it.meaning, ...others]);
  const pct = Math.round(review.i / review.queue.length * 100);
  el.innerHTML = `
    <button class="ghost-btn" id="rev-back">→ عودة إلى الرئيسية</button>
    <h2>مراجعة ${LANGS[review.lang].name}</h2>
    <p class="muted">العبارة ${review.i + 1} من ${review.queue.length} · إجابات صحيحة: ${review.correct}</p>
    <div class="progressbar"><i style="width:${pct}%"></i></div>
    <div class="card" style="margin-top:18px">
      <div class="quiz-q">${toPhrase
        ? `كيف تقول ب${LANGS[review.lang].name}: «${esc(it.meaning)}»؟`
        : `ما معنى هذه العبارة؟<span class="phrase" dir="ltr">${esc(it.phrase)}</span>
           <button class="icon-btn speak" id="rev-speak" aria-label="استمع">▶</button>`}</div>
      <div class="options">${options.map((o) =>
        `<button type="button" class="option" data-opt="${esc(o)}" ${toPhrase ? 'dir="ltr" style="text-align:left"' : ""}>${esc(o)}</button>`).join("")}</div>
      <div id="rev-feedback"></div>
    </div>`;
  $("#rev-back").onclick = () => { review = null; show("home"); };
  const sp = $("#rev-speak"); if (sp) sp.onclick = () => speak(it.phrase, review.lang);
  review.answered = false;
  $$("#view-review [data-opt]").forEach((b) => b.onclick = () => answerReview(b, it, toPhrase));
}
function answerReview(btn, it, toPhrase) {
  if (review.answered) return;
  review.answered = true;
  const answer = toPhrase ? it.phrase : it.meaning;
  const ok = btn.dataset.opt === answer;
  const firstTry = !review.retried.has(it.id);
  if (ok) {
    review.correct++;
    if (firstTry) addPoints(2);
  } else if (firstTry) {
    review.retried.add(it.id);
    review.queue.push(it);
  }
  gradeReview(it.id, ok);
  saveProgress();
  $$("#view-review [data-opt]").forEach((b) => {
    b.disabled = true;
    if (b.dataset.opt === answer) b.classList.add("correct");
    else if (b === btn) b.classList.add("wrong");
  });
  $("#rev-feedback").innerHTML = `
    <div class="feedback ${ok ? "good" : "bad"}">${ok
      ? `أحسنت!${firstTry ? " (+نقطتين)" : ""} ستعود هذه العبارة بعد ${SRS_INTERVALS[P.srs[it.id].box]} يوم.`
      : `ليست الإجابة الصحيحة، وستعود إليها في نهاية هذه الجلسة.`}
      <br><span dir="ltr"><b>${esc(it.phrase)}</b></span> — النطق: ${esc(it.pron)} · المعنى: ${esc(it.meaning)}</div>
    <button class="btn primary big" id="rev-next">${review.i + 1 >= review.queue.length ? "عرض نتيجة المراجعة" : "العبارة التالية ←"}</button>`;
  $("#rev-next").onclick = () => { review.i++; renderReview(); };
  $("#rev-next").focus();
}
function renderReviewResult() {
  const total = review.queue.length, correct = review.correct, lang = review.lang;
  review = null;
  const remaining = dueReviewItems(lang).length;
  $("#view-review").innerHTML = `
    <div class="card" style="text-align:center;padding:34px 22px">
      <h2>أنجزت مراجعة اليوم</h2>
      <p class="muted">راجعت <b>${total} عبارة</b> ${LANGS[lang].name} وأجبت صحيحًا عن <b>${correct}</b> منها.
      ${remaining ? `<br>ما زال ${remaining} عبارة مستحقة اليوم.` : `<br>مراجعتك القادمة بتاريخ ${nextReviewDate(lang) || "—"}.`}</p>
      <div class="row" style="justify-content:center;margin-top:16px">
        ${remaining ? `<button class="btn primary" id="rev-more">راجِع ${Math.min(remaining, 10)} أخرى</button>` : ""}
        <button class="btn ghost" id="rev-share-res">شارك نتيجتي</button>
        <button class="btn ghost" id="rev-home">الرئيسية</button>
      </div>
    </div>`;
  const more = $("#rev-more"); if (more) more.onclick = startReview;
  $("#rev-share-res").onclick = () => shareApp(
    `راجعت اليوم ${total} عبارة ${LANGS[lang].name} على أركان وأجبت صحيحًا عن ${correct}. تعلّم معي بالعربية الفصحى:`);
  $("#rev-home").onclick = () => show("home");
}

/* ---------- الدردشة التعليمية ---------- */
const COMMON_ERRORS = {
  nl: [
    [/^ik ben goed$/i, "Het gaat goed met mij.", "هيت خات خود ميت ماي", "أنا بخير. (لا نقول Ik ben goed بهذا المعنى)"],
    [/^ik ben honger$/i, "Ik heb honger.", "إك هيب هونغر", "أنا جائع. (مع الجوع والعطش نستخدم hebben)"],
    [/^ik ben dorst$/i, "Ik heb dorst.", "إك هيب دورست", "أنا عطشان."],
    [/^hoe heet je naam/i, "Hoe heet jij?", "هو هيت ياي؟", "ما اسمك؟"],
    [/^ik woon in nederland stad/i, "Ik woon in Nederland.", "إك ڤون إن نيدرلاند", "أعيش في هولندا."]
  ],
  de: [
    [/^ich bin gut$/i, "Mir geht es gut.", "مير غيت إس غوت", "أنا بخير. (لا نقول Ich bin gut بهذا المعنى)"],
    [/^ich bin hunger$/i, "Ich habe Hunger.", "إيش هابه هونغر", "أنا جائع. (مع الجوع نستخدم haben)"],
    [/^ich bin durst$/i, "Ich habe Durst.", "إيش هابه دورست", "أنا عطشان."],
    [/^wie heißt du name/i, "Wie heißt du?", "ڤي هايست دو؟", "ما اسمك؟"],
    [/^ich wohne in deutschland stadt/i, "Ich wohne in Deutschland.", "إيش ڤونه إن دويتشلاند", "أعيش في ألمانيا."]
  ]
};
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
function assistantReply(raw) {
  const lang = P.lang, a = ASSISTANTS[P.assistant];
  const text = raw.trim();
  const items = allItems(lang);
  const norm = normLatin(text);
  const ar = normAr(text);

  // جواب عن سؤال دردشة سابق
  if (chatPending) {
    const target = chatPending; chatPending = null;
    if (norm && (norm === normLatin(target.phrase) || norm === normLatin(target.phrase.split("—")[0]))) {
      addPoints(5, "إجابة صحيحة في الدردشة"); saveProgress();
      return { text: "إجابة صحيحة، أحسنت! +٥ نقاط هل تريد عبارة أخرى؟ قل: علّمني عبارة جديدة.",
        phrase: target.phrase, pron: target.pron, meaning: target.meaning };
    }
    return { text: `ليست الإجابة الدقيقة. الصواب هو ما يلي، كرّره بصوت مرتفع ثم حاول كتابته مجددًا:`,
      phrase: target.phrase, pron: target.pron, meaning: target.meaning };
  }

  // أخطاء شائعة معروفة
  for (const [re, fix, pron, meaning] of COMMON_ERRORS[lang])
    if (re.test(norm)) return { text: "قريب جدًا! لكن الصياغة الصحيحة هي:", phrase: fix, pron, meaning };

  // عبارة صحيحة من المنهج
  const exact = items.find((it) => norm && norm === normLatin(it.phrase));
  if (exact) {
    if (!P.learned[exact.id]) { P.learned[exact.id] = today(); addPoints(2, "عبارة استخدمتها صحيحة"); saveProgress(); }
    return { text: `ممتاز! عبارتك صحيحة تمامًا معناها: ${exact.meaning} جرّب الآن عبارة من درس «${exact.lesson.title}» أو قل: اختبرني.`,
      phrase: exact.phrase, pron: exact.pron, meaning: exact.meaning };
  }

  // عبارة قريبة: تصحيح
  if (norm.length >= 3 && /[a-z]/.test(norm)) {
    let best = null, bestD = 1e9;
    for (const it of items) {
      const d = levenshtein(norm, normLatin(it.phrase));
      if (d < bestD) { bestD = d; best = it; }
    }
    if (best && bestD <= Math.max(2, Math.floor(norm.length / 3)))
      return { text: "أحسنت المحاولة! التصحيح هو ما يلي. انتبه إلى الفرق وكرّر العبارة:",
        phrase: best.phrase, pron: best.pron, meaning: best.meaning };
  }

  // نوايا بالعربية
  if (/^(السلام|مرحبا|اهلا|صباح|مساء)/.test(ar) || /^(hallo|hello|hi)\b/.test(norm)) {
    const greet = items[0];
    return { text: `مرحبًا بك! أنا ${a.name}. نتدرّب اليوم على ${LANGS[lang].name}. اكتب لي عبارة ب${LANGS[lang].name} لأصحّحها، أو قل: علّمني عبارة جديدة.`,
      ...(greet ? { phrase: greet.phrase, pron: greet.pron, meaning: greet.meaning } : {}) };
  }
  if (/(علمني|عباره جديده|كلمه جديده|جمله جديده)/.test(ar)) {
    const fresh = items.filter((it) => !P.learned[it.id]);
    const it = (fresh.length ? fresh : items)[Math.floor(Math.random() * (fresh.length ? fresh.length : items.length))];
    if (!it) return { text: "لا توجد عبارات محمّلة بعد. افتح الدروس أولًا." };
    return { text: `عبارة جديدة من درس «${it.lesson.title}». استمع إليها وكرّرها، ثم اكتبها لي هنا لأتحقق منك:`,
      phrase: it.phrase, pron: it.pron, meaning: it.meaning };
  }
  if (/(اختبرني|سوال|تمرين)/.test(ar)) {
    const it = items[Math.floor(Math.random() * items.length)];
    if (!it) return { text: "لا توجد عبارات محمّلة بعد. افتح الدروس أولًا." };
    chatPending = it;
    return { text: `حسنًا! كيف تقول ب${LANGS[lang].name}: «${it.meaning}»؟ اكتب إجابتك هنا.` };
  }
  const meaningAsk = ar.match(/(?:ما معنى|معنى|ترجم)\s+(.+)/);
  if (meaningAsk) {
    const q = normLatin(meaningAsk[1]);
    const it = items.find((x) => normLatin(x.phrase).includes(q) && q.length >= 2);
    if (it) return { text: "معناها ما يلي:", phrase: it.phrase, pron: it.pron, meaning: it.meaning };
    return { text: "لم أجد هذه العبارة في منهجك الحالي. جرّب عبارة من دروسك، أو اسألني: علّمني عبارة جديدة." };
  }
  const howAsk = ar.match(/(?:كيف اقول|كيف أقول)\s+(.+)/) || ar.match(/كيف اقول\s+(.+)/);
  const arQuery = (howAsk ? howAsk[1] : ar).replace(/[؟?]/g, "").trim();
  if (/[\u0600-\u06FF]/.test(text) && arQuery.length >= 2) {
    const it = items.filter((x) => normAr(x.meaning).includes(arQuery) ||
      arQuery.split(" ").some((w) => w.length >= 3 && normAr(x.meaning).includes(w)))
      .sort((a, b) => a.meaning.length - b.meaning.length)[0];
    if (it) return { text: `ب${LANGS[lang].name} تقول ما يلي:`, phrase: it.phrase, pron: it.pron, meaning: it.meaning };
  }
  if (/(شكرا|احسنت|رائع)/.test(ar))
    return { text: "العفو! استمرارك هو سرّ التقدّم. هل نكمل بعبارة جديدة أم باختبار قصير؟" };
  if (/(من انت|اسمك)/.test(ar))
    return { text: `أنا ${a.name}، مساعدك الشخصي في أركان. أشرح لك ${LANGS[lang].name} بالعربية الفصحى وأصحّح جملك. جرّب أن تكتب لي عبارة ب${LANGS[lang].name}.` };

  return { text: `لم أفهم تمامًا، لكن لا بأس! اكتب عبارة ب${LANGS[lang].name} لأصحّحها، أو جرّب: «علّمني عبارة جديدة»، «اختبرني»، «كيف أقول: شكرًا؟».` };
}

function renderChat() {
  const a = ASSISTANTS[P.assistant];
  const dark = document.documentElement.dataset.theme === "dark";
  const robotSrc = P.assistant === "lian" ? "assets/lian-light.webp" : "assets/rami-dark.webp";
  const connected = Boolean(CLOUD && user && user.mode === "cloud");
  if (!P.chat.length) {
    P.chat.push({ who: "bot", text: `مرحبًا ${user.name}! أنا ${a.name}. اكتب لي عبارة ب${LANGS[P.lang].name} وسأصحّحها لك، أو اختر أحد الاقتراحات في الأسفل.`,
      phrase: LANGS[P.lang].hello + "!", pron: "هالو", meaning: "مرحبًا!" });
    saveProgress(false);
  }
  const wave = Array.from({ length: 24 }, (_, i) =>
    `<span style="--i:${i};--h:${18 + Math.round(58 * Math.abs(Math.sin(i * 1.7)))}%"></span>`).join("");
  $("#view-chat").innerHTML = `
    <section class="chat-stage" id="chat-stage" data-state="idle" aria-label="تحدّث مع ${a.name}">
      <div class="robot-orbit" aria-hidden="true">
        <span class="orbit-ring ring-a"></span><span class="orbit-ring ring-b"></span>
        <img class="chat-robot" src="${robotSrc}" alt="" width="420" height="420" fetchpriority="high">
        <span class="online-dot ${connected ? "on" : ""}"></span>
      </div>
      <div class="chat-stage-copy">
        <span class="chat-live-pill"><i aria-hidden="true"></i>${connected ? "متصل الآن" : "الوضع المحلي"}</span>
        <h2>تحدّث مع ${a.name}</h2>
        <p>مدربك الذكي في ${LANGS[P.lang].name}: اضغط الميكروفون وتحدّث،
           وسأصحّح جملك وأشرحها بالفصحى.</p>
        <div class="voice-wave" aria-hidden="true">${wave}</div>
        <div class="chat-stage-actions">
          <button class="btn mic-big" type="button" id="chat-mic-big" aria-label="اضغط وتحدّث بالميكروفون">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>
            <span>اضغط وتحدّث</span></button>
          <span class="chat-state-label" id="chat-state-label" role="status">جاهز للحديث</span>
        </div>
        <span class="chat-status" id="chat-status" role="status">${chatStatusText()}</span>
      </div>
    </section>
    <div class="chat-log" id="chat-log" aria-live="polite"></div>
    <div class="chips">
      <button class="chip" data-chip="علّمني عبارة جديدة">علّمني عبارة جديدة</button>
      <button class="chip" data-chip="اختبرني">اختبرني</button>
      <button class="chip" data-chip="كيف أقول: شكرًا؟">كيف أقول: شكرًا؟</button>
    </div>
    <form class="chat-form" id="chat-form">
      <input id="chat-input" autocomplete="off" placeholder="اكتب عبارتك ب${LANGS[P.lang].name} أو سؤالك بالعربية…"
        aria-label="رسالتك إلى المساعد" maxlength="300">
      <button class="btn ghost mic-btn" type="button" id="chat-mic" aria-label="تكلّم بالميكروفون">تكلّم</button>
      <button class="btn primary send" type="submit">إرسال</button>
    </form>
    <p class="fineprint">ردود ${a.name} تعليمية وقد تخطئ أحيانًا. إن لاحظت خطأً فاستخدم زر التبليغ أسفل الردّ.</p>`;
  drawChat();
  $$("#view-chat [data-chip]").forEach((b) => b.onclick = () => sendChat(b.dataset.chip));
  const startMic = async (btn) => {
    if (!window.ArqenVoice || !ArqenVoice.recognitionSupported()) {
      toast("التعرّف الصوتي غير متاح في هذا المتصفح. جرّب Chrome على أندرويد أو الحاسوب.", 5000); return;
    }
    const label = btn.querySelector("span");
    btn.disabled = true; if (label) label.textContent = "أستمع…"; else btn.textContent = "أستمع…";
    setChatState("listening");
    try {
      const heard = await ArqenVoice.recognize(LANGS[P.lang].tts);
      setChatState("idle");
      if (heard) sendChat(heard);
    } catch (err) { setChatState("idle"); toast(err.message, 5000); }
    finally { btn.disabled = false; if (label) label.textContent = "اضغط وتحدّث"; else btn.textContent = "تكلّم"; }
  };
  $("#chat-mic").onclick = (e) => startMic(e.currentTarget);
  $("#chat-mic-big").onclick = (e) => startMic(e.currentTarget);
  $("#chat-form").onsubmit = (e) => {
    e.preventDefault();
    const v = $("#chat-input").value.trim();
    if (v) { $("#chat-input").value = ""; sendChat(v); }
  };
}
function drawChat() {
  const log = $("#chat-log"); if (!log) return;
  log.innerHTML = P.chat.map((m, i) => m.who === "me"
    ? `<div class="msg me" dir="auto">${esc(m.text)}</div>`
    : `<div class="msg-row">${robotSVG(P.assistant)}<div class="msg bot" dir="auto">${esc(m.text)}
        ${m.phrase ? `<div class="phrase" dir="ltr"><bdi>${esc(m.phrase)}</bdi></div>
          <div class="pron">النطق: ${esc(m.pron || "")}</div>
          <div class="meaning">المعنى: ${esc(m.meaning || "")}</div>` : ""}
        <div class="msg-tools">
          ${m.phrase ? `<button type="button" data-say="${i}" aria-label="استمع إلى العبارة">استمع</button>` : ""}
          <button type="button" class="report-btn" data-report="${i}" aria-label="تبليغ عن هذا الرد">تبليغ</button>
          ${m.source ? `<span class="msg-source">${m.source === "live" ? "ذكاء حي" : "وضع محلي"}</span>` : ""}
        </div></div></div>`).join("");
  $$("#chat-log [data-say]").forEach((b) => b.onclick = () => speak(P.chat[+b.dataset.say].phrase, P.lang));
  $$("#chat-log [data-report]").forEach((b) => b.onclick = () => openReport(P.chat[+b.dataset.report]));
  log.scrollTop = log.scrollHeight;
  const last = log.lastElementChild;
  if (last && !$("#view-chat").classList.contains("hidden"))
    last.scrollIntoView({ behavior: "smooth", block: "end" });
}
let liveChatState = "unknown"; // unknown | live | unavailable
function chatStatusText() {
  if (!CLOUD) return "الوضع المحلي: ردود من منهجك على هذا الجهاز.";
  if (!user || user.mode !== "cloud") return "سجّل الدخول لتفعيل الذكاء الحي؛ الآن تعمل بالوضع المحلي.";
  if (liveChatState === "live") return "الذكاء الحي مفعّل: محادثة وتصحيح حر.";
  if (liveChatState === "unavailable") return "الذكاء الحي غير منشور بعد؛ تعمل بالوضع المحلي من منهجك.";
  return "محادثة وتصحيح بالفصحى، مع زر تبليغ أسفل كل ردّ.";
}
async function liveReply(text) {
  if (!CLOUD || !user || user.mode !== "cloud" || !session) throw new Error("no_cloud_session");
  await refreshSessionIfNeeded();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(SUPABASE_URL + "/functions/v1/chat", {
      method: "POST", signal: ctrl.signal,
      headers: { apikey: SUPABASE_ANON, Authorization: "Bearer " + session.access_token,
        "Content-Type": "application/json" },
      body: JSON.stringify({ message: text.slice(0, 600), lang: P.lang, assistant: P.assistant,
        history: P.chat.slice(-9, -1).map((m) => ({ who: m.who, text: m.text })) })
    });
    if (!res.ok) throw new Error("chat_fn_" + res.status);
    const data = await res.json();
    if (!data || !data.text) throw new Error("chat_fn_empty");
    return { text: data.text, phrase: data.phrase || "", pron: data.pron || "",
      meaning: data.meaning || "", source: "live" };
  } finally { clearTimeout(timer); }
}
async function sendChat(text) {
  P.chat.push({ who: "me", text });
  if (CLOUD && user && user.mode === "cloud") {
    refreshSessionIfNeeded().then(() => sbFetch("/rest/v1/chat_messages", { method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ user_id: user.id, role: "user", text: text.slice(0,4000), lang: P.lang }) })).catch(() => {});
  }
  P.chat = P.chat.slice(-80);
  saveProgress(false); drawChat();
  const log = $("#chat-log");
  const typing = document.createElement("div");
  typing.className = "msg-row";
  typing.innerHTML = `${robotSVG(P.assistant)}<div class="msg bot typing-msg">يكتب…</div>`;
  log.appendChild(typing); setChatState("thinking");
  typing.scrollIntoView({ behavior: "smooth", block: "end" });
  let reply, replied = false, speaking = false;
  try {
    try {
      reply = await liveReply(text);
      liveChatState = "live";
    } catch {
      if (liveChatState !== "live") liveChatState = "unavailable";
      try { reply = { ...assistantReply(text), source: "local" }; }
      catch { reply = { text: "أنا هنا معك. جرّب أن تقول: علّمني عبارة جديدة، أو اكتب عبارة بالهولندية لأصحّحها لك.", source: "local" }; }
    }
    if (!replied) { replied = true; P.chat.push({ who: "bot", ...reply }); }
    speaking = Boolean(reply.phrase && speak(reply.phrase, P.lang));
  } finally {
    typing.remove();
    if (!speaking) setChatState("idle"); // الحالة ترجع «جاهز للحديث» دائما بعد الرد
  }
  P.chat = P.chat.slice(-80);
  touchStreak(); saveProgress(); drawChat();
  const st = $("#chat-status"); if (st) st.textContent = chatStatusText();
}

/* ---------- التبليغ ---------- */
function openReport(msg) {
  reportTarget = msg;
  $("#report-text").textContent = [msg.text, msg.phrase].filter(Boolean).join(" — ");
  $("#report-note").value = "";
  $("#report-modal").classList.remove("hidden");
  $("#report-reason").focus();
}
async function sendReport() {
  if (!reportTarget) return;
  const report = {
    reason: $("#report-reason").value, note: $("#report-note").value.trim(),
    message: [reportTarget.text, reportTarget.phrase].filter(Boolean).join(" — "),
    lang: P.lang, assistant: P.assistant, at: new Date().toISOString()
  };
  P.reports.push(report); saveProgress(false);
  $("#report-modal").classList.add("hidden");
  let sent = false;
  if (CLOUD && user.mode === "cloud") {
    try {
      await refreshSessionIfNeeded();
      await sbFetch("/rest/v1/reports", { method: "POST", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ user_id: user.id, text: (report.message||"").slice(0,1000),
          reason: (report.reason + (report.note ? " — " + report.note : "")).slice(0,300), lang: report.lang }) });
      sent = true;
    } catch { /* يبقى محفوظًا محليًا */ }
  }
  toast(sent ? "شكرًا! وصلنا تبليغك وسنراجعه. "
             : "شكرًا! حُفظ تبليغك على هذا الجهاز وسيُراجَع عند تفعيل المزامنة. ", 4200);
  reportTarget = null;
}

/* ---------- الاشتراك: Play Billing / StoreKit فقط ---------- */
const PLANS = [
  { id: "arqen_premium_monthly", name: "الشهري", price: "€4.99", per: "شهريًا", featured: false },
  { id: "arqen_premium_yearly", name: "السنوي", price: "€39.99", per: "سنويًا — وفّر ٣٣٪", featured: true }
];
function billingPlugin() {
  const cap = window.Capacitor;
  if (!cap || !cap.Plugins) return null;
  return cap.Plugins.ArqenBilling || cap.Plugins.InAppPurchases || cap.Plugins.Billing || null;
}
function inNativeApp() {
  return Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}
function renderSubscribe() {
  const native = inNativeApp();
  $("#view-subscribe").innerHTML = `
    <h2>أركان بريميوم </h2>
    <p class="muted">ادعم تطوير أركان واستمتع بتجربة كاملة. الاشتراك يتم داخل التطبيق فقط
      عبر Google Play على أندرويد أو App Store على آيفون — لا روابط شراء خارجية.</p>
    <p class="notice ${isPremium() ? "cloud" : ""}">${isPremium()
      ? `اشتراكك في أركان بريميوم فعّال حتى ${new Date(P.premium.until).toLocaleDateString("ar")}. كل الدروس المتقدمة مفتوحة لك.`
      : `أنت على الخطة المجانية: مستوى A1 كاملًا بالهولندية، مع المراجعة المتباعدة والدردشة التعليمية. بريميوم يفتح الدروس المتقدمة (A2 فما فوق)${lockedPremiumCount(P.lang) ? ` — منها ${lockedPremiumCount(P.lang)} درسًا مقفلًا الآن في ${LANGS[P.lang].name}` : ""}.`}</p>
    <div class="plan-grid">
      ${PLANS.map((p) => `
        <div class="card plan ${p.featured ? "featured" : ""}">
          ${p.featured ? `<span class="badge">الأكثر توفيرًا</span>` : `<span class="badge teal">مرن</span>`}
          <h3>الاشتراك ${p.name}</h3>
          <div class="price" dir="ltr">${p.price}</div>
          <div class="muted">${p.per}</div>
          <ul>
            <li>كل دروس المستويات المتقدمة (A2 فما فوق) بالهولندية</li>
            <li>الدروس المتقدمة الجديدة فور إضافتها إلى المنهج</li>
            <li>مستوى A1 والمراجعة والدردشة تبقى مجانية للجميع</li>
            <li>إلغاء في أي وقت من متجر التطبيقات</li>
          </ul>
          <button class="btn primary big" data-plan="${p.id}">اشترك ${p.name}</button>
        </div>`).join("")}
    </div>
    <div class="card">
      <p class="notice ${native ? "cloud" : ""}">${native
        ? "أنت داخل التطبيق: سيُفتح الدفع الرسمي من متجر جهازك (Google Play أو App Store) عند الضغط على اشترك."
        : "أنت على الويب: الشراء متاح داخل تطبيق أركان على أندرويد وآيفون فقط، عبر Google Play أو App Store. لا نبيع الاشتراكات عبر روابط خارجية."}</p>
      <p class="muted" style="font-size:.92rem">الأسعار المعروضة تقريبية؛ السعر النهائي هو ما يعرضه متجر جهازك عند الشراء
        وقد يختلف حسب البلد والعملة. يتجدد الاشتراك تلقائيًا ما لم تُلغِه من إعدادات المتجر قبل نهاية الفترة.
        ${user.mode === "guest" ? "<br><b>سجّل الدخول أولًا</b> ليرتبط الاشتراك بحسابك." : ""}</p>
      <div class="row">
        <button class="btn teal" id="restore-btn">استعادة المشتريات</button>
        <span class="muted" id="sub-status" role="status"></span>
      </div>
    </div>`;
  $$("#view-subscribe [data-plan]").forEach((b) => b.onclick = () => purchase(b.dataset.plan));
  $("#restore-btn").onclick = restorePurchases;
}
async function verifyWithServer(payload) {
  if (!API_BASE) return null; // لا خادم تحقق مُهيّأ بعد
  const headers = { "Content-Type": "application/json" };
  if (session && session.access_token) headers.Authorization = "Bearer " + session.access_token;
  const res = await fetch(API_BASE + "/api/billing/verify", {
    method: "POST", headers, body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error("تعذّر التحقق من الشراء لدى الخادم (" + res.status + ")");
  return res.json().catch(() => ({}));
}
async function purchase(productId) {
  const status = $("#sub-status");
  if (user.mode === "guest") { status.textContent = "سجّل الدخول أولًا ليرتبط الاشتراك بحسابك."; return; }
  const plugin = billingPlugin();
  if (!plugin) {
    status.textContent = inNativeApp()
      ? "الدفع داخل التطبيق غير مفعّل بعد في هذه النسخة. حدّث التطبيق من المتجر."
      : "الشراء داخل تطبيق أركان على أندرويد أو آيفون فقط، عبر Google Play أو App Store.";
    return;
  }
  status.textContent = "جارٍ فتح نافذة الدفع الرسمية…";
  try {
    const result = await plugin.purchase({ productId });
    const verified = await verifyWithServer({ ...result, productId });
    const granted = applyEntitlement(verified, "store");
    status.textContent = granted
      ? "تم الاشتراك وتفعيل بريميوم على حسابك. كل الدروس المتقدمة مفتوحة الآن. شكرًا لك!"
      : verified
        ? "وصلنا تحقق المتجر، لكن الاشتراك غير فعّال بعد. جرّب «استعادة المشتريات» بعد قليل."
        : "أتممت الشراء من المتجر. سيُفعَّل بريميوم على حسابك فور اكتمال التحقق من الخادم.";
    toast("شكرًا لاشتراكك في أركان بريميوم ");
  } catch (err) {
    status.textContent = /cancel/i.test(String(err && err.message || err))
      ? "أُلغيت عملية الشراء، لم يُخصم منك شيء."
      : "تعذّر إتمام الشراء: " + (err && err.message || err);
  }
}
async function restorePurchases() {
  const status = $("#sub-status");
  const plugin = billingPlugin();
  if (!plugin || !plugin.restore) {
    status.textContent = inNativeApp()
      ? "الاستعادة غير مفعّلة بعد في هذه النسخة."
      : "استعادة المشتريات تتم داخل تطبيق أركان على أندرويد أو آيفون.";
    return;
  }
  status.textContent = "جارٍ البحث عن مشترياتك السابقة…";
  try {
    const r = await plugin.restore();
    const list = Array.isArray(r) ? r : (r.purchases || []);
    if (!list.length) { status.textContent = "لم نجد اشتراكًا سابقًا على هذا الحساب في المتجر."; return; }
    let granted = false;
    for (const p of list) granted = applyEntitlement(await verifyWithServer(p), "store") || granted;
    status.textContent = granted
      ? "استُعيد اشتراكك وفُعِّل بريميوم على حسابك. مرحبًا بعودتك!"
      : "وجدنا مشتريات سابقة، وسيُفعَّل بريميوم فور اكتمال التحقق من الخادم.";
  } catch (err) {
    status.textContent = "تعذّرت الاستعادة: " + (err && err.message || err);
  }
}

/* ---------- الإعدادات ---------- */
function renderSettings() {
  const modeText = user.mode === "cloud" ? "حساب سحابي — تقدّمك متزامن"
    : user.mode === "local" ? "حساب محلي على هذا الجهاز فقط"
    : "زائر — تقدّمك محفوظ على هذا الجهاز";
  $("#view-settings").innerHTML = `
    <h2>الإعدادات </h2>
    <div class="card">
      <div class="setting-row"><div><b>${esc(user.name)}</b>
        <div class="desc" dir="ltr" style="text-align:right">${esc(user.email || "")}</div>
        <div class="desc">${modeText}</div></div>
        <span class="badge ${user.mode === "cloud" ? "teal" : ""}">${user.mode === "cloud" ? "سحابي" : "محلي"}</span></div>
      <div class="setting-row"><div><b>المساعد الشخصي</b><div class="desc">من يرافقك في الدروس والدردشة؟</div></div>
        <div class="row">
          ${Object.entries(ASSISTANTS).map(([k, a]) =>
            `<button class="btn ${P.assistant === k ? "primary" : "ghost"}" data-set-assistant="${k}">${a.name}</button>`).join("")}
        </div></div>
      <div class="setting-row"><div><b>النطق الصوتي</b><div class="desc">تشغيل صوت العبارات عند الضغط على </div></div>
        <label class="switch"><input type="checkbox" id="set-tts" ${P.settings.tts ? "checked" : ""} aria-label="النطق الصوتي"><i></i></label></div>
      <div class="setting-row"><div><b>الوضع الليلي</b><div class="desc">مظهر داكن مريح للعين</div></div>
        <label class="switch"><input type="checkbox" id="set-theme" ${P.settings.theme === "dark" ? "checked" : ""} aria-label="الوضع الليلي"><i></i></label></div>
      <div class="setting-row"><div><b>أركان بريميوم</b><div class="desc">${isPremium()
        ? `اشتراكك فعّال حتى ${new Date(P.premium.until).toLocaleDateString("ar")}`
        : "أنت على الخطة المجانية (A1 كاملًا). بريميوم يفتح الدروس المتقدمة."}</div></div>
        <button class="btn ${isPremium() ? "ghost" : "primary"}" id="set-premium">${isPremium() ? "إدارة الاشتراك" : "اكتشف بريميوم"}</button></div>
      <div class="setting-row"><div><b>مشاركة أركان</b><div class="desc">ادعُ صديقًا يتعلّم الهولندية</div></div>
        <button class="btn ghost" id="set-share">مشاركة</button></div>
      ${installPrompt ? `<div class="setting-row"><div><b>تثبيت التطبيق</b><div class="desc">ثبّت أركان على شاشتك الرئيسية ويعمل دون اتصال</div></div>
        <button class="btn teal" id="set-install">تثبيت</button></div>` : ""}
    </div>
    <div class="card" style="margin-top:16px">
      <div class="setting-row"><div><b>تصدير تقدّمي</b><div class="desc">تنزيل نسخة من نقاطك ودروسك بصيغة JSON</div></div>
        <button class="btn ghost" id="set-export">تصدير</button></div>
      <div class="setting-row"><div><b>تصفير التقدّم</b><div class="desc">حذف النقاط والدروس المكتملة والدردشة، مع بقاء حسابك</div></div>
        <button class="btn ghost" id="set-reset" style="color:var(--danger)">تصفير</button></div>
      ${user.mode === "local" ? `<div class="setting-row"><div><b>حذف الحساب المحلي</b><div class="desc">يحذف حسابك وتقدّمك من هذا الجهاز نهائيًا</div></div>
        <button class="btn ghost" id="set-delete" style="color:var(--danger)">حذف الحساب</button></div>` : ""}
      <div class="setting-row"><div><b>تسجيل الخروج</b><div class="desc">يبقى تقدّمك محفوظًا ${user.mode === "cloud" ? "في حسابك السحابي" : "على هذا الجهاز"}</div></div>
        <button class="btn primary" id="set-logout">خروج</button></div>
    </div>
    <p class="fineprint">أركان Arqen — الإصدار ${VERSION} · تعلّم الهولندية بالعربية الفصحى.<br>
      لا نجمع بياناتك لبيعها، وتقدّمك ${CLOUD ? "يُزامَن مع حسابك فقط" : "يبقى على جهازك في هذه النسخة"}.</p>`;
  $$("#view-settings [data-set-assistant]").forEach((b) => b.onclick = () => {
    P.assistant = b.dataset.setAssistant; saveProgress(); renderSettings();
    toast("مساعدك الآن: " + ASSISTANTS[P.assistant].name);
  });
  $("#set-premium").onclick = () => show("subscribe");
  $("#set-share").onclick = () => shareApp();
  $("#set-tts").onchange = (e) => { P.settings.tts = e.target.checked; saveProgress(); };
  $("#set-theme").onchange = (e) => {
    P.settings.theme = e.target.checked ? "dark" : "light";
    applyTheme(P.settings.theme); saveProgress();
  };
  const inst = $("#set-install");
  if (inst) inst.onclick = async () => { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; renderSettings(); };
  $("#set-export").onclick = () => {
    const blob = new Blob([JSON.stringify({ user: { name: user.name, email: user.email }, progress: P }, null, 2)],
      { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "arqen-progress.json"; a.click();
    URL.revokeObjectURL(a.href);
  };
  $("#set-reset").onclick = () => {
    if (!confirm("هل أنت متأكد؟ سيُحذف تقدّمك ونقاطك ودردشتك نهائيًا.")) return;
    const keep = { assistant: P.assistant, lang: P.lang, settings: P.settings, onboarded: true };
    P = Object.assign(freshProgress(), keep);
    saveProgress(); renderTopStats(); renderSettings();
    toast("صُفّر تقدّمك. بداية جديدة موفّقة!");
  };
  const del = $("#set-delete");
  if (del) del.onclick = () => {
    if (!confirm("حذف حسابك المحلي وتقدّمك من هذا الجهاز نهائيًا؟")) return;
    const users = localUsers(); delete users[(user.email || "").toLowerCase()];
    store.set("arqen-users", users); store.del(progressKey());
    logout();
  };
  $("#set-logout").onclick = logout;
}

/* ---------- الإقلاع ---------- */
function init() {
  $("#auth-mode").innerHTML = CLOUD
    ? "الحساب السحابي مفعّل: تقدّمك يُحفظ ويُزامَن بين أجهزتك."
    : "<b>وضع الحساب المحلي:</b> لم تُهيّأ المزامنة السحابية بعد، فيُحفظ حسابك وتقدّمك على هذا الجهاز فقط.";
  $("#auth-mode").classList.toggle("cloud", CLOUD);
  $("#tab-login").onclick = () => setAuthMode("login");
  $("#tab-signup").onclick = () => setAuthMode("signup");
  $("#auth-form").onsubmit = handleAuth;
  $("#google-btn").onclick = signInWithGoogle;
  $("#toggle-pass").onclick = () => {
    const p = $("#auth-password");
    const showIt = p.type === "password";
    p.type = showIt ? "text" : "password";
    $("#toggle-pass").textContent = showIt ? "إخفاء" : "إظهار";
    $("#toggle-pass").setAttribute("aria-label", showIt ? "إخفاء كلمة المرور" : "إظهار كلمة المرور");
  };
  $("#guest-btn").onclick = async () => {
    user = { id: "guest", email: "", name: "زائرنا", mode: "guest" };
    store.set("arqen-user", user);
    await enterApp();
  };
  $("#onboard-done").onclick = () => {
    P.assistant = obAssistant; P.lang = APP_LANG; P.onboarded = true;
    saveProgress();
    $("#onboard-screen").classList.add("hidden");
    $("#app").classList.remove("hidden");
    renderTopStats(); show("home");
    toast(`أهلًا بك في أركان! ${ASSISTANTS[P.assistant].name} جاهز لمرافقتك `);
  };
  $$(".bottom-nav button").forEach((b) => b.onclick = () => show(b.dataset.nav));
  $$(".theme-toggle").forEach((b) => b.onclick = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    if (P) { P.settings.theme = next; saveProgress(false); }
  });
  applyTheme(document.documentElement.dataset.theme);
  $("#report-send").onclick = sendReport;
  $("#report-cancel").onclick = () => { $("#report-modal").classList.add("hidden"); reportTarget = null; };
  $("#report-modal").addEventListener("click", (e) => {
    if (e.target.id === "report-modal") $("#report-modal").classList.add("hidden");
  });
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installPrompt = e; });
  window.addEventListener("online", () => { toast("عاد الاتصال بالإنترنت "); if (CLOUD && user && user.mode === "cloud") syncProgressUp(); });
  window.addEventListener("offline", () => toast("انقطع الاتصال — دروسك وتقدّمك متاحان دون اتصال."));

  if ("serviceWorker" in navigator && location.protocol.startsWith("http"))
    navigator.serviceWorker.register("sw.js").catch(() => { /* يعمل دون تثبيت */ });

  // عودة OAuth من Google أولًا، ثم استعادة الجلسة المحفوظة
  user = store.get("arqen-user", null);
  session = store.get("arqen-session", null);
  loadLessons().then(async () => {
    await handleOAuthReturn();
    if (user) await enterApp();
  });
}
document.addEventListener("DOMContentLoaded", init);
