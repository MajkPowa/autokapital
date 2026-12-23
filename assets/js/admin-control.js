/* =========================================================================
   CashAuto — kontrola případu: 17 kroků vázaných na konkrétní případ (admin.html)
   Stejný seznam se ukazuje v sekci „Kontrola“ a v detailu případu (záložka Kontrola).
   Stav se ukládá k případu: control[krok] = { at, by }, payout = [{ id, name, at }].
   • Kroky, které mají obdobu v seznamu fáze (case-detail.js), sdílejí jeden stav — nic se neodškrtává dvakrát.
   • Výplatu lze schválit až po dokončení předchozích kroků a schvalují ji dva různí správci.
   Jde o evidenci práce týmu; přístupová práva hlídá databáze.
   ========================================================================= */
(function () {
  "use strict";
  var S = window.AKstore, K = window.AKkanban;
  if (!S || !K) return;
  var esc = S.esc;
  // [klíč, název, co se kontroluje, odpovídající položka seznamu fáze [fáze, pořadí]]
  var STEPS = [
    ["biz", "Podnikatelský charakter obchodu", "IČO a oprávnění jednat ověřeny", null],
    ["asset", "Zařazení v obchodním majetku", "Potvrzeno klientem v žádosti a doloženo", ["approval", 2]],
    ["purpose", "Účel — firemní výdaje", "Uveden klientem v žádosti", null],
    ["ident", "Identifikace a kontrola klienta", "Provedena podle zákona č. 253/2008 Sb.", ["approval", 1]],
    ["owner", "Ověření vlastnictví", "Technický průkaz a vlastník zkontrolováni", ["technik", 2]],
    ["liens", "Kontrola zástav, leasingu a právních omezení", "Bez zatížení, nebo je vyřešené", null],
    ["tech", "Prohlídka technikem a ocenění", "Stav zdokumentován", ["technik", 1]],
    ["offer", "Nabídka — tři čísla v Kč", "Výkupní cena, měsíční rezervační poplatek a cena zpětného odkupu předány klientovi", null],
    ["regfee", "Jednorázový poplatek za přepis", "Jen u vozidel a strojů zapisovaných do registru; klient o něm ví před podpisem", null],
    ["docs", "Smluvní dokumentace předána s předstihem", "Klient měl čas si ji v klidu projít", ["approval", 3]],
    ["kupni", "Kupní smlouva a předávací protokol", "Podepsáno oběma stranami", null],
    ["pujcka", "Smlouva o výpůjčce a předávací protokol", "Podepsáno oběma stranami", null],
    ["zpet", "Smlouva o právu zpětné koupě", "Cena zpětné koupě a podmínky zániku práva uvedeny", null],
    ["registr", "Zápis změny vlastníka v registru", "Podáno; u předmětů mimo registr se odškrtne rovnou", ["done", 1]],
    ["ins", "Pojištění", "Sjednává klient; převod za naší součinnosti", ["insurance", 0]],
    ["payout", "Výplata výkupní ceny", "Po splnění předchozích kroků, schvalují dvě osoby", null],
    ["archive", "Archiv dokumentů a záznam komunikace", "Smlouvy a komunikace s klientem uloženy", null]
  ].map(function (s) { return { k: s[0], t: s[1], m: s[2], link: s[3] }; });
  var BY = {}; STEPS.forEach(function (s) { BY[s.k] = s; });
  var BEFORE = STEPS.slice(0, 15).map(function (s) { return s.k; });

  function isDone(it, k) {
    if (k === "payout") return S.paid(it);
    if ((it.control || {})[k]) return true;
    var l = BY[k].link; return !!(l && ((it.checks || {})[l[0]] || [])[l[1]]);
  }
  function progress(it) { var n = STEPS.filter(function (s) { return isDone(it, s.k); }).length; return { n: n, of: STEPS.length, ready: BEFORE.every(function (k) { return isDone(it, k); }) }; }
  // co o kroku už říkají údaje případu (jen nápověda, krok se sám neodškrtne)
  function hint(it, k) {
    if (k === "biz") return it.ico ? "IČO " + it.ico : "IČO chybí";
    if (k === "asset" && it.businessAsset) return "Klient potvrdil v žádosti";
    if (k === "purpose" && it.purpose) return "V žádosti: " + ({ provoz: "provoz a materiál", faktury: "překlenutí faktur", "dph-mzdy": "DPH a mzdy", jiny: "jiné firemní výdaje" }[it.purpose] || it.purpose);
    if (k === "offer" && it.vykup) return S.czk(it.vykup) + " · " + S.czk(it.fee) + " měsíčně";
    return "";
  }
  function html(it) {
    var p = progress(it), me = S.me().id, pay = S.approvals(it), lost = S.isLost(it);
    return '<div class="ct-head"><div class="ct-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + p.of + '" aria-valuenow="' + p.n + '" aria-label="Splněné kroky"><span style="width:' + Math.round(p.n / p.of * 100) + '%"></span></div><strong>' + p.n + " / " + p.of + "</strong></div>" +
      '<ol class="ct-list">' + STEPS.map(function (s, i) {
        var d = isDone(it, s.k), c = (it.control || {})[s.k], h = hint(it, s.k), ctl;
        if (s.k === "payout") {
          var mine = pay.some(function (x) { return x.id === me; });
          ctl = '<div class="ct-pay"><span>' + (pay.length ? pay.map(function (x) { return esc(x.name) + " " + esc(S.stamp(x.at)); }).join(" · ") : S.paid(it) ? "Schváleno dříve" : "Zatím neschválil nikdo") + "</span>" +
            (lost || (S.paid(it) && !mine) ? "" : '<button type="button" class="btn btn-sm ' + (mine ? "btn-ghost" : "btn-primary") + '" data-pay' + (p.ready || mine ? "" : " disabled") + ">" + (mine ? "Vzít schválení zpět" : "Schválit výplatu (" + pay.length + "/2)") + "</button>") +
            (p.ready || S.paid(it) || mine ? "" : '<em>Nejdřív dokončete kroky 1–15.</em>') + "</div>";
          return '<li class="ct-item' + (d ? " done" : "") + '"><span class="ct-n">' + (i + 1) + '</span><div class="ct-m"><strong>' + esc(s.t) + "</strong><span>" + esc(s.m) + "</span>" + ctl + "</div></li>";
        }
        return '<li class="ct-item' + (d ? " done" : "") + '"><label><input type="checkbox" data-ct="' + s.k + '"' + (d ? " checked" : "") + (lost ? " disabled" : "") + ' /><span class="ct-m"><strong>' + (i + 1) + ". " + esc(s.t) + "</strong><span>" + esc(s.m) + (h ? ' · <b>' + esc(h) + "</b>" : "") + (c && c.by ? ' · <i>' + esc(c.by) + ", " + esc(S.stamp(c.at)) + "</i>" : "") + "</span></span></label></li>";
      }).join("") + "</ol>";
  }
  function set(id, k, on) {
    var f = S.find(id); if (!f || !BY[k]) return;
    var it = f.item, l = BY[k].link; it.control = it.control || {};
    if (on) it.control[k] = { at: new Date().toISOString(), by: S.me().name }; else delete it.control[k];
    if (l) { it.checks = it.checks || {}; (it.checks[l[0]] = it.checks[l[0]] || [])[l[1]] = on; }
    S.act(it, "check", (on ? "Splněno: " : "Vráceno: ") + BY[k].t); S.touch(id);
  }
  function pay(id) {
    var f = S.find(id); if (!f) return;
    // zapisuje se do úplného seznamu: schválení od správce, kterého tahle záložka ještě nezná, musí zůstat
    var it = f.item, me = S.me(), mine = S.approvals(it).some(function (x) { return x.id === me.id; }), rest = (it.payout || []).filter(function (x) { return x && x.id !== me.id; });
    if (mine) { it.payout = rest; S.act(it, "check", "Schválení výplaty vzato zpět"); }
    else {
      if (!progress(it).ready) return;
      it.payout = rest.concat([{ id: me.id, name: me.name, at: new Date().toISOString() }]);
      var n = S.approvals(it).length; S.act(it, "check", "Výplata schválena (" + Math.min(n, 2) + "/2)");
      if (n === 1) K.toast("Uloženo. Výplatu ještě musí schválit druhý správce.");
    }
    S.touch(id);
  }
  // seznam fáze v detailu: položka propojená s krokem kontroly
  function linked(stage, i) { return STEPS.filter(function (s) { return s.link && s.link[0] === stage && s.link[1] === i; })[0]; }
  document.addEventListener("change", function (e) { var c = e.target.closest && e.target.closest("[data-ct]"), box = c && c.closest("[data-ct-case]"); if (box) set(box.getAttribute("data-ct-case"), c.dataset.ct, c.checked); });
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-pay]"), box = b && b.closest("[data-ct-case]"); if (box) pay(box.getAttribute("data-ct-case")); });

  // ---------- sekce „Kontrola“: vlevo případy s postupem, vpravo kroky vybraného případu ----------
  var root = document.getElementById("controlRoot"), panel = root && root.closest(".tab-panel"), cur = "", all = false;
  function render() {
    if (!root || !panel.classList.contains("active")) return;
    if (!S.loaded()) { root.innerHTML = '<div class="kb-skel" aria-label="Načítám"><i></i><i></i></div>'; return; }
    var l = S.all().filter(function (x) { return S.inLine(x.it) && !S.isLost(x.it); });
    l.forEach(function (x) { x.p = progress(x.it); });
    var close = l.filter(function (x) { return x.c >= 3 && x.p.n < x.p.of; }), list = all || !close.length ? l : close;
    list = list.slice().sort(function (a, b) { return b.c - a.c || a.p.n - b.p.n; });
    if (!l.length) { root.innerHTML = '<div class="kb-note"><h3>Zatím není co kontrolovat</h3><p>Jakmile vznikne případ, objeví se tu jeho kontrolní seznam.</p></div>'; return; }
    if (!cur || !S.find(cur)) cur = list[0].it.id;
    var f = S.find(cur), a = document.activeElement, keep = root.contains(a) ? (a.dataset.ct ? '[data-ct="' + a.dataset.ct + '"]' : a.dataset.pick ? '[data-pick="' + a.dataset.pick + '"]' : "") : "";
    root.innerHTML = '<div class="ct-side"><div class="ct-tools"><button type="button" class="kb-chip" data-all="0" aria-pressed="' + (!all) + '">Rozpracované</button><button type="button" class="kb-chip" data-all="1" aria-pressed="' + all + '">Všechny</button></div><ul class="ct-cases">' + list.slice(0, 200).map(function (x) {
      return '<li><button type="button" data-pick="' + esc(x.it.id) + '"' + (x.it.id === cur ? ' aria-current="true"' : "") + "><strong>" + esc(x.it.name) + "</strong><span>" + esc(x.it.id) + " · " + esc(S.STAGES[x.c].short) + '</span><b class="' + (x.p.n === x.p.of ? "full" : "") + '">' + x.p.n + "/" + x.p.of + "</b></button></li>";
    }).join("") + '</ul></div><div class="ct-main card" data-ct-case="' + esc(cur) + '"><div class="ct-title"><div><h2>' + esc(f.item.name) + "</h2><p>" + esc(f.item.id) + " · " + esc(f.item.car) + " · " + esc(S.STAGES[f.c].label) + '</p></div><button type="button" class="btn btn-ghost btn-sm" data-open-case="' + esc(cur) + '">Otevřít případ</button></div>' + html(f.item) + "</div>";
    if (keep) { var el = root.querySelector(keep); if (el) el.focus({ preventScroll: true }); }
    var on = root.querySelector('[aria-current="true"]'), box = root.querySelector(".ct-cases"); if (on && box.scrollHeight > box.clientHeight) box.scrollTop = Math.max(0, on.offsetTop - box.offsetTop - 80);
  }
  if (root) {
    root.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pick]"); if (b) { cur = b.dataset.pick; render(); if (window.matchMedia("(max-width: 860px)").matches) root.querySelector(".ct-main").scrollIntoView({ block: "start" }); return; }
      var a = e.target.closest("[data-all]"); if (a) { all = a.dataset.all === "1"; render(); }
    });
    new MutationObserver(render).observe(panel, { attributes: true, attributeFilter: ["class"] });
    S.on("change", render); document.addEventListener("ak:line", render); render();
  }
  window.AKcontrol = { STEPS: STEPS, isDone: isDone, progress: progress, html: html, set: set, linked: linked };
})();
