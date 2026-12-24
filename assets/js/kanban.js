/* =========================================================================
   CashAuto — Případy: nástěnka s přetahováním, seznam, filtry a panel detailu (admin.html)
   - nástěnka: přetažení myší, dotykem (podržením karty) i klávesnicí (Shift + šipky), krok Zpět
   - seznam: řazení podle sloupců, stejné filtry, hodí se na telefon a pro delší přehled
   - filtry: hledání, kdo řeší, stav, riziko; řadu přepíná pruh nahoře (admin-line.js)
   Data a ukládání: case-store.js (window.AKstore). Obsah detailu: case-detail.js.
   ========================================================================= */
(function () {
  "use strict";
  var S = window.AKstore, board = document.getElementById("pipelineBoard");
  if (!S || !board) return;
  var STAGES = S.STAGES, IDX = S.IDX, esc = S.esc, czk = S.czk, find = S.find, norm = S.norm;
  var LN = window.AKline || { get: function () { return "all"; }, of: function () { return "auto"; }, LINES: {} };
  var RISK = { low: "nízké", med: "střední", high: "vysoké" };
  var $ = function (id) { return document.getElementById(id); };
  var panel = board.closest(".tab-panel");
  var ICO = {
    right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    hand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-4.5a1.5 1.5 0 0 1 3 0V11m0-3a1.5 1.5 0 0 1 3 0v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-5-2.700L3.500 14a1.500 1.500 0 0 1 2.500-1.600L8 15"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h3l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    down: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/></svg>',
    board: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="5" height="16" rx="1.500"/><rect x="10" y="4" width="5" height="11" rx="1.500"/><rect x="17" y="4" width="4" height="7" rx="1.500"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h13M8 12h13M8 18h13M3.500 6h.01M3.500 12h.01M3.500 18h.01"/></svg>',
    clock: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>'
  };

  // ---------- zobrazení a filtry ----------
  var VKEY = "ak_admin_view", phone = window.matchMedia("(max-width: 860px)");
  var view = { mode: phone.matches ? "list" : "board", who: "all", st: "open", risk: "all", sort: "stageAge", dir: -1, hint: 1 };
  try { var v0 = JSON.parse(localStorage.getItem(VKEY) || "null"); if (v0) { ["mode", "who", "sort", "dir", "hint"].forEach(function (k) { if (v0[k] != null) view[k] = v0[k]; }); if (phone.matches) view.mode = v0.phone || "list"; } } catch (e) { /* výchozí */ }
  function saveView() {
    try { var o = JSON.parse(localStorage.getItem(VKEY) || "{}"); if (phone.matches) o.phone = view.mode; else o.mode = view.mode; ["who", "sort", "dir", "hint"].forEach(function (k) { o[k] = view[k]; }); localStorage.setItem(VKEY, JSON.stringify(o)); } catch (e) { /* jen do zavření stránky */ }
  }
  var q = "", qd = "";
  var STATES = [["open", "Otevřené"], ["active", "Před podpisem"], ["today", "Dnes a po termínu"], ["stuck", "Zdržené"], ["new", "Nové za 7 dní"], ["lost", "Uzavřené bez obchodu"], ["all", "Všechny"]];
  function matches(it, key) {
    if (!S.inLine(it)) return false;
    var lost = S.isLost(it), ds = S.dueState(it);
    if (view.st === "open" ? lost : view.st === "active" ? lost || key === "done" : view.st === "lost" ? !lost : view.st === "today" ? lost || !(ds === "late" || ds === "today") : view.st === "stuck" ? lost || !(ds === "late" || S.pace(it, key) === "late") : view.st === "new" ? S.ageDays(S.created(it)) > 7 : false) return false;
    if (view.risk !== "all" && it.risk !== view.risk) return false;
    if (view.who === "me" ? it.owner !== S.me().id : view.who === "none" ? !!it.owner : view.who !== "all" && it.owner !== view.who) return false;
    if (!q) return true;
    if (qd.length >= 3 && qd.length === q.replace(/[\s+]/g, "").length && (S.digits(it.phone).indexOf(qd) >= 0 || S.digits(it.ico).indexOf(qd) >= 0)) return true;
    return norm([it.id, it.name, it.contact, it.ico, it.email, it.car, it.spz, it.vin, it.city, it.channel, it.segment].join(" ")).indexOf(q) >= 0;
  }
  var filtering = function () { return !!(q || view.risk !== "all" || view.who !== "all" || view.st !== "open"); };

  var live = document.createElement("div"); live.className = "sr-live"; live.setAttribute("aria-live", "polite"); document.body.appendChild(live);
  function say(t) { live.textContent = ""; setTimeout(function () { live.textContent = t; }, 30); }

  var toolbar = document.createElement("div"); toolbar.className = "kb-toolbar";
  toolbar.innerHTML =
    '<div class="kb-seg" role="group" aria-label="Zobrazení"><button type="button" data-view="board" aria-pressed="false">' + ICO.board + '<span>Nástěnka</span></button><button type="button" data-view="list" aria-pressed="false">' + ICO.list + "<span>Seznam</span></button></div>" +
    '<label class="kb-search">' + ICO.search + '<span class="sr-live">Hledat v případech</span>' +
      '<input type="search" id="kbSearch" placeholder="Hledat klienta, IČO, vůz" autocomplete="off" enterkeyhint="search" />' +
      '<button type="button" class="kb-clear" aria-label="Vymazat hledání">×</button></label>' +
    '<label class="kb-sel"><span class="sr-live">Kdo řeší</span><select id="kbWho"></select></label>' +
    '<label class="kb-sel"><span class="sr-live">Stav</span><select id="kbState">' + STATES.map(function (s) { return '<option value="' + s[0] + '">' + s[1] + "</option>"; }).join("") + "</select></label>" +
    '<label class="kb-sel"><span class="sr-live">Riziko</span><select id="kbRisk"><option value="all">Každé riziko</option><option value="low">Nízké riziko</option><option value="med">Střední riziko</option><option value="high">Vysoké riziko</option></select></label>' +
    '<button type="button" class="kb-ibtn" id="kbExport" title="Stáhnout zobrazené případy do tabulky (CSV)" aria-label="Stáhnout zobrazené případy do tabulky (CSV)">' + ICO.down + "</button>" +
    '<button type="button" class="btn btn-primary btn-sm kb-new" data-new-case>' + ICO.plus + "Nový případ</button>";
  var bar2 = document.createElement("div"); bar2.className = "kb-sub";
  bar2.innerHTML = '<div class="kb-summary" id="kbSummary"></div><button type="button" class="kb-reset" id="kbUnfilter" hidden>Zrušit filtry</button><button type="button" class="kb-reset" id="kbReset" hidden>Vrátit ukázková data</button>' +
    '<p class="kb-hint" id="kbHint">' + ICO.hand + '<span class="only-mouse">Kartu přetáhněte do jiné fáze, kliknutím ji otevřete. Klávesnice: <kbd>Shift</kbd> + <kbd>←</kbd> <kbd>→</kbd></span><span class="only-touch">Kartu podržte a přetáhněte, klepnutím ji otevřete.</span><button type="button" class="kb-reset" id="kbHintOff">Rozumím</button></p>';
  var stagesBar = document.createElement("div"); stagesBar.className = "kb-stages"; stagesBar.setAttribute("role", "group"); stagesBar.setAttribute("aria-label", "Přejít na fázi");
  var listBox = document.createElement("div"); listBox.className = "cl"; listBox.id = "caseList"; listBox.hidden = true;
  var note = document.createElement("div"); note.className = "kb-note"; note.id = "kbNote"; note.hidden = true;
  [toolbar, bar2, stagesBar, note].forEach(function (n) { board.parentNode.insertBefore(n, board); });
  board.parentNode.insertBefore(listBox, board.nextSibling);
  board.setAttribute("role", "list"); board.setAttribute("aria-label", "Případy podle fází");

  // ---------- společné kousky ----------
  function ageChip(it, key) {
    var d = S.ageDays(S.stageSince(it, key)), p = S.pace(it, key);
    return '<span class="age ' + p + '" title="Ve fázi ' + esc(S.ageLong(d)) + (p === "late" ? " – déle, než je obvyklé" : "") + '">' + S.ageShort(d) + "</span>";
  }
  function ownerChip(it) { var n = S.ownerName(it); return n ? '<span class="own" title="Řeší: ' + esc(n) + '">' + esc(S.initials(n)) + "</span>" : '<span class="own none" title="Bez řešitele">–</span>'; }
  function dueChip(it) { var d = S.dueState(it); return d ? '<span class="tag due ' + d + '">' + ICO.cal + esc(S.dueText(it) + (it.dueNote ? " · " + it.dueNote : "")) + "</span>" : ""; }
  var tel = function (p) { return "tel:" + String(p).replace(/[^\d+]/g, ""); };

  // ---------- nástěnka ----------
  function cardHTML(it, st) {
    var next = STAGES[st.n], lost = S.isLost(it), q0 = (it.mails || []).filter(function (m) { return m.s === "queued"; }).length, miss = lost ? [] : S.missing(it, st.key), line = LN.of(it);
    var tags = (lost ? '<span class="tag">Uzavřeno bez obchodu</span>' : dueChip(it)) + (miss.length ? '<span class="tag miss" title="Chybí: ' + esc(miss.map(function (k) { return S.LABEL[k]; }).join(", ")) + '">' + ICO.warn + "Chybí " + miss.length + "</span>" : "") + (q0 && !lost ? '<span class="tag mail">' + ICO.mail + "K odeslání " + q0 + "</span>" : "");
    var own = S.ownerName(it);
    var aria = it.id + ", " + it.name + ", " + it.car + ", výkupní cena " + czk(it.vykup) + ", fáze " + st.n + " " + st.label + " " + S.ageLong(S.ageDays(S.stageSince(it, st.key))) + (own ? ", řeší " + own : ", bez řešitele");
    return '<div class="kb-card' + (matches(it, st.key) ? "" : " hidden") + (lost ? " is-lost" : "") + '" tabindex="0" role="listitem" data-id="' + esc(it.id) + '" aria-label="' + esc(aria) + '">' +
      '<div class="kb-top"><span class="kb-line" data-l="' + line + '" title="' + esc((LN.LINES[line] || {}).label || "") + '"></span><span class="kb-id">' + esc(it.id) + "</span>" + (it.risk === "med" || it.risk === "high" ? '<span class="rd ' + it.risk + '" title="Riziko: ' + RISK[it.risk] + '"></span>' : "") + ageChip(it, st.key) + ownerChip(it) + "</div>" +
      '<div class="kb-name">' + esc(it.name) + "</div>" +
      '<div class="kb-car">' + esc(it.car || "bez vozidla") + (it.year ? " · " + esc(it.year) : "") + "</div>" +
      (tags ? '<div class="kb-tags">' + tags + "</div>" : "") +
      '<div class="kb-actions"><span class="v">' + czk(it.vykup) + "</span>" +
        (it.phone ? '<a class="kb-i" href="' + esc(tel(it.phone)) + '" tabindex="-1" title="Zavolat ' + esc(it.phone) + '" aria-label="Zavolat ' + esc(it.phone) + '">' + ICO.phone + "</a>" : "") +
        '<button type="button" class="kb-i kb-more" aria-haspopup="menu" aria-label="Přesunout do jiné fáze" title="Přesunout do fáze…">' + ICO.more + "</button>" +
        (lost ? "" : next ? '<button type="button" class="kb-i kb-next" title="Posunout: ' + esc(next.short) + '" aria-label="Posunout do fáze ' + next.n + " " + esc(next.label) + '">' + ICO.right + "</button>"
              : '<span class="kb-i kb-doneflag" title="Hotovo">' + ICO.check + "</span>") +
      "</div></div>";
  }
  function cardEl(id) { return board.querySelector('.kb-card[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]'); }
  function renderBoard(focusId, still) {      // still: jen vrátit kurzor, neposouvat nástěnku ke kartě
    var tops = {}; [].forEach.call(board.children, function (c) { tops[c.dataset.key] = c.querySelector(".col-list").scrollTop; });
    board.innerHTML = S.cols().map(function (col, ci) {
      var st = STAGES[ci], any = col.items.some(function (it) { return matches(it, col.key); });
      return '<section class="kanban-col' + (any ? "" : " is-slim") + '" data-key="' + st.key + '" aria-label="Fáze ' + st.n + " " + esc(st.label) + '">' +
        '<div class="col-head"><span class="col-n">' + st.n + '</span><span class="col-t" title="' + esc(st.label) + '">' + esc(st.short) + '</span><span class="col-c"></span><span class="col-sum"></span></div>' +
        '<div class="col-list">' + col.items.map(function (it) { return cardHTML(it, st); }).join("") + "</div>" +
        '<div class="col-empty">Sem přetáhněte případ</div></section>';
    }).join("");
    colSums();
    [].forEach.call(board.children, function (c) { if (tops[c.dataset.key]) c.querySelector(".col-list").scrollTop = tops[c.dataset.key]; });
    if (focusId) { var el = cardEl(focusId); if (el) { el.focus({ preventScroll: true }); if (!still) el.scrollIntoView({ block: "nearest", inline: "nearest" }); } }
  }
  function colSums() {
    S.cols().forEach(function (col, ci) {
      var el = board.children[ci]; if (!el) return;
      var vis = col.items.filter(function (it) { return matches(it, col.key); }), s = vis.reduce(function (a, b) { return a + (b.vykup || 0); }, 0), late = vis.filter(function (it) { return S.pace(it, col.key) === "late"; }).length;
      el.querySelector(".col-c").textContent = vis.length;
      el.querySelector(".col-sum").innerHTML = vis.length ? esc(S.czkM(s)) + (late ? ' · <b class="late">' + late + " bez posunu</b>" : "") : "";
      el.classList.toggle("is-empty", !vis.length);
      el.querySelector(".col-empty").textContent = filtering() && col.items.length ? "Nic neodpovídá filtru" : "Sem přetáhněte případ";
    });
  }

  // ---------- seznam ----------
  var SORT = {
    name: function (x) { return norm(x.it.name); }, car: function (x) { return norm(x.it.car); }, stage: function (x) { return x.c; },
    stageAge: function (x) { return S.ageDays(S.stageSince(x.it, x.key)); }, vykup: function (x) { return x.it.vykup || 0; }, fee: function (x) { return x.it.fee || 0; },
    owner: function (x) { return norm(S.ownerName(x.it)) || "\uffff"; }, due: function (x) { return x.it.due || "9999"; }, created: function (x) { return S.ts(S.created(x.it)); }
  };
  var COLS = [["name", "Klient"], ["car", "Vozidlo / stroj"], ["stage", "Fáze"], ["stageAge", "Ve fázi", 1], ["vykup", "Výkup", 1], ["fee", "Poplatek", 1], ["owner", "Řeší"], ["due", "Další krok"], ["created", "Založeno", 1]];
  var LIMIT = 100, limit = LIMIT;
  function rows() {
    var fn = SORT[view.sort] || SORT.stageAge, l = S.all().filter(function (x) { return matches(x.it, x.key); });
    l.forEach(function (x) { x.v = fn(x); });
    l.sort(function (a, b) { return (a.v < b.v ? -1 : a.v > b.v ? 1 : 0) * view.dir || S.ts(S.created(b.it)) - S.ts(S.created(a.it)); });
    return l;
  }
  function renderList() {
    var l = rows(), a = document.activeElement, keepId = listBox.contains(a) ? (a.closest("[data-id]") || {}).dataset : null, sortFocus = listBox.contains(a) && a.dataset.sort;
    if (!l.length) { listBox.innerHTML = '<p class="cl-empty">' + (filtering() ? "Filtru neodpovídá žádný případ." : "Zatím tu nejsou žádné případy.") + "</p>"; return; }
    listBox.innerHTML = '<div class="cl-sort"><label for="clSort">Řadit podle</label><select id="clSort">' + COLS.map(function (c) { return '<option value="' + c[0] + '"' + (view.sort === c[0] ? " selected" : "") + ">" + c[1] + "</option>"; }).join("") + '</select><button type="button" class="kb-ibtn" data-dir aria-label="Obrátit pořadí">' + (view.dir > 0 ? "↑" : "↓") + "</button></div>" +
      '<table class="table cl-table no-stack"><thead><tr>' + COLS.map(function (c) {
        var on = view.sort === c[0];
        return '<th class="' + (c[2] ? "num" : "") + (c[0] === "fee" ? " c-fee" : c[0] === "created" ? " c-new" : "") + '" aria-sort="' + (on ? (view.dir > 0 ? "ascending" : "descending") : "none") + '"><button type="button" data-sort="' + c[0] + '">' + c[1] + '<i aria-hidden="true">' + (on ? (view.dir > 0 ? "↑" : "↓") : "") + "</i></button></th>";
      }).join("") + '<th><span class="sr-live">Akce</span></th></tr></thead><tbody>' + l.slice(0, limit).map(function (x) {
        var it = x.it, st = STAGES[x.c], line = LN.of(it), lost = S.isLost(it);
        return '<tr data-id="' + esc(it.id) + '"' + (lost ? ' class="is-lost"' : "") + '><td class="c-name"><button type="button" class="cl-open">' + esc(it.name) + '</button><span class="cl-meta"><span class="rd ' + esc(it.risk) + '" title="Riziko: ' + (RISK[it.risk] || "") + '"></span>' + esc(it.id) + ' <span class="kb-line" data-l="' + line + '">' + esc((LN.LINES[line] || {}).short || "") + "</span></span></td>" +
          '<td class="c-car">' + esc(it.car) + (it.year ? '<span class="cl-meta">' + esc(it.year) + (it.km ? " · " + Number(it.km).toLocaleString("cs-CZ") + (line === "agro" ? " mth" : " km") : "") + "</span>" : "") + "</td>" +
          '<td class="c-stage"><span class="st"><b>' + st.n + "</b>" + (lost ? "Uzavřeno" : esc(st.short)) + '</span></td><td class="c-age num">' + ageChip(it, x.key) + '</td><td class="c-vykup num"><strong>' + czk(it.vykup) + '</strong></td><td class="c-fee num">' + czk(it.fee) + "</td>" +
          '<td class="c-own">' + ownerChip(it) + '<span class="own-n">' + esc((S.ownerName(it) || "nikdo").split(" ")[0]) + '</span></td><td class="c-due">' + (dueChip(it) || '<span class="muted">—</span>') + '</td><td class="c-new num">' + esc(S.dateText(S.created(it))) + (it.channel ? '<span class="cl-meta">' + esc(it.channel) + "</span>" : "") + "</td>" +
          '<td class="c-act">' + (it.phone ? '<a class="kb-i" href="' + esc(tel(it.phone)) + '" title="Zavolat ' + esc(it.phone) + '" aria-label="Zavolat ' + esc(it.name) + '">' + ICO.phone + "</a>" : "") + '<button type="button" class="kb-i" data-mail title="Napsat e-mail" aria-label="Napsat e-mail: ' + esc(it.name) + '">' + ICO.mail + "</button></td></tr>";
      }).join("") + "</tbody></table>" + (l.length > limit ? '<button type="button" class="btn btn-ghost btn-sm cl-more" data-more>Zobrazit dalších ' + Math.min(LIMIT, l.length - limit) + " z " + l.length + "</button>" : "");
    if (keepId && keepId.id) [].forEach.call(listBox.querySelectorAll("tr[data-id]"), function (r) { if (r.dataset.id === keepId.id) r.querySelector(".cl-open").focus({ preventScroll: true }); });
    else if (sortFocus) { var h = listBox.querySelector('[data-sort="' + sortFocus + '"]'); if (h) h.focus({ preventScroll: true }); }
  }

  // ---------- souhrn, přepínač fází, odznaky v menu ----------
  function refreshBars() {
    var shown = 0, sum = 0, active = 0, cols = S.cols();
    var n = cols.map(function (col) {
      return col.items.filter(function (it) { if (S.inLine(it) && !S.isLost(it) && col.key !== "done") active++; var m = matches(it, col.key); if (m) { shown++; sum += it.vykup || 0; } return m; }).length;
    });
    $("kbSummary").innerHTML = "<strong>" + shown + "</strong> " + S.plural(shown, "případ", "případy", "případů") + " · výkup <strong>" + esc(S.czkM(sum)) + "</strong>";
    $("kbReset").hidden = S.LIVE || !S.changed(); $("kbUnfilter").hidden = !filtering(); $("kbHint").hidden = !view.hint || view.mode !== "board" || !shown;
    var cur = stagesBar.querySelector('[aria-current="true"]'), curKey = cur ? cur.dataset.key : STAGES[0].key;
    stagesBar.innerHTML = STAGES.map(function (st, i) {
      return '<button type="button" data-key="' + st.key + '"' + (st.key === curKey ? ' aria-current="true"' : "") + ' aria-label="Fáze ' + st.n + " " + esc(st.label) + ", " + n[i] + " " + S.plural(n[i], "případ", "případy", "případů") + '"><span class="n">' + st.n + "</span>" + esc(st.short) + '<span class="c">' + n[i] + "</span></button>";
    }).join("");
    badge("pipeline", active, "Případy, " + active + " před podpisem");
    // stav načítání / prázdná databáze
    var err = S.error(), empty = S.loaded() && !S.all().length;
    note.hidden = S.loaded() && !empty; board.hidden = !note.hidden || view.mode !== "board"; listBox.hidden = !note.hidden || view.mode !== "list"; stagesBar.classList.toggle("off", view.mode !== "board" || !note.hidden);
    if (!note.hidden) note.innerHTML = empty ? "<h3>Zatím tu není žádný případ</h3><p>Žádosti z webu se tu objeví samy. Případ můžete založit i ručně, třeba po telefonátu.</p><button type=\"button\" class=\"btn btn-primary btn-sm\" data-new-case>" + ICO.plus + "Nový případ</button>"
      : err ? "<h3>Případy se nepodařilo načíst</h3><p>" + esc(err) + '</p><button type="button" class="btn btn-primary btn-sm" data-pull>Zkusit znovu</button>' : '<div class="kb-skel" aria-label="Načítám případy"><i></i><i></i><i></i><i></i></div>';
    [].forEach.call(toolbar.querySelectorAll("[data-view]"), function (b) { b.setAttribute("aria-pressed", b.dataset.view === view.mode ? "true" : "false"); });
  }
  function badge(target, n, label) {
    var link = document.querySelector('.side-link[data-target="' + target + '"]'); if (!link) return;
    var b = link.querySelector(".badge-count"); if (!b) { b = document.createElement("span"); b.className = "badge-count"; b.setAttribute("aria-hidden", "true"); link.appendChild(b); }
    if (b.textContent !== String(n)) b.textContent = n; b.hidden = !n;
    if (label && link.getAttribute("aria-label") !== label) link.setAttribute("aria-label", label);
  }
  function fillWho() {
    var me = S.me(), sel = $("kbWho"), others = S.staff().filter(function (s) { return s.id !== me.id; });
    sel.innerHTML = '<option value="all">Všichni</option><option value="me">Moje případy</option><option value="none">Bez řešitele</option>' + others.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.name) + "</option>"; }).join("");
    if (S.staff().length && [].every.call(sel.options, function (o) { return o.value !== view.who; })) view.who = "all";
    sel.value = view.who;
  }

  // ---------- vykreslení ----------
  var stale = true, needRender = false;
  var visible = function () { return panel.classList.contains("active"); };
  function render(focusId) {
    if (drag) { needRender = true; return; }
    refreshBars();
    if (!visible() && !focusId) { stale = true; return; }
    stale = false;
    if (view.mode === "list") return renderList();
    var a = document.activeElement, held = !focusId && board.contains(a) ? (a.closest(".kb-card") || {}).dataset : null;
    renderBoard(focusId || (held && held.id), !focusId);
  }
  new MutationObserver(function () { if (visible() && stale) render(); }).observe(panel, { attributes: true, attributeFilter: ["class"] });

  // ---------- přesun ----------
  var held = [];
  function release() { held.splice(0).slice(-3).forEach(function (a) { toast.apply(null, a); }); }
  function toast(msg, fn, label, kind) {
    // tlačítko „Otevřít“ by otevřelo detail pod rozdělaným oknem: oznámení počká, až se okno zavře
    if (fn && label && document.body.classList.contains("dlg-open")) { held.push([msg, fn, label, kind]); return; }
    var wrap = document.querySelector(".toast-wrap");
    if (!wrap) { wrap = document.createElement("div"); wrap.className = "toast-wrap"; document.body.appendChild(wrap); }
    // nový přesun nahradí předchozí nabídku „Zpět“; informační oznámení ji nechá být
    if (fn && !label) [].forEach.call(wrap.querySelectorAll(".toast.is-undo"), function (t) { t.remove(); });
    var t = document.createElement("div"); t.className = "toast" + (fn ? " has-action" : "") + (fn && !label ? " is-undo" : "") + (kind ? " " + kind : ""); t.setAttribute("role", "status");
    t.innerHTML = '<span class="ico">' + (kind === "bad" ? ICO.warn : ICO.check) + "</span><span></span>";
    t.querySelector("span:last-child").textContent = msg;
    if (fn) { var b = document.createElement("button"); b.type = "button"; b.className = "toast-undo"; b.textContent = label || "Zpět"; b.addEventListener("click", function () { t.remove(); fn(); refocus(); }); t.appendChild(b); }
    wrap.appendChild(t);
    while (wrap.children.length > 4) wrap.firstChild.remove();
    var ms = fn || kind === "bad" ? 7000 : 2800;
    setTimeout(function () { t.style.transition = "opacity .3s"; t.style.opacity = "0"; }, ms); setTimeout(function () { t.remove(); }, ms + 400);
  }
  // kurzor zůstane v otevřeném okně nebo detailu, aby dál fungoval Escape a Tab
  function refocus() { if (document.activeElement && document.activeElement !== document.body) return; var b = document.querySelector(".dlg") || (sheetId && sheet); if (b) b.focus({ preventScroll: true }); }
  function moveTo(id, toKey, toIdx, opts) {
    opts = opts || {};
    var f = find(id); if (!f) return false;
    if (S.isLost(f.item) && f.key !== toKey) { toast("Případ je uzavřený. Nejdřív ho v detailu znovu otevřete."); render(id); return false; }
    var from = S.move(id, toKey, toIdx, opts.isUndo ? { stageAt: opts.stageAt } : null);
    if (!from) { render(opts.focus ? id : null); return false; }
    if (opts.focus && !sheetId) render(id);
    var el = cardEl(id), b = STAGES[IDX[toKey]];
    if (el) { el.classList.add("just-moved"); setTimeout(function () { el.classList.remove("just-moved"); }, 600); if (opts.reveal) el.scrollIntoView({ block: "nearest", inline: "nearest" }); }
    if (from.key !== toKey) {
      say(id + " přesunuto do fáze " + b.n + " " + b.label);
      if (!opts.isUndo) toast(f.item.name.split(" — ")[0] + ": " + b.n + " · " + b.label, function () { moveTo(id, from.key, from.i, { isUndo: true, stageAt: from.stageAt, focus: true, reveal: true }); });
      else toast("Vráceno do fáze " + b.n + " · " + b.label);
    } else say(id + " přeřazeno ve fázi " + b.label);
    return true;
  }
  function step(id, dir, opts) {
    var f = find(id); if (!f) return;
    var t = STAGES[f.c + dir]; if (!t) return;
    moveTo(id, t.key, 0, Object.assign({ focus: true, reveal: true }, opts || {}));
  }

  // ---------- nabídka „Přesunout do fáze“ ----------
  var menu = null;
  function closeMenu(refocus) { if (!menu) return; var o = menu._opener; menu.remove(); menu = null; if (refocus && o && document.body.contains(o)) o.focus(); }
  function openMenu(btn, id) {
    closeMenu();
    var f = find(id); if (!f) return;
    menu = document.createElement("div"); menu.className = "kb-menu"; menu.setAttribute("role", "menu"); menu._opener = btn;
    menu.innerHTML = '<div class="kb-menu-t">Přesunout do fáze</div>' + STAGES.map(function (s) {
      return '<button type="button" role="menuitem" data-key="' + s.key + '"' + (s.key === f.key ? ' aria-current="true"' : "") + '><span class="n">' + s.n + "</span>" + esc(s.label) + "</button>";
    }).join("");
    document.body.appendChild(menu);
    var r = btn.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
    var x = Math.min(Math.max(12, r.right - mw), window.innerWidth - mw - 12);
    var y = r.bottom + 6; if (y + mh > window.innerHeight - 12) y = Math.max(12, r.top - mh - 6);
    menu.style.left = x + "px"; menu.style.top = y + "px";
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-key]"); if (!b) return;
      closeMenu(); if (b.dataset.key !== f.key) moveTo(id, b.dataset.key, 0, { focus: true, reveal: true });
    });
    menu.addEventListener("keydown", function (e) {
      var its = [].slice.call(menu.querySelectorAll("button")), i = its.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); its[(i + 1) % its.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); its[(i - 1 + its.length) % its.length].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeMenu(true); }
      else if (e.key === "Tab") closeMenu();
    });
    (menu.querySelector('[aria-current="true"]') || menu.querySelector("button")).focus();
  }
  document.addEventListener("pointerdown", function (e) { if (menu && !menu.contains(e.target) && !e.target.closest(".kb-more")) closeMenu(); }, true);
  window.addEventListener("scroll", function () { closeMenu(); }, { passive: true });
  window.addEventListener("resize", function () { closeMenu(); });


  // výsledek hovoru; dovolaná nová žádost se rovnou posune do další fáze
  function logCall(id, res) {
    var f = find(id); if (!f) return;
    var i = f.i, at = S.stageSince(f.item, f.key), d0 = f.item.due, n0 = f.item.dueNote, r = S.call(id, res), made = f.item.activity.filter(function (a) { return a.k === "call"; })[0];
    if (r === "call") toast("Zapsáno a posunuto do fáze " + STAGES[1].n + " · " + STAGES[1].label, function () {
      var g = find(id);
      if (g && made) g.item.activity = (g.item.activity || []).filter(function (a) { return !(a.k === "call" && a.at === made.at); });      // omylem zapsaný hovor se nestal
      if (g && !g.item.due && !g.item.dueNote) { if (d0) g.item.due = d0; if (n0) g.item.dueNote = n0; }      // vrátit i naplánovaný krok, pokud mezitím nevznikl nový
      moveTo(id, "lead", i, { isUndo: true, stageAt: at });
    });
    else toast((res === "ok" ? "Zapsáno: dovolali jsme se." : "Zapsáno: nezvedá.") + (r === "kept" ? " Naplánovaný krok zůstává." : res === "ok" ? "" : " Připomeneme zítra."));
  }

  // ---------- panel detailu ----------
  var sheetId = null, sheetReturn = null, sheetStale = false;
  var backdrop = document.createElement("div"); backdrop.className = "sheet-backdrop";
  var sheet = document.createElement("aside"); sheet.className = "sheet wide"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-labelledby", "shTitle"); sheet.tabIndex = -1;
  sheet.innerHTML = '<div class="sheet-head"><div class="sh-t"><div class="sh-id" id="shId"></div><h2 id="shTitle"></h2><div class="sh-sub" id="shSub"></div></div>' +
    '<button type="button" class="sheet-close" aria-label="Zavřít detail">×</button></div><div class="sheet-body" id="shBody"></div><div class="sheet-foot" id="shFoot"></div>';
  document.body.appendChild(backdrop); document.body.appendChild(sheet);
  function fillSheet(id) { if (!window.AKcase || window.AKcase.fill(id) === false) closeSheet(); }
  function openSheet(id, opener, tab) {
    if (!find(id)) return toast("Případ " + id + " tu není.", null, null, "bad");
    sheetId = id; sheetReturn = opener || document.activeElement;
    if (window.AKcase) window.AKcase.reset(id, tab);
    fillSheet(id);
    sheet.classList.add("on"); backdrop.classList.add("on"); document.body.classList.add("drawer-open");
    setTimeout(function () { if (sheetId && !sheet.contains(document.activeElement)) sheet.querySelector(".sheet-close").focus({ preventScroll: true }); }, 40);
  }
  function closeSheet() {
    if (!sheetId) return;
    if (window.AKcase && window.AKcase.leave) window.AKcase.leave();
    var id = sheetId; sheetId = null; sheetStale = false;
    sheet.classList.remove("on"); backdrop.classList.remove("on"); document.body.classList.remove("drawer-open");
    var same = [].filter.call(document.querySelectorAll('.tab-panel.active [data-open-case], .tab-panel.active tr[data-id] .cl-open'), function (x) { return (x.getAttribute("data-open-case") || x.closest("tr").dataset.id) === id; })[0];
    var el = visible() && view.mode === "board" && cardEl(id) || document.body.contains(sheetReturn) && sheetReturn !== document.body && sheetReturn || same || document.querySelector(".tab-panel.active .td-main");
    if (el) el.focus({ preventScroll: true });
  }
  backdrop.addEventListener("click", closeSheet);
  sheet.addEventListener("click", function (e) {
    if (e.target.closest(".sheet-close, [data-close]")) return closeSheet();
    var s = e.target.closest("[data-step]"); if (s) return step(sheetId, +s.dataset.step, { focus: false, reveal: true });
  });
  // Escape zavře detail, i když kurzor zrovna v ničem není
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape" || !sheetId || menu || document.activeElement !== document.body || document.body.classList.contains("dlg-open") || document.querySelector(".idle-warn")) return;
    e.preventDefault(); if (window.AKcase && window.AKcase.back && window.AKcase.back()) return; closeSheet();
  });
  sheet.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { if (menu) return; e.preventDefault(); if (window.AKcase && window.AKcase.back && window.AKcase.back()) return; closeSheet(); return; }
    trap(sheet, e);
  });
  function trap(box, e) {
    if (e.key !== "Tab") return;
    var f = [].slice.call(box.querySelectorAll("button, a[href], input, select, textarea, summary")).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
    if (!f.length) return;
    if (f.indexOf(document.activeElement) < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }      // kurzor je na okně samotném
    else if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
  // změna od jiného správce nesmí přepsat, co právě píšu: detail se překreslí, až kurzor pole opustí
  var typing = function () { var a = document.activeElement; return sheet.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "checkbox"; };
  sheet.addEventListener("focusout", function () { setTimeout(function () { if (sheetStale && sheetId && !typing()) { sheetStale = false; fillSheet(sheetId); } }, 60); });
  S.on("change", function (id) {
    render();
    if (sheetId && (!id || id === sheetId)) { if (!find(sheetId)) return closeSheet();
      if (typing()) sheetStale = true;
      else if (document.activeElement && document.activeElement !== document.body) fillSheet(sheetId);
      else {      // kurzor je právě na cestě do dalšího pole (Tab): počkat, kde skončí, jinak by cíl zmizel
        sheetStale = true; setTimeout(function () { if (sheetStale && sheetId && !typing()) { sheetStale = false; fillSheet(sheetId); } }, 0);
      }
    }
  });

  // ---------- dvojklik a podržená klávesa ----------
  // Po posunu nebo zapsání hovoru se obsah pod kurzorem změní. Druhé kliknutí dvojkliku by proto posunulo
  // případ ještě jednou nebo zasáhlo jiného klienta; patří k prvnímu, proto se přeskočí.
  var AGAIN = 500, press = null, acted = null;
  S.on("change", function () { if (press) acted = press; });
  document.addEventListener("click", function (e) {
    if (!e.detail) return;      // klávesnice a volání ze skriptu
    if (acted && e.timeStamp - acted.t < AGAIN && Math.abs(e.clientX - acted.x) < 13 && Math.abs(e.clientY - acted.y) < 13) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    acted = null;
    if (e.target.closest("input, select, textarea, label")) return;      // zaškrtnutí jde hned vzít zpět
    var p = press = { t: e.timeStamp, x: e.clientX, y: e.clientY }; setTimeout(function () { if (press === p) press = null; }, 0);
  }, true);
  document.addEventListener("keydown", function (e) {
    if (!e.repeat || !e.target.closest) return;
    if (e.key === "Enter" && e.target.closest("button, a, .kb-card") || e.shiftKey && /^Arrow(Left|Right)$/.test(e.key) && e.target.closest(".kb-card")) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  // ---------- klik a klávesnice na nástěnce ----------
  var suppressClick = false;
  board.addEventListener("click", function (e) {
    if (suppressClick) { e.preventDefault(); e.stopPropagation(); return; }
    var card = e.target.closest(".kb-card"); if (!card) return;
    var id = card.dataset.id;
    if (e.target.closest(".kb-next")) return step(id, 1);
    var m = e.target.closest(".kb-more"); if (m) return openMenu(m, id);
    if (e.target.closest("a")) return;
    openSheet(id, card);
  });
  board.addEventListener("keydown", function (e) {
    var card = e.target.closest(".kb-card"); if (!card || e.target !== card) return;
    var id = card.dataset.id, f = find(id); if (!f) return;
    var col = card.closest(".kanban-col");
    var vis = function (c) { return [].slice.call(c.querySelectorAll(".kb-card:not(.hidden)")); };
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openSheet(id, card); }
    else if (e.shiftKey && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { e.preventDefault(); step(id, e.key === "ArrowRight" ? 1 : -1); }
    else if (e.shiftKey && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault(); var ni = f.i + (e.key === "ArrowDown" ? 1 : -1);
      if (ni >= 0 && ni < S.cols()[f.c].items.length) moveTo(id, f.key, ni, { focus: true });
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      var l = vis(col), i = l.indexOf(card) + (e.key === "ArrowDown" ? 1 : -1);
      if (l[i]) { e.preventDefault(); l[i].focus(); }
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      var c = col; do { c = e.key === "ArrowRight" ? c.nextElementSibling : c.previousElementSibling; } while (c && !vis(c).length);
      if (c) { e.preventDefault(); var t = vis(c)[0]; t.focus({ preventScroll: true }); t.scrollIntoView({ block: "nearest", inline: "nearest" }); }
    }
  });
  listBox.addEventListener("click", function (e) {
    var h = e.target.closest("[data-sort]"); if (h) { if (view.sort === h.dataset.sort) view.dir = -view.dir; else { view.sort = h.dataset.sort; view.dir = /^(stageAge|vykup|fee|created)$/.test(view.sort) ? -1 : 1; } saveView(); return renderList(); }
    if (e.target.closest("[data-dir]")) { view.dir = -view.dir; saveView(); return renderList(); }
    if (e.target.closest("[data-more]")) { var had = limit; limit += LIMIT; renderList(); var nx = listBox.querySelectorAll("tbody .cl-open")[had]; if (nx) nx.focus({ preventScroll: true }); return; }
    var tr = e.target.closest("tr[data-id]"); if (!tr) return;
    if (e.target.closest("[data-mail]")) return openSheet(tr.dataset.id, e.target.closest("button"), "mail");
    if (e.target.closest("a")) return;
    openSheet(tr.dataset.id, tr.querySelector(".cl-open"));
  });
  listBox.addEventListener("change", function (e) { if (e.target.id === "clSort") { view.sort = e.target.value; view.dir = /^(stageAge|vykup|fee|created)$/.test(view.sort) ? -1 : 1; saveView(); renderList(); } });

  // ---------- přetahování (ukazatel: myš, dotyk, pero) ----------
  var pend = null, drag = null, lpTimer = 0, raf = 0;
  function clearPend() { clearTimeout(lpTimer); if (pend && pend.card) pend.card.classList.remove("is-held"); pend = null; }
  board.addEventListener("pointerdown", function (e) {
    if (drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    var card = e.target.closest(".kb-card"); if (!card) return;
    if (e.target.closest("button, a, input, select") || card.classList.contains("is-lost")) return;
    var p = pend = { card: card, pid: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse" };
    if (p.touch) {
      lpTimer = setTimeout(function () {
        if (pend !== p) return;
        if (navigator.vibrate) { try { navigator.vibrate(10); } catch (err) { /* bez vibrace */ } }
        begin(p, p.x, p.y);
      }, 280);
      card.classList.add("is-held");
    }
  });
  window.addEventListener("pointermove", function (e) {
    if (drag) { if (e.pointerId === drag.pid) { drag.x = e.clientX; drag.y = e.clientY; place(); } return; }
    if (!pend || e.pointerId !== pend.pid) return;
    var d = Math.hypot(e.clientX - pend.x, e.clientY - pend.y);
    if (pend.touch) { if (d > 10) clearPend(); return; }      // prst se pohnul dřív, než karta „chytla“ → je to posun stránky
    if (d > 6) begin(pend, e.clientX, e.clientY);
  });
  window.addEventListener("pointerup", function (e) { if (drag && e.pointerId === drag.pid) finish(true); else clearPend(); });
  window.addEventListener("pointercancel", function (e) { if (drag && e.pointerId === drag.pid) finish(false); else clearPend(); });
  window.addEventListener("blur", function () { if (drag) finish(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && drag) { e.preventDefault(); finish(false); } });
  // trvale zaregistrováno kvůli Safari: během tažení nesmí stránka rolovat pod prstem
  document.addEventListener("touchmove", function (e) { if (drag && e.cancelable) e.preventDefault(); }, { passive: false });
  board.addEventListener("contextmenu", function (e) { if (pend || drag) e.preventDefault(); });
  board.addEventListener("dragstart", function (e) { e.preventDefault(); });

  function begin(p, x, y) {
    clearTimeout(lpTimer); pend = null; closeMenu();
    var card = p.card, r = card.getBoundingClientRect();
    card.classList.remove("is-held");
    var ghost = card.cloneNode(true);
    ghost.classList.add("kb-ghost"); ghost.removeAttribute("tabindex"); ghost.setAttribute("aria-hidden", "true");
    ghost.style.width = r.width + "px"; ghost.style.height = r.height + "px";
    document.body.appendChild(ghost);
    drag = { card: card, ghost: ghost, pid: p.pid, ox: x - r.left, oy: y - r.top, x: x, y: y, id: card.dataset.id,
             fromList: card.parentNode, fromNext: card.nextElementSibling, over: null };
    card.classList.add("is-placeholder");
    document.body.classList.add("kb-dragging");
    say("Držíte případ " + drag.id + ". Přetáhněte ho do jiné fáze, Escape přetažení zruší.");
    place(); tick();
  }
  function place() {
    if (!drag) return;
    drag.ghost.style.transform = "translate3d(" + (drag.x - drag.ox) + "px," + (drag.y - drag.oy) + "px,0) rotate(2deg)";
    var cols = board.children, target = null, best = Infinity;
    for (var i = 0; i < cols.length; i++) {
      var r = cols[i].getBoundingClientRect();
      if (r.right < 0 || r.left > window.innerWidth) continue;
      var d = drag.x < r.left ? r.left - drag.x : drag.x > r.right ? drag.x - r.right : 0;
      if (d < best) { best = d; target = cols[i]; }
    }
    if (!target || best > 80) return;
    if (drag.over !== target) { if (drag.over) drag.over.classList.remove("is-over"); target.classList.add("is-over"); drag.over = target; }
    var list = target.querySelector(".col-list"), before = null;
    var cards = list.querySelectorAll(".kb-card:not(.hidden)");
    for (var j = 0; j < cards.length; j++) {
      if (cards[j] === drag.card) continue;
      var cr = cards[j].getBoundingClientRect();
      if (drag.y < cr.top + cr.height / 2) { before = cards[j]; break; }
    }
    if (drag.card.parentNode !== list || drag.card.nextElementSibling !== before) {
      if (before !== drag.card) list.insertBefore(drag.card, before);
      [].forEach.call(board.children, function (c) { c.classList.toggle("is-empty", !c.querySelector(".kb-card:not(.hidden)")); });
    }
  }
  function tick() {
    if (!drag) return;
    var br = board.getBoundingClientRect(), edge = 64, vx = 0, vy = 0;
    if (drag.x < br.left + edge) vx = -Math.ceil((br.left + edge - drag.x) / 4);
    else if (drag.x > Math.min(br.right, window.innerWidth) - edge) vx = Math.ceil((drag.x - (Math.min(br.right, window.innerWidth) - edge)) / 4);
    var bottom = window.innerHeight - (document.body.classList.contains("has-bottom-nav") && window.innerWidth <= 860 ? 70 : 0);
    if (drag.y < 96) vy = -Math.ceil((96 - drag.y) / 5); else if (drag.y > bottom - 70) vy = Math.ceil((drag.y - (bottom - 70)) / 5);
    vx = Math.max(-22, Math.min(22, vx)); vy = Math.max(-18, Math.min(18, vy));
    if (vx) board.scrollLeft += vx;
    var li = drag.over && drag.over.querySelector(".col-list");
    if (li && li.scrollHeight > li.clientHeight + 2) {      // na počítači se posouvá samotný sloupec
      var lr = li.getBoundingClientRect(); vy = 0;
      if (drag.y < lr.top + 40) vy = -Math.min(16, Math.ceil((lr.top + 40 - drag.y) / 4)); else if (drag.y > lr.bottom - 40) vy = Math.min(16, Math.ceil((drag.y - lr.bottom + 40) / 4));
      li.scrollTop += vy;
    } else if (vy) window.scrollBy(0, vy);
    if (vx || vy) place();
    raf = requestAnimationFrame(tick);
  }
  function finish(commit) {
    if (!drag) return;
    var d = drag; drag = null; cancelAnimationFrame(raf);
    d.ghost.remove(); d.card.classList.remove("is-placeholder");
    if (d.over) d.over.classList.remove("is-over");
    document.body.classList.remove("kb-dragging");
    suppressClick = true; setTimeout(function () { suppressClick = false; }, 60);
    var col = d.card.closest(".kanban-col"), list = d.card.parentNode;
    var idx = [].indexOf.call(list.querySelectorAll(".kb-card"), d.card);
    if (!commit || !col) { d.fromList.insertBefore(d.card, d.fromNext); needRender = false; render(d.id); say("Přetažení zrušeno."); return; }
    needRender = false; moveTo(d.id, col.dataset.key, idx, { focus: true });
  }

  // ---------- ovládací prvky ----------
  var search = $("kbSearch"), sWrap = search.closest(".kb-search"), stt = 0;
  function setQ(v) { q = norm(String(v || "").trim()); qd = S.digits(v); sWrap.classList.toggle("has-q", !!v); limit = LIMIT; render(); }
  search.addEventListener("input", function () { clearTimeout(stt); stt = setTimeout(function () { setQ(search.value); }, 90); });
  sWrap.querySelector(".kb-clear").addEventListener("click", function () { search.value = ""; setQ(""); search.focus(); });
  $("kbWho").addEventListener("change", function () { view.who = this.value; saveView(); render(); });
  $("kbState").addEventListener("change", function () { view.st = this.value; render(); });
  $("kbRisk").addEventListener("change", function () { view.risk = this.value; render(); });
  function setFilter(o) { view.who = o.who || "all"; view.st = o.st || "open"; view.risk = o.risk || "all"; search.value = o.q || ""; q = norm(search.value); qd = S.digits(q); sWrap.classList.toggle("has-q", !!q); $("kbWho").value = view.who; $("kbState").value = view.st; $("kbRisk").value = view.risk; saveView(); render(); }
  $("kbUnfilter").addEventListener("click", function () { setFilter({}); });
  toolbar.addEventListener("click", function (e) {
    var b = e.target.closest("[data-view]"); if (b) { view.mode = b.dataset.view; saveView(); render(); }
  });
  $("kbHintOff").addEventListener("click", function () { view.hint = 0; saveView(); refreshBars(); });
  $("kbReset").addEventListener("click", function () { S.resetDemo(); toast("Ukázková data jsou zpět ve výchozím stavu"); });
  $("kbExport").addEventListener("click", function () {
    var l = rows(); if (!l.length) return toast("Není co stáhnout");
    var cell = function (v) { v = String(v == null ? "" : v).replace(/\u00A0/g, " "); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
    var head = ["Číslo", "Řada", "Klient", "Kontaktní osoba", "IČO", "Telefon", "E-mail", "Sídlo", "Vozidlo / stroj", "Rok", "Nájezd / mth", "Odhad hodnoty", "Výkupní cena", "Měsíční poplatek", "Fáze", "Dní ve fázi", "Řeší", "Termín", "Další krok", "Kanál", "Založeno", "Uzavřeno bez obchodu"];
    var out = [head].concat(l.map(function (x) {
      var it = x.it, lost = S.isLost(it) ? (S.LOST.filter(function (r) { return r[0] === it.closed.r; })[0] || [0, "ano"])[1] : "";
      return [it.id, (LN.LINES[LN.of(it)] || {}).label, it.name, it.contact, it.ico, it.phone, it.email, it.city, it.car, it.year, it.km, it.market, it.vykup, it.fee, STAGES[x.c].label, Math.floor(S.ageDays(S.stageSince(it, x.key))), S.ownerName(it), it.due ? S.dateText(it.due) : "", it.dueNote, it.channel, S.dateText(S.created(it)), lost];
    })).map(function (r) { return r.map(cell).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + out], { type: "text/csv;charset=utf-8" })); a.download = "cashauto-pripady-" + S.today() + ".csv";
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast("Staženo: " + l.length + " " + S.plural(l.length, "případ", "případy", "případů"));
  });

  function goStage(key, smooth) {
    var col = board.querySelector('.kanban-col[data-key="' + key + '"]'); if (!col) return;
    board.scrollTo({ left: col.offsetLeft - board.offsetLeft - 2, behavior: smooth === false ? "auto" : "smooth" });
  }
  stagesBar.addEventListener("click", function (e) { var b = e.target.closest("button[data-key]"); if (b) goStage(b.dataset.key); });
  var sr = 0;
  board.addEventListener("scroll", function () {
    if (sr) return;
    sr = requestAnimationFrame(function () {
      sr = 0; var x = board.scrollLeft + 24, key = STAGES[0].key;
      [].forEach.call(board.children, function (c) { if (c.offsetLeft - board.offsetLeft <= x) key = c.dataset.key; });
      if (board.scrollLeft + board.clientWidth >= board.scrollWidth - 4) key = STAGES[STAGES.length - 1].key;
      [].forEach.call(stagesBar.children, function (b) {
        var on = b.dataset.key === key;
        if (on) { b.setAttribute("aria-current", "true"); if (stagesBar.scrollWidth > stagesBar.clientWidth) stagesBar.scrollTo({ left: b.offsetLeft - stagesBar.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); }
        else b.removeAttribute("aria-current");
      });
    });
  }, { passive: true });

  // přejít na sekci (a případně na fázi) odkudkoli
  function show(target) { var l = document.querySelector('.side-link[data-target="' + target + '"]'); if (l) l.click(); }
  document.addEventListener("ak:line", function () { render(); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-open-case]");
    if (b) { e.preventDefault(); openSheet(b.getAttribute("data-open-case"), b, b.getAttribute("data-open-tab")); return; }
    if (e.target.closest("[data-pull]")) S.pull(true).catch(function () { /* hlásí stav */ });
  });
  S.on("note", function (t) { toast(t, null, null, "bad"); });
  S.on("change", fillWho);
  // odkaz přímo na případ: admin.html#pripad=AK-6001
  var deep = (/^#pripad=([\w-]+)$/.exec(location.hash) || [])[1];
  if (deep) S.on("change", function () { if (deep && S.loaded()) { var id = deep; deep = ""; setTimeout(function () { openSheet(id); }, 0); } });
  window.addEventListener("hashchange", function () { var m = /^#pripad=([\w-]+)$/.exec(location.hash); if (m && find(m[1])) openSheet(m[1]); });
  window.addEventListener("load", function () { if (deep && S.loaded()) { var id = deep; deep = ""; openSheet(id); } });
  fillWho(); $("kbState").value = view.st; $("kbRisk").value = view.risk;

  window.AKkanban = {
    STAGES: STAGES, NEXT: S.NEXT, RISK: RISK, ICO: ICO, czk: czk, esc: esc,
    find: find, logCall: logCall, moveTo: moveTo, step: step, toast: toast, release: release, say: say, trap: trap, badge: badge, show: show, goStage: goStage, setFilter: setFilter, ageChip: ageChip, ownerChip: ownerChip, dueChip: dueChip, tel: tel,
    setMode: function (m) { view.mode = m; render(); },
    open: openSheet, close: closeSheet, current: function () { return sheetId; },
    sheet: sheet, state: S.cols, touch: S.touch,
    onMove: function (fn) { S.on("move", fn); }
  };
  render();
})();
