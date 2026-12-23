/* =========================================================================
   CashAuto — nástroje administrace: nový případ, hledání Ctrl+K, uzavření bez obchodu,
   ukazatel ukládání, upozornění na nové žádosti (admin.html)
   Vyžaduje case-store.js, kanban.js.
   ========================================================================= */
(function () {
  "use strict";
  var S = window.AKstore, K = window.AKkanban, LN = window.AKline;
  if (!S || !K) return;
  var esc = S.esc, ICO = K.ICO;

  // ---------- společné okno ----------
  var box = null, opener = null, onClose = null;
  function openBox(cls, label, html, from) {
    closeBox();
    opener = from || document.activeElement;
    box = document.createElement("div"); box.className = "dlg-back"; box.innerHTML = '<div class="dlg ' + cls + '" role="dialog" aria-modal="true" tabindex="-1" aria-label="' + esc(label) + '">' + html + "</div>";
    document.body.appendChild(box); document.body.classList.add("dlg-open");
    box.addEventListener("pointerdown", function (e) { if (e.target === box) tryClose(); });
    box.addEventListener("click", function (e) { if (e.target.closest("[data-dlg-close]")) tryClose(); });
    box.addEventListener("keydown", function (e) { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); tryClose(); } else K.trap(box, e); });
    return box.firstChild;
  }
  function tryClose() { if (onClose && onClose() === false) return; closeBox(); }
  function closeBox() { if (!box) return; box.remove(); box = null; onClose = null; document.body.classList.remove("dlg-open"); if (opener && document.body.contains(opener)) opener.focus({ preventScroll: true }); opener = null; setTimeout(K.release, 0); }
  var title = function (t) { return '<div class="dlg-h"><h2>' + t + '</h2><button type="button" class="sheet-close" data-dlg-close aria-label="Zavřít">×</button></div>'; };

  // ---------- nový případ ----------
  var CH = ["Telefon", "Doporučení", "E-mail", "Osobní jednání", "Vracející se klient", "Jiné"];
  function newCase(from) {
    var line = LN && LN.get() !== "all" ? LN.get() : "auto", touched = {}, busy = false;
    var fld = function (id, label, attrs, extra) { return '<div class="cd-field' + (extra || "") + '"><label for="nc_' + id + '">' + label + '</label><input id="nc_' + id + '" name="' + id + '" autocomplete="off" ' + (attrs || "") + " /></div>"; };
    var d = openBox("wide", "Nový případ", title("Nový případ") + '<form class="dlg-b" novalidate>' +
      '<div class="nc-line" role="radiogroup" aria-label="Řada">' + ["auto", "agro", "tech"].map(function (k) { return '<label><input type="radio" name="line" value="' + k + '"' + (k === line ? " checked" : "") + ' /><span><i style="background:' + LN.LINES[k].color + '"></i><b>' + LN.LINES[k].label + "</b><small>" + LN.LINES[k].what + "</small></span></label>"; }).join("") + "</div>" +
      '<h3>Klient</h3><div class="cd-form"><div class="cd-field"><label for="nc_ico">IČO</label><span class="cd-inbtn"><input id="nc_ico" name="ico" inputmode="numeric" maxlength="11" autocomplete="off" /><button type="button" class="btn btn-sm btn-ghost" data-ares>Načíst z ARES</button></span></div>' +
        fld("name", "Název / jméno *", 'required maxlength="160"') + fld("contact", "Kontaktní osoba", 'maxlength="120"') + fld("phone", "Telefon *", 'type="tel" maxlength="30"') + fld("email", "E-mail", 'type="email" maxlength="160"') + fld("city", "Sídlo / město", 'maxlength="200"') + "</div>" +
      '<div class="nc-info" role="status"></div>' +
      '<h3 data-noun>Vozidlo</h3><div class="cd-form">' + fld("car", "<span data-carl>Vozidlo</span> *", 'required maxlength="160" placeholder="Značka a model"') + fld("year", "Rok výroby", 'inputmode="numeric" maxlength="4"') + fld("km", "<span data-kml>Stav tachometru (km)</span>", 'inputmode="numeric"') + fld("market", "Odhad hodnoty (Kč) *", 'inputmode="numeric" required') + fld("vykup", "Výkupní cena (Kč)", 'inputmode="numeric"') + fld("fee", "Měsíční rezervační poplatek (Kč)", 'inputmode="numeric"') +
        '<div class="cd-field"><label for="nc_term">Doba rezervace</label><select id="nc_term" name="term">' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) { return '<option value="' + m + '"' + (m === 3 ? " selected" : "") + ">" + m + " " + S.plural(m, "měsíc", "měsíce", "měsíců") + "</option>"; }).join("") + "</select></div></div>" +
      '<p class="cd-fine" data-rate></p>' +
      '<h3>Případ</h3><div class="cd-form"><div class="cd-field"><label for="nc_channel">Odkud přišel</label><select id="nc_channel" name="channel">' + CH.map(function (c) { return "<option>" + c + "</option>"; }).join("") + "</select></div>" +
        '<div class="cd-field"><label for="nc_owner">Kdo ho řeší</label><select id="nc_owner" name="owner"><option value="">Nikdo</option>' + S.staff().map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === S.me().id ? " selected" : "") + ">" + esc(s.name) + "</option>"; }).join("") + "</select></div>" +
        '<div class="cd-field full"><label for="nc_note">Poznámka</label><textarea id="nc_note" name="note" rows="2" maxlength="2000"></textarea></div></div>' +
      '<p class="dlg-err" role="alert"></p><div class="dlg-f"><button type="button" class="btn btn-ghost" data-dlg-close>Zrušit</button><button type="submit" class="btn btn-primary">Založit případ</button></div></form>', from);
    var f = d.querySelector("form"), el = function (n) { return f.elements[n]; }, err = d.querySelector(".dlg-err"), info = d.querySelector(".nc-info");
    var n = function (v) { return Number(S.digits(v)) || 0; }, cfg = function () { return LN.LINES[f.elements.line.value]; };
    function lineUi() { var L = cfg(); d.querySelector("[data-noun]").textContent = L.noun.n === "stroj" ? "Stroj" : "Vozidlo"; d.querySelector("[data-carl]").textContent = L.noun.n === "stroj" ? "Stroj" : "Vozidlo"; d.querySelector("[data-kml]").textContent = L.km; calc(); }
    function calc() {
      var L = cfg(), m = n(el("market").value);
      if (!touched.vykup) el("vykup").value = m ? Math.round(m * L.rate / 5000) * 5000 : "";
      if (!touched.fee) el("fee").value = m ? Math.round(m * L.fee / 100) * 100 : "";
      d.querySelector("[data-rate]").textContent = "Podle sazeb řady " + L.label + ": výkup " + Math.round(L.rate * 100) + " % a poplatek " + String(Math.round(L.fee * 1000) / 10).replace(".", ",") + " % z hodnoty měsíčně. Částky můžete přepsat.";
    }
    function dup() {
      var l = S.dupes({ id: "", ico: el("ico").value, email: el("email").value, phone: el("phone").value });
      info.innerHTML = l.length ? '<div class="cd-warn">' + ICO.warn + "<span>Klient už tu nejspíš je: " + l.slice(0, 3).map(function (x) { return "<b>" + esc(x.id) + "</b> " + esc(x.name) + " (" + esc(x.why) + ")"; }).join(", ") + '</span><button type="button" class="btn btn-sm btn-ghost" data-go="' + esc(l[0].id) + '">Otevřít ' + esc(l[0].id) + "</button></div>" : "";
    }
    f.addEventListener("input", function (e) { var k = e.target.name; if (k === "vykup" || k === "fee") touched[k] = e.target.value !== ""; if (k === "market") calc(); e.target.removeAttribute("aria-invalid"); err.textContent = ""; });
    f.addEventListener("change", function (e) { if (e.target.name === "line") lineUi(); if (/^(ico|email|phone)$/.test(e.target.name)) dup(); });
    d.addEventListener("click", function (e) {
      var g = e.target.closest("[data-go]"); if (g) { var id = g.dataset.go; closeBox(); return K.open(id); }
      var a = e.target.closest("[data-ares]"); if (!a) return;
      a.disabled = true; err.textContent = "";
      S.ares(el("ico").value).then(function (r) { a.disabled = false; el("ico").value = r.ico; if (r.name) el("name").value = r.name; if (r.city) el("city").value = r.city; if (r.osvc && !el("contact").value) el("contact").value = r.name.replace(" — OSVČ", ""); dup(); if (r.ended) err.textContent = "Pozor, podle ARES je subjekt zaniklý."; el("phone").focus(); }, function (x) { a.disabled = false; err.textContent = x.message; el("ico").focus(); });
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault(); if (busy) return;
      var bad = [["name", !el("name").value.trim(), "Vyplňte název nebo jméno klienta."], ["phone", !el("phone").value.trim() && !el("email").value.trim(), "Vyplňte telefon nebo e-mail."], ["email", el("email").value.trim() && !window.AKbackend.validEmail(el("email").value), "E-mail nemá správný tvar."],
        ["ico", el("ico").value.trim() && !S.icoOk(el("ico").value), "IČO nemá správný tvar (8 číslic včetně kontrolní)."], ["car", !el("car").value.trim(), "Doplňte vozidlo nebo stroj."], ["market", n(el("market").value) < 1000, "Doplňte odhad hodnoty v korunách."]].filter(function (x) { return x[1]; })[0];
      if (bad) { err.textContent = bad[2]; el(bad[0]).setAttribute("aria-invalid", "true"); el(bad[0]).focus(); return; }
      var o = { line: el("line").value, risk: "low", segment: "ručně", term: n(el("term").value) };
      ["name", "contact", "phone", "email", "city", "car", "channel"].forEach(function (k) { var v = el(k).value.trim(); if (v) o[k] = v; });
      if (S.digits(el("ico").value)) o.ico = S.digits(el("ico").value);
      ["year", "km", "market", "vykup", "fee"].forEach(function (k) { if (S.digits(el(k).value)) o[k] = n(el(k).value); });
      var who = S.staff().filter(function (s) { return s.id === el("owner").value; })[0]; if (who) { o.owner = who.id; o.ownerName = who.name; }
      busy = true; f.querySelector("[type=submit]").disabled = true;
      S.create(o, el("note").value.trim()).then(function (it) { onClose = null; closeBox(); K.toast("Založeno: " + it.id + " · " + it.name); K.open(it.id); }, function (x) { busy = false; f.querySelector("[type=submit]").disabled = false; err.textContent = x.message; });
    });
    onClose = function () { return !["name", "ico", "phone", "email", "car", "market", "note"].some(function (k) { return el(k).value.trim(); }) || window.confirm("Zahodit rozepsaný případ?"); };
    lineUi(); el("ico").focus();
  }

  // ---------- uzavření bez obchodu ----------
  function lose(id, from) {
    var f = S.find(id); if (!f) return;
    var d = openBox("", "Uzavřít bez obchodu", title("Uzavřít bez obchodu") + '<form class="dlg-b"><p class="cd-lead">' + esc(f.item.name) + " · " + esc(id) + '. Případ zmizí z otevřených, ale zůstane dohledatelný a dá se znovu otevřít.</p><fieldset class="ls-r"><legend class="sr-live">Důvod</legend>' + S.LOST.map(function (r) { return '<label><input type="radio" name="r" value="' + r[0] + '" required /><span>' + esc(r[1]) + "</span></label>"; }).join("") + "</fieldset>" +
      '<div class="cd-field"><label for="ls_n">Poznámka (nepovinné)</label><textarea id="ls_n" rows="2" maxlength="500"></textarea></div><p class="dlg-err" role="alert"></p><div class="dlg-f"><button type="button" class="btn btn-ghost" data-dlg-close>Zpět</button><button type="submit" class="btn btn-primary">Uzavřít případ</button></div></form>', from);
    var fm = d.querySelector("form"); fm.noValidate = true;
    fm.addEventListener("submit", function (e) { e.preventDefault(); var r = fm.querySelector("[name=r]:checked"); if (!r) { d.querySelector(".dlg-err").textContent = "Vyberte důvod."; return; } var nt = d.querySelector("#ls_n").value; closeBox(); K.close(); S.lose(id, r.value, nt); K.toast(id + " uzavřen bez obchodu", function () { S.reopen(id); }, "Znovu otevřít"); });
    fm.querySelector("input").focus();
  }

  // ---------- hledání odkudkoli (Ctrl+K) ----------
  function palette(from) {
    var links = [].slice.call(document.querySelectorAll(".side-link[data-target]")).map(function (l) { return { t: l.dataset.title, s: "Sekce", go: function () { l.click(); } }; });
    var cmds = [{ t: "Nový případ", s: "Akce", go: function () { newCase(); } }].concat(links), cur = 0, res = [];
    var d = openBox("pal", "Hledat", '<label class="pal-in">' + ICO.search + '<span class="sr-live">Hledat</span><input type="text" placeholder="Klient, IČO, telefon, vůz, číslo případu nebo sekce" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="palL" aria-autocomplete="list" /><kbd>Esc</kbd></label><ul id="palL" role="listbox" aria-label="Výsledky"></ul>', from), inp = d.querySelector("input"), ul = d.querySelector("ul");
    function find() {
      var q = S.norm(inp.value.trim()), qd = S.digits(inp.value), words = q.split(/\s+/).filter(Boolean);
      var hit = function (s) { s = S.norm(s); return words.every(function (w) { return s.indexOf(w) >= 0; }); };
      var cs = S.all().filter(function (x) { var it = x.it; return !q || hit([it.id, it.name, it.contact, it.ico, it.email, it.car, it.spz, it.vin, it.city].join(" ")) || qd.length >= 3 && qd.length === q.replace(/[\s+]/g, "").length && S.digits(it.phone).indexOf(qd) >= 0; });
      cs.sort(function (a, b) { return (S.isLost(a.it) ? 1 : 0) - (S.isLost(b.it) ? 1 : 0) || S.ts(b.it._updated || b.it.stageAt) - S.ts(a.it._updated || a.it.stageAt); });
      res = cs.slice(0, q ? 12 : 5).map(function (x) { return { t: x.it.name, s: x.it.id + " · " + x.it.car + " · " + (S.isLost(x.it) ? "uzavřeno" : S.STAGES[x.c].short), go: function () { K.open(x.it.id, opener); } }; }).concat(cmds.filter(function (c) { return !q || hit(c.t); }));
      cur = 0; paint();
    }
    function paint() {
      ul.innerHTML = res.length ? res.map(function (r, i) { return '<li role="option" id="pal' + i + '" data-i="' + i + '" aria-selected="' + (i === cur) + '"><strong>' + esc(r.t) + "</strong><span>" + esc(r.s) + "</span></li>"; }).join("") : '<li class="none">Nic jsme nenašli.</li>';
      if (res.length) inp.setAttribute("aria-activedescendant", "pal" + cur); else inp.removeAttribute("aria-activedescendant");
      var on = ul.querySelector('[aria-selected="true"]'); if (on) on.scrollIntoView({ block: "nearest" });
    }
    function run(i) { var r = res[i]; if (!r) return; closeBox(); r.go(); }
    inp.addEventListener("input", find);
    inp.addEventListener("keydown", function (e) { if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (res.length) { cur = (cur + (e.key === "ArrowDown" ? 1 : res.length - 1)) % res.length; paint(); } } else if (e.key === "Enter") { e.preventDefault(); run(cur); } });
    ul.addEventListener("click", function (e) { var li = e.target.closest("[data-i]"); if (li) run(+li.dataset.i); });
    find(); inp.focus();
  }
  document.addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); if (box && box.querySelector(".pal")) return closeBox(); if (!box) palette(); } });
  document.addEventListener("click", function (e) { var b = e.target.closest("[data-new-case]"); if (b) return newCase(b); b = e.target.closest("[data-search]"); if (b) palette(b); });

  // ---------- ukazatel ukládání v horní liště ----------
  var top = document.querySelector(".topbar .cluster:last-child");
  if (top) {
    var st = document.createElement("button"); st.type = "button"; st.className = "sync"; st.innerHTML = "<i></i><span></span>"; top.insertBefore(st, top.firstChild);
    var sb = document.createElement("button"); sb.type = "button"; sb.className = "top-search"; sb.setAttribute("data-search", ""); sb.setAttribute("aria-label", "Najít případ (Ctrl+K)"); sb.innerHTML = ICO.search + "<span>Najít</span><kbd>Ctrl K</kbd>"; top.insertBefore(sb, st);
    var T = { demo: "Ukázka", loading: "Načítám", saving: "Ukládám", saved: "Uloženo", error: "Neuloženo", offline: "Bez spojení" };
    var show = function (s) {
      st.className = "sync " + s.state; st.lastChild.textContent = T[s.state] || "";
      st.title = s.state === "demo" ? "Ukázková data zůstávají v tomto prohlížeči." : s.state === "error" ? "Změny se nepodařilo uložit: " + s.msg + " Kliknutím to zkusíte znovu." : s.state === "offline" ? "Nedaří se načíst změny: " + s.msg + " Kliknutím to zkusíte znovu." : "Změny se ukládají samy. Kliknutím načtete změny ostatních.";
      st.setAttribute("aria-label", (T[s.state] || "") + ". " + st.title);
    };
    st.addEventListener("click", function () { if (S.LIVE) { S.flushNow(); S.pull(true).then(function () { K.toast("Načteno"); }, function (e) { K.toast(e.message, null, null, "bad"); }); } });
    S.on("status", show); show(S.status());
  }

  // ---------- nové žádosti ----------
  var base = document.title, unseen = 0;
  S.on("lead", function (l) {
    unseen += l.length; if (document.hidden) document.title = "(" + unseen + ") " + base;
    l.slice(0, 3).forEach(function (it) { K.toast("Nová žádost: " + it.name, function () { K.open(it.id); }, "Otevřít", "lead"); });
    K.say(l.length === 1 ? "Nová žádost: " + l[0].name : "Nové žádosti: " + l.length);
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { unseen = 0; document.title = base; } });

  window.AKtools = { newCase: newCase, lose: lose, palette: palette, close: closeBox };
})();
