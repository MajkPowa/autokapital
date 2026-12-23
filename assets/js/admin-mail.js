/* =========================================================================
   CashAuto — pošta v administraci (sekce „Pošta“ + odeslání z detailu případu)
   Každý správce píše ze své adresy na doméně cashauto.cz, případně ze společné
   info@cashauto.cz. Které adresy smí použít, určuje tabulka mail_accounts na serveru.
   • OSTRÝ režim: zprávu odešle serverová funkce send-mail přes poštovní server
     schránky (hesla ke schránkám jsou jen na serveru, v prohlížeči nikdy).
   • UKÁZKA: nic se neodesílá, zpráva se jen zapíše do přehledu v tomto prohlížeči.
   Doručenou poštu čte každý ve své schránce (email.seznam.cz) — administrace ji nenačítá.
   Rozepsaná zpráva přežije přepnutí sekce i odhlášení (sessionStorage této záložky).
   Načítá se po kanban.js a před case-detail.js.
   ========================================================================= */
(function () {
  "use strict";
  var B = window.AKbackend, K = window.AKkanban, S = window.AKstore;
  var form = document.getElementById("mailForm");
  if (!B || !B.mail || !form) return;
  var $ = function (id) { return document.getElementById(id); };
  var el = { from: $("mailFrom"), to: $("mailTo"), cc: $("mailCc"), cs: $("mailCase"), subject: $("mailSubject"), body: $("mailBody"), send: $("mailSend"), msg: $("mailMsg"), list: $("mailList"), mode: $("mailMode"), lead: $("mailLead"), count: $("mailCount") };
  var accounts = [], lastSig = "", busy = false, lastCases = "", wantCase = "";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var two = function (n) { return (n < 10 ? "0" : "") + n; };
  function when(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.getDate() + ". " + (d.getMonth() + 1) + ". " + d.getFullYear() + " " + two(d.getHours()) + ":" + two(d.getMinutes()); }
  function say(text, kind) { el.msg.textContent = text || ""; el.msg.className = "mail-msg" + (kind ? " " + kind : ""); }
  var sigOf = function (a) { return a && a.signature ? "\n\n" + a.signature : ""; };
  var account = function () { return accounts.filter(function (a) { return a.address === el.from.value; })[0] || null; };

  function applySignature() {
    var sig = sigOf(account()), cur = el.body.value;
    if (!cur.trim() || cur === lastSig) el.body.value = sig;
    else if (lastSig && cur.slice(-lastSig.length) === lastSig) el.body.value = cur.slice(0, -lastSig.length) + sig;
    lastSig = sig;
  }
  function fillCases() {
    if (!K || !el.cs) return;
    var keep = el.cs.value, html = '<option value="">Bez vazby na případ</option>';
    K.state().forEach(function (col) { col.items.forEach(function (it) { if (S.isLost(it) && it.id !== keep) return; html += '<option value="' + esc(it.id) + '" data-email="' + esc(it.email || "") + '">' + esc(it.id + " · " + (it.name || "")) + "</option>"; }); });
    if (html === lastCases) return;
    lastCases = html; el.cs.innerHTML = html; el.cs.value = keep;
  }
  // koncept zprávy
  var FIELDS = ["to", "cc", "subject", "body"], dkey = function () { return "ak_mail_draft_" + ((S && S.me().id) || "x"); };
  function saveDraft() {
    var o = { cs: el.cs ? el.cs.value : "" }, any = false;
    FIELDS.forEach(function (k) { o[k] = el[k].value; if (el[k].value.trim() && !(k === "body" && el.body.value === lastSig)) any = true; });
    try { if (any) sessionStorage.setItem(dkey(), JSON.stringify(o)); else sessionStorage.removeItem(dkey()); } catch (e) { /* bez úložiště */ }
  }
  function loadDraft() {
    var o = null; try { o = JSON.parse(sessionStorage.getItem(dkey()) || "null"); } catch (e) { /* bez konceptu */ }
    if (!o) return;
    FIELDS.forEach(function (k) { if (o[k]) el[k].value = o[k]; });
    if (o.cs && el.cs) { el.cs.value = o.cs; wantCase = el.cs.value === o.cs ? "" : o.cs; }
    say("Obnovili jsme rozepsanou zprávu.");
  }
  function renderList(rows) {
    el.count.textContent = rows.length ? String(rows.length) : "";
    if (!rows.length) { el.list.innerHTML = '<p class="muted mb-0">Zatím tu nic není. Odeslané zprávy se zapisují sem, aby je viděl celý tým.</p>'; return; }
    el.list.innerHTML = rows.map(function (m) {
      var st = m.status === "sent" ? ["pill-success", "Odesláno"] : m.status === "failed" ? ["pill-danger", "Neodesláno"] : ["pill-muted", "Ukázka · neodesláno"];
      return '<details class="mail-item"><summary><span class="mail-sum"><strong>' + esc(m.subject) + '</strong><span class="muted">' + esc(m.to_address) + (m.case_id ? " · " + esc(m.case_id) : "") + '</span></span>' +
        '<span class="mail-meta"><span class="pill ' + st[0] + '">' + st[1] + '</span><span class="muted">' + esc(when(m.created_at)) + "</span></span></summary>" +
        '<div class="mail-body"><p class="muted">Od: ' + esc(m.from_address) + (m.sender_name ? " (" + esc(m.sender_name) + ")" : "") + (m.cc ? " · Kopie: " + esc(m.cc) : "") + "</p>" +
        (m.error ? '<p class="mail-err">' + esc(m.error) + "</p>" : "") + "<pre>" + esc(m.body) + "</pre></div></details>";
    }).join("");
  }
  function refresh() { return B.mail.list().then(renderList, function (e) { el.list.innerHTML = '<p class="muted mb-0">' + esc(e.message) + "</p>"; }); }
  function lock(on, why) { [].forEach.call(form.elements, function (f) { f.disabled = on; }); if (why) say(why, "warn"); }

  function start() {
    var live = B.mail.live;
    el.mode.textContent = live ? "Ostrý provoz · odesílá se" : "Ukázka · nic neodesíláme";
    el.mode.className = "pill " + (live ? "pill-success" : "pill-muted");
    if (!live) el.lead.textContent = "V ukázce se e-maily neodesílají. Zpráva se jen zapíše do přehledu v tomto prohlížeči.";
    fillCases(); if (S) S.on("change", function () { fillCases(); if (wantCase) { el.cs.value = wantCase; if (el.cs.value === wantCase) wantCase = ""; } });
    return B.mail.accounts().then(function (list) {
      accounts = list || [];
      if (!accounts.length) { el.from.innerHTML = '<option value="">Žádná adresa</option>'; lock(true, "K vašemu účtu zatím není přiřazená žádná adresa pro odesílání. Přiřadí ji vlastník projektu (tabulka mail_accounts)."); return; }
      el.from.innerHTML = accounts.map(function (a) { return '<option value="' + esc(a.address) + '">' + esc(a.display_name + " <" + a.address + ">") + (a.shared ? " · společná" : "") + "</option>"; }).join("");
      applySignature(); loadDraft();
    }, function (e) { lock(true, e.message); }).then(refresh);
  }

  el.from.addEventListener("change", applySignature);
  if (el.cs) el.cs.addEventListener("change", function () {
    var o = el.cs.options[el.cs.selectedIndex], mail = o ? o.getAttribute("data-email") : "";
    if (mail && !el.to.value.trim()) el.to.value = mail;
  });
  form.addEventListener("input", saveDraft); form.addEventListener("change", saveDraft);
  form.addEventListener("submit", function (e) {
    e.preventDefault(); if (busy) return;
    var m = { from: el.from.value, to: el.to.value, cc: el.cc.value, subject: el.subject.value, body: el.body.value, case_id: el.cs ? el.cs.value : "" };
    busy = true; el.send.disabled = true; say("Odesílám…");
    B.mail.send(m).then(function (r) {
      say(r.demo ? "Ukázka: zpráva se neodeslala, je zapsaná v přehledu." : "Odesláno.", "ok");
      if (m.case_id && K) { var f = K.find(m.case_id); if (f && !r.demo) { S.act(f.item, "mail", "E-mail odeslán z administrace: " + m.subject + " (" + m.to + ")"); K.touch(m.case_id); } }
      el.to.value = ""; el.cc.value = ""; el.subject.value = ""; el.body.value = ""; lastSig = ""; applySignature(); saveDraft();
      return refresh();
    }, function (err) { say(err.message, "err"); return refresh(); }).then(function () { busy = false; el.send.disabled = false; });
  });

  window.AKmail = {
    live: B.mail.live,
    // adresa, ze které se posílá z detailu případu: vlastní schránka správce, jinak společná
    from: function () { var own = accounts.filter(function (a) { return !a.shared; })[0] || accounts[0]; return own ? own.address : ""; },
    signature: function () { var own = accounts.filter(function (a) { return !a.shared; })[0] || accounts[0]; return own ? own.signature || "" : ""; },
    send: function (m) { return B.mail.send(m).then(function (r) { refresh(); return r; }, function (e) { refresh(); throw e; }); }
  };
  B.ready.then(start);
})();
