/* =========================================================================
   CashAuto — obrazovka „Dnes“ (admin.html, #dashboard)
   Vše se počítá ze skutečných případů (case-store.js), nic není napevno:
   • Na řadě: každý případ jen jednou, podle nejnaléhavějšího důvodu (termín → nová žádost → bez posunu → e-mail → chybějící údaj)
   • ukazatele, případy podle fází, trychtýř žádost → kontakt → nabídka → dokumentace → smlouva (stejné kroky jako měsíční report)
   • poslední dění napříč týmem
   ========================================================================= */
(function () {
  "use strict";
  var S = window.AKstore, K = window.AKkanban, root = document.getElementById("todayRoot");
  if (!S || !K || !root) return;
  var esc = S.esc, ICO = K.ICO, NB = S.NB, panel = root.closest(".tab-panel");
  var pref = { who: "all", days: 90 };
  try { pref = Object.assign(pref, JSON.parse(localStorage.getItem("ak_admin_today") || "{}")); } catch (e) { /* výchozí */ }
  function savePref() { try { localStorage.setItem("ak_admin_today", JSON.stringify(pref)); } catch (e) { /* jen do zavření stránky */ } }
  var open = {};       // rozbalené skupiny
  var GROUPS = [["due", "Termíny", "Naplánované na dnešek nebo po termínu"], ["lead", "Zavolat novým žádostem", "Ozvat se máme do jednoho dne"], ["stuck", "Bez posunu", "Stojí ve fázi déle, než je obvyklé"], ["mail", "E-maily k odeslání", "Připravené, čekají na vás"], ["miss", "Doplnit údaje", "Bez nich nepůjde případ dál"]];
  var DAYS = ["Neděle", "Pondělí", "Úterý", "Středa", "Čtvrtek", "Pátek", "Sobota"], MON = ["ledna", "února", "března", "dubna", "května", "června", "července", "srpna", "září", "října", "listopadu", "prosince"];

  function work(all) {
    var me = S.me().id;
    return all.filter(function (x) { return pref.who === "me" ? x.it.owner === me : pref.who === "none" ? !x.it.owner : true; }).map(function (x) { return { x: x, r: S.reasons(x.it, x.key) }; }).filter(function (w) { return w.r.length; });
  }
  function row(w) {
    var it = w.x.it, r = w.r[0], st = S.STAGES[w.x.c], more = w.r.slice(1);
    var b = function (attr, text, tip) { return '<button type="button" class="btn btn-sm btn-ghost" data-id="' + esc(it.id) + '" ' + attr + (tip ? ' title="' + tip + '"' : "") + ">" + text + "</button>"; };
    var opn = function (tab, text) { return b('data-open-case="' + esc(it.id) + '" data-open-tab="' + tab + '"', text); };
    var ring = it.phone ? '<a class="btn btn-sm btn-primary" href="' + esc(K.tel(it.phone)) + '" aria-label="Zavolat ' + esc(it.name) + '">' + ICO.phone + "<span>" + esc(it.phone) + "</span></a>" : opn("fill:phone", "Doplnit telefon") + (it.email ? opn("mail", "E-mail") : "");
    var calls = it.phone ? b('data-call="ok"', "Dovoláno", "Zapsat: dovolali jsme se") + b('data-call="no"', "Nezvedá", "Zapsat: nezvedá, připomenout zítra") : "";
    var acts = r.k === "mail" ? opn("mail", "Otevřít e-mail") : r.k === "miss" ? opn("fill:" + S.missing(it, w.x.key)[0], "Doplnit")
      : r.k === "stuck" ? (w.x.key === "done" ? opn("kontrola", "Otevřít kontrolu") : ring + opn("plan", "Naplánovat"))
      : r.k === "due" && !S.isCall(it.dueNote) ? (it.phone ? ring : "") + b('data-plan="x"', "Hotovo", "Další krok je hotový") + b('data-plan="1"', "Zítra", "Odložit na zítra") : ring + calls;
    return '<li class="td-row' + (r.hot ? " hot" : "") + '"><button type="button" class="td-main" data-open-case="' + esc(it.id) + '"><span class="td-n"><strong>' + esc(it.name) + "</strong>" + K.ownerChip(it) + '</span><span class="td-why">' + (r.hot ? ICO.warn : "") + esc(r.x) + "</span>" +
      '<span class="td-meta"><span class="kb-line" data-l="' + S.lineOf(it) + '">' + esc(it.id) + "</span> · " + esc(it.car) + " · " + S.czk(it.vykup) + (r.k === "lead" || r.k === "stuck" ? "" : " · " + esc(st.short)) + (more.length ? " · " + esc(more.map(function (m) { return m.x; }).join(" · ")) : "") + '</span></button><span class="td-act">' + acts + "</span></li>";
  }
  function workHTML(all) {
    var w = work(all), n = w.length;
    var seg = [["all", "Vše"], ["me", "Moje"], ["none", "Bez řešitele"]].map(function (s) { return '<button type="button" data-who="' + s[0] + '" aria-pressed="' + (pref.who === s[0]) + '">' + s[1] + "</button>"; }).join("");
    var h = '<header class="td-h"><h2>Na řadě <b>' + n + '</b></h2><div class="kb-seg" role="group" aria-label="Čí případy">' + seg + "</div></header>";
    if (!n) return h + '<div class="td-clear"><span>' + ICO.check + "</span><div><strong>" + (all.some(function (x) { return !S.isLost(x.it); }) ? "Nic nečeká." : "Žádné otevřené případy.") + "</strong><p>Jakmile přijde žádost, dojde termín nebo se případ zastaví, objeví se tady.</p></div></div>";
    return h + GROUPS.map(function (g) {
      var l = w.filter(function (x) { return x.r[0].k === g[0]; }); if (!l.length) return "";
      l.sort(function (a, b) { return (b.r[0].hot ? 1 : 0) - (a.r[0].hot ? 1 : 0) || (g[0] === "due" ? (a.x.it.due < b.x.it.due ? -1 : 1) : S.ts(S.stageSince(a.x.it, a.x.key)) - S.ts(S.stageSince(b.x.it, b.x.key))); });
      var max = open[g[0]] ? l.length : 6;
      return '<section class="td-g"><h3>' + g[1] + " <b>" + l.length + "</b><span>" + g[2] + '</span></h3><ul>' + l.slice(0, max).map(row).join("") + "</ul>" + (l.length > max ? '<button type="button" class="td-more" data-more="' + g[0] + '">Zobrazit dalších ' + (l.length - max) + "</button>" : "") + "</section>";
    }).join("");
  }

  function tile(label, value, sub, filter, tone) {
    return '<button type="button" class="td-kpi' + (tone ? " " + tone : "") + '" data-filter="' + filter + '"><span>' + label + "</span><strong>" + value + "</strong><em>" + sub + "</em></button>";
  }
  function kpis(all) {
    var act = all.filter(function (x) { return !S.isLost(x.it) && x.key !== "done"; }), age = function (x) { return S.ageDays(S.created(x.it)); };
    var n7 = all.filter(function (x) { return age(x) <= 7; }).length, p7 = all.filter(function (x) { var a = age(x); return a > 7 && a <= 14; }).length;
    var vol = act.reduce(function (a, x) { return a + (x.it.vykup || 0); }, 0), avg = act.length ? act.reduce(function (a, x) { return a + age(x); }, 0) / act.length : 0;
    var late = all.filter(function (x) { return !S.isLost(x.it) && (S.dueState(x.it) === "late" || S.pace(x.it, x.key) === "late"); }).length;
    var d = n7 - p7, done30 = all.filter(function (x) { return x.key === "done" && !S.isLost(x.it) && S.ageDays(S.stageSince(x.it, "done")) <= 30; });
    return tile("Před podpisem", act.length, "výkup celkem " + S.czkM(vol), "active") +
      tile("Nové za 7 dní", n7, d === 0 ? "stejně jako týden předtím" : (d > 0 ? "o " + d + " víc" : "o " + -d + " méně") + " než týden předtím", "new") +
      tile("Zdržené", late, "po termínu nebo bez posunu", "stuck", late ? "warn" : "") +
      tile("Průměrné stáří", act.length ? (avg < 1 ? S.ageShort(avg) : avg < 10 ? avg.toFixed(1).replace(".", ",") + NB + "dne" : Math.round(avg) + NB + "dní") : "—", "od žádosti, u případů před podpisem", "active") +
      tile("Podepsáno za 30 dní", done30.length, done30.length ? "výkup " + S.czkM(done30.reduce(function (a, x) { return a + (x.it.vykup || 0); }, 0)) : "zatím nic", "done");
  }
  function stages(all) {
    var by = S.STAGES.map(function (st, i) { var l = all.filter(function (x) { return x.c === i && !S.isLost(x.it); }); return { st: st, n: l.length, sum: l.reduce(function (a, x) { return a + (x.it.vykup || 0); }, 0), late: l.filter(function (x) { return S.pace(x.it, x.key) === "late"; }).length }; });
    var max = Math.max.apply(null, by.map(function (b) { return b.n; }).concat(1));
    return '<header class="td-h"><h2>Kde případy jsou</h2></header><ul class="bars">' + by.map(function (b) {
      return '<li><button type="button" data-stage="' + b.st.key + '" title="' + esc(b.st.label) + ": " + b.n + " · výkup " + esc(S.czk(b.sum)) + (b.late ? " · bez posunu " + b.late : "") + '"><span class="bl">' + esc(b.st.label) + '</span><span class="bt"><i style="width:' + (b.n / max * 100).toFixed(1) + '%"></i></span><b>' + b.n + '</b><span class="bs">' + (b.n ? esc(S.czkM(b.sum)) : "") + (b.late ? '<em class="late">' + ICO.warn + b.late + "</em>" : "") + "</span></button></li>";
    }).join("") + "</ul>";
  }
  // Trychtýř: kam nejdál se žádosti z daného období dostaly (podle fáze, ve které jsou nebo ve které skončily)
  var FUN = [["Žádosti", 0], ["Kontakt", 1], ["Nabídka", 3], ["Dokumentace", 4], ["Smlouva", 6]];
  var pct = function (a, b) { return b ? Math.round(a / b * 100) + NB + "%" : "—"; };
  function funnel(all) {
    var l = all.filter(function (x) { return !pref.days || S.ageDays(S.created(x.it)) <= pref.days; });
    var cnt = function (list) { return FUN.map(function (f) { return list.filter(function (x) { return x.c >= f[1]; }).length; }); };
    var t = cnt(l), lost = l.filter(function (x) { return S.isLost(x.it); }), ch = Object.create(null);
    l.forEach(function (x) { var c = String(x.it.channel || "Neuvedeno").trim() || "Neuvedeno"; (ch[c] = ch[c] || []).push(x); });
    var names = Object.keys(ch).sort(function (a, b) { return ch[b].length - ch[a].length; });
    var why = Object.create(null); lost.forEach(function (x) { var r = (S.LOST.filter(function (o) { return o[0] === x.it.closed.r; })[0] || [0, "Jiný důvod"])[1]; why[r] = (why[r] || 0) + 1; });
    return '<header class="td-h"><h2>Od žádosti ke smlouvě</h2><label class="kb-sel"><span class="sr-live">Období</span><select data-days>' + [[30, "30 dní"], [90, "90 dní"], [365, "Rok"], [0, "Vše"]].map(function (d) { return '<option value="' + d[0] + '"' + (pref.days === d[0] ? " selected" : "") + ">" + d[1] + "</option>"; }).join("") + "</select></label></header>" +
      (!l.length ? '<p class="td-none">V tomto období nepřišla žádná žádost.</p>' :
      '<ul class="bars fun">' + FUN.map(function (f, i) { return '<li title="' + f[0] + ": " + t[i] + (i ? " · " + pct(t[i], t[i - 1]) + " z předchozího kroku" : "") + '"><span class="bl">' + f[0] + '</span><span class="bt"><i style="width:' + (t[i] / t[0] * 100).toFixed(1) + '%"></i></span><b>' + t[i] + '</b><span class="bs">' + (i ? pct(t[i], t[0]) : "") + "</span></li>"; }).join("") + "</ul>" +
      '<details class="td-det"><summary>Podle kanálů</summary><div class="td-tw"><table class="td-t no-stack"><thead><tr><th>Kanál</th>' + FUN.map(function (f) { return '<th class="num">' + f[0] + "</th>"; }).join("") + "</tr></thead><tbody>" + names.map(function (c) { return "<tr><td>" + esc(c) + "</td>" + cnt(ch[c]).map(function (v) { return '<td class="num">' + v + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div></details>" +
      (lost.length ? '<p class="td-none">Bez obchodu skončilo ' + lost.length + ": " + Object.keys(why).sort(function (a, b) { return why[b] - why[a]; }).map(function (r) { return esc(r.charAt(0).toLowerCase() + r.slice(1)) + " (" + why[r] + ")"; }).join(", ") + ".</p>" : ""));
  }
  function feed(all) {
    var l = []; all.forEach(function (x) { (x.it.activity || []).slice(0, 8).forEach(function (a) { var t = S.ts(a.at) || S.parseStamp(a.t); if (t && a.t !== "ukázková data") l.push({ t: t, a: a, it: x.it }); }); });
    l.sort(function (a, b) { return b.t - a.t; });
    return '<header class="td-h"><h2>Poslední dění</h2></header>' + (l.length ? '<ul class="td-feed">' + l.slice(0, 8).map(function (e) {
      return '<li><button type="button" data-open-case="' + esc(e.it.id) + '" data-open-tab="historie"><span>' + esc(S.ageLong(S.ageDays(new Date(e.t).toISOString()))) + (e.a.by ? " · " + esc(e.a.by) : "") + "</span><strong>" + esc(e.it.name) + "</strong><em>" + esc(e.a.x) + "</em></button></li>";
    }).join("") + "</ul>" : '<p class="td-none">Zatím bez záznamů.</p>');
  }

  function render() {
    var all = S.all().filter(function (x) { return S.inLine(x.it); }), n = 0;
    all.forEach(function (x) { if (S.reasons(x.it, x.key).length) n++; });
    if (S.loaded()) K.badge("dashboard", n, "Dnes, na řadě " + n);
    if (!panel.classList.contains("active")) return;
    var d = new Date(), a = document.activeElement, inside = root.contains(a), li = inside && a.closest(".td-row"), at = li ? [].indexOf.call(root.querySelectorAll(".td-row"), li) : -1;
    if (inside && a.dataset.more) at = [].filter.call(root.querySelectorAll(".td-row"), function (r) { return r.compareDocumentPosition(a) & 4; }).length;      // po rozbalení na první nově ukázaný řádek
    var keep = inside ? (a.dataset.id && (a.dataset.call || a.dataset.plan) ? '[data-id="' + CSS.escape(a.dataset.id) + '"]' + (a.dataset.call ? '[data-call="' + a.dataset.call + '"]' : '[data-plan="' + a.dataset.plan + '"]') : a.dataset.openCase ? '[data-open-case="' + CSS.escape(a.dataset.openCase) + '"]' + (a.dataset.openTab ? '[data-open-tab="' + a.dataset.openTab + '"]' : "") :
      a.dataset.filter ? ".td-kpi:nth-child(" + ([].indexOf.call(a.parentNode.children, a) + 1) + ")" : a.dataset.stage ? '[data-stage="' + a.dataset.stage + '"]' : a.tagName === "SUMMARY" ? ".td-det summary" : a.hasAttribute("data-new-case") ? "[data-new-case]" : a.dataset.who ? '[data-who="' + a.dataset.who + '"]' : a.hasAttribute("data-days") ? "[data-days]" : "") : "", det = root.querySelector(".td-det"), dOpen = det && det.open;
    var head = '<div class="td-top"><p>' + DAYS[d.getDay()] + " " + d.getDate() + ". " + MON[d.getMonth()] + '</p><div class="td-top-a"><button type="button" class="btn btn-primary btn-sm" data-new-case>' + ICO.plus + "Nový případ</button></div></div>";
    if (!S.loaded()) { root.innerHTML = head + (S.error() ? '<div class="kb-note"><h3>Případy se nepodařilo načíst</h3><p>' + esc(S.error()) + '</p><button type="button" class="btn btn-primary btn-sm" data-pull>Zkusit znovu</button></div>' : '<div class="kb-skel" aria-label="Načítám případy"><i></i><i></i><i></i></div>'); return; }
    if (!S.all().length) { root.innerHTML = head + '<div class="kb-note"><h3>Zatím tu není žádný případ</h3><p>Žádosti z webu se tu objeví samy a hned uvidíte, komu zavolat. Případ můžete založit i ručně.</p><button type="button" class="btn btn-primary btn-sm" data-new-case>' + ICO.plus + "Nový případ</button></div>"; return; }
    root.innerHTML = head + '<div class="td-kpis">' + kpis(all) + '</div><div class="td-grid"><div class="card td-work">' + workHTML(all) + '</div><div class="td-side"><div class="card">' + stages(all) + '</div><div class="card">' + funnel(all) + '</div><div class="card">' + feed(all) + "</div></div></div>";
    if (dOpen) root.querySelector(".td-det").open = true;
    if (inside) {      // řádek po vyřízení zmizí: kurzor zůstane na stejném místě seznamu
      var el = keep && root.querySelector(keep), main = root.querySelectorAll(".td-main"); if (!el && at >= 0) el = main[Math.min(at, main.length - 1)];
      if (el) el.focus({ preventScroll: true });
    }
  }
  root.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.who) { pref.who = b.dataset.who; savePref(); return render(); }
    if (b.dataset.more) { open[b.dataset.more] = 1; return render(); }
    if (b.dataset.call) { K.logCall(b.dataset.id, b.dataset.call); if (b.dataset.call === "ok") K.open(b.dataset.id, b); return; }
    if (b.dataset.plan) { var f = S.find(b.dataset.id); if (!f) return; var d0 = f.item.due, n0 = f.item.dueNote; S.plan(b.dataset.id, b.dataset.plan === "x" ? "" : S.addDays(1), b.dataset.plan === "x" ? "" : n0); return K.toast(b.dataset.plan === "x" ? "Další krok je hotový" : "Odloženo na zítra", function () { S.plan(b.dataset.id, d0, n0); }); }
    if (b.dataset.filter) { K.show("pipeline"); if (b.dataset.filter === "done") { K.setFilter({}); K.setMode("board"); return setTimeout(function () { K.goStage("done", false); }, 60); } if (b.dataset.filter !== "active") K.setMode("list"); return K.setFilter({ st: b.dataset.filter }); }
    if (b.dataset.stage) { K.show("pipeline"); K.setFilter({}); K.setMode("board"); setTimeout(function () { K.goStage(b.dataset.stage, false); }, 60); }
  });
  root.addEventListener("change", function (e) { if (e.target.hasAttribute("data-days")) { pref.days = +e.target.value; savePref(); render(); } });
  new MutationObserver(render).observe(panel, { attributes: true, attributeFilter: ["class"] });
  S.on("change", render); document.addEventListener("ak:line", render);
  setInterval(function () { if (!document.hidden && !root.contains(document.activeElement)) render(); }, 60000);     // stáří a čekání běží dál
  render();
})();
