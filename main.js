(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  var STORAGE_KEY = "arqen_cart_v1";
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function $(selector, scope) {
    return (scope || document).querySelector(selector);
  }
  function $$(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  var revealObserver = null;

  function inViewport(el) {
    var rect = el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var vw = window.innerWidth || document.documentElement.clientWidth;
    return rect.bottom > 0 && rect.top < vh && rect.right > 0 && rect.left < vw;
  }

  function revealVisible() {
    $$(".reveal:not(.is-visible)").forEach(function (el) {
      if (!inViewport(el)) return;
      el.classList.add("is-visible");
      if (revealObserver) revealObserver.unobserve(el);
    });
  }

  function forceReveal() {
    $$(".reveal").forEach(function (el) {
      el.classList.add("is-visible");
    });
    if (revealObserver) revealObserver.disconnect();
    root.classList.remove("reveal-active");
  }
  window.addEventListener("pageshow", function (event) {
    if (event.persisted) forceReveal();
  });

  var year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  var header = $(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Progressive scroll reveal: only below-the-fold elements, only after IntersectionObserver is confirmed.
  if ("IntersectionObserver" in window && !reduceMotion) {
    try {
      var revealTargets = $$(
        ".section-head, .benefit-card, .course-item, .step, .faq-list, .enroll-copy, .form-card, .quiz-grid, .phrases-head"
      ).filter(function (el) {
        return el.getBoundingClientRect().top > (window.innerHeight || document.documentElement.clientHeight);
      });
      if (revealTargets.length) {
        revealObserver = new IntersectionObserver(
          function (entries, observer) {
            entries.forEach(function (entry) {
              if (!entry.isIntersecting) return;
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            });
            revealVisible();
          },
          { rootMargin: "0px 0px 15% 0px", threshold: 0 }
        );
        root.classList.add("reveal-active");
        revealTargets.forEach(function (el) {
          el.classList.add("reveal");
          revealObserver.observe(el);
        });
        revealVisible();
        if (document.readyState === "loading") {
          document.addEventListener("DOMContentLoaded", revealVisible);
        }
        window.addEventListener("load", revealVisible);
        window.addEventListener("resize", revealVisible, { passive: true });
        window.addEventListener("scroll", revealVisible, { passive: true });
        window.setTimeout(revealVisible, 300);
      }
    } catch (err) {
      forceReveal();
    }
  }

  // Animated counters
  var counters = $$(".counter");
  if (counters.length && "IntersectionObserver" in window && !reduceMotion) {
    var counterObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          counterObserver.unobserve(el);
          var target = parseInt(el.getAttribute("data-count"), 10);
          if (isNaN(target)) return;
          var startTime = null;
          var duration = 850;
          function step(now) {
            if (startTime === null) startTime = now;
            var progress = Math.min(1, (now - startTime) / duration);
            var eased = 1 - Math.pow(1 - progress, 3);
            el.textContent = String(Math.round(eased * target));
            if (progress < 1) window.requestAnimationFrame(step);
            else el.textContent = String(target);
          }
          window.requestAnimationFrame(step);
        });
      },
      { threshold: 0.5 }
    );
    counters.forEach(function (el) {
      counterObserver.observe(el);
    });
  }

  function formatPrice(value) {
    return "€" + Number(value).toFixed(2);
  }

  function countLabel(n) {
    if (n === 0) return "0 دورات";
    if (n === 1) return "دورة واحدة";
    if (n === 2) return "دورتان";
    if (n >= 3 && n <= 10) return n + " دورات";
    return n + " دورة";
  }

  // Course catalog comes from the static course buttons; keeps HTML and JS in sync.
  var addButtons = $$("[data-add-course]");
  var catalog = {};
  addButtons.forEach(function (btn) {
    var id = btn.getAttribute("data-add-course");
    catalog[id] = {
      id: id,
      name: btn.getAttribute("data-name") || id,
      price: parseFloat(btn.getAttribute("data-price")) || 0,
      lang: id.split("-")[0],
      level: (id.split("-")[1] || "").toUpperCase(),
      checkout: btn.getAttribute("data-checkout") || ""
    };
  });

  var cart = loadCart();

  function loadCart() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      var seen = {};
      return parsed.filter(function (id) {
        if (typeof id !== "string" || !catalog[id] || seen[id]) return false;
        seen[id] = true;
        return true;
      });
    } catch (err) {
      return [];
    }
  }

  function saveCart() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch (err) {
      /* storage may be unavailable; cart still works in memory */
    }
  }

  function cartTotal() {
    return cart.reduce(function (sum, id) {
      return sum + catalog[id].price;
    }, 0);
  }

  var cartOpenBtn = document.getElementById("cart-open");
  var cartCount = document.getElementById("cart-count");
  var drawer = document.getElementById("cart-drawer");
  var overlay = document.getElementById("cart-overlay");
  var cartCloseBtn = document.getElementById("cart-close");
  var cartItemsEl = document.getElementById("cart-items");
  var cartEmptyEl = document.getElementById("cart-empty");
  var cartFootEl = document.getElementById("cart-foot");
  var cartTotalEl = document.getElementById("cart-total");
  var cartCheckout = document.getElementById("cart-checkout");

  var form = document.getElementById("enroll-form");
  var summaryList = document.getElementById("form-summary-list");
  var summaryEmpty = document.getElementById("form-summary-empty");
  var formCount = document.getElementById("form-count");
  var formTotalDisplay = document.getElementById("form-total-display");
  var coursesField = document.getElementById("f-courses");
  var totalField = document.getElementById("f-total");
  var coursesError = document.getElementById("f-courses-err");
  var success = document.getElementById("enroll-success");
  var successCourses = document.getElementById("success-courses");
  var successTotal = document.getElementById("success-total");
  var formStatus = form ? form.querySelector(".form-status") : null;
  var submitBtn = form ? form.querySelector('button[type="submit"]') : null;

  var toast = document.getElementById("toast");
  var toastTimer = null;
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 2600);
  }

  function updateAddButtons() {
    addButtons.forEach(function (btn) {
      var id = btn.getAttribute("data-add-course");
      var inCart = cart.indexOf(id) !== -1;
      var name = catalog[id].name;
      btn.classList.toggle("is-added", inCart);
      btn.textContent = inCart ? "في السلة ✓" : "أضف إلى السلة";
      btn.setAttribute("aria-label", inCart ? name + " موجودة بالفعل في السلة" : "أضف " + name + " إلى السلة");
    });
  }

  function renderCart() {
    if (cartCount) cartCount.textContent = String(cart.length);
    if (cartOpenBtn) {
      cartOpenBtn.setAttribute("aria-label", "افتح السلة، " + countLabel(cart.length));
    }

    if (cartItemsEl) {
      cartItemsEl.textContent = "";
      cart.forEach(function (id) {
        var course = catalog[id];
        var li = document.createElement("li");
        li.className = "cart-item";
        li.setAttribute("data-lang", course.lang);

        var name = document.createElement("span");
        name.className = "cart-item-name";
        name.textContent = course.name;

        var price = document.createElement("span");
        price.className = "cart-item-price";
        price.dir = "ltr";
        price.textContent = formatPrice(course.price);

        var actions = document.createElement("div");
        actions.className = "cart-item-actions";

        var level = document.createElement("span");
        level.className = "cart-item-level";
        level.textContent = "المستوى " + course.level;

        var controls = document.createElement("div");
        controls.className = "cart-item-controls";

        if (course.checkout) {
          var buy = document.createElement("a");
          buy.className = "btn btn-small btn-buy cart-item-buy";
          buy.href = course.checkout;
          buy.target = "_blank";
          buy.rel = "noopener noreferrer";
          buy.textContent = "اشترِ عبر Ko-fi";
          buy.setAttribute("aria-label", "اشترِ " + course.name + " عبر Ko-fi");
          controls.appendChild(buy);
        }

        var remove = document.createElement("button");
        remove.type = "button";
        remove.className = "remove-btn";
        remove.setAttribute("data-remove-course", id);
        remove.setAttribute("aria-label", "إزالة " + course.name + " من السلة");
        remove.textContent = "إزالة";
        controls.appendChild(remove);

        actions.appendChild(level);
        actions.appendChild(controls);
        li.appendChild(name);
        li.appendChild(price);
        li.appendChild(actions);
        cartItemsEl.appendChild(li);
      });
    }

    var empty = cart.length === 0;
    if (cartEmptyEl) cartEmptyEl.hidden = !empty;
    if (cartFootEl) cartFootEl.hidden = empty;
    if (cartTotalEl) cartTotalEl.textContent = formatPrice(cartTotal());

    updateAddButtons();
    renderFormSummary();
    updateQuizResultButton();
  }

  function renderFormSummary() {
    var total = cartTotal();
    if (summaryList) {
      summaryList.textContent = "";
      cart.forEach(function (id) {
        var course = catalog[id];
        var li = document.createElement("li");
        var name = document.createElement("span");
        name.className = "summary-name";
        name.textContent = course.name;
        var price = document.createElement("span");
        price.className = "summary-price";
        price.dir = "ltr";
        price.textContent = formatPrice(course.price);
        li.appendChild(name);
        li.appendChild(price);
        summaryList.appendChild(li);
      });
    }
    if (summaryEmpty) summaryEmpty.hidden = cart.length > 0;
    if (formCount) formCount.textContent = countLabel(cart.length);
    if (formTotalDisplay) formTotalDisplay.textContent = formatPrice(total);
    if (coursesField) {
      coursesField.value = cart
        .map(function (id) {
          return catalog[id].name + " — " + formatPrice(catalog[id].price);
        })
        .join("\n");
    }
    if (totalField) totalField.value = formatPrice(total);
    if (coursesError && cart.length > 0) {
      coursesError.textContent = "";
      if (coursesField) coursesField.removeAttribute("aria-invalid");
    }
  }

  function addCourseToCart(id) {
    if (!catalog[id]) return false;
    if (cart.indexOf(id) !== -1) {
      showToast("هذه الدورة موجودة بالفعل في سلتك.");
      return false;
    }
    cart.push(id);
    saveCart();
    renderCart();
    showToast("تمت إضافة " + catalog[id].name + " إلى السلة.");
    return true;
  }

  addButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      addCourseToCart(btn.getAttribute("data-add-course"));
    });
  });

  if (cartItemsEl) {
    cartItemsEl.addEventListener("click", function (event) {
      var removeBtn = event.target.closest("[data-remove-course]");
      if (!removeBtn) return;
      var id = removeBtn.getAttribute("data-remove-course");
      var index = cart.indexOf(id);
      if (index === -1) return;
      cart.splice(index, 1);
      saveCart();
      renderCart();
      showToast("تمت إزالة " + catalog[id].name + " من السلة.");
    });
  }

  // Drawer open/close + focus management
  var lastFocused = null;
  var closeTimer = null;

  function focusableInDrawer() {
    if (!drawer) return [];
    return $$(
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      drawer
    ).filter(function (el) {
      return el.offsetParent !== null;
    });
  }

  function onDrawerKeydown(event) {
    if (!drawer || drawer.hidden) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeCart();
      return;
    }
    if (event.key !== "Tab") return;
    var focusables = focusableInDrawer();
    if (!focusables.length) {
      event.preventDefault();
      drawer.focus();
      return;
    }
    var first = focusables[0];
    var last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function openCart() {
    if (!drawer || !overlay) return;
    window.clearTimeout(closeTimer);
    lastFocused = document.activeElement;
    drawer.hidden = false;
    overlay.hidden = false;
    document.body.classList.add("cart-open");
    void drawer.offsetWidth;
    drawer.classList.add("is-open");
    overlay.classList.add("is-open");
    document.addEventListener("keydown", onDrawerKeydown);
    if (cartCloseBtn) cartCloseBtn.focus();
  }

  function closeCart(restoreFocus) {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove("is-open");
    overlay.classList.remove("is-open");
    document.body.classList.remove("cart-open");
    document.removeEventListener("keydown", onDrawerKeydown);
    var finish = function () {
      if (!drawer.classList.contains("is-open")) {
        drawer.hidden = true;
        overlay.hidden = true;
      }
    };
    if (reduceMotion) finish();
    else closeTimer = window.setTimeout(finish, 300);
    if (restoreFocus !== false && lastFocused && lastFocused.focus) {
      lastFocused.focus();
    }
  }

  if (cartOpenBtn) cartOpenBtn.addEventListener("click", openCart);
  if (cartCloseBtn) cartCloseBtn.addEventListener("click", function () { closeCart(); });
  if (overlay) overlay.addEventListener("click", function () { closeCart(); });

  $$("[data-close-cart]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      closeCart();
      var coursesSection = document.getElementById("courses");
      if (coursesSection) {
        coursesSection.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" });
      }
    });
  });

  if (cartCheckout) {
    cartCheckout.addEventListener("click", function () {
      closeCart(false);
      window.setTimeout(function () {
        var nameInput = document.getElementById("f-name");
        if (nameInput) nameInput.focus({ preventScroll: true });
      }, reduceMotion ? 0 : 400);
    });
  }

  window.addEventListener("storage", function (event) {
    if (event.key !== STORAGE_KEY) return;
    cart = loadCart();
    renderCart();
  });

  // Language filters
  var chips = $$("[data-filter]");
  var courseItems = $$("#course-grid > .course-item");
  var filterStatus = document.getElementById("filter-status");
  var filterNames = { all: "الكل", nl: "الهولندية", de: "الألمانية", en: "الإنجليزية" };

  function applyFilter(lang) {
    var visible = 0;
    courseItems.forEach(function (item) {
      var show = lang === "all" || item.getAttribute("data-lang") === lang;
      item.hidden = !show;
      if (show) visible += 1;
    });
    chips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.getAttribute("data-filter") === lang ? "true" : "false");
    });
    if (filterStatus) {
      filterStatus.textContent =
        lang === "all"
          ? "عدد الدورات المعروضة: " + visible
          : "عدد الدورات في اللغة " + filterNames[lang] + ": " + visible;
    }
  }

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      applyFilter(chip.getAttribute("data-filter"));
    });
  });

  // Level quiz
  var quizData = {
    nl: [
      {
        q: "ماذا تعني كلمة <span lang=\"nl\" dir=\"ltr\">Goedemorgen</span>؟",
        options: ["مساء الخير", "صباح الخير", "شكرًا", "إلى اللقاء"],
        answer: 1
      },
      {
        q: "أي عبارة تُستخدم لتقديم نفسك؟",
        options: [
          "<span lang=\"nl\" dir=\"ltr\">Ik heet Sara.</span>",
          "<span lang=\"nl\" dir=\"ltr\">Tot ziens.</span>",
          "<span lang=\"nl\" dir=\"ltr\">Hoeveel kost het?</span>",
          "<span lang=\"nl\" dir=\"ltr\">Ik ben moe.</span>"
        ],
        answer: 0
      },
      {
        q: "ما معنى <span lang=\"nl\" dir=\"ltr\">Dank je wel</span>؟",
        options: ["من فضلك", "آسف", "شكرًا لك", "نعم"],
        answer: 2
      },
      {
        q: "أكمل الجملة: <span lang=\"nl\" dir=\"ltr\">Ik ___ uit Nederland.</span>",
        options: ["kom", "komt", "komen", "kwam"],
        answer: 0
      }
    ],
    de: [
      {
        q: "ماذا تعني عبارة <span lang=\"de\" dir=\"ltr\">Guten Morgen</span>؟",
        options: ["صباح الخير", "تصبح على خير", "مرحبًا", "إلى اللقاء"],
        answer: 0
      },
      {
        q: "أي عبارة تعني «اسمي...»؟",
        options: [
          "<span lang=\"de\" dir=\"ltr\">Ich heiße ...</span>",
          "<span lang=\"de\" dir=\"ltr\">Ich habe ...</span>",
          "<span lang=\"de\" dir=\"ltr\">Ich wohne ...</span>",
          "<span lang=\"de\" dir=\"ltr\">Ich möchte ...</span>"
        ],
        answer: 0
      },
      {
        q: "ما معنى <span lang=\"de\" dir=\"ltr\">Wie geht es dir?</span>",
        options: ["كم عمرك؟", "كيف حالك؟", "أين تسكن؟", "ماذا تعمل؟"],
        answer: 1
      },
      {
        q: "أكمل الجملة: <span lang=\"de\" dir=\"ltr\">Ich ___ aus Deutschland.</span>",
        options: ["komme", "kommst", "kommen", "kommt"],
        answer: 0
      }
    ],
    en: [
      {
        q: "ماذا تعني عبارة <span lang=\"en\" dir=\"ltr\">Good morning</span>؟",
        options: ["مساء الخير", "صباح الخير", "أراك لاحقًا", "شكرًا"],
        answer: 1
      },
      {
        q: "أي جملة تعني «أنا من...»؟",
        options: [
          "<span lang=\"en\" dir=\"ltr\">I am from ...</span>",
          "<span lang=\"en\" dir=\"ltr\">I work at ...</span>",
          "<span lang=\"en\" dir=\"ltr\">I live with ...</span>",
          "<span lang=\"en\" dir=\"ltr\">I want ...</span>"
        ],
        answer: 0
      },
      {
        q: "ما معنى <span lang=\"en\" dir=\"ltr\">How are you?</span>",
        options: ["ما اسمك؟", "كيف حالك؟", "كم الساعة؟", "أين أنت؟"],
        answer: 1
      },
      {
        q: "أكمل الجملة: <span lang=\"en\" dir=\"ltr\">She ___ a student.</span>",
        options: ["am", "are", "is", "be"],
        answer: 2
      }
    ]
  };
  var quizLangNames = { nl: "الهولندية", de: "الألمانية", en: "الإنجليزية" };

  var quizStart = document.getElementById("quiz-start");
  var quizPlay = document.getElementById("quiz-play");
  var quizResultEl = document.getElementById("quiz-result");
  var quizLangLabel = document.getElementById("quiz-lang-label");
  var quizProgressText = document.getElementById("quiz-progress-text");
  var quizProgress = document.getElementById("quiz-progress");
  var quizProgressFill = document.getElementById("quiz-progress-fill");
  var quizQuestion = document.getElementById("quiz-question");
  var quizOptions = document.getElementById("quiz-options");
  var quizCancel = document.getElementById("quiz-cancel");
  var quizResultTitle = document.getElementById("quiz-result-title");
  var quizResultDesc = document.getElementById("quiz-result-desc");
  var quizRecommend = $(".quiz-recommend");
  var quizRecName = document.getElementById("quiz-rec-name");
  var quizRecPrice = document.getElementById("quiz-rec-price");
  var quizAddBtn = document.getElementById("quiz-add");
  var quizBuyBtn = document.getElementById("quiz-buy");
  var quizRestart = document.getElementById("quiz-restart");
  var quizState = { lang: null, index: 0, score: 0 };
  var quizRecommendedId = null;
  var quizTimer = null;

  function showQuizStep(step) {
    [quizStart, quizPlay, quizResultEl].forEach(function (el) {
      if (el) el.hidden = el !== step;
    });
  }

  function updateQuizResultButton() {
    if (!quizRecommendedId || !catalog[quizRecommendedId]) {
      if (quizBuyBtn) quizBuyBtn.hidden = true;
      return;
    }
    var course = catalog[quizRecommendedId];
    var inCart = cart.indexOf(quizRecommendedId) !== -1;
    if (quizAddBtn) {
      quizAddBtn.textContent = inCart ? course.name + " في السلة ✓" : "أضف " + course.name + " إلى السلة";
      quizAddBtn.classList.toggle("is-added", inCart);
    }
    if (quizBuyBtn) {
      if (course.checkout) {
        quizBuyBtn.href = course.checkout;
        quizBuyBtn.hidden = false;
        quizBuyBtn.setAttribute("aria-label", "اشترِ " + course.name + " عبر Ko-fi");
      } else {
        quizBuyBtn.hidden = true;
      }
    }
  }

  function startQuiz(lang) {
    window.clearTimeout(quizTimer);
    quizState = { lang: lang, index: 0, score: 0 };
    quizRecommendedId = null;
    if (quizLangLabel) quizLangLabel.textContent = quizLangNames[lang];
    showQuizStep(quizPlay);
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    var set = quizData[quizState.lang];
    if (!set) return;
    var question = set[quizState.index];
    var position = quizState.index + 1;
    if (quizProgressText) quizProgressText.textContent = "السؤال " + position + " من " + set.length;
    if (quizProgress) quizProgress.setAttribute("aria-valuenow", String(position));
    if (quizProgressFill) quizProgressFill.style.width = (position / set.length) * 100 + "%";
    if (quizQuestion) {
      quizQuestion.innerHTML = question.q;
      quizQuestion.focus({ preventScroll: true });
    }
    if (!quizOptions) return;
    quizOptions.textContent = "";
    question.options.forEach(function (option, index) {
      var label = document.createElement("label");
      label.className = "quiz-option";
      var input = document.createElement("input");
      input.type = "radio";
      input.name = "quiz-option";
      input.value = String(index);
      var span = document.createElement("span");
      span.innerHTML = option;
      label.appendChild(input);
      label.appendChild(span);
      quizOptions.appendChild(label);
      input.addEventListener("change", function () {
        if (!input.checked) return;
        chooseQuizAnswer(index);
      });
    });
  }

  function chooseQuizAnswer(index) {
    var set = quizData[quizState.lang];
    if (!set || quizState.index >= set.length) return;
    if (index === set[quizState.index].answer) quizState.score += 1;
    $$("input", quizOptions).forEach(function (input) {
      input.disabled = true;
    });
    window.clearTimeout(quizTimer);
    quizTimer = window.setTimeout(function () {
      quizState.index += 1;
      if (quizState.index < set.length) renderQuizQuestion();
      else showQuizResult();
    }, 200);
  }

  function showQuizResult() {
    var set = quizData[quizState.lang];
    var level = quizState.score >= 3 ? "A2" : "A1";
    var id = quizState.lang + "-" + level.toLowerCase();
    var course = catalog[id];
    if (!course) return;
    quizRecommendedId = id;
    if (quizRecommend) quizRecommend.setAttribute("data-lang", quizState.lang);
    if (quizResultTitle) quizResultTitle.textContent = "المستوى المقترح: " + level;
    if (quizResultDesc) {
      quizResultDesc.textContent =
        "أجبت بشكل صحيح على " +
        quizState.score +
        " من " +
        set.length +
        " أسئلة. ننصحك بالبدء بدورة " +
        course.name +
        ".";
    }
    if (quizRecName) quizRecName.textContent = course.name;
    if (quizRecPrice) quizRecPrice.textContent = formatPrice(course.price);
    updateQuizResultButton();
    showQuizStep(quizResultEl);
    if (quizResultTitle) {
      quizResultTitle.setAttribute("tabindex", "-1");
      quizResultTitle.focus({ preventScroll: true });
    }
  }

  $$("[data-quiz-lang]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      startQuiz(btn.getAttribute("data-quiz-lang"));
    });
  });

  if (quizAddBtn) {
    quizAddBtn.addEventListener("click", function () {
      if (!quizRecommendedId) return;
      addCourseToCart(quizRecommendedId);
      updateQuizResultButton();
    });
  }

  function resetQuiz() {
    window.clearTimeout(quizTimer);
    quizState = { lang: null, index: 0, score: 0 };
    quizRecommendedId = null;
    if (quizBuyBtn) quizBuyBtn.hidden = true;
    showQuizStep(quizStart);
    var firstLang = $("[data-quiz-lang]");
    if (firstLang) firstLang.focus({ preventScroll: true });
  }
  if (quizRestart) quizRestart.addEventListener("click", resetQuiz);
  if (quizCancel) quizCancel.addEventListener("click", resetQuiz);

  // Phrase tabs + speech synthesis
  var phraseTabs = $$("[data-phrase-tab]");
  var phrasePanels = $$("[data-phrase-panel]");
  var speakingBtn = null;

  function stopSpeakingUI() {
    if (speakingBtn) speakingBtn.classList.remove("is-speaking");
    speakingBtn = null;
  }

  function cancelSpeech() {
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch (err) {
      /* ignore */
    }
    stopSpeakingUI();
  }

  function selectPhraseTab(lang) {
    phraseTabs.forEach(function (tab) {
      var selected = tab.getAttribute("data-phrase-tab") === lang;
      tab.setAttribute("aria-selected", selected ? "true" : "false");
      tab.tabIndex = selected ? 0 : -1;
    });
    phrasePanels.forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-phrase-panel") !== lang;
    });
    cancelSpeech();
  }

  phraseTabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      selectPhraseTab(tab.getAttribute("data-phrase-tab"));
    });
    tab.addEventListener("keydown", function (event) {
      var next = null;
      if (event.key === "ArrowLeft") next = (index + 1) % phraseTabs.length;
      else if (event.key === "ArrowRight") next = (index - 1 + phraseTabs.length) % phraseTabs.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = phraseTabs.length - 1;
      if (next === null) return;
      event.preventDefault();
      phraseTabs[next].focus();
      selectPhraseTab(phraseTabs[next].getAttribute("data-phrase-tab"));
    });
  });

  $$("[data-speak]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-speak");
      var lang = btn.getAttribute("data-speak-lang");
      if (
        !("speechSynthesis" in window) ||
        typeof window.SpeechSynthesisUtterance === "undefined"
      ) {
        showToast("النطق الصوتي غير متاح في هذا المتصفح.");
        return;
      }
      try {
        window.speechSynthesis.cancel();
        stopSpeakingUI();
        var utterance = new window.SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = 0.85;
        var voices =
          typeof window.speechSynthesis.getVoices === "function"
            ? window.speechSynthesis.getVoices()
            : [];
        var base = lang.split("-")[0].toLowerCase();
        var match = voices.find(function (voice) {
          return voice.lang && voice.lang.toLowerCase().replace("_", "-").indexOf(base) === 0;
        });
        if (match) utterance.voice = match;
        speakingBtn = btn;
        btn.classList.add("is-speaking");
        utterance.onend = function () {
          if (speakingBtn === btn) {
            btn.classList.remove("is-speaking");
            speakingBtn = null;
          }
        };
        utterance.onerror = function () {
          if (speakingBtn === btn) {
            btn.classList.remove("is-speaking");
            speakingBtn = null;
          }
          showToast("تعذّر تشغيل النطق الصوتي.");
        };
        window.speechSynthesis.speak(utterance);
      } catch (err) {
        stopSpeakingUI();
        showToast("تعذّر تشغيل النطق الصوتي.");
      }
    });
  });

  // Enrollment form
  if (!form) return;
  form.noValidate = true;

  var nameField = document.getElementById("f-name");
  var emailField = document.getElementById("f-email");
  var phoneField = document.getElementById("f-phone");

  var messages = {
    courses: "أضف دورة واحدة على الأقل إلى السلة قبل إرسال طلب التسجيل.",
    name: "يرجى إدخال الاسم الكامل.",
    emailMissing: "يرجى إدخال البريد الإلكتروني.",
    emailInvalid: "يرجى إدخال بريد إلكتروني صحيح مثل name@example.com.",
    phoneMissing: "يرجى إدخال رقم الهاتف أو واتساب.",
    phoneInvalid: "يرجى إدخال رقم هاتف صحيح مكوّن من 7 أرقام على الأقل."
  };

  function errorEl(field) {
    if (!field) return null;
    return document.getElementById(field.id + "-err");
  }

  function setError(field, message) {
    if (!field) return;
    field.setAttribute("aria-invalid", "true");
    var err = errorEl(field);
    if (err) err.textContent = message;
  }

  function clearError(field) {
    if (!field) return;
    field.removeAttribute("aria-invalid");
    var err = errorEl(field);
    if (err) err.textContent = "";
  }

  function validateField(field) {
    if (field === coursesField) {
      if (cart.length === 0) {
        setError(coursesField, messages.courses);
        return false;
      }
      clearError(coursesField);
      return true;
    }
    if (field === nameField) {
      if (!field.value.trim()) { setError(field, messages.name); return false; }
      clearError(field);
      return true;
    }
    if (field === emailField) {
      var email = field.value.trim();
      if (!email) { setError(field, messages.emailMissing); return false; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !field.validity.valid) {
        setError(field, messages.emailInvalid);
        return false;
      }
      clearError(field);
      return true;
    }
    if (field === phoneField) {
      var phone = field.value.trim();
      if (!phone) { setError(field, messages.phoneMissing); return false; }
      var digits = phone.replace(/\D/g, "");
      if (!/^[+\d][\d\s\-()]{5,}$/.test(phone) || digits.length < 7) {
        setError(field, messages.phoneInvalid);
        return false;
      }
      clearError(field);
      return true;
    }
    return true;
  }

  function validateForm() {
    var fields = [coursesField, nameField, emailField, phoneField];
    var firstInvalid = null;
    fields.forEach(function (field) {
      var ok = validateField(field);
      if (!ok && !firstInvalid) firstInvalid = field;
    });
    if (firstInvalid) firstInvalid.focus();
    return !firstInvalid;
  }

  [nameField, emailField, phoneField].forEach(function (field) {
    if (!field) return;
    field.addEventListener("input", function () {
      if (field.getAttribute("aria-invalid") === "true") validateField(field);
    });
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (formStatus) formStatus.textContent = "";
    if (!validateForm()) return;

    var chosen = cart.map(function (id) { return catalog[id].name; });
    var totalText = formatPrice(cartTotal());

    var data = new URLSearchParams(new FormData(form));
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "جارٍ إرسال الطلب…";
    }

    var mailBody = "Name: " + (data.get("name")||"") + "\nEmail: " + (data.get("email")||"") + "\nPhone: " + (data.get("phone")||"") + "\nCourses: " + chosen.join(", ") + "\nTotal: " + totalText + "\nNotes: " + (data.get("notes")||"");
    window.location.href = "mailto:support@arqen.si?subject=" + encodeURIComponent("Arqen enrollment request") + "&body=" + encodeURIComponent(mailBody);
    Promise.resolve()
      .then(function () {
        if (successCourses) successCourses.textContent = chosen.join("، ");
        if (successTotal) successTotal.textContent = totalText;
        form.hidden = true;
        if (success) {
          success.hidden = false;
          success.focus();
        }
        cart = [];
        saveCart();
        renderCart();
      })
      .catch(function () {
        if (formStatus) {
          formStatus.textContent = "تعذّر إرسال الطلب. يرجى التحقق من الاتصال والمحاولة مرة أخرى.";
        }
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "إرسال طلب التسجيل";
        }
      });
  });

  renderCart();
})();
