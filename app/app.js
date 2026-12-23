"use strict";
/* Arqen أركان — Frontend PWA (no backend required; progress in localStorage) */

/* ---------- Embedded fallback content (accurate A1 sentences) ---------- */
const FALLBACK_LESSONS = {
  nl: [
    { id: "nl-1", title: "التحية والتعارف", desc: "حيّي الناس وعرّف بنفسك بالهولندية.", sentences: [
      { id: "nl-1-1", text: "Goedemorgen!", pron: "خوده مورخن", meaning: "صباح الخير!" },
      { id: "nl-1-2", text: "Hoe gaat het met je?", pron: "هو خات هِت مِت يه؟", meaning: "كيف حالك؟" },
      { id: "nl-1-3", text: "Het gaat goed, dank je wel.", pron: "هِت خات خود، دانك يه وِل", meaning: "أنا بخير، شكراً لك." },
      { id: "nl-1-4", text: "Hoe heet je?", pron: "هو هيت يه؟", meaning: "ما اسمك؟" },
      { id: "nl-1-5", text: "Ik heet Sara.", pron: "إك هيت سارا", meaning: "اسمي سارة." }
    ]},
    { id: "nl-2", title: "في السوق والمتجر", desc: "اشترِ حاجاتك واسأل عن السعر والمكان.", sentences: [
      { id: "nl-2-1", text: "Ik wil graag een brood.", pron: "إك وِل خراخ أن بروت", meaning: "أريد خبزاً من فضلك." },
      { id: "nl-2-2", text: "Hoeveel kost dit?", pron: "هوفيل كوست دِت؟", meaning: "كم يكلّف هذا؟" },
      { id: "nl-2-3", text: "Dat is te duur.", pron: "دات إس ته دور", meaning: "هذا غالٍ جداً." },
      { id: "nl-2-4", text: "Waar is de supermarkt?", pron: "فار إس ده سوبِرماركت؟", meaning: "أين السوبرماركت؟" }
    ]},
    { id: "nl-3", title: "العمل والوقت", desc: "تحدّث عن عملك ومواعيدك واسأل عن الساعة.", sentences: [
      { id: "nl-3-1", text: "Ik werk vandaag.", pron: "إك وِرك فانداخ", meaning: "أعمل اليوم." },
      { id: "nl-3-2", text: "Hoe laat is het?", pron: "هو لات إس هِت؟", meaning: "كم الساعة؟" },
      { id: "nl-3-3", text: "Ik heb een afspraak morgen.", pron: "إك هِب أن أفسبراك مورخن", meaning: "عندي موعد غداً." },
      { id: "nl-3-4", text: "Kunt u mij helpen?", pron: "كُنت أو ماي هِلبن؟", meaning: "هل يمكنك مساعدتي؟ (بصيغة الاحترام)" }
    ]},
    { id: "nl-4", title: "عن نفسك ووداعاً", desc: "قل أين تسكن وماذا تتعلّم، وودّع بأدب.", sentences: [
      { id: "nl-4-1", text: "Ik woon in Nederland.", pron: "إك فون إن نيدِرلانت", meaning: "أسكن في هولندا." },
      { id: "nl-4-2", text: "Ik leer Nederlands.", pron: "إك لير نيدِرلانتس", meaning: "أتعلّم الهولندية." },
      { id: "nl-4-3", text: "Dank u wel.", pron: "دانك أو وِل", meaning: "شكراً جزيلاً لك. (بصيغة الاحترام)" },
      { id: "nl-4-4", text: "Tot ziens!", pron: "توت زينس", meaning: "إلى اللقاء!" }
    ]}
  ],
  de: [
    { id: "de-1", title: "التحية والتعارف", desc: "حيّي الناس وعرّف بنفسك بالألمانية.", sentences: [
      { id: "de-1-1", text: "Guten Morgen!", pron: "غوتن مورغن", meaning: "صباح الخير!" },
      { id: "de-1-2", text: "Wie geht es dir?", pron: "في غيت إس دير؟", meaning: "كيف حالك؟" },
      { id: "de-1-3", text: "Mir geht es gut, danke.", pron: "مير غيت إس غوت، دانكه", meaning: "أنا بخير، شكراً." },
      { id: "de-1-4", text: "Wie heißt du?", pron: "في هايست دو؟", meaning: "ما اسمك؟" },
      { id: "de-1-5", text: "Ich heiße Sara.", pron: "إيش هايسه سارا", meaning: "اسمي سارة." }
    ]},
    { id: "de-2", title: "في السوق والمتجر", desc: "اشترِ حاجاتك واسأل عن السعر والمكان.", sentences: [
      { id: "de-2-1", text: "Ich möchte ein Brot, bitte.", pron: "إيش موشته آين بروت، بيته", meaning: "أريد خبزاً من فضلك." },
      { id: "de-2-2", text: "Wie viel kostet das?", pron: "في فيل كوستِت داس؟", meaning: "كم يكلّف هذا؟" },
      { id: "de-2-3", text: "Das ist zu teuer.", pron: "داس إست تسو توير", meaning: "هذا غالٍ جداً." },
      { id: "de-2-4", text: "Wo ist der Supermarkt?", pron: "فو إست دير زوبِرماركت؟", meaning: "أين السوبرماركت؟" }
    ]},
    { id: "de-3", title: "العمل والوقت", desc: "تحدّث عن عملك ومواعيدك واسأل عن الساعة.", sentences: [
      { id: "de-3-1", text: "Ich arbeite heute.", pron: "إيش أربايته هويته", meaning: "أعمل اليوم." },
      { id: "de-3-2", text: "Wie spät ist es?", pron: "في شبيت إست إس؟", meaning: "كم الساعة؟" },
      { id: "de-3-3", text: "Ich habe morgen einen Termin.", pron: "إيش هابه مورغن آينن تيرمين", meaning: "عندي موعد غداً." },
      { id: "de-3-4", text: "Können Sie mir helfen?", pron: "كونن زي مير هِلفن؟", meaning: "هل يمكنك مساعدتي؟ (بصيغة الاحترام)" }
    ]},
    { id: "de-4", title: "عن نفسك ووداعاً", desc: "قل أين تسكن وماذا تتعلّم، وودّع بأدب.", sentences: [
      { id: "de-4-1", text: "Ich wohne in Deutschland.", pron: "إيش فونه إن دويتشلانت", meaning: "أسكن في ألمانيا." },
      { id: "de-4-2", text: "Ich lerne Deutsch.", pron: "إيش ليرنه دويتش", meaning: "أتعلّم الألمانية." },
      { id: "de-4-3", text: "Vielen Dank!", pron: "فيلن دانك", meaning: "شكراً جزيلاً!" },
      { id: "de-4-4", text: "Auf Wiedersehen!", pron: "آوف فيدرزين", meaning: "إلى اللقاء!" }
    ]}
  ]
};

const WORDS = {
  nl: [
    { id: "w-nl-1", word: "het brood", pron: "هِت بروت", meaning: "الخبز", example: "Ik wil graag een brood." },
    { id: "w-nl-2", word: "het water", pron: "هِت فاتر", meaning: "الماء", example: "Ik wil graag water." },
    { id: "w-nl-3", word: "het huis", pron: "هِت هاوس", meaning: "البيت / المنزل", example: "Dit is mijn huis." },
    { id: "w-nl-4", word: "de school", pron: "ده سْخول", meaning: "المدرسة", example: "De school is dichtbij." },
    { id: "w-nl-5", word: "het werk", pron: "هِت وِرك", meaning: "العمل", example: "Ik ga naar mijn werk." },
    { id: "w-nl-6", word: "vandaag", pron: "فانداخ", meaning: "اليوم", example: "Ik werk vandaag." },
    { id: "w-nl-7", word: "morgen", pron: "مورخن", meaning: "غداً", example: "Ik heb een afspraak morgen." },
    { id: "w-nl-8", word: "goed", pron: "خود", meaning: "جيّد / بخير", example: "Het gaat goed." },
    { id: "w-nl-9", word: "dank je", pron: "دانك يه", meaning: "شكراً لك", example: "Dank je wel!" },
    { id: "w-nl-10", word: "de supermarkt", pron: "ده سوبِرماركت", meaning: "السوبرماركت", example: "Waar is de supermarkt?" },
    { id: "w-nl-11", word: "duur", pron: "دور", meaning: "غالٍ", example: "Dat is te duur." },
    { id: "w-nl-12", word: "helpen", pron: "هِلبن", meaning: "يساعد", example: "Kunt u mij helpen?" }
  ],
  de: [
    { id: "w-de-1", word: "das Brot", pron: "داس بروت", meaning: "الخبز", example: "Ich möchte ein Brot, bitte." },
    { id: "w-de-2", word: "das Wasser", pron: "داس فاسر", meaning: "الماء", example: "Ich möchte Wasser, bitte." },
    { id: "w-de-3", word: "das Haus", pron: "داس هاوس", meaning: "البيت / المنزل", example: "Das ist mein Haus." },
    { id: "w-de-4", word: "die Schule", pron: "دي شوله", meaning: "المدرسة", example: "Die Schule ist in der Nähe." },
    { id: "w-de-5", word: "die Arbeit", pron: "دي أربايت", meaning: "العمل", example: "Ich gehe zur Arbeit." },
    { id: "w-de-6", word: "heute", pron: "هويته", meaning: "اليوم", example: "Ich arbeite heute." },
    { id: "w-de-7", word: "morgen", pron: "مورغن", meaning: "غداً", example: "Ich habe morgen einen Termin." },
    { id: "w-de-8", word: "gut", pron: "غوت", meaning: "جيّد / بخير", example: "Mir geht es gut." },
    { id: "w-de-9", word: "danke", pron: "دانكه", meaning: "شكراً", example: "Vielen Dank!" },
    { id: "w-de-10", word: "der Supermarkt", pron: "دير زوبِرماركت", meaning: "السوبرماركت", example: "Wo ist der Supermarkt?" },
    { id: "w-de-11", word: "teuer", pron: "توير", meaning: "غالٍ", example: "Das ist zu teuer." },
    { id: "w-de-12", word: "helfen", pron: "هِلفن", meaning: "يساعد", example: "Können Sie mir helfen?" }
  ]
};

const LANG_META = {
  nl: { name: "الهولندية", native: "Nederlands", flag: "🇳🇱", tts: "nl-NL" },
  de: { name: "الألمانية", native: "Deutsch", flag: "🇩🇪", tts: "de-DE" }
};
const ASSISTANTS = {
  male: { name: "رامي", label: "مساعدك الروبوت" },
  female: { name: "ليان", label: "مساعدتك الروبوت" }
};

/* ---------- Helpers ---------- */
function normalize(s) {
  return String(s || "").toLowerCase().trim()
    .replace(/[.!?؟،,;:"'«»()]/g, " ")
    .replace(/\s+/g, " ").trim();
}
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function dayKey(d) {
  const x = d || new Date();
  return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0");
}
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

/* Robot assistant avatar (inline SVG; male = cap, female = bow) */
function avatarSVG(kind) {
  const female = kind === "female";
  const extra = female
    ? '<g><circle cx="72" cy="18" r="8" fill="#F28C28"/><circle cx="88" cy="18" r="8" fill="#F28C28"/><circle cx="80" cy="18" r="5" fill="#D97706"/></g>'
      + '<circle cx="30" cy="58" r="5" fill="#F6B8A0" opacity=".85"/><circle cx="70" cy="58" r="5" fill="#F6B8A0" opacity=".85"/>'
      + '<path d="M32 44l-5-4M68 44l5-4" stroke="#073D47" stroke-width="3" stroke-linecap="round"/>'
    : '<path d="M28 30a24 14 0 0 1 44 0z" fill="#F28C28"/><rect x="24" y="28" width="52" height="6" rx="3" fill="#D97706"/>';
  return '<svg viewBox="0 0 100 100" role="img" aria-label="مساعد روبوت">'
    + '<line x1="50" y1="8" x2="50" y2="22" stroke="#0B5563" stroke-width="4" stroke-linecap="round"/>'
    + '<circle cx="50" cy="7" r="5" fill="#F28C28"/>'
    + '<rect x="14" y="42" width="8" height="18" rx="4" fill="#0B5563"/>'
    + '<rect x="78" y="42" width="8" height="18" rx="4" fill="#0B5563"/>'
    + '<rect x="20" y="22" width="60" height="52" rx="16" fill="#E3F0F2" stroke="#0B5563" stroke-width="3.5"/>'
    + extra
    + '<circle cx="38" cy="48" r="5.5" fill="#073D47"/><circle cx="62" cy="48" r="5.5" fill="#073D47"/>'
    + '<circle cx="40" cy="46" r="1.8" fill="#fff"/><circle cx="64" cy="46" r="1.8" fill="#fff"/>'
    + '<path d="M40 62q10 8 20 0" fill="none" stroke="#073D47" stroke-width="3.5" stroke-linecap="round"/>'
    + '<rect x="34" y="78" width="32" height="14" rx="7" fill="#0B5563"/>'
    + '<circle cx="50" cy="85" r="4" fill="#F28C28"/></svg>';
}

/* ---------- State ---------- */
const STORE_KEY = "arqen-state-v1";
const DEFAULT_STATE = {
  onboarded: false, lang: null, assistant: null, goal: 10,
  xp: 0, streak: 0, lastActiveDay: null,
  todayDate: null, todayCount: 0,
  mastered: { nl: [], de: [] }, knownCards: { nl: [], de: [] }
};
let state = loadState();
let lessonsData = JSON.parse(JSON.stringify(FALLBACK_LESSONS));
let currentView = "home";
let currentLessonId = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_STATE));
    const s = Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), JSON.parse(raw));
    s.mastered = Object.assign({ nl: [], de: [] }, s.mastered);
    s.knownCards = Object.assign({ nl: [], de: [] }, s.knownCards);
    return s;
  } catch (e) { return JSON.parse(JSON.stringify(DEFAULT_STATE)); }
}
function saveState() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
}
function lang() { return state.lang || "nl"; }
function assistantKind() { return state.assistant || "male"; }
function allSentences(l) {
  return (lessonsData[l] || []).flatMap(lesson =>
    (lesson.sentences || []).map(s => Object.assign({ lessonId: lesson.id }, s)));
}
function registerActivity() {
  const today = dayKey();
  if (state.todayDate !== today) { state.todayDate = today; state.todayCount = 0; }
  if (state.lastActiveDay !== today) {
    const yesterday = dayKey(new Date(Date.now() - 86400000));
    state.streak = state.lastActiveDay === yesterday ? state.streak + 1 : 1;
    state.lastActiveDay = today;
  }
}
function displayStreak() {
  const today = dayKey();
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  return (state.lastActiveDay === today || state.lastActiveDay === yesterday) ? state.streak : 0;
}
function award(sentenceId, xp) {
  registerActivity();
  state.xp += xp;
  state.todayCount += 1;
  if (sentenceId && !state.mastered[lang()].includes(sentenceId)) {
    state.mastered[lang()].push(sentenceId);
  }
  saveState(); renderStats();
}

/* ---------- Content loading: /api/lessons → content/lessons.json → embedded ---------- */
function validLessons(data) {
  if (!data || typeof data !== "object") return null;
  /* Accept: {lessons:{nl,de}}, {nl,de}, or API single-lang {lang,lessons:[...]}.
     Lesson items may be sentences{text,pron,meaning} or items{phrase,pron_ar,meaning_ar}. */
  let src = data.lessons && typeof data.lessons === "object" && !Array.isArray(data.lessons)
    ? data.lessons : data;
  if (Array.isArray(data.lessons) && (data.lang === "nl" || data.lang === "de")) {
    src = {}; src[data.lang] = data.lessons;
  }
  const out = {};
  for (const l of ["nl", "de"]) {
    if (!Array.isArray(src[l]) || !src[l].length) continue;
    const lessons = [];
    let ok = true;
    for (const les of src[l]) {
      const raw = les && (Array.isArray(les.sentences) ? les.sentences
        : Array.isArray(les.items) ? les.items : null);
      if (!raw || !raw.length) { ok = false; break; }
      const sentences = raw.map((s, i) => ({
        id: (s && s.id) || ((les.id || l) + "-" + (i + 1)),
        text: s && (s.text || s.phrase),
        pron: s && (s.pron || s.pron_ar || ""),
        meaning: s && (s.meaning || s.meaning_ar)
      }));
      if (!sentences.every(s => s.text && s.meaning)) { ok = false; break; }
      lessons.push({ id: les.id || l, title: les.title || les.title_ar || "",
        desc: les.desc || "", sentences });
    }
    if (ok && lessons.length) out[l] = lessons;
  }
  return Object.keys(out).length ? out : null;
}
async function fetchJSON(url, ms) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms || 2500) : null;
  try {
    const res = await fetch(url, { signal: ctrl ? ctrl.signal : undefined, headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) { return null; }
  finally { if (timer) clearTimeout(timer); }
}
async function loadRemoteLessons() {
  let got = null;
  for (const url of ["/api/lessons?lang=nl", "/api/lessons?lang=de"]) {
    const data = validLessons(await fetchJSON(url));
    if (data) { lessonsData = Object.assign({}, lessonsData, data); got = url; }
  }
  if (!got) {
    const data = validLessons(await fetchJSON("content/lessons.json"));
    if (data) { lessonsData = Object.assign({}, lessonsData, data); got = "content/lessons.json"; }
  }
  if (got) {
    if (currentView === "lessons") renderLessons();
    if (currentView === "home") renderHome();
  }
  return got; /* null = embedded fallback stays */
}

/* ---------- Speech ---------- */
function speak(text) {
  if (!("speechSynthesis" in window)) { toast("النطق الصوتي غير متوفر في هذا المتصفح."); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = LANG_META[lang()].tts;
    u.rate = 0.85;
    const voice = speechSynthesis.getVoices().find(v => v.lang && v.lang.toLowerCase().startsWith(lang()));
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  } catch (e) { toast("تعذّر تشغيل النطق."); }
}

/* ---------- UI plumbing ---------- */
const $ = id => document.getElementById(id);
let toastTimer = null;
function toast(msg) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
function showView(name) {
  currentView = name;
  for (const v of ["onboarding", "home", "chat", "lessons", "lesson", "cards", "settings"]) {
    $("view-" + v).hidden = v !== name;
  }
  $("tabbar").hidden = name === "onboarding";
  document.querySelectorAll("#tabbar button").forEach(b =>
    b.classList.toggle("active", b.dataset.goto === name || (name === "lesson" && b.dataset.goto === "lessons")));
  window.scrollTo(0, 0);
  if (name === "home") renderHome();
  if (name === "lessons") renderLessons();
  if (name === "cards") renderCard();
  if (name === "settings") renderSettings();
  if (name === "chat" && !chat.started) startChat();
}
function renderStats() {
  $("streakVal").textContent = displayStreak();
  $("xpVal").textContent = state.xp;
}
function renderAvatars() {
  $("avatarMale").innerHTML = avatarSVG("male");
  $("avatarFemale").innerHTML = avatarSVG("female");
  $("homeAvatar").innerHTML = avatarSVG(assistantKind());
  $("chatAvatar").innerHTML = avatarSVG(assistantKind());
  const a = ASSISTANTS[assistantKind()];
  $("chatAssistantName").textContent = a.name;
  $("chatAssistantSub").textContent = a.label + " • " + LANG_META[lang()].name + " " + LANG_META[lang()].flag;
}

/* ---------- Onboarding ---------- */
let pendingLang = null, pendingAssistant = null;
function syncOnboarding() {
  document.querySelectorAll("[data-lang]").forEach(b =>
    b.classList.toggle("selected", b.dataset.lang === pendingLang));
  document.querySelectorAll("[data-assistant]").forEach(b =>
    b.classList.toggle("selected", b.dataset.assistant === pendingAssistant));
  $("startBtn").disabled = !(pendingLang && pendingAssistant);
}

/* ---------- Home ---------- */
function renderHome() {
  renderAvatars(); renderStats();
  const a = ASSISTANTS[assistantKind()], m = LANG_META[lang()];
  $("greetingTitle").textContent = "أهلاً بك! أنا " + a.name + " 👋";
  $("greetingSub").textContent = "جاهز لنتدرّب على " + m.name + " (" + m.native + ") اليوم؟ جملة واحدة تكفي لتبدأ.";
  if (state.todayDate !== dayKey()) { state.todayDate = dayKey(); state.todayCount = 0; saveState(); }
  const pct = Math.min(100, Math.round(state.todayCount / Math.max(1, state.goal) * 100));
  $("todayBar").style.width = pct + "%";
  $("todayLabel").textContent = state.todayCount + " / " + state.goal + " جملة";
  $("statXp").textContent = state.xp;
  $("statStreak").textContent = displayStreak();
  $("statDone").textContent = state.mastered[lang()].length;
}

/* ---------- Lessons ---------- */
function renderLessons() {
  const m = LANG_META[lang()];
  $("lessonsSub").textContent = m.flag + " " + m.name + " — مستوى A1 للمبتدئين. اضغط درساً لترى جمله.";
  const mastered = new Set(state.mastered[lang()]);
  $("lessonList").innerHTML = (lessonsData[lang()] || []).map((les, i) => {
    const done = les.sentences.filter(s => mastered.has(s.id)).length;
    const complete = done === les.sentences.length && les.sentences.length > 0;
    return '<button type="button" class="lesson-card' + (complete ? " done" : "") + '" data-lesson="' + esc(les.id) + '">'
      + '<span class="lesson-num">' + (complete ? "✓" : (i + 1)) + "</span>"
      + "<span><strong>" + esc(les.title) + "</strong><small>" + esc(les.desc || "") + "</small></span>"
      + '<span class="lesson-meta">' + done + "/" + les.sentences.length + "<br>جملة</span></button>";
  }).join("");
  document.querySelectorAll("[data-lesson]").forEach(b =>
    b.addEventListener("click", () => openLesson(b.dataset.lesson)));
}
function sentenceCardHTML(s) {
  const mastered = state.mastered[lang()].includes(s.id);
  return '<article class="sentence-card"><div class="row">'
    + '<span class="foreign" dir="ltr" lang="' + lang() + '">' + esc(s.text) + "</span>"
    + (mastered ? '<span class="mastered-tag">أتقنتها ✓</span>' : "")
    + '</div><p class="pron">🔤 ' + esc(s.pron || "") + '</p>'
    + '<p class="meaning">' + esc(s.meaning) + "</p>"
    + '<button type="button" class="speak-btn" data-speak="' + esc(s.text) + '">🔊 استمع للنطق</button></article>';
}
function openLesson(id) {
  const les = (lessonsData[lang()] || []).find(l => l.id === id);
  if (!les) return;
  currentLessonId = id;
  $("lessonTitle").textContent = les.title;
  $("lessonDesc").textContent = les.desc || "";
  $("sentenceList").innerHTML = les.sentences.map(sentenceCardHTML).join("");
  bindSpeakButtons($("sentenceList"));
  showView("lesson");
}
function bindSpeakButtons(root) {
  root.querySelectorAll("[data-speak]").forEach(b =>
    b.addEventListener("click", () => speak(b.dataset.speak)));
}

/* ---------- Chat trainer ---------- */
const chat = { started: false, queue: [], idx: 0, correct: 0, awaiting: false, current: null, mode: null, lessonId: null, session: 0 };

function addMsg(html, who) {
  const log = $("chatLog");
  const div = document.createElement("div");
  div.className = "msg" + (who === "user" ? " user" : "");
  div.innerHTML = (who === "user" ? "" : '<span class="avatar-slot">' + avatarSVG(assistantKind()) + "</span>")
    + '<div class="bubble">' + html
    /* Play AI-content policy: in-app report on every assistant reply */
    + (who === "user" ? "" : '<button type="button" class="report-btn" title="تبليغ عن هذا الرد">⚑ تبليغ</button>')
    + "</div>";
  log.appendChild(div);
  bindSpeakButtons(div);
  const rb = div.querySelector(".report-btn");
  if (rb) rb.addEventListener("click", () => reportReply(div));
  div.scrollIntoView({ behavior: "smooth", block: "end" });
  return div;
}
async function reportReply(div) {
  const text = (div.querySelector(".bubble") || {}).textContent || "";
  const reason = (typeof prompt === "function"
    ? prompt("سبب التبليغ عن هذا الرد (اختياري):", "") : "") || "";
  let sent = false;
  try {
    const res = await fetch("/api/report", { method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.slice(0, 1000), reason: String(reason).slice(0, 300), lang: lang() }) });
    sent = res.ok;
  } catch (e) { sent = false; }
  if (!sent) { /* offline: keep locally so the report is never lost */
    try {
      const q = JSON.parse(localStorage.getItem("arqen-reports") || "[]");
      q.push({ text: text.slice(0, 1000), reason: String(reason).slice(0, 300), ts: Date.now() });
      localStorage.setItem("arqen-reports", JSON.stringify(q));
    } catch (e) {}
  }
  toast("تم استلام التبليغ. شكراً، سنراجع هذا الرد.");
}
function sentenceHTML(s) {
  return '<p class="foreign" dir="ltr" lang="' + lang() + '">' + esc(s.text) + "</p>"
    + '<p class="pron">🔤 ' + esc(s.pron || "") + "</p>"
    + '<p class="meaning">' + esc(s.meaning) + "</p>"
    + '<button type="button" class="speak-btn" data-speak="' + esc(s.text) + '">🔊 استمع</button>';
}
function startChat(lessonId) {
  chat.started = true;
  chat.session += 1;
  const session = chat.session;
  chat.lessonId = lessonId || null;
  const pool = lessonId
    ? allSentences(lang()).filter(s => s.lessonId === lessonId)
    : allSentences(lang());
  chat.queue = shuffle(pool).slice(0, Math.min(8, pool.length));
  chat.idx = 0; chat.correct = 0; chat.awaiting = false;
  $("chatLog").innerHTML = "";
  $("chatChoices").innerHTML = "";
  renderAvatars();
  const a = ASSISTANTS[assistantKind()], m = LANG_META[lang()];
  addMsg("<p>أهلاً! أنا <b>" + esc(a.name) + "</b>، " + esc(a.label) + " لتعليم " + esc(m.name) + " " + m.flag + ".</p>"
    + "<p>سأطرح عليك " + chat.queue.length + " أسئلة قصيرة. أجب بالاختيار أو بالكتابة، وسأصحّح لك فوراً. هيّا نبدأ! 💪</p>");
  setTimeout(() => { if (session === chat.session) askNext(); }, 450);
}
function askNext() {
  $("chatChoices").innerHTML = "";
  if (chat.idx >= chat.queue.length) {
    chat.awaiting = false; chat.current = null;
    const total = chat.queue.length;
    addMsg("<p><b>انتهت الجولة! 🎉</b></p><p>أجبت إجابة صحيحة عن " + chat.correct + " من " + total
      + ". نقاط خبرتك الآن: <b>" + state.xp + "</b> ⭐ وسلسلتك: <b>" + displayStreak() + "</b> يوم 🔥</p>"
      + "<p>تابع غداً لتحافظ على السلسلة، أو العب جولة أخرى الآن.</p>");
    const chip = document.createElement("button");
    chip.type = "button"; chip.className = "choice-chip"; chip.textContent = "🔄 جولة جديدة";
    chip.addEventListener("click", () => startChat(chat.lessonId));
    $("chatChoices").appendChild(chip);
    return;
  }
  const s = chat.queue[chat.idx];
  chat.current = s;
  chat.mode = chat.idx % 3; /* 0 meaning-choice, 1 write foreign, 2 pron-choice */
  chat.awaiting = true;
  const pool = shuffle(allSentences(lang()).filter(x => x.id !== s.id));
  const others = [pool[0] || s, pool[1] || pool[0] || s]; /* safe even with tiny remote data */

  if (chat.mode === 0) {
    addMsg("<p>ما معنى هذه الجملة؟</p>"
      + '<p class="foreign" dir="ltr" lang="' + lang() + '">' + esc(s.text) + "</p>"
      + '<p class="pron">🔤 ' + esc(s.pron || "") + "</p>"
      + '<button type="button" class="speak-btn" data-speak="' + esc(s.text) + '">🔊 استمع</button>');
    renderChoices(shuffle([s.meaning, others[0].meaning, others[1].meaning]));
  } else if (chat.mode === 1) {
    addMsg("<p>كيف تقول بال" + esc(LANG_META[lang()].name) + ":</p>"
      + '<p><b>«' + esc(s.meaning) + "»</b></p>"
      + "<p>اكتب الجملة في الأسفل، أو اخترها من الاقتراحات. لا تقلق من علامات الترقيم.</p>");
    renderChoices(shuffle([s.text, others[0].text, others[1].text]));
  } else {
    addMsg("<p>كيف تُنطق هذه الجملة؟ اختر النطق الصحيح بالحروف العربية:</p>"
      + '<p class="foreign" dir="ltr" lang="' + lang() + '">' + esc(s.text) + "</p>"
      + '<p class="meaning">' + esc(s.meaning) + "</p>");
    renderChoices(shuffle([s.pron, others[0].pron, others[1].pron]));
  }
}
function renderChoices(options) {
  const box = $("chatChoices");
  box.innerHTML = "";
  options.forEach(opt => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "choice-chip"; b.textContent = opt;
    if (/[A-Za-z]/.test(opt)) b.dir = "ltr";
    b.addEventListener("click", () => answer(opt));
    box.appendChild(b);
  });
  const hint = document.createElement("button");
  hint.type = "button"; hint.className = "choice-chip"; hint.textContent = "💡 تلميح";
  hint.addEventListener("click", () => {
    const s = chat.current;
    if (!s) return;
    const tip = chat.mode === 1
      ? "تبدأ الجملة بـ «" + s.text.split(" ")[0] + "» ونطقها: " + (s.pron || "")
      : "نطقها: " + (s.pron || "") + " — استمع لها بزر 🔊 في رسالتي.";
    addMsg("<p>💡 " + esc(tip) + "</p>");
  });
  box.appendChild(hint);
}
function isCorrect(input) {
  const s = chat.current;
  if (!s) return false;
  const given = normalize(input);
  if (!given) return false;
  if (chat.mode === 0) return given === normalize(s.meaning) || given === normalize(s.text);
  if (chat.mode === 1) return given === normalize(s.text);
  return given === normalize(s.pron) || given === normalize(s.text);
}
function answer(input) {
  if (!chat.awaiting || !chat.current) return;
  const s = chat.current;
  chat.awaiting = false;
  addMsg("<p>" + esc(input) + "</p>", "user");
  $("chatChoices").innerHTML = "";
  const ok = isCorrect(input);
  if (ok) {
    chat.correct += 1;
    award(s.id, 10);
    addMsg('<p class="ok">أحسنت! إجابة صحيحة ✓ (+١٠ نقاط)</p>' + sentenceHTML(s));
  } else {
    registerActivity(); saveState(); renderStats();
    addMsg('<p class="no">ليست الإجابة الصحيحة، لكن لا بأس — هكذا نتعلّم! 💡</p>'
      + "<p>الإجابة الصحيحة:</p>" + sentenceHTML(s));
  }
  chat.idx += 1;
  const session = chat.session;
  setTimeout(() => { if (session === chat.session) askNext(); }, 1100);
}

/* ---------- Flashcards ---------- */
let deck = [], deckPos = 0, cardFlipped = false;
function resetDeck() {
  deck = (WORDS[lang()] || []).map((_, i) => i);
  deckPos = 0; cardFlipped = false;
}
function renderCard() {
  if (!deck.length) resetDeck();
  const words = WORDS[lang()] || [];
  if (!words.length) return;
  deckPos = ((deckPos % deck.length) + deck.length) % deck.length;
  const w = words[deck[deckPos]];
  const known = state.knownCards[lang()].includes(w.id);
  const card = $("flashCard");
  card.classList.toggle("flipped", cardFlipped);
  card.innerHTML = cardFlipped
    ? '<span class="meaning">' + esc(w.meaning) + "</span>"
      + '<span class="word" dir="ltr" lang="' + lang() + '">' + esc(w.word) + "</span>"
      + '<span class="pron">🔤 ' + esc(w.pron) + "</span>"
      + '<span class="example" dir="ltr" lang="' + lang() + '">' + esc(w.example) + "</span>"
      + '<span class="tap-hint">اضغط للعودة للكلمة</span>'
    : '<span class="word" dir="ltr" lang="' + lang() + '">' + esc(w.word) + "</span>"
      + '<span class="pron">🔤 ' + esc(w.pron) + "</span>"
      + (known ? '<span class="mastered-tag">تعرفها ✓</span>' : "")
      + '<span class="tap-hint">اضغط البطاقة لترى المعنى</span>';
  $("flashCounter").textContent = "بطاقة " + (deckPos + 1) + " من " + deck.length
    + " • تعرف " + state.knownCards[lang()].length + " كلمة";
}
function nextCard(step) { deckPos += step; cardFlipped = false; renderCard(); }

/* ---------- Subscription (premium) ----------
   Purchases happen ONLY inside the Android/iOS app through the native
   billing plugin (Capacitor.Plugins.ArqenBilling — contract in
   mobile-billing.md) and are verified server-side via /api/billing/verify.
   No external purchase links, no premium without store verification. */
const AUTH_TOKEN_KEY = "arqen-token";
const FALLBACK_PLANS = [
  { product_id: "arqen_premium_monthly", period: "month", suggested_price_eur: 4.99, currency: "EUR", title_ar: "أركان بريميوم — شهري" },
  { product_id: "arqen_premium_yearly", period: "year", suggested_price_eur: 39.99, currency: "EUR", title_ar: "أركان بريميوم — سنوي" }
];
const PLANS_NOTE_FALLBACK = "الأسعار مقترحة فقط؛ السعر النهائي يُضبط في Google Play Console وApp Store Connect وقد يختلف حسب البلد والعملة. السعر الذي يعرضه المتجر عند الشراء هو المعتمد.";
let cachedPlans = null;

function getAuthToken() {
  try { return localStorage.getItem(AUTH_TOKEN_KEY) || null; }
  catch (e) { return null; }
}
function billingPlugin() {
  const plugins = (typeof window !== "undefined" && window.Capacitor
    && window.Capacitor.Plugins) || null;
  if (!plugins) return null;
  for (const name of ["ArqenBilling", "InAppPurchases", "InAppPurchase", "Billing"]) {
    const p = plugins[name];
    if (p && typeof p.purchase === "function") return p;
  }
  return null;
}
function isNativeApp() {
  const cap = typeof window !== "undefined" ? window.Capacitor : null;
  if (!cap) return false;
  if (typeof cap.isNativePlatform === "function") return cap.isNativePlatform();
  return !!cap.Plugins;
}
function storePlatform() {
  const cap = typeof window !== "undefined" ? window.Capacitor : null;
  const platform = cap && typeof cap.getPlatform === "function" ? cap.getPlatform() : "";
  return platform === "ios" ? "apple" : "google";
}
async function apiFetch(path, options) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 15000) : null;
  try {
    const res = await fetch(path, Object.assign({}, options, {
      signal: ctrl ? ctrl.signal : undefined
    }));
    let data = null;
    try { data = await res.json(); } catch (e) { /* non-JSON body */ }
    return { status: res.status, data };
  } catch (e) {
    return { status: 0, data: null };
  } finally { if (timer) clearTimeout(timer); }
}
function authHeaders() {
  const token = getAuthToken();
  return token ? { Authorization: "Bearer " + token } : {};
}
function normalizePurchase(raw, fallbackProductId) {
  if (!raw || typeof raw !== "object") return null;
  const item = {
    platform: raw.platform || storePlatform(),
    product_id: raw.product_id || raw.productId || fallbackProductId,
    purchase_token: raw.purchase_token || raw.purchaseToken || raw.receipt || null,
    transaction_id: raw.transaction_id || raw.transactionId || null
  };
  if (!item.product_id || (!item.purchase_token && !item.transaction_id)) return null;
  if (!item.purchase_token) delete item.purchase_token;
  if (!item.transaction_id) delete item.transaction_id;
  return item;
}
function billingUnavailableMessage() {
  return isNativeApp()
    ? "الشراء داخل التطبيق غير مفعّل بعد في هذه النسخة. سيتوفر قريباً مع تحديث التطبيق."
    : "الشراء متاح داخل تطبيق أندرويد/iOS فقط، وليس عبر الموقع. افتح التطبيق واشترك من الإعدادات.";
}
async function loadPlans() {
  if (cachedPlans) return cachedPlans;
  const data = await fetchJSON("/api/plans");
  const plans = data && Array.isArray(data.plans)
    ? data.plans.filter(p => p && p.product_id && typeof p.suggested_price_eur === "number")
    : [];
  cachedPlans = plans.length
    ? { plans, note: data.note || PLANS_NOTE_FALLBACK }
    : { plans: FALLBACK_PLANS, note: PLANS_NOTE_FALLBACK };
  return cachedPlans;
}
function planCardHTML(plan, plans) {
  const periodAr = plan.period === "year" ? "سنة" : "شهر";
  let badge = "";
  if (plan.period === "year") {
    const monthly = plans.find(p => p.period === "month");
    if (monthly && monthly.suggested_price_eur > 0) {
      const saving = Math.round((1 - plan.suggested_price_eur / (monthly.suggested_price_eur * 12)) * 100);
      if (saving > 0) badge = '<span class="plan-badge">وفّر ' + saving + "٪ تقريباً</span>";
    }
  }
  return '<div class="plan-card">'
    + "<div><strong>" + esc(plan.title_ar || plan.product_id) + "</strong>" + badge
    + '<p class="plan-price"><span dir="ltr">' + plan.suggested_price_eur.toFixed(2)
    + " €</span> / " + periodAr + "</p></div>"
    + '<button type="button" class="btn-primary plan-btn" data-plan="'
    + esc(plan.product_id) + '">اشترك الآن</button></div>';
}
async function renderSubscription() {
  const statusEl = $("premiumStatus"), listEl = $("planList"), noteEl = $("plansNote");
  if (!statusEl || !listEl) return;
  const { plans, note } = await loadPlans();
  listEl.innerHTML = plans.map(p => planCardHTML(p, plans)).join("");
  if (noteEl) noteEl.textContent = note;
  if (!getAuthToken()) {
    statusEl.textContent = "اشتراكك يرتبط بحسابك في أركان. سجّل الدخول أولاً، ثم اشترك من داخل تطبيق أندرويد/iOS.";
    return;
  }
  const { status, data } = await apiFetch("/api/entitlement", { headers: authHeaders() });
  if (status === 200 && data && data.premium) {
    const until = data.expires_at
      ? new Date(data.expires_at).toLocaleDateString("ar", { year: "numeric", month: "long", day: "numeric" })
      : "";
    statusEl.textContent = "⭐ اشتراك بريميوم فعّال" + (until ? " حتى " + until : "") + ". شكراً لدعمك أركان!";
  } else if (status === 200) {
    statusEl.textContent = "لا يوجد اشتراك بريميوم فعّال على حسابك حالياً.";
  } else if (status === 401) {
    statusEl.textContent = "انتهت جلسة تسجيل الدخول. سجّل الدخول من جديد لعرض حالة اشتراكك.";
  } else {
    statusEl.textContent = "تعذّر التحقق من حالة الاشتراك الآن. تحقق من اتصالك وحاول لاحقاً.";
  }
}
async function subscribe(productId) {
  if (!getAuthToken()) {
    toast("سجّل الدخول أولاً ليرتبط الاشتراك بحسابك.");
    return;
  }
  const plugin = billingPlugin();
  if (!plugin) { toast(billingUnavailableMessage()); return; }
  let raw;
  try {
    raw = await plugin.purchase({ productId });
  } catch (e) {
    const msg = String((e && (e.message || e.code)) || "");
    toast(/cancel/i.test(msg) ? "ألغيت عملية الشراء، لم يُخصم منك شيء."
                              : "تعذّر إتمام الشراء من المتجر. حاول مرة أخرى.");
    return;
  }
  const item = normalizePurchase(raw, productId);
  if (!item) {
    toast("تم الشراء من المتجر لكن لم تصلنا بياناته. استخدم «استرجاع المشتريات».");
    return;
  }
  const { status, data } = await apiFetch("/api/billing/verify", {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
    body: JSON.stringify(item)
  });
  if (status === 200 && data && data.premium) {
    toast("⭐ تم تفعيل اشتراك بريميوم. شكراً لك!");
  } else if (status === 501) {
    toast("تم الشراء من المتجر، لكن التحقق على السيرفر غير مهيأ بعد. احتفظ بإيصالك واستخدم «استرجاع المشتريات» لاحقاً لتفعيل اشتراكك.");
  } else if (status === 401) {
    toast("انتهت جلسة تسجيل الدخول. سجّل الدخول ثم استخدم «استرجاع المشتريات».");
  } else if (status === 200) {
    toast("تم التحقق من الشراء، لكن الاشتراك غير فعّال حالياً (ربما منتهٍ).");
  } else {
    toast("تعذّر التحقق من الشراء الآن. استخدم «استرجاع المشتريات» بعد قليل.");
  }
  renderSubscription();
}
async function restorePurchases() {
  if (!getAuthToken()) {
    toast("سجّل الدخول أولاً لاسترجاع مشترياتك على حسابك.");
    return;
  }
  const plugin = billingPlugin();
  if (!plugin || typeof plugin.restore !== "function") {
    toast(billingUnavailableMessage());
    return;
  }
  let raw;
  try {
    raw = await plugin.restore();
  } catch (e) {
    toast("تعذّر استرجاع المشتريات من المتجر. حاول مرة أخرى.");
    return;
  }
  const list = Array.isArray(raw) ? raw
    : (raw && Array.isArray(raw.purchases) ? raw.purchases : []);
  const purchases = list.map(p => normalizePurchase(p)).filter(Boolean);
  if (!purchases.length) {
    toast("لم نجد مشتريات سابقة على حساب المتجر هذا.");
    return;
  }
  const { status, data } = await apiFetch("/api/billing/restore", {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
    body: JSON.stringify({ purchases })
  });
  if (status === 200 && data && data.premium) {
    toast("⭐ تم استرجاع اشتراك بريميوم بنجاح.");
  } else if (status === 501) {
    toast("وجدنا مشترياتك، لكن التحقق على السيرفر غير مهيأ بعد. حاول الاسترجاع لاحقاً.");
  } else if (status === 401) {
    toast("انتهت جلسة تسجيل الدخول. سجّل الدخول وحاول من جديد.");
  } else if (status === 200) {
    toast("تم التحقق، لكن لا يوجد اشتراك فعّال حالياً على هذه المشتريات.");
  } else {
    toast("تعذّر استرجاع المشتريات الآن. حاول بعد قليل.");
  }
  renderSubscription();
}

/* ---------- Settings ---------- */
function renderSettings() {
  document.querySelectorAll("[data-set-lang]").forEach(b =>
    b.classList.toggle("selected", b.dataset.setLang === lang()));
  document.querySelectorAll("[data-set-assistant]").forEach(b =>
    b.classList.toggle("selected", b.dataset.setAssistant === assistantKind()));
  document.querySelectorAll("[data-set-goal]").forEach(b =>
    b.classList.toggle("selected", Number(b.dataset.setGoal) === state.goal));
  renderSubscription();
  $("dataInfo").textContent = "نقاط الخبرة: " + state.xp + " ⭐ • سلسلة الأيام: " + displayStreak()
    + " 🔥 • جمل أتقنتها: " + (state.mastered.nl.length + state.mastered.de.length)
    + ". تُحفظ البيانات على هذا الجهاز فقط.";
}

/* ---------- Wiring ---------- */
function init() {
  renderAvatars(); renderStats(); resetDeck();

  document.querySelectorAll("[data-lang]").forEach(b =>
    b.addEventListener("click", () => { pendingLang = b.dataset.lang; syncOnboarding(); }));
  document.querySelectorAll("[data-assistant]").forEach(b =>
    b.addEventListener("click", () => { pendingAssistant = b.dataset.assistant; syncOnboarding(); }));
  $("startBtn").addEventListener("click", () => {
    state.lang = pendingLang; state.assistant = pendingAssistant; state.onboarded = true;
    saveState(); resetDeck(); chat.started = false; chat.session += 1;
    showView("home");
    toast("أهلاً بك في أركان! اخترت " + LANG_META[lang()].name + " مع " + ASSISTANTS[assistantKind()].name + ".");
  });

  document.querySelectorAll("[data-goto]").forEach(b =>
    b.addEventListener("click", () => showView(b.dataset.goto)));

  $("restartChatBtn").addEventListener("click", () => startChat());
  $("practiceLessonBtn").addEventListener("click", () => {
    chat.started = true; /* prevent showView from auto-starting a general round */
    showView("chat"); startChat(currentLessonId);
  });
  $("chatForm").addEventListener("submit", e => {
    e.preventDefault();
    const v = $("chatInput").value.trim();
    if (!v) return;
    $("chatInput").value = "";
    if (chat.awaiting) answer(v);
    else addMsg("<p>اختر «جولة جديدة» لنبدأ من جديد، أو تدرّب من الدروس 📚</p>");
  });

  $("flashCard").addEventListener("click", () => { cardFlipped = !cardFlipped; renderCard(); });
  $("flashNext").addEventListener("click", () => nextCard(1));
  $("flashPrev").addEventListener("click", () => nextCard(-1));
  $("flashShuffle").addEventListener("click", () => { deck = shuffle(deck); deckPos = 0; cardFlipped = false; renderCard(); });
  $("flashSpeak").addEventListener("click", () => {
    const w = (WORDS[lang()] || [])[deck[deckPos]];
    if (w) speak(w.example || w.word);
  });
  $("flashKnown").addEventListener("click", () => {
    const w = (WORDS[lang()] || [])[deck[deckPos]];
    if (w && !state.knownCards[lang()].includes(w.id)) {
      state.knownCards[lang()].push(w.id);
      award(null, 5);
      toast("رائع! كلمة جديدة في رصيدك (+٥ نقاط) ⭐");
    } else { registerActivity(); saveState(); renderStats(); }
    nextCard(1);
  });
  $("flashAgain").addEventListener("click", () => {
    const w = (WORDS[lang()] || [])[deck[deckPos]];
    if (w) {
      state.knownCards[lang()] = state.knownCards[lang()].filter(id => id !== w.id);
      saveState();
    }
    toast("لا بأس، ستعود إليها في المراجعة.");
    nextCard(1);
  });

  document.querySelectorAll("[data-set-lang]").forEach(b =>
    b.addEventListener("click", () => {
      state.lang = b.dataset.setLang; saveState();
      resetDeck(); chat.started = false; chat.session += 1; renderSettings(); renderAvatars();
      toast("لغة التعلم الآن: " + LANG_META[lang()].name + " " + LANG_META[lang()].flag);
    }));
  document.querySelectorAll("[data-set-assistant]").forEach(b =>
    b.addEventListener("click", () => {
      state.assistant = b.dataset.setAssistant; saveState();
      chat.started = false; chat.session += 1; renderSettings(); renderAvatars();
      toast("مساعدك الآن: " + ASSISTANTS[assistantKind()].name);
    }));
  document.querySelectorAll("[data-set-goal]").forEach(b =>
    b.addEventListener("click", () => {
      state.goal = Number(b.dataset.setGoal); saveState(); renderSettings();
    }));
  $("restoreBtn").addEventListener("click", restorePurchases);
  $("planList").addEventListener("click", e => {
    const btn = e.target.closest("[data-plan]");
    if (btn) subscribe(btn.dataset.plan);
  });
  $("resetBtn").addEventListener("click", () => {
    if (!window.confirm("سيُحذف كل تقدمك (النقاط والسلسلة والجمل المتقنة). هل أنت متأكد؟")) return;
    const keep = { lang: state.lang, assistant: state.assistant, onboarded: state.onboarded, goal: state.goal };
    state = Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), keep);
    saveState(); resetDeck(); chat.started = false; chat.session += 1;
    renderSettings(); renderStats();
    toast("تمت إعادة التعيين. بداية جديدة موفقة! 🌱");
  });

  if (state.onboarded && state.lang && state.assistant) {
    pendingLang = state.lang; pendingAssistant = state.assistant;
    showView("home");
  } else {
    showView("onboarding");
  }
  syncOnboarding();

  loadRemoteLessons();

  if ("serviceWorker" in navigator &&
      (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* offline cache is progressive enhancement */ });
  }
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
}
if (typeof module !== "undefined" && module.exports) {
  module.exports = { FALLBACK_LESSONS, WORDS, LANG_META, normalize, validLessons, avatarSVG, FALLBACK_PLANS, normalizePurchase };
}
