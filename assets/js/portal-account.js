/* =========================================================================
   CashAuto — klientská zóna (portal.html): stav žádosti, podpora a profil
   • skutečný klient vidí jen SVÉ žádosti a případy (B.listCases() = my_cases podle e-mailu účtu):
     číslo, řada, krok, datum podání, předmět, výkupní cena, rezervační poplatek, případně datum kroku a uzavření. Co nepřijde, nezobrazujeme.
   • ukázkový klient (jen ukázkový režim) vidí vzorový případ z data-portal.js včetně plateb a dokumentů.
   • požadavky odcházejí e-mailem klienta (mailto) s předvyplněným číslem případu; v ukázkovém režimu
     se e-mail neotevírá, jen se to řekne.
   Vyžaduje backend.js a guard.js (událost ak:auth).
   ========================================================================= */
(function () {
  "use strict";
  var B = window.AKbackend, AK = window.AK || {};
  var $ = function (id) { return document.getElementById(id); };
  var home = $("clientHome");
  if (!B || !home) return;

  // ---------- pomůcky ----------
  var NB = "\u00a0", MAIL = "info@cashauto.cz", PHONE = (AK.operator && AK.operator.phone) || "773 280 222", TEL = "tel:+420" + PHONE.replace(/\D/g, "");
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  // text pro čtenáře: ošetřené znaky + jednopísmenné předložky a spojky nezůstanou na konci řádku
  var tx = function (s) { return esc(s).replace(/(^|[\s(])([ksvzouaiKSVZOUAI]) /g, "$1$2" + NB).replace(/(\d) (hodin|Kč)/g, "$1" + NB + "$2"); };
  var czk = function (n) { return Number(n).toLocaleString("cs-CZ").replace(/\s/g, NB) + NB + "Kč"; };
  var day = function (v) { var d = v ? new Date(v) : null; return d && !isNaN(d) ? d.getDate() + "." + NB + (d.getMonth() + 1) + "." + NB + d.getFullYear() : ""; };
  var phoneFmt = function (v) { var d = String(v).replace(/\s/g, "").replace(/^(\+|00)420/, ""); return /^\d{9}$/.test(d) ? d.replace(/(\d{3})(\d{3})(\d{3})/, "$1" + NB + "$2" + NB + "$3") : v; };
  var toast = function (m) { if (AK.toast) AK.toast(m); };
  function goto(target) { var l = document.querySelector('.side-link[data-target="' + target + '"]'); if (l) l.click(); }
  var svg = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>"; };
  var I = {
    call: svg('<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>'),
    mail: svg('<rect x="3" y="5" width="18" height="14" rx="2.500"/><path d="M3.500 7.500l8.500 6 8.500-6"/>'),
    ok: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
    go: svg('<path d="M9 6l6 6-6 6"/>'),
    doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>')
  };

  // ---------- řady a kroky ----------
  var LINES = {
    auto: { brand: "CashAuto", nom: "vůz", Nom: "Vůz", gen: "vozu", loc: "voze", use: "nájezd", place: "do dílny, na stavbu nebo do provozu" },
    agro: { brand: "AgroCash", nom: "stroj", Nom: "Stroj", gen: "stroje", loc: "stroji", use: "motohodiny", place: "na statek nebo přímo na pole" },
    tech: { brand: "TechCash", nom: "vozidlo", Nom: "Vozidlo", gen: "vozidla", loc: "vozidle", use: "nájezd", place: "do depa nebo do provozovny" }
  };
  var lineKey = function (c) { return LINES[c && c.line] ? c.line : "auto"; };
  var lineOf = function (c) { return LINES[lineKey(c)]; };
  var orient = function (L) { return "Cena je orientační; konečnou cenu stanovíme po posouzení " + L.gen + "."; };
  var LAPSE = "Právo zaniká při neuhrazení dvou poplatků, při exekuci či insolvenci nebo při závažném porušení smluvních podmínek.";

  // Každý krok: krátký popisek, název, co bude dál, co připravit, hlavní požadavek a další požadavky pro Podporu.
  // Texty vycházejí z webu a ze schválených šablon e-mailů — nové sliby sem nepatří.
  var STEPS = [
    { key: "lead", s: "Žádost", t: "Žádost přijata",
      next: function () { return "Ozveme se vám telefonicky a ověříme údaje ze žádosti."; },
      head: "Než vám zavoláme", list: function (L) { return [
        ["Údaje o " + L.loc + " po ruce", "Rok výroby, " + L.use + " a stav."],
        ["IČO a obchodní majetek", "Ověříme, že podnikáte na IČO a že máte " + L.nom + " v obchodním majetku."],
        ["Telefon, na kterém vás zastihneme", "Pošlete nám ho spolu s časem, kdy se vám hodí hovor."]]; },
      req: "time", more: ["data", "withdraw"] },
    { key: "call", s: "Telefonát", t: "Ověření po telefonu",
      next: function () { return "Ověříme údaje ze žádosti a připravíme orientační nabídku v korunách."; },
      head: "Co s vámi projdeme", list: function (L) { return [
        ["Údaje ze žádosti", "Rok výroby, " + L.use + " a stav " + L.gen + "."],
        ["Podnikání na IČO", "Potvrdíte, že jednáte jako podnikatel a " + L.nom + " máte v obchodním majetku."],
        ["Leasing, úvěr nebo zástava", "Uveďte je hned na začátku. Zatížení " + L.gen + " posuzujeme individuálně."]]; },
      req: "data", more: ["time", "withdraw"] },
    { key: "scoring", s: "Nabídka", t: "Orientační nabídka",
      next: function (L) { return "Domluvíme prohlídku technikem. Přijede za vámi " + L.place + "."; },
      head: "Co teď udělat", list: function (L, c) { return [
        c.vykup ? ["Projděte si tři čísla", "Výkupní cenu, měsíční rezervační poplatek a cenu zpětného odkupu vidíte na této stránce."] : ["Nabídka v korunách", "Jakmile budou čísla připravená, uvidíte je na této stránce."],
        ["Vyberte dva termíny prohlídky", "Napište nám, kdy a kam má technik přijet."]]; },
      req: "visit", more: ["offer", "data", "withdraw"] },
    { key: "technik", s: "Prohlídka", t: "Prohlídka technikem",
      next: function () { return "Po prohlídce potvrdíme čísla a připravíme smlouvy."; },
      head: "Připravte si k prohlídce", list: function (L) {
        var tech = L === LINES.tech, agro = L === LINES.agro;
        return [
          tech ? ["Velký technický průkaz a doklad o pořízení", "Ověříme v nich vlastnictví vozidla."]
            : ["Technický průkaz", agro ? "U neregistrovaného stroje kupní smlouvu nebo fakturu." : "Ověříme v něm vlastnictví vozu."],
          ["Doklad totožnosti", "Za firmu také oprávnění za ni jednat."],
          ["Servisní historii", tech ? "Servisní knihu a doklad o posledním velkém servisu, pokud je máte." : "Pokud ji máte."]]; },
      tip: function (L) { return L === LINES.tech ? "Vozidlo nikam neodvážíte. Prohlídku naplánujeme mezi jízdy." : "Prohlídka trvá zhruba hodinu. " + L.Nom + " nikam neodvážíte."; },
      req: "visit", more: ["visitchg", "data", "withdraw"] },
    { key: "approval", s: "Smlouvy", t: "Smlouvy k prostudování",
      next: function () { return "Veškerou smluvní dokumentaci dostanete s dostatečným předstihem, abyste si ji mohli v klidu projít."; },
      head: "Před podpisem", list: function (L) { return [
        ["Zkontrolujte čísla a údaje", "Výkupní cenu, měsíční rezervační poplatek, cenu zpětného odkupu a údaje o vás i o " + L.loc + "."],
        ["Zeptejte se na cokoliv nejasného", "Vysvětlíme to ještě před podpisem."],
        ["Kdo za firmu podepíše", "Jednatel nebo zmocněná osoba."]]; },
      req: "contract", more: ["fixdoc", "withdraw"] },
    { key: "insurance", s: "Pojištění", t: "Převod pojištění",
      next: function () { return "Převod pojištění zařídíme za vaší součinnosti, aby navazovalo bez přerušení. Vlastník se mění, vy zůstáváte provozovatelem."; },
      head: "Co od vás potřebujeme", list: function (L) { return [
        ["Název pojišťovny", "U které je teď " + L.nom + (L === LINES.tech ? " pojištěné." : " pojištěný.")],
        ["Číslo stávající pojistné smlouvy", "Najdete ho ve své pojistné smlouvě."]]; },
      req: "ins", more: ["contract"] },
    { key: "done", s: "Podpis", t: "Podepsáno",
      next: function (L, c) { return (justSigned(c) ? "Výkupní cenu vyplácíme již do 72 hodin. " : "") + L.Nom + " dál užíváte pro podnikání podle smlouvy o výpůjčce."; },
      head: "Zpětný odkup, platby a dokumenty", list: function () { return []; },
      req: "buyback", more: ["pay", "copy", "person"] }
  ];
  var DONE = STEPS.length - 1;
  var stepIx = function (c) { var i = STEPS.map(function (x) { return x.key; }).indexOf(c && c._stage); return i < 0 ? 0 : i; };
  // věta o výplatě patří jen k čerstvě podepsanému případu; bez data kroku se řídíme stářím žádosti
  function justSigned(c) { var t = Date.parse(c._stageAt || ""), age = function (x) { return (Date.now() - x) / 86400000; }; return isNaN(t) ? age(stamp(c)) < 45 : age(t) < 14; }

  // ---------- požadavky e-mailem ----------
  // t = popisek, d = vysvětlení, s = předmět, b = připravený text; L = řada, n = tvar předmětu výkupu
  var REQ = {
    time: { t: "Domluvit čas telefonátu", d: "Napište, kdy vás zastihneme.", s: "Čas telefonátu", b: function () { return "Nejlépe mě zastihnete:\nTelefon: " + (me().profile.phone || ""); } },
    data: { t: "Opravit údaje v žádosti", d: "Rok, stav, kontakt nebo jiný údaj.", s: "Oprava údajů v žádosti", b: function () { return "Prosím o opravu těchto údajů:\n"; } },
    offer: { t: "Zeptat se na nabídku", d: "Na čísla nebo na postup.", s: "Dotaz k orientační nabídce", b: function () { return "Mám dotaz k orientační nabídce:\n"; } },
    visit: { t: "Navrhnout termíny prohlídky", d: "Dva termíny a místo.", s: "Termíny prohlídky", b: function () { return "Prohlídka se mi hodí v těchto termínech:\n1. termín: \n2. termín: \nMísto prohlídky: "; } },
    visitchg: { t: "Změnit termín prohlídky", d: "Navrhněte dva jiné termíny.", s: "Změna termínu prohlídky", b: function () { return "Prosím o změnu termínu prohlídky. Hodí se mi:\n1. termín: \n2. termín: \nMísto prohlídky: "; } },
    contract: { t: "Zeptat se na smlouvy", d: "Vysvětlíme je ještě před podpisem.", s: "Dotaz ke smlouvám", b: function () { return "Mám dotaz ke smlouvám:\n"; } },
    fixdoc: { t: "Opravit údaj ve smlouvách", d: "Napište, co nesedí.", s: "Oprava údaje ve smlouvách", b: function () { return "Ve smlouvách prosím opravte:\n"; } },
    ins: { t: "Poslat údaje o pojištění", d: "Pojišťovna a číslo smlouvy.", s: "Údaje o pojištění", b: function () { return "Pojišťovna: \nČíslo stávající pojistné smlouvy: "; } },
    buyback: { t: "Požádat o zpětný odkup", d: "Za předem známou cenu.", s: "Zpětný odkup", b: function (L) { return "Mám zájem koupit " + L.nom + " zpět. Prosím o další postup."; } },
    pay: { t: "Zeptat se na termín platby", d: "Čekáte-li potíže s platbou, ozvěte se včas.", s: "Termín platby", b: function () { return "Mám dotaz k termínu platby:\n"; } },
    copy: { t: "Požádat o kopii dokumentace", d: "Pošlete žádost e-mailem.", s: "Kopie smluvní dokumentace", b: function () { return "Prosím o zaslání kopie smluvní dokumentace."; } },
    person: { t: "Souhlas pro další osobu", d: "Zaměstnanci souhlas nepotřebují.", only: "agro", s: "Souhlas pro další osobu", b: function () { return "Prosím o souhlas, aby se strojem pracovala další osoba.\nJméno a příjmení: "; } },
    withdraw: { t: "Nepokračovat v žádosti", d: "Žádost je nezávazná.", s: "Ukončení žádosti", b: function () { return "V žádosti už nechci pokračovat."; } },
    missing: { t: "Nevidím tu svou žádost", d: "Napište e-mail nebo telefon ze žádosti.", s: "Nevidím svou žádost v klientské zóně", b: function () { return "Žádost jsem podal(a) s těmito údaji:\nE-mail: \nTelefon: "; } },
    ask: { t: "Zeptat se na výkup", d: "Jak to funguje a co potřebujete.", s: "Dotaz k výkupu", b: function () { return ""; } }
  };
  function sign(c) {
    var s = me(), p = s.profile;
    return (c && c.id ? "\n\nPřípad: " + c.id + (c.car ? " (" + c.car + ")" : "") : "\n") + "\n— " + [p.name, p.company, p.ico ? "IČO " + p.ico : "", s.user.email].filter(Boolean).join(" · ");
  }
  function mailHref(subject, body) { return "mailto:" + MAIL + "?subject=" + encodeURIComponent(subject) + (body ? "&body=" + encodeURIComponent(body.replace(/\r?\n/g, "\r\n")) : ""); }
  var subj = function (s, c) { return (c && c.id ? c.id + " · " : "") + s; };
  function reqHref(key, c) { var r = REQ[key]; return mailHref(subj(r.s, c), r.b(lineOf(c)) + sign(c)); }
  function reqBtn(key, c, cls, text) { return '<a class="btn pz-btn ' + cls + '" data-mail href="' + esc(reqHref(key, c)) + '">' + I.mail + "<span>" + esc(text || REQ[key].t) + "</span></a>"; }

  // ---------- stav ----------
  var cases = [], loaded = false, loadedAt = 0, loading = false, supportId = "";
  var me = function () { return B.session() || window.AKsession; };
  var isClosed = function (c) { return !!c.closed; };
  var stamp = function (c) { var t = Date.parse(c._created || c.created || ""); return isNaN(t) ? 0 : t; };
  // nejdřív otevřené žádosti od nejnovější, pak podepsané, nakonec uzavřené
  var rank = function (c) { return isClosed(c) ? 2 : stepIx(c) === DONE ? 1 : 0; };
  var sorted = function (l) { return l.slice().sort(function (a, b) { return rank(a) - rank(b) || stamp(b) - stamp(a); }); };

  // ---------- stavební díly ----------
  function hello(s) {
    var p = s.profile, bits = [p.company && p.company.indexOf(p.name) === 0 ? "" : p.name, p.company, p.ico ? "IČO" + NB + p.ico : ""].filter(Boolean);
    return '<header class="pz-hello"><h2>Dobrý den</h2><p>' + esc(bits.length ? bits.join(" · ") : s.user.email) + "</p></header>";
  }
  function steps(i) {
    return '<div class="pz-prog"><ol class="pz-steps" id="pzSteps" aria-label="Průběh výkupu, krok ' + (i + 1) + ' ze 7">' + STEPS.map(function (x, k) {
      var st = k < i || (k === i && i === DONE) ? "is-done" : k === i ? "is-now" : "";
      return '<li class="' + st + '"' + (k === i ? ' aria-current="step"' : "") + '><span class="pz-n">' + (st === "is-done" ? I.ok : k + 1) + '</span><span class="pz-l">' + x.s + '<span class="sr-only">' + (st === "is-done" ? " — hotovo" : st ? " — právě teď" : "") + "</span></span></li>";
    }).join("") + '</ol><button type="button" class="pz-all" aria-expanded="false" aria-controls="pzSteps"><span>Všechny kroky</span>' + I.go + "</button></div>";
  }
  function mini(i) { return '<span class="pz-mini" aria-hidden="true">' + STEPS.map(function (x, k) { return '<i class="' + (k < i || i === DONE ? "on" : k === i ? "cur" : "") + '"></i>'; }).join("") + "</span>"; }
  function numRows(c, paid) {
    return "<div><dt>" + (paid ? "Výkupní cena (vyplaceno)" : "Výkupní cena") + "</dt><dd>" + czk(c.vykup) + "</dd></div>" +
      (c.fee ? "<div><dt>Měsíční rezervační poplatek</dt><dd>" + czk(c.fee) + "</dd></div>" : "") +
      "<div><dt>Cena zpětného odkupu</dt><dd>" + czk(c.buyback || c.vykup) + "</dd></div>";
  }
  function nums(c) {
    var L = lineOf(c), i = stepIx(c);
    if (!c.vykup && i >= 4) return '<p class="pz-p">Výkupní cenu, měsíční rezervační poplatek a cenu zpětného odkupu najdete ve smluvní dokumentaci.</p>';
    if (!c.vykup) return '<p class="pz-p">Čísla zatím nejsou připravená. Uvidíte tu výkupní cenu, měsíční rezervační poplatek a cenu zpětného odkupu.</p>';
    if (isClosed(c)) return '<dl class="pz-nums">' + numRows(c) + '</dl><p class="pz-fine">' + tx("Původní nabídka před uzavřením případu.") + "</p>";
    var note = i < 4 ? orient(L) : i < DONE ? "Závazná jsou čísla uvedená ve smlouvách." : "Rozhodující jsou čísla ve vaší smlouvě.";
    var fee = i < DONE ? (L === LINES.agro ? " U strojů zapisovaných do registru platíte také jednorázový poplatek za přepis." : " Platíte také jednorázový poplatek za přepis " + L.gen + ".") : "";
    return '<dl class="pz-nums">' + numRows(c) + '</dl><p class="pz-fine">' + tx(note + fee) + "</p>";
  }
  function tasks(c) {
    var st = STEPS[stepIx(c)], L = lineOf(c);
    return '<ul class="pz-tasks">' + st.list(L, c).map(function (x) {
      return '<li><div><strong>' + tx(x[0]) + "</strong><span>" + tx(x[1]) + "</span>" + (x[2] ? ' <button type="button" class="pz-link" data-goto="' + x[2] + '">' + x[3] + "</button>" : "") + "</div></li>";
    }).join("") + "</ul>" + (st.tip ? '<p class="pz-note">' + tx(st.tip(L)) + "</p>" : "");
  }
  // po podpisu: co platí a jak požádat; dokumenty ani termíny plateb tu nenačítáme, tak to řekneme
  function after(c) {
    var L = lineOf(c), row = function (t, d, k) { return '<li><div><strong>' + tx(t) + "</strong><span>" + tx(d) + "</span></div>" + reqBtn(k, c, "btn-ghost", { buyback: "Požádat e-mailem", pay: "Napsat e-mail", copy: "Požádat o kopii" }[k]) + "</li>"; };
    return '<ul class="pz-after-l">' +
      row("Zpětný odkup", (c.vykup ? "Kdykoliv za předem známou cenu " + czk(c.buyback || c.vykup) + "." : "Kdykoliv za předem známou cenu ze smlouvy.") + " Je dobrovolný. " + LAPSE, "buyback") +
      row("Termíny plateb", "Máte je jasně uvedené ve smlouvě, tady je nezobrazujeme. Pokud očekáváte potíže s platbou, ozvěte se nám včas.", "pay") +
      row("Smluvní dokumentace", "V klientské zóně dokumenty nezobrazujeme. O kopii nám napište.", "copy") +
      "</ul><p class=\"pz-note\">" + tx("Vlastníkem je Habitanti mining s.r.o., vy jste provozovatel. Pojištění a provoz " + L.gen + " hradíte vy.") + "</p>";
  }
  var actionCard = function (c, h) {
    var i = stepIx(c), st = STEPS[i];
    return '<section class="pz-card' + (i === DONE ? " pz-full" : "") + '"><' + h + ">" + tx(st.head) + "</" + h + ">" + (i === DONE ? after(c) : tasks(c) + '<div class="pz-actions">' + reqBtn(st.req, c, "btn-primary") + '</div><p class="pz-fine">Otevře se váš e-mail s číslem případu a připraveným textem.</p>') + "</section>";
  };
  var numCard = function (c, h) { return '<section class="pz-card' + (stepIx(c) === DONE ? " pz-full pz-wide" : "") + '"><' + h + ">" + (isClosed(c) ? "Původní nabídka" : stepIx(c) < 4 && c.vykup ? "Orientační čísla" : "Vaše tři čísla") + "</" + h + ">" + nums(c) + "</section>"; };
  // po podpisu jsou čísla nahoře v jednom řádku, před podpisem má přednost seznam „co připravit“
  function cards(c, h) { return isClosed(c) && !c.vykup ? "" : '<div class="pz-cols">' + (isClosed(c) ? numCard(c, h) : stepIx(c) === DONE ? numCard(c, h) + actionCard(c, h) : actionCard(c, h) + numCard(c, h)) + "</div>"; }
  function hero(c) {
    var i = stepIx(c), st = STEPS[i], L = lineOf(c), filed = day(c._created || c.created), since = day(c._stageAt), closed = isClosed(c);
    return '<article class="pz-hero" data-line="' + lineKey(c) + '" aria-labelledby="pzT">' +
      '<div class="pz-hero-m"><p class="pz-kicker"><span class="pz-step">' + (closed ? "Uzavřeno" : "Krok " + (i + 1) + " ze 7") + "</span><span>" + L.brand + "</span></p>" +
        '<h3 id="pzT">' + (closed ? "Případ je uzavřený" : tx(st.t)) + "</h3>" +
        (closed ? '<p class="pz-next">Pokud k němu máte dotaz, napište nám.</p>' : '<p class="pz-next"><span>' + (i === DONE ? "Co platí teď" : "Co bude dál") + "</span>" + tx(st.next(L, c)) + "</p>") +
        '<div class="pz-hero-a"><a class="btn pz-btn pz-call" href="' + TEL + '">' + I.call + '<span>Zavolat <span class="pz-tel">' + PHONE.replace(/ /g, NB) + '</span></span></a><a class="btn pz-btn pz-mail" data-mail href="' + esc(mailHref(subj("Dotaz", c), "\n" + sign(c))) + '">' + I.mail + "<span>Napsat e-mail</span></a></div></div>" +
      '<dl class="pz-facts"><div><dt>' + L.Nom + "</dt><dd>" + esc(c.car || "Neuvedeno") + "</dd></div>" + (c.id ? "<div><dt>Číslo případu</dt><dd>" + esc(c.id) + "</dd></div>" : "") +
        (filed ? "<div><dt>Žádost podaná</dt><dd>" + filed + "</dd></div>" : "") + (since && !closed ? "<div><dt>V tomto kroku od</dt><dd>" + since + "</dd></div>" : "") + "</dl>" +
      (closed ? "" : steps(i)) + "</article>";
  }
  function moreCase(c) {
    var i = stepIx(c), closed = isClosed(c), filed = day(c._created || c.created);
    return '<details class="pz-fold pz-more" data-line="' + lineKey(c) + '"><summary><span class="pz-fold-t">' + esc(c.car || "Vaše žádost") + '</span><span class="pz-fold-s">' + [esc(c.id || ""), closed ? "uzavřeno" : "krok " + (i + 1) + " ze 7", closed ? "" : STEPS[i].t].filter(Boolean).join(" · ") + "</span>" + (closed ? "" : mini(i)) + "</summary>" +
      '<div class="pz-more-b">' + (closed ? "" : '<p class="pz-p"><strong>' + (i === DONE ? "Co platí teď" : "Co bude dál") + ":</strong> " + tx(STEPS[i].next(lineOf(c), c)) + "</p>") + (filed ? '<p class="pz-fine">Žádost podaná ' + filed + "</p>" : "") +
      cards(c, "h4") + "</div></details>";
  }

  // ---------- přehled: skutečný klient ----------
  var links = function (any) { return '<nav class="pz-links" aria-label="Další možnosti">' + (any ? '<a href="zadost.html">Podat novou žádost' + I.go + "</a>" : "") + '<a href="index.html#jak-to-funguje">Jak výkup funguje' + I.go + '</a><button type="button" data-goto="podpora">Podpora a kontakt' + I.go + "</button></nav>"; };
  var demoNote = function () { return B.live ? "" : '<p class="pz-note"><strong>Ukázkový režim.</strong> Účet i žádosti jsou uložené jen v&nbsp;tomto prohlížeči.</p>'; };
  function skeleton() {
    return '<div class="pz-skel" aria-hidden="true"><div class="pz-sk pz-sk-hero"></div><div class="pz-cols"><div class="pz-sk pz-sk-card"></div><div class="pz-sk pz-sk-card"></div></div></div><p class="sr-only" role="status">Načítáme vaše žádosti…</p>';
  }
  function empty(s) {
    return '<section class="pz-empty"><h3>Zatím tu nemáte žádnou žádost</h3><p>' + tx("Spočítejte si orientační nabídku a pošlete nezávaznou žádost. Její průběh pak uvidíte tady, krok za krokem.") + '</p><div class="pz-actions"><a class="btn btn-primary pz-btn" href="zadost.html">Podat žádost</a><a class="btn btn-ghost pz-btn" href="index.html#kalkulacka">Spočítat nabídku</a></div></section>' +
      '<section class="pz-card"><h3>Žádost jste už poslali?</h3><p class="pz-p">Zobrazujeme žádosti podané s e-mailem <strong class="pz-wrap">' + esc(s.user.email) + "</strong>. Pokud jste v žádosti uvedli jiný e-mail, napište nám.</p>" + '<div class="pz-actions">' + reqBtn("missing", null, "btn-ghost", "Napsat e-mail") + '<a class="btn btn-ghost pz-btn" href="' + TEL + '">' + I.call + "<span>Zavolat " + PHONE.replace(/ /g, NB) + "</span></a></div></section>";
  }
  function paint() {
    var s = me(), l = sorted(cases), c = l[0], rest = l.slice(1);
    home.innerHTML = hello(s) + (c ? hero(c) + cards(c, "h3") +
      (rest.length ? '<section class="pz-rest"><h3>Další případy <span>' + rest.length + "</span></h3>" + rest.map(moreCase).join("") + "</section>" : "") : empty(s)) + links(!!c) + demoNote();
    support();
  }
  function load(quiet) {
    if (loading) return;
    loading = true;
    if (!quiet) { home.setAttribute("aria-busy", "true"); home.innerHTML = hello(me()) + skeleton(); }
    B.listCases().then(function (rows) {
      loading = false; home.removeAttribute("aria-busy");
      var same = loaded && JSON.stringify(rows) === JSON.stringify(cases);
      cases = rows || []; loaded = true; loadedAt = Date.now();
      if (!(quiet && same)) paint();
    }, function (e) {
      loading = false; home.removeAttribute("aria-busy");
      if (quiet) return;                                   // tichá obnova: necháme poslední známý stav
      home.innerHTML = hello(me()) + '<section class="pz-empty" role="alert"><h3>Žádosti se nepodařilo načíst</h3><p>' + esc(e && e.message ? e.message : "Zkontrolujte připojení a zkuste to znovu.") + '</p><div class="pz-actions"><button type="button" class="btn btn-primary pz-btn" id="pzRetry">Zkusit znovu</button><a class="btn btn-ghost pz-btn" href="' + TEL + '">' + I.call + "<span>Zavolat " + PHONE.replace(/ /g, NB) + "</span></a></div></section>";
      support();
    });
  }
  function renderStaff(s) {
    home.innerHTML = hello(s) + '<section class="pz-empty"><h3>Jste přihlášeni jako správce</h3><p>Případy klientů najdete v administraci. Tady si upravíte svůj profil a heslo.</p><div class="pz-actions"><a class="btn btn-primary pz-btn" href="admin.html">Otevřít administraci</a><button type="button" class="btn btn-ghost pz-btn" data-goto="profil">Můj profil</button></div></section>';
  }
  // návrat na kartu po delší době: potichu ověřit, jestli se krok nezměnil
  document.addEventListener("visibilitychange", function () {
    var s = me();
    if (!document.hidden && loaded && s && !s.sample && s.role !== "staff" && Date.now() - loadedAt > 5 * 60 * 1000) load(true);
  });

  // ---------- přehled: ukázkový klient ----------
  function sampleCase() { var c = AK.activeCase || {}, v = AK.vehicle || {}; return { id: c.id, line: "auto", _stage: "done", car: [v.brand, v.model].filter(Boolean).join(" "), vykup: c.vykup, fee: c.fee, buyback: c.buyback }; }
  function renderSample(s) {
    var a = AK.activeCase || {}, v = AK.vehicle || {}, c = sampleCase(), row = function (k, x) { return "<div><dt>" + k + "</dt><dd>" + esc(x) + "</dd></div>"; };
    cases = [c]; loaded = true;
    home.innerHTML = hello(s) + '<article class="pz-hero" data-line="auto" aria-labelledby="pzT"><div class="pz-hero-m"><p class="pz-kicker"><span class="pz-step">Aktivní</span><span>CashAuto</span></p>' +
      '<h3 id="pzT" class="pz-pay"><span>Další rezervační poplatek</span>' + czk(a.fee) + '</h3><p class="pz-next">Splatný ' + esc(a.nextPaymentDate) + ". Vůz dál užíváte pro podnikání podle smlouvy o" + NB + "výpůjčce.</p>" +
      '<div class="pz-hero-a"><button type="button" class="btn pz-btn pz-call" data-goto="platby">Platby a termíny</button>' + reqBtn("buyback", c, "pz-mail", "Zpětný odkup") + "</div></div>" +
      '<dl class="pz-facts">' + row("Vůz", c.car) + row("SPZ", v.spz) + row("Číslo případu", c.id) + row("Vyplaceno", a.payoutDate) + "</dl></article>";
    var n = $("sampleNums"); if (n) n.innerHTML = '<h3 id="sampleNumsT">Vaše tři čísla</h3><dl class="pz-nums">' + numRows(c, true) + '</dl><p class="pz-fine">Vlastníkem vozu je Habitanti mining s.r.o., vy jste provozovatel.</p>';
    var log = $("overviewTracker"); if (log) log.innerHTML = (AK.processSteps || []).map(function (x) { return '<li class="is-' + x.state + '"><strong>' + esc(x.title) + "</strong><span>" + esc(x.meta) + "</span></li>"; }).join("");
    var f = $("vehicleFacts"); if (f) f.innerHTML = row("Rok", v.year) + row("Nájezd", Number(v.mileage).toLocaleString("cs-CZ") + " km") + row("Palivo", v.fuel) + row("Převodovka", v.transmission) + row("Počet majitelů", v.owners) + row("SPZ", v.spz) + row("VIN", v.vin);
    var st = $("vehicleState"), role = String(v.role || "").split(" · ");
    if (st) st.innerHTML = '<div><dt>Stav vozu</dt><dd>' + v.conditionScore + ' ze 100<span class="pz-meter" aria-hidden="true"><i class="pz-m' + Math.round(v.conditionScore / 10) + '"></i></span></dd></div>' + row("STK", v.stk) + row("Povinné ručení", "platné") + role.map(function (r) { var p = r.split(": "); return row(p[0], p.slice(1).join(": ")); }).join("") + row("Fotodokumentace", v.photos + " fotek");
    var ps = $("payStrip"); if (ps) ps.innerHTML = '<div><span>Nejbližší platba · ' + esc(a.nextPaymentDate) + "</span><strong>" + czk(a.fee) + '</strong></div><div class="pz-actions">' + reqBtn("buyback", c, "btn-primary", "Zpětný odkup za " + czk(a.buyback)) + reqBtn("pay", c, "btn-ghost", "Dotaz k termínu") + "</div>";
    var pb = $("paymentsBody"); if (pb) pb.innerHTML = (AK.payments || []).map(function (p) {
      return "<li><div><strong>" + tx(p.label) + "</strong><span>" + esc(p.date) + '</span></div><b>' + czk(p.amount) + '</b><span class="pz-state' + (p.state === "Uhrazeno" ? "" : p.state === "Splatné" ? " is-due" : " is-any") + '">' + esc(p.state) + "</span></li>"; }).join("");
    var dg = $("docsGrid"); if (dg) dg.innerHTML = (AK.documents || []).map(function (d) {
      return "<li>" + I.doc + "<div><strong>" + esc(d.name) + "</strong><span>" + esc(d.meta) + (d.signed ? " · podepsáno" : " · k nahlédnutí") + '</span></div><button type="button" class="btn btn-ghost pz-btn" data-toast="Ukázka: soubor tu není ke stažení." aria-label="Stáhnout: ' + esc(d.name) + '">Stáhnout</button></li>'; }).join("");
    support();
  }

  // ---------- podpora ----------
  function supportCase() { return cases.filter(function (c) { return c.id === supportId; })[0] || sorted(cases)[0] || null; }
  function support() {
    var c = supportCase(), row = $("askCaseRow"), sel = $("askCase"), l = sorted(cases);
    supportId = c ? c.id : "";
    row.hidden = l.length < 2;
    sel.innerHTML = l.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x === c ? " selected" : "") + ">" + esc([x.id, x.car].filter(Boolean).join(" · ")) + "</option>"; }).join("");
    $("askWith").textContent = c && c.id ? " a číslem případu " + c.id : "";
    $("askHelp").innerHTML = "Neotevřel se e-mail? Napište na <strong>" + MAIL + "</strong>" + (c && c.id ? " a" + NB + "uveďte číslo případu <strong class=\"pz-nb\">" + esc(c.id) + "</strong>" : "") + ".";
    var st = c && STEPS[stepIx(c)], keys = c ? (isClosed(c) ? (stepIx(c) >= 4 ? ["ask", "copy"] : ["ask"]) : [st.req].concat(st.more)) : ["missing", "ask"];
    keys = keys.filter(function (k) { return !REQ[k].only || REQ[k].only === lineKey(c); });
    $("reqList").innerHTML = keys.map(function (k) { return '<li><a data-mail href="' + esc(reqHref(k, c)) + '"><span><strong>' + tx(REQ[k].t) + "</strong><span>" + tx(REQ[k].d) + "</span></span>" + I.go + "</a></li>"; }).join("");
    $("reqNote").textContent = B.live ? "Každý požadavek otevře váš e-mail s připraveným textem." : "V ostrém provozu každý požadavek otevře váš e-mail s připraveným textem.";
  }
  function askText() { return String($("chatMsg").value || "").trim(); }
  function askCheck() {
    var bad = !askText(); $("askErr").textContent = bad ? "Napište nejdřív zprávu." : ""; $("chatMsg").setAttribute("aria-invalid", bad ? "true" : "false");
    if (bad) $("chatMsg").focus();
    return !bad;
  }
  function askSay(t, kind) { var m = $("askMsg"); m.textContent = t; m.className = "pf-msg " + (kind || ""); }
  function copy(text) { return navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject(new Error("clipboard")); }
  $("askCase").addEventListener("change", function () { supportId = this.value; support(); });
  $("chatMsg").addEventListener("input", function () { if (askText()) { $("askErr").textContent = ""; this.removeAttribute("aria-invalid"); } askSay(""); });
  $("askForm").addEventListener("submit", function (e) {
    e.preventDefault();
    if (!askCheck()) return;
    var c = supportCase(), full = askText() + sign(c), href = mailHref(subj("Dotaz", c), full);
    var open = function (h) { var a = document.createElement("a"); a.href = h; a.setAttribute("data-mail", ""); a.hidden = true; document.body.appendChild(a); a.click(); a.remove(); };
    if (href.length < 1900 || !B.live) { open(href); if (B.live) askSay("Zpráva čeká ve vašem e-mailu. Odešlete ji tam."); return; }
    // delší odkaz by poštovní program ve Windows neotevřel: text předáme schránkou
    copy(full).then(function () { open(mailHref(subj("Dotaz", c), "")); askSay("Zpráva je delší, proto jsme ji zkopírovali. Vložte ji do otevřeného e-mailu."); },
      function () { askSay("Zpráva je na automatické předvyplnění moc dlouhá. Zkraťte ji, nebo ji pošlete přímo na " + MAIL + ".", "err"); });
  });
  $("askCopy").addEventListener("click", function () {
    if (!askCheck()) return;
    copy(askText() + sign(supportCase())).then(function () { askSay("Zkopírováno. Vložte zprávu do e-mailu na " + MAIL + ".", "ok"); }, function () { askSay("Prohlížeč kopírování nepovolil. Označte text a zkopírujte ho ručně.", "err"); });
  });

  // ---------- společné ovládání ----------
  var mailAt = 0;
  document.addEventListener("click", function (e) {
    var m = e.target.closest("[data-mail]");
    if (m && !B.live) { e.preventDefault(); toast("Ukázka: tady by se otevřel váš e-mail s číslem případu."); return; }
    if (e.target.closest('a[href^="mailto:"],a[href^="tel:"]')) mailAt = Date.now();
    var t = e.target.closest("[data-toast]"); if (t) return toast(t.getAttribute("data-toast"));
    var g = e.target.closest("#overview [data-goto]"); if (g) return goto(g.dataset.goto);
    var all = e.target.closest(".pz-all");
    if (all) { var on = all.getAttribute("aria-expanded") !== "true"; all.setAttribute("aria-expanded", on ? "true" : "false"); all.parentNode.classList.toggle("is-open", on); all.firstChild.textContent = on ? "Skrýt kroky" : "Všechny kroky"; return; }
    if (e.target.closest("#pzRetry")) load();
  });

  // ---------- profil ----------
  var pf = $("profileForm"), KEYS = ["name", "company", "ico", "phone"], base = {};
  var val = function (k) { return String(pf.elements[k].value || "").trim(); };
  var norm = function (k, v) { return k === "ico" ? String(v || "").replace(/\s/g, "") : String(v || "").trim(); };
  var isDirty = function () { return KEYS.some(function (k) { return norm(k, pf.elements[k].value) !== norm(k, base[k]); }); };
  function problem(k) {
    var v = norm(k, val(k));
    if (k === "name") return v.length < 3 ? "Vyplňte jméno a příjmení." : "";
    if (k === "ico") return v && !/^\d{8}$/.test(v) ? "IČO má mít 8 číslic." : "";
    if (k === "phone") return v && v.replace(/\D/g, "").length < 9 ? "Telefon má mít aspoň 9 číslic." : "";
    return "";
  }
  function showErr(k, t) { var e = $("pf_" + k + "_e"); if (!e) return; e.textContent = t; if (t) pf.elements[k].setAttribute("aria-invalid", "true"); else pf.elements[k].removeAttribute("aria-invalid"); }
  function pfState() {
    // telefon tu nevyžadujeme: profil se k podané žádosti nepřenáší, číslo máme z ní
    var need = [["name", "jméno"], ["ico", "IČO"]].filter(function (x) { return !norm(x[0], base[x[0]]); }), d = isDirty();
    $("pfDone").textContent = d ? "Neuložené změny" : need.length ? "Vyplněno " + (2 - need.length) + " ze 2" : "Vyplněno";
    $("pfDone").classList.toggle("is-warn", d || !!need.length);
    var m = $("pfMissing"); m.hidden = !need.length;
    m.innerHTML = need.length ? "Doplňte prosím " + need.map(function (x) { return '<button type="button" class="pz-link" data-field="' + x[0] + '">' + x[1] + "</button>"; }).join(need.length === 2 ? " a" + NB : ", ") + "." : "";
    $("pfReset").hidden = !d;
  }
  function fillProfile(s, force) {
    if (!force && isDirty()) return;                       // obnova přihlášení nesmí přepsat rozepsané údaje
    base = { name: s.profile.name || "", company: s.profile.company || "", ico: s.profile.ico || "", phone: s.profile.phone || "" };
    KEYS.forEach(function (k) { pf.elements[k].value = base[k]; showErr(k, ""); });
    pf.elements.email.value = s.user.email; $("pf_user").value = s.user.email;
    $("profileMode").innerHTML = "Přihlášeni jako <strong class=\"pz-wrap\">" + esc(s.user.email) + "</strong>." + (B.live ? "" : s.sample ? " Jde o ukázkový účet bez hesla." : " Ukázkový účet je uložený jen v tomto prohlížeči.");
    $("passForm").hidden = !!s.sample;
    pfState();
  }
  function busy(f, on) { var b = f.querySelector(".pf-save"); b.disabled = on; b.classList.toggle("is-busy", on); }
  function say(id, t, kind) { var m = $(id); m.textContent = t; m.className = "pf-msg " + (kind || ""); }
  pf.addEventListener("input", function (e) { var k = e.target.name; if (k && e.target.getAttribute("aria-invalid") === "true") showErr(k, problem(k)); say("profileMsg", ""); pfState(); });
  pf.addEventListener("focusout", function (e) { var k = e.target.name; if (KEYS.indexOf(k) >= 0 && norm(k, val(k)) !== norm(k, base[k])) showErr(k, problem(k)); });
  pf.addEventListener("click", function (e) { var b = e.target.closest("[data-field]"); if (b) pf.elements[b.dataset.field].focus(); });
  $("pfReset").addEventListener("click", function () { fillProfile(me(), true); say("profileMsg", "Změny jsou zahozené."); pf.elements.name.focus(); });
  pf.addEventListener("submit", function (e) {
    e.preventDefault();
    var bad = KEYS.filter(function (k) { var p = problem(k); showErr(k, p); return p; });
    if (bad.length) { say("profileMsg", "Zkontrolujte označená pole.", "err"); return pf.elements[bad[0]].focus(); }
    if (!isDirty()) return say("profileMsg", "Profil je uložený, nic se nezměnilo.", "ok");
    busy(pf, true); say("profileMsg", "");
    B.updateProfile({ name: val("name"), company: val("company"), ico: norm("ico", val("ico")), phone: val("phone") })
      .then(function () { fillProfile(me(), true); say("profileMsg", "Profil je uložený.", "ok"); refreshHome(); }, function (er) { say("profileMsg", (er && er.message) || "Uložení se nepovedlo. Zkuste to znovu.", "err"); })
      .then(function () { busy(pf, false); });
  });
  // pozdrav, údaje v e-mailech i rada k telefonu vycházejí z profilu
  function refreshHome() { var s = me(); if (!s || !loaded || s.role === "staff" && !s.sample) return; if (s.sample) renderSample(s); else paint(); }

  // ---------- heslo ----------
  var pw = $("pf_newpass"), RULES = { len: function (v) { return v.length >= 10; }, abc: function (v) { return /[A-Za-zÀ-ž]/.test(v); }, num: function (v) { return /\d/.test(v); } };
  [].forEach.call($("pf_rules").children, function (li) { var x = document.createElement("span"); x.className = "sr-only"; li.appendChild(x); });
  function rules() { [].forEach.call($("pf_rules").children, function (li) { var ok = RULES[li.dataset.r](pw.value); li.classList.toggle("ok", ok); li.lastChild.textContent = ok ? " — splněno" : " — chybí"; }); }
  function eye(show) { pw.type = show ? "text" : "password"; var b = $("pfEye"); b.textContent = show ? "Skrýt" : "Zobrazit"; b.setAttribute("aria-pressed", show ? "true" : "false"); b.setAttribute("aria-label", show ? "Skrýt heslo" : "Zobrazit heslo"); }
  pw.addEventListener("input", function () { rules(); say("passMsg", ""); pw.removeAttribute("aria-invalid"); });
  $("pfEye").addEventListener("click", function () { eye(pw.type === "password"); pw.focus(); });
  $("passForm").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = this, p = B.checkPassword(pw.value);
    if (p) { say("passMsg", p, "err"); pw.setAttribute("aria-invalid", "true"); return pw.focus(); }
    busy(f, true); say("passMsg", "");
    B.changePassword(pw.value).then(function () { f.reset(); eye(false); rules(); $("pf_user").value = me().user.email; say("passMsg", "Heslo je změněné. Příště se přihlaste novým.", "ok"); }, function (er) { say("passMsg", (er && er.message) || "Heslo se nepodařilo změnit. Zkuste to znovu.", "err"); })
      .then(function () { busy(f, false); });
  });

  // ---------- odhlášení a neuložené změny ----------
  var sure = false;
  $("profileLogout").addEventListener("click", function () {
    if (isDirty() && !sure) { sure = true; this.textContent = "Odhlásit bez uložení"; say("profileMsg", "Máte neuložené změny. Uložte je, nebo se odhlaste bez uložení.", "err"); return; }
    this.disabled = true;
    B.signOut().then(function () { location.href = "prihlaseni.html"; });
  });
  pf.addEventListener("input", function () { sure = false; $("profileLogout").textContent = "Odhlásit se"; });
  window.addEventListener("beforeunload", function (e) { if (B.session() && isDirty() && Date.now() - mailAt > 1500) { e.preventDefault(); e.returnValue = ""; } });

  // ---------- start ----------
  var started = false;
  function start(s) {
    if (started) return;
    started = true;
    var sample = !!s.sample && !B.live, own = s.role !== "staff" || sample;
    // sekce s ukázkovým případem patří jen ukázkovému klientovi (v ostrém režimu na stránce vůbec nejsou)
    ["vozidlo", "platby", "dokumenty"].forEach(function (t) { var l = document.querySelector('.side-link[data-target="' + t + '"]'); if (l) l.hidden = !sample; });
    // odkaz s #platby apod. vybere panel až při DOMContentLoaded (app.js), proto kontrola i po něm
    var leave = function () { if (!sample && document.querySelector("#vozidlo.active, #platby.active, #dokumenty.active")) goto("overview"); };
    leave(); if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", leave);
    fillProfile(s, true); rules(); support();
    if (sample) renderSample(s); else if (own) load(); else renderStaff(s);
  }
  document.addEventListener("ak:auth", function (e) { start(e.detail); });
  B.onAuth(function (s) { if (s) fillProfile(s); });
  if (window.AKsession) start(window.AKsession);
})();
