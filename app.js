/* Study-site engine. Reads window.COURSE (course.js) and renders the page named in <body data-page>.
   Pages: "summary" (index.html), "quiz" (quiz.html), "exams" (exams.html). No build step needed in the browser. */
(function () {
  "use strict";
  var C = window.COURSE;
  var page = document.body.getAttribute("data-page");
  var AR = C.lang === "ar";

  var T = AR ? {
    search: "ابحث في الملخص…", hlOnly: "المظلّل فقط", all: "الكل", allUnits: "كل الوحدات", openAll: "افتح الكل",
    closeAll: "سكّر الكل", points: "نقطة معروضة", pts: "نقطة", noRes: "ما فيه نتائج لـ", tryOther: "جرّب كلمة ثانية.",
    q: "السؤال", of: "من", right: "صح", wrong: "خطأ", next: "السؤال التالي", result: "النتيجة", done: "انتهى الاختبار",
    pct: "نسبتك", reviewWrong: "راجع الأسئلة اللي غلطت فيها", redoWrong: "أعد الأسئلة الخاطئة", restart: "ابدأ من جديد",
    book: "الكتاب ص", see: "شوف السطر في", fromBook: "من", bookErr: "تعذّر تحميل صورة الكتاب", ok: "صح.", no: "خطأ.", tf: ["صح", "خطأ"], keys: ["أ", "ب", "ج", "د", "هـ"], unit: "الوحدة"
  } : {
    search: "Search the summary…", hlOnly: "Highlighted only", all: "All", allUnits: "All units", openAll: "Open all",
    closeAll: "Close all", points: "points shown", pts: "points", noRes: "No results for", tryOther: "Try another word.",
    q: "Question", of: "of", right: "Correct", wrong: "Wrong", next: "Next question", result: "See result", done: "Quiz finished",
    pct: "Score", reviewWrong: "review the ones you missed", redoWrong: "Redo wrong answers", restart: "Start again",
    book: "Book p.", see: "See the line on", fromBook: "From", bookErr: "Could not load the book image", ok: "Correct.", no: "Not quite.", tf: ["True", "False"], keys: ["A", "B", "C", "D", "E"], unit: "Unit"
  };
  var num = function (n) { return AR ? String(n).replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[d]; }) : String(n); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var mathPass = function (el) {
    if (C.math && window.renderMathInElement) {
      try { window.renderMathInElement(el, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }], throwOnError: false }); } catch (e) {}
    }
  };

  /* ---------- search normalisation (Arabic harakat + letter forms, case-insensitive) ---------- */
  var normCh = function (ch) {
    if (/[ً-ْـٰۖ-ۭ]/.test(ch)) return "";
    if (/[أإآ]/.test(ch)) return "ا";
    if (ch === "ة") return "ه";
    if (ch === "ى") return "ي";
    return ch.toLowerCase();
  };
  var norm = function (s) { var o = ""; for (var i = 0; i < s.length; i++) o += normCh(s[i]); return o; };
  function mark(text, query) {
    if (!query) return esc(text);
    var nq = norm(query); if (!nq) return esc(text);
    var n = "", map = [];
    for (var i = 0; i < text.length; i++) { var c = normCh(text[i]); for (var k = 0; k < c.length; k++) { n += c[k]; map.push(i); } }
    var out = "", last = 0, idx = n.indexOf(nq);
    while (idx >= 0) {
      var s = map[idx], e = map[idx + nq.length - 1] + 1;
      while (e < text.length && normCh(text[e]) === "") e++;
      out += esc(text.slice(last, s)) + "<mark>" + esc(text.slice(s, e)) + "</mark>";
      last = e; idx = n.indexOf(nq, idx + nq.length);
    }
    return out + esc(text.slice(last));
  }
  var match = function (s, q) { return !q || norm(s).indexOf(norm(q)) >= 0; };

  /* ================================ SUMMARY ================================ */
  function summary() {
    var unitF = "all", hlOnly = false, query = "";
    $("q").placeholder = T.search;
    $("hlOnly").textContent = T.hlOnly;
    $("openAll").textContent = T.openAll;
    $("closeAll").textContent = T.closeAll;

    function chips() {
      var c = $("chips"); c.innerHTML = "";
      [["all", T.allUnits]].concat(C.units.map(function (u) { return [u.id, u.chip || (T.unit + " " + num(u.id))]; })).forEach(function (p) {
        var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = p[1];
        b.setAttribute("aria-pressed", String(p[0] === unitF));
        b.onclick = function () { unitF = p[0]; chips(); render(true); };
        c.appendChild(b);
      });
    }
    function render(openFiltered) {
      var main = $("units");
      var prevOpen = {}; main.querySelectorAll("details[open]").forEach(function (d) { prevOpen[d.dataset.n] = 1; });
      main.innerHTML = ""; var total = 0;
      C.units.filter(function (u) { return unitF === "all" || u.id === unitF; }).forEach(function (u) {
        var html = "", cnt = 0;
        u.sections.forEach(function (sec) {
          var rows = sec.items.filter(function (x) { return x.indexOf("T|") === 0; });
          var items = sec.items.filter(function (x) { return x.indexOf("T|") !== 0; });
          var keep = items.filter(function (x) { var hl = x[0] === "!"; var body = x.replace(/^[!~x]/, ""); return (!hlOnly || hl) && match(body, query); });
          var showTable = rows.length && !hlOnly && (rows.some(function (r) { return match(r, query); }) || match(sec.h, query));
          if (!keep.length && !showTable) return;
          cnt += keep.length + (showTable ? rows.length - 1 : 0);
          html += '<div class="sec"><h3>' + mark(sec.h, query) + "</h3>";
          if (showTable) {
            var t = rows.map(function (r) { return r.slice(2).split("|"); });
            html += '<div class="tw"><table><thead><tr>' + t[0].map(function (h) { return "<th>" + mark(h, query) + "</th>"; }).join("") + "</tr></thead><tbody>" +
              t.slice(1).map(function (r) { return "<tr>" + r.map(function (c) { return "<td>" + mark(c, query) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
          }
          if (keep.length) html += "<ul>" + keep.map(function (x) {
            var k = x[0], cls = k === "!" ? "hl" : k === "~" ? "note" : k === "x" ? "x" : "";
            var body = /^[!~x]/.test(x) ? x.slice(1) : x;
            return '<li class="' + cls + '">' + (k === "~" ? "✎ " : "") + mark(body, query) + "</li>";
          }).join("") + "</ul>";
          html += "</div>";
        });
        if (!cnt) return; total += cnt;
        var d = document.createElement("details"); d.className = "unit"; d.dataset.n = u.id;
        if (openFiltered === true || query || hlOnly || unitF !== "all" || prevOpen[u.id]) d.open = true;
        d.innerHTML = '<summary><span class="num">' + esc(u.badge || num(u.id)) + '</span><span class="ut"><b>' + esc(u.title) + "</b><small>" +
          esc(u.pages || "") + (u.pages ? " · " : "") + num(cnt) + " " + T.pts + '</small></span><svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></summary><div class="body">' + html + "</div>";
        main.appendChild(d);
      });
      if (!total) main.innerHTML = '<p class="empty">' + T.noRes + " «" + esc(query) + "». " + T.tryOther + "</p>";
      $("count").textContent = num(total) + " " + T.points;
      mathPass(main);
    }
    $("q").addEventListener("input", function (e) { query = e.target.value.trim(); render(); });
    $("hlOnly").onclick = function (e) { hlOnly = !hlOnly; e.currentTarget.setAttribute("aria-pressed", String(hlOnly)); render(); };
    $("openAll").onclick = function () { document.querySelectorAll("details.unit").forEach(function (d) { d.open = true; }); };
    $("closeAll").onclick = function () { document.querySelectorAll("details.unit").forEach(function (d) { d.open = false; }); };
    chips(); render();
  }

  /* ---------- book line images (book.js, loaded on first use) ---------- */
  var bookState = 0, bookWait = [];
  function loadBook(cb) {
    if (bookState === 2) return cb();
    bookWait.push(cb);
    if (bookState === 1) return;
    bookState = 1;
    var s = document.createElement("script"); s.src = "book.js";
    s.onload = function () { bookState = 2; bookWait.splice(0).forEach(function (f) { f(); }); };
    s.onerror = function () { bookState = 0; bookWait = []; var b = $("bookbtn"); if (b) b.textContent = T.bookErr; };
    document.head.appendChild(s);
  }
  function showBook(key) {
    var fig = $("bookimg"), btn = $("bookbtn");
    if (!fig) return;
    if (!fig.hidden) { fig.hidden = true; btn.setAttribute("aria-expanded", "false"); return; }
    btn.classList.add("loading");
    loadBook(function () {
      btn.classList.remove("loading");
      var src = window.BOOK && window.BOOK[key];
      if (!src) { btn.textContent = T.bookErr; return; }
      fig.querySelector("img").src = src; fig.hidden = false; btn.setAttribute("aria-expanded", "true");
    });
  }

  /* ================================= QUIZ ================================= */
  function quiz(cfg, groupOf, groups) {
    var filter = "all", deck = [], i = 0, ok = 0, no = 0, wrongs = [], answered = false;
    var shuffle = function (a) { a = a.slice(); for (var k = a.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)); var t = a[k]; a[k] = a[j]; a[j] = t; } return a; };
    var pool = function () { return cfg.items.filter(function (x) { return filter === "all" || groupOf(x) === filter; }); };
    function optsFor(x) {
      if (x.tf) return T.tf.slice();
      if (x.fixed) return x.a.slice();
      var last = x.a.filter(function (o) { return /^(جميع ما|كل ما سبق|All of the above|None of the above)/.test(o); });
      var rest = x.a.filter(function (o) { return last.indexOf(o) < 0; });
      return shuffle(rest).concat(last);
    }
    function correctOf(x) { return x.tf ? (x.a[0] === T.tf[0] || x.a[0] === "صح" || x.a[0] === "True" ? T.tf[0] : T.tf[1]) : x.a[0]; }
    function start(list) { deck = shuffle(list).map(function (x) { return Object.assign({}, x, { opts: optsFor(x) }); }); i = 0; ok = 0; no = 0; wrongs = []; render(); }
    function chips() {
      var c = $("chips"); c.innerHTML = "";
      [["all", T.all]].concat(groups).forEach(function (p) {
        var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = p[1];
        b.setAttribute("aria-pressed", String(p[0] === filter));
        b.onclick = function () { filter = p[0]; chips(); start(pool()); };
        c.appendChild(b);
      });
    }
    function stats() {
      $("pos").textContent = num(Math.min(i + 1, deck.length)); $("tot").textContent = num(deck.length);
      $("okc").textContent = num(ok); $("noc").textContent = num(no);
      $("fill").style.width = (deck.length ? ((i + (answered ? 1 : 0)) / deck.length * 100) : 0) + "%";
    }
    function render() {
      answered = false; var card = $("card"); card.className = "card";
      if (i >= deck.length) return result();
      var x = deck[i];
      card.innerHTML = '<div class="meta"><span class="unit">' + esc(cfg.labelOf(x)) + '</span></div><p class="q">' + esc(x.q) + '</p><div class="opts" id="opts"></div><div id="after"></div>';
      var box = $("opts");
      x.opts.forEach(function (o, k) {
        var b = document.createElement("button"); b.type = "button"; b.className = "opt";
        b.dataset.v = o; b.innerHTML = '<span class="k">' + T.keys[k] + "</span><span>" + esc(o) + "</span>";
        b.onclick = function () { pick(b, o); }; box.appendChild(b);
      });
      stats(); mathPass(card);
    }
    function pick(btn, o) {
      if (answered) return; answered = true;
      var x = deck[i], c = correctOf(x), right = o === c;
      if (right) ok++; else { no++; wrongs.push(x); }
      document.querySelectorAll(".opt").forEach(function (b) {
        b.disabled = true; var t = b.dataset.v;
        if (t === c) b.classList.add("right"); else if (b === btn) b.classList.add("wrong");
      });
      var pg = x.p != null ? (x.img
        ? '<br><button type="button" class="pg bookbtn" id="bookbtn" aria-expanded="false">📖 ' + T.see + " " + T.book + num(x.p) + "</button>" +
          '<figure class="bookimg" id="bookimg" hidden><img alt=""><figcaption>' + T.fromBook + " " + T.book + num(x.p) + "</figcaption></figure>"
        : '<br><span class="pg">' + T.book + num(x.p) + "</span>") : "";
      $("after").innerHTML = '<div class="exp"><span class="verdict ' + (right ? "ok" : "no") + '">' + (right ? T.ok : T.no) + "</span> " + esc(x.e) + pg +
        '</div><div class="nav"><button class="btn" type="button" id="next">' + (i + 1 < deck.length ? T.next : T.result) + "</button></div>";
      if (x.img) $("bookbtn").onclick = function () { showBook(x.img); };
      $("next").onclick = function () { i++; render(); };
      $("next").focus({ preventScroll: true });
      stats(); mathPass($("after"));
    }
    function result() {
      var card = $("card"); card.className = "card result";
      var pct = deck.length ? Math.round(ok / deck.length * 100) : 0;
      card.innerHTML = '<p class="q">' + T.done + '</p><p class="big">' + num(ok) + " / " + num(deck.length) + '</p><p class="muted">' + T.pct + " " + num(pct) + "%" +
        (wrongs.length ? " — " + T.reviewWrong : "") + '</p><div class="nav">' +
        (wrongs.length ? '<button class="btn" type="button" id="rw">' + T.redoWrong + " (" + num(wrongs.length) + ")</button>" : "") +
        '<button class="btn ghost" type="button" id="ra">' + T.restart + "</button></div>";
      if (wrongs.length) $("rw").onclick = function () { start(wrongs); };
      $("ra").onclick = function () { start(pool()); };
      $("fill").style.width = "100%"; $("pos").textContent = num(deck.length);
    }
    document.addEventListener("keydown", function (e) {
      var n = { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4 }[e.key];
      if (n !== undefined && !answered) { var b = document.querySelectorAll(".opt")[n]; if (b) b.click(); }
      if (e.key === "Enter" && answered) { var nx = $("next"); if (nx) { e.preventDefault(); nx.click(); } }
    });
    window.__quiz = { get deck() { return deck; }, get i() { return i; }, correctOf: correctOf };
    chips(); start(pool());
  }

  if (page === "summary") summary();
  if (page === "quiz") {
    var unitOf = {}; C.units.forEach(function (u) { (u.covers || [u.id]).forEach(function (id) { unitOf[id] = u; }); });
    quiz({ items: C.quiz.items, labelOf: function (x) { var u = unitOf[x.u]; return u ? (u.chip ? u.title : T.unit + " " + num(u.id)) : ""; } },
      function (x) { var u = unitOf[x.u]; return u ? u.id : x.u; },
      C.units.filter(function (u) { return C.quiz.items.some(function (x) { return unitOf[x.u] === u; }); }).map(function (u) { return [u.id, u.chip || (T.unit + " " + num(u.id))]; }));
  }
  if (page === "exams") {
    var src = {}; C.exams.sources.forEach(function (s) { src[s.id] = s; });
    quiz({ items: C.exams.items, labelOf: function (x) { return (src[x.src] || {}).label || ""; } },
      function (x) { return x.src; },
      C.exams.sources.map(function (s) { return [s.id, s.chip || s.label]; }));
  }
})();
