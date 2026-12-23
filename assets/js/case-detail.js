/* =========================================================================
   CashAuto — obsah detailu případu (admin.html)
   Nahoře stále na očích: kontakt, kdo případ řeší, další krok s termínem a fáze.
   Záložky: Přehled · Údaje · Kontrola · Smlouvy · E-maily · Historie.
   - Smlouvy: podklady s údaji případu (strany, předmět, částky); náhled, tisk / PDF, stažení pro Word, stavy.
     Znění smluv v administraci není — dodává je advokát a klient je dostává mimo web.
   - E-maily ze šablon: odeslání z administrace (admin-mail.js), otevření v poštovním programu, kopírování.
     Nic neodchází samo; při přesunu do fáze se e-mail jen připraví do fronty.
   - Rozepsaná poznámka a e-mail přežijí zavření detailu i odhlášení (sessionStorage této záložky).
   Vyžaduje case-store.js, kanban.js, admin-control.js a admin-line.js.
   ========================================================================= */
(function () {
  "use strict";
  var K = window.AKkanban, S = window.AKstore, C = window.AKcontrol, AK = window.AK || {}, LN = window.AKline;
  if (!K || !S || !LN) return;
  var esc = K.esc, czk = K.czk, STAGES = K.STAGES, sheet = K.sheet;
  var OP = AK.operator || { brand: "CashAuto", name: "", ico: "", dic: "", seat: "", reg: "", email: "", phone: "", web: "cashauto.cz" };
  var CFG_KEY = "ak_case_cfg_v1";
  var NB = "\u00A0";

  // ---------- nastavení společné pro všechny případy (automatizace, upravené šablony) ----------
  var cfg = { auto: { call: true, scoring: true, technik: true, approval: true, insurance: true, done: true }, autoDocs: true, tpl: {} };
  try { var c0 = JSON.parse(localStorage.getItem(CFG_KEY) || "null"); if (c0 && c0.auto) cfg = { auto: Object.assign(cfg.auto, c0.auto), autoDocs: c0.autoDocs !== false, tpl: c0.tpl || {} }; } catch (e) { /* výchozí */ }
  function saveCfg() { try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) { /* jen do zavření stránky */ } }

  // ---------- pomocné ----------
  var today = function () { return S.dateText(new Date()); }, stamp = function () { return S.stamp(); }, act = S.act;
  var lineOf = function (it) { return LN.cfg(it); };
  var market = function (it) { return it.market || Math.round(it.vykup / lineOf(it).rate / 1000) * 1000; };
  var term = function (it) { var n = Math.round(Number(it.term)); return n >= 1 && n <= 12 ? n : 3; };      // vždy číslo: hodnota ze žádosti jde do stránky i dokumentů
  var months = function (n) { return n + NB + (n === 1 ? "měsíc" : n < 5 ? "měsíce" : "měsíců"); };
  var clientName = function (it) { return String(it.name).replace(/\s*—\s*OSVČ.*$/, ""); };
  var isOsvc = function (it) { return /—\s*OSVČ/.test(it.name); };
  var num = function (n) { return Number(n).toLocaleString("cs-CZ").replace(/\s/g, NB); };
  var pct = function (x) { return String(Math.round(x * 1000) / 10).replace(".", ",") + NB + "%"; };

  // ---------- pole případu ----------
  function fields(it) {
    var L = lineOf(it);
    return {
      name: { l: "Název / jméno", sec: "Klient" }, ico: { l: "IČO", sec: "Klient", mode: "numeric" }, contact: { l: "Kontaktní osoba", sec: "Klient" },
      phone: { l: "Telefon", sec: "Klient", type: "tel" }, email: { l: "E-mail", sec: "Klient", type: "email" }, city: { l: "Sídlo / město", sec: "Klient" },
      car: { l: L.noun.n === "stroj" ? "Stroj" : "Vozidlo", sec: "Předmět výkupu" }, year: { l: "Rok výroby", sec: "Předmět výkupu", n: 1 }, km: { l: L.km, sec: "Předmět výkupu", n: 1 },
      spz: { l: L.plate, sec: "Předmět výkupu" }, vin: { l: L.vin, sec: "Předmět výkupu" },
      market: { l: "Odhad hodnoty (Kč)", sec: "Obchod", n: 1 }, vykup: { l: "Výkupní cena (Kč)", sec: "Obchod", n: 1 }, fee: { l: "Měsíční rezervační poplatek (Kč)", sec: "Obchod", n: 1 },
      term: { l: "Doba rezervace", sec: "Obchod", opts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(function (m) { return [m, months(m)]; }) },
      line: { l: "Řada", sec: "Obchod", opts: [["auto", "CashAuto"], ["agro", "AgroCash"], ["tech", "TechCash"]] },
      risk: { l: "Riziko", sec: "Obchod", opts: [["low", "nízké"], ["med", "střední"], ["high", "vysoké"]] },
      segment: { l: "Segment / typ", sec: "Obchod" }, channel: { l: "Kanál", sec: "Obchod" }
    };
  }
  function val(it, k) { return k === "market" ? market(it) : k === "term" ? term(it) : k === "line" ? LN.of(it) : (it[k] == null ? "" : it[k]); }
  function missing(it, need) { var F = fields(it); return need.filter(function (k) { return val(it, k) === "" || val(it, k) === 0 && k !== "km"; }).map(function (k) { return { k: k, l: F[k].l }; }); }

  // ---------- kontrolní seznam fáze ----------
  var CHECKS = {
    lead: ["IČO ověřeno v ARES", "Žádost je úplná (předmět výkupu, kontakt, účel)"],
    call: ["Údaje ze žádosti ověřeny telefonátem", "Klient potvrdil, že jedná jako podnikatel", "Předmět výkupu je v obchodním majetku", "Domluven další postup"],
    scoring: ["Zkontrolován navržený výpočet", "Schváleno rozmezí výkupní ceny"],
    technik: ["Domluven termín prohlídky", "Stav zkontrolován podle checklistu", "Ověřeny doklady a vlastnictví", "Doplněny identifikační údaje (VIN / výrobní číslo)"],
    approval: ["Podklady pro smluvní dokumentaci připraveny", "Identifikace a kontrola klienta provedena", "Zařazení v obchodním majetku doloženo", "Dokumentace odeslána klientovi s předstihem"],
    insurance: ["Klient doložil pojištění", "Poskytnuta součinnost při převodu pojištění"],
    done: ["Smlouvy podepsány", "Přepis v registru", "Výplata schválena dvěma osobami"]
  };

  // ---------- smluvní dokumentace: podklady s údaji případu ----------
  // Znění smluv tu záměrně není: dodává je advokát a klient je dostává mimo web. Administrace připraví
  // jen podklad (strany, předmět, částky), ze kterého se dokument vyhotoví.
  function ctx(it) {
    var L = lineOf(it), N = L.noun, m = market(it);
    return { it: it, L: L, N: N, id: it.id, klient: clientName(it), kontakt: it.contact || clientName(it), ico: it.ico || "[doplňte IČO]", sidlo: it.city || "[doplňte sídlo]",
      vuz: it.car, rok: it.year || "[rok]", km: it.km ? num(it.km) : "[doplňte]", spz: it.spz || "[doplňte]", vin: it.vin || "[doplňte]",
      hodnota: czk(m), vykup: czk(it.vykup), poplatek: czk(it.fee), odkup: czk(it.vykup), doba: months(term(it)), sazba: pct(it.fee / m), podil: pct(it.vykup / m),
      forma: isOsvc(it) ? "podnikající fyzická osoba" : "právnická osoba", datum: today() };
  }
  var sec = function (h, ps) { return "<h3>" + esc(h) + "</h3>" + ps.map(function (p) { return "<p>" + p + "</p>"; }).join(""); };
  var party = function (role, c, isOp) {
    return isOp ? "<strong>" + esc(OP.name) + "</strong>, IČO " + esc(OP.ico) + ", DIČ " + esc(OP.dic) + ", se sídlem " + esc(OP.seat) + ", " + esc(OP.reg) + " (" + role + ")"
                : "<strong>" + esc(c.klient) + "</strong>, " + c.forma + ", IČO " + esc(c.ico) + ", se sídlem / místem podnikání " + esc(c.sidlo) + " (" + role + ")";
  };
  var subject = function (c) {
    return esc(c.vuz) + ", rok výroby " + esc(c.rok) + ", " + esc(c.L.vin) + " " + esc(c.vin) + (c.L.plate ? ", " + esc(c.L.plate) + " " + esc(c.spz) : "") + ", " + esc(c.L.km.toLowerCase()) + " " + esc(c.km);
  };
  var signs = function (a, b) { return '<div class="signs"><div><span></span>' + esc(a) + '</div><div><span></span>' + esc(b) + "</div></div>"; };
  var rows = function (head, list) { return "<table><tr><th>" + head + "</th><th>Hodnota</th></tr>" + list.map(function (r) { return "<tr><td>" + r[0] + "</td><td>" + r[1] + "</td></tr>"; }).join("") + "</table>"; };
  var NOTE = "<p>Podklad obsahuje jen údaje případu. Dokument se vyhotoví ze znění, které dodává advokát.</p>";
  var basis = function (c, roleClient, roleOp, list) {
    return sec("Smluvní strany", [party(roleClient, c), party(roleOp, c, 1)]) + sec("Předmět", [subject(c) + "."]) + rows("Údaj pro dokument", list) + NOTE;
  };
  var handover = function (c, from, to) {
    return sec("Předmět", [subject(c) + "."]) + sec("Předávající / přebírající", [esc(from) + " → " + esc(to)]) +
      "<table><tr><th>Předáno</th><th>Ano / počet</th></tr><tr><td>Technický průkaz (velký)</td><td></td></tr><tr><td>Osvědčení o registraci (malý TP)</td><td></td></tr><tr><td>Klíče</td><td></td></tr><tr><td>Servisní dokumentace</td><td></td></tr></table>" +
      sec("Stav při předání", ["[popis stavu, zjištěné vady, fotodokumentace]"]) + sec("Místo a datum", ["[místo], " + c.datum]) + signs("Předávající", "Přebírající");
  };
  var DOCS = [
    { key: "kupni", name: function (c) { return "Kupní smlouva na " + c.N.a; }, need: ["ico", "city", "year", "vin", "km"], sign: 1, body: function (c) {
      return basis(c, "prodávající", "kupující", [["Výkupní (kupní) cena", "<strong>" + c.vykup + "</strong>"], ["Odhadní hodnota", c.hodnota], ["Zařazení v obchodním majetku prodávajícího", c.it.businessAsset === true || C && C.isDone(c.it, "asset") ? "potvrzeno klientem" : "[ověřte u klienta]"]]);
    } },
    { key: "protokol", name: function () { return "Předávací protokol ke kupní smlouvě"; }, need: ["vin", "km"], sign: 1, body: function (c) {
      return handover(c, c.klient + " (IČO " + c.ico + ")", OP.name);
    } },
    { key: "uzivani", name: function () { return "Smlouva o výpůjčce"; }, need: ["ico", "city", "vin"], sign: 1, body: function (c) {
      return basis(c, "vypůjčitel", "půjčitel", [["Účel užívání", "podnikatelská činnost vypůjčitele"], ["Jednorázový poplatek za přepis", "jen u vozidel a strojů zapisovaných do registru"], ["Pojištění", "sjednává vypůjčitel"]]);
    } },
    { key: "protokol2", name: function () { return "Předávací protokol k výpůjčce"; }, need: ["vin", "km"], sign: 1, body: function (c) {
      return handover(c, OP.name, c.klient + " (IČO " + c.ico + ")");
    } },
    { key: "odkup", name: function () { return "Smlouva o právu zpětné koupě"; }, need: ["ico", "city", "vin"], sign: 1, body: function (c) {
      return basis(c, "oprávněný", "vlastník", [["Cena zpětné koupě", "<strong>" + c.odkup + "</strong>"], ["Měsíční rezervační poplatek", "<strong>" + c.poplatek + "</strong> (" + c.sazba + " z odhadní hodnoty " + c.hodnota + ")"], ["Zvolená doba rezervace", c.doba]]);
    } },
    { key: "cenik", name: function () { return "Informační dokument pro klienta"; }, need: [], body: function (c) {
      return "<p>Případ " + esc(c.id) + " · " + esc(c.klient) + " · " + esc(c.vuz) + "</p>" +
        rows("Položka", [["Odhadní hodnota", c.hodnota], ["Výkupní cena (" + c.podil + " z odhadní hodnoty)", c.vykup], ["Měsíční rezervační poplatek (" + c.sazba + " z odhadní hodnoty)", c.poplatek],
          ["Rezervační poplatky za zvolenou dobu (" + c.doba + ")", czk(c.it.fee * term(c.it))], ["Jednorázový poplatek za přepis", "jen u vozidel a strojů zapisovaných do registru"], ["Cena zpětného odkupu", c.odkup]]) +
        "<p>Služba není zdarma — za rezervaci možnosti zpětného odkupu platíte měsíční poplatek. Pojištění a provoz hradí klient stejně jako dosud.</p>";
    } }
  ];
  var docByKey = function (k) { return DOCS.filter(function (d) { return d.key === k; })[0]; };
  var DSTAT = { none: "Nepřipraveno", ready: "Připraveno", sent: "Odesláno klientovi", signed: "Podepsáno" };
  function docHTML(it, key) {
    var d = docByKey(key), c = ctx(it);
    return '<article class="paper"><p class="paper-flag">Podklad s údaji případu · znění dokumentu dodává advokát</p><h2>' + esc(d.name(c)) + "</h2>" +
      '<p class="paper-meta">Případ ' + esc(it.id) + " · " + esc(lineOf(it).label) + " · " + c.datum + "</p>" + d.body(c) + "</article>";
  }
  var PAPER_CSS = "body{font:15px/1.55 Georgia,'Times New Roman',serif;color:#111;margin:0;padding:32px 40px;max-width:820px}h2{font:700 22px/1.2 Arial,sans-serif;margin:0 0 4px}h3{font:700 14px/1.3 Arial,sans-serif;margin:18px 0 4px}p{margin:0 0 8px}" +
    ".paper-flag{font:700 11px/1 Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8a5a00;border:1px solid #d9b56b;padding:6px 8px;display:inline-block;margin-bottom:14px}.paper-meta{font:13px Arial,sans-serif;color:#555;margin-bottom:14px}" +
    "table{border-collapse:collapse;width:100%;margin:10px 0 14px;font:14px Arial,sans-serif}th,td{border:1px solid #999;padding:7px 9px;text-align:left}td:last-child,th:last-child{text-align:right;white-space:nowrap}" +
    ".signs{display:flex;gap:48px;margin-top:56px;font:13px Arial,sans-serif}.signs div{flex:1}.signs span{display:block;border-top:1px solid #111;margin-bottom:6px}@page{margin:18mm}";
  function fullDoc(it, key) { return '<!doctype html><html lang="cs"><head><meta charset="utf-8"><title>' + esc(docByKey(key).name(ctx(it))) + " — " + esc(it.id) + "</title><style>" + PAPER_CSS + "</style></head><body>" + docHTML(it, key) + "</body></html>"; }
  function printDoc(it, key) {
    var f = document.createElement("iframe"); f.setAttribute("aria-hidden", "true"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(f);
    var d = f.contentWindow.document; d.open(); d.write(fullDoc(it, key)); d.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { K.toast("Tisk se nepodařilo spustit"); } setTimeout(function () { f.remove(); }, 2000); }, 200);
  }
  function downloadDoc(it, key) {
    var blob = new Blob(["\ufeff" + fullDoc(it, key)], { type: "application/msword" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = it.id + "_" + key + ".doc"; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ---------- šablony e-mailů ----------
  var SIGN = "\n\nS pozdravem\n{{znacka}} — {{rada}}\n{{provozovatel}} · {{web}}";
  var TPL = [
    { key: "prijeti", stage: "lead", name: "Potvrzení přijetí žádosti", subject: "Vaši žádost {{id}} jsme přijali",
      body: "Dobrý den,\n\nděkujeme za žádost o výkup se zpětným odkupem ({{predmet}}: {{vuz}}). Evidujeme ji pod číslem {{id}}.\n\nCo bude dál:\n1. Ozveme se vám telefonicky a ověříme údaje ze žádosti.\n2. Připravíme orientační nabídku — výkupní cenu, měsíční rezervační poplatek a cenu zpětného odkupu, vše v korunách.\n3. Technik si {{predmet}} prohlédne přímo u vás.\n\nSlužba je určena výhradně podnikatelům a firmám s IČO." + SIGN },
    { key: "call", stage: "call", name: "Domluva telefonátu", subject: "Krátký telefonát k žádosti {{id}}",
      body: "Dobrý den,\n\nrádi bychom s vámi telefonicky ověřili údaje ze žádosti {{id}} ({{vuz}}). Napište nám prosím, kdy se vám to hodí, nebo zavolejte na {{telefon_firmy}}." + SIGN },
    { key: "nabidka", stage: "scoring", name: "Orientační nabídka", subject: "Orientační nabídka k žádosti {{id}} — {{vuz}}",
      body: "Dobrý den,\n\nna základě údajů ze žádosti jsme připravili orientační nabídku:\n\nOdhad hodnoty: {{hodnota}}\nVýkupní cena: {{vykup}}\nMěsíční rezervační poplatek: {{poplatek}}\nCena zpětného odkupu: {{odkup}}\nDoba rezervace: {{doba}}\n\nCena je orientační; konečnou cenu stanovíme po prohlídce technikem a ověření dokladů. Služba není zdarma — za rezervaci možnosti zpětného odkupu platíte měsíční poplatek; u vozidel a strojů zapisovaných do registru také jednorázový poplatek za přepis. {{predmet_velke}} dál užíváte pro své podnikání podle smlouvy o výpůjčce." + SIGN },
    { key: "technik", stage: "technik", name: "Termín prohlídky technikem", subject: "Prohlídka technikem — domluva termínu ({{id}})",
      body: "Dobrý den,\n\ndalším krokem je prohlídka technikem ({{vuz}}). Technik přijede za vámi. Připravte si prosím technický průkaz, doklad totožnosti a servisní historii, pokud ji máte.\n\nNavrhněte nám prosím dva termíny, které se vám hodí." + SIGN },
    { key: "smlouvy", stage: "approval", name: "Smlouvy k podpisu", subject: "Smlouvy k podpisu — {{id}}",
      body: "Dobrý den,\n\nv příloze posíláme smluvní dokumentaci k výkupu ({{vuz}}):\n{{dokumenty}}\n\nPosíláme ji s předstihem, abyste si ji mohli v klidu projít. Tři čísla, která ve smlouvách najdete:\nVýkupní cena: {{vykup}}\nMěsíční rezervační poplatek: {{poplatek}}\nCena zpětného odkupu: {{odkup}}\n\nPokud je cokoliv nejasné, ozvěte se — vše vysvětlíme ještě před podpisem." + SIGN },
    { key: "pojisteni", stage: "insurance", name: "Podklady k pojištění", subject: "Pojištění — {{vuz}} ({{id}})",
      body: "Dobrý den,\n\npo výkupu se mění vlastník, vy zůstáváte provozovatelem. Aby pojištění navazovalo bez přerušení, potřebujeme od vás název pojišťovny a číslo stávající pojistné smlouvy. Převod pojištění zařídíme za vaší součinnosti." + SIGN },
    { key: "vyplata", stage: "done", name: "Podepsáno — co bude následovat", subject: "Smlouvy jsou podepsané — co bude následovat ({{id}})",
      body: "Dobrý den,\n\nděkujeme za podpis. Výkupní cenu {{vykup}} odesíláme na váš firemní účet již do 72 hodin.\n\n{{predmet_velke}} dál užíváte pro podnikání podle smlouvy o výpůjčce. Při řádném plnění smlouvy máte možnost koupit {{predmet}} zpět za {{odkup}}; možnost si držíte měsíčním rezervačním poplatkem {{poplatek}} a odkoupit zpět můžete kdykoliv dříve. Právo zaniká při neuhrazení dvou poplatků, při exekuci či insolvenci nebo při závažném porušení smluvních podmínek.\n\nTermíny plateb najdete ve smlouvě." + SIGN },
    { key: "pripominka", stage: "", name: "Připomínka poplatku", subject: "Připomínka: rezervační poplatek ({{id}})",
      body: "Dobrý den,\n\npřipomínáme blížící se termín úhrady měsíčního rezervačního poplatku {{poplatek}} ({{vuz}}). Termín: [doplňte].\n\nPokud očekáváte potíže s platbou, ozvěte se nám včas – termíny máte jasně uvedené ve smlouvě." + SIGN }
  ];
  var tplByKey = function (k) { return TPL.filter(function (t) { return t.key === k; })[0]; };
  var tplText = function (t) { var o = cfg.tpl[t.key]; return { subject: o && o.subject != null ? o.subject : t.subject, body: o && o.body != null ? o.body : t.body }; };
  var PLACE = ["id", "klient", "kontakt", "vuz", "predmet", "hodnota", "vykup", "poplatek", "odkup", "doba", "rada", "dokumenty", "telefon_firmy", "znacka", "provozovatel", "web"];
  function merge(text, it) {
    var c = ctx(it), cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    var docs = DOCS.filter(function (d) { return (it.docs[d.key] || {}).s && it.docs[d.key].s !== "none"; }).map(function (d) { return "– " + d.name(c); }).join("\n") || "– [připravte dokumenty v záložce Smlouvy]";
    var m = { id: it.id, klient: c.klient, kontakt: c.kontakt, vuz: it.car, predmet: c.N.n, predmet_velke: cap(c.N.n), hodnota: c.hodnota, vykup: c.vykup, poplatek: c.poplatek, odkup: c.odkup, doba: c.doba,
      rada: c.L.label, dokumenty: docs, telefon_firmy: OP.phone, znacka: OP.brand, provozovatel: OP.name, web: OP.web };
    return String(text).replace(/\{\{(\w+)\}\}/g, function (all, k) { return m[k] != null ? String(m[k]).replace(/\u00A0/g, " ") : "[" + k + "]"; });
  }

  // ---------- výchozí stav případu ----------
  // Jen doplní prázdné kolonky v paměti; k případu se uloží až s první skutečnou změnou.
  function ensure(it, stageIdx) {
    it.docs = it.docs || {}; it.mails = it.mails || []; it.checks = it.checks || {}; it.activity = it.activity || [];
    var s = S.LIVE ? "none" : stageIdx >= 6 ? "signed" : stageIdx === 5 ? "sent" : stageIdx === 4 ? "ready" : "none";   // ukázka: stav odpovídající fázi
    DOCS.forEach(function (d) { if (!it.docs[d.key] || !Object.prototype.hasOwnProperty.call(DSTAT, String(it.docs[d.key].s))) it.docs[d.key] = { s: s === "signed" && !d.sign ? "sent" : s }; });
  }
  // ---------- rozepsané texty ----------
  var DKEY = function () { return "ak_drafts_" + (S.me().id || "x"); };
  var drafts = null;
  function draft(id) { if (!drafts) { try { drafts = JSON.parse(sessionStorage.getItem(DKEY()) || "{}"); } catch (e) { drafts = {}; } } return (drafts[id] = drafts[id] || {}); }
  function saveDrafts() { Object.keys(drafts || {}).forEach(function (k) { if (!Object.keys(drafts[k]).length) delete drafts[k]; }); try { sessionStorage.setItem(DKEY(), JSON.stringify(drafts || {})); } catch (e) { /* jen do zavření detailu */ } }
  var mkey = function (v) { return "m:" + v.tpl + (v.i != null ? ":" + v.at : ""); };
  // Otevřený e-mail se poznává podle šablony, času a stavu; pořadí se mění, když do fronty přibude další.
  // Dva stejné e-maily odeslané v jedné minutě rozliší pořadí od nejstaršího (n), to se novými e-maily nemění.
  var T = function (x) { return x == null ? "" : String(x); };
  function twins(it, tpl, at, st) { var l = []; for (var n = it.mails.length - 1; n >= 0; n--) { var m = it.mails[n]; if (T(m.tpl) === T(tpl) && T(m.at) === T(at) && T(m.s) === T(st)) l.push(n); } return l; }
  function mfind(it, v) { var l = twins(it, v.tpl, v.at, v.s); return l.length ? l[Math.min(+v.n || 0, l.length - 1)] : -1; }
  function mview(it, i) { var m = it.mails[i]; return { type: "mail", tpl: m.tpl, i: i, at: T(m.at), s: m.s, n: twins(it, m.tpl, m.at, m.s).indexOf(i) }; }
  function seek(it) {
    var v = ui.view; if (!v || v.type !== "mail") return;
    if (!tplByKey(v.tpl)) { ui.view = null; return; }
    if (v.i == null) return;
    var n = mfind(it, v); if (n >= 0) { v.i = n; return; }
    // e-mail mezitím z fronty zmizel; rozepsaný text přejde do „Napsat ze šablony“
    var d = draft(it.id), k = mkey(v), had = d[k], old = d["m:" + v.tpl];
    if (had) { if (old && old.body && old.body !== had.body) had.body += "\n\n— — —\n\n" + old.body; d["m:" + v.tpl] = had; delete d[k]; saveDrafts(); }
    ui.view = null; K.toast("Tenhle e-mail už ve frontě není, vyřídil ho nejspíš jiný správce." + (had ? " Váš text najdete v šabloně „" + tplByKey(v.tpl).name + "“." : ""));
  }
  function dropDraft(id, k) { delete draft(id)[k]; saveDrafts(); }
  function generate(it, key) { var d = it.docs[key]; if (d.s === "none") { d.s = "ready"; d.at = stamp(); return true; } return false; }
  function queueMail(it, tplKey, how) {
    if (it.mails.some(function (m) { return m.tpl === tplKey && m.s === "queued"; })) return false;
    it.mails.unshift({ tpl: tplKey, s: "queued", at: stamp(), how: how || "ručně" });
    return true;
  }

  // ---------- automatizace při přesunu ----------
  K.onMove(function (it, fromKey, toKey, isUndo) {
    var ti = S.IDX[toKey], fi = S.IDX[fromKey], a = STAGES[fi], b = STAGES[ti];
    ensure(it, fi);   // výchozí stav dokumentů podle fáze, ze které případ odchází
    act(it, "stage", (isUndo ? "Vráceno: " : "") + a.label + " → " + b.label);
    if (isUndo) {     // vrácený přesun nenechá ve frontě e-mail, který sám připravil
      var back = TPL.filter(function (x) { return x.stage === fromKey; })[0];
      if (back) it.mails = it.mails.filter(function (m) { return !(m.tpl === back.key && m.s === "queued" && m.how === "automaticky" && m.subject == null); });
      return;
    }
    if (ti < fi) return;
    var notes = [];
    var t = TPL.filter(function (x) { return x.stage === toKey; })[0];
    var talked = toKey === "call" && it.activity.some(function (x) { return x.k === "call" && /dovolali jsme se/.test(x.x); });      // už jsme spolu mluvili: e-mail o domluvě telefonátu nemá smysl
    if (t && !talked && cfg.auto[toKey] && queueMail(it, t.key, "automaticky")) { act(it, "mail", "E-mail „" + t.name + "“ připraven k odeslání"); notes.push("připraven e-mail „" + t.name + "“"); }
    if (toKey === "approval" && cfg.autoDocs) {
      var n = DOCS.filter(function (d) { return !missing(it, d.need).length && generate(it, d.key); }).length;
      if (n) { act(it, "doc", "Připraveno podkladů: " + n); notes.push("připraveno podkladů: " + n); }
    }
    if (toKey === "done" && C && !C.progress(it).ready) notes.push("kontrola případu ještě není celá (" + C.progress(it).n + "/" + C.STEPS.length + ")");
    if (notes.length) setTimeout(function () { K.toast(notes.join(", ").replace(/^./, function (c) { return c.toUpperCase(); })); }, 500);
  });

  // ---------- vykreslení ----------
  var ui = { id: null, tab: "prehled", view: null, focus: null }, tplDraft = null;      // tplDraft: rozepsané znění šablony
  var ICON = {
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    warn: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17v.5"/></svg>',
    doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/></svg>',
    mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>'
  };
  var btn = function (cls, actn, label, extra) { return '<button type="button" class="btn btn-sm ' + cls + '" data-act="' + actn + '"' + (extra || "") + ">" + label + "</button>"; };

  // ---------- stálá část: kontakt, kdo řeší, další krok, fáze ----------
  var PH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h3l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3z"/></svg>';
  function topBar(it, f) {
    var lost = S.isLost(it), staff = S.staff().slice(), ds = S.dueState(it);
    if (it.owner && !staff.some(function (s) { return s.id === it.owner; })) staff.push({ id: it.owner, name: S.ownerName(it) });
    var bar = '<div class="cd-top"><div class="cd-quick">' +
      (it.phone ? '<a class="btn btn-sm btn-primary" href="' + esc(K.tel(it.phone)) + '">' + PH + esc(it.phone) + "</a>" : btn("btn-primary", "fill", PH + "Doplnit telefon", ' data-k="phone"')) +
      (lost || !it.phone ? "" : '<span class="cd-call" role="group" aria-label="Výsledek hovoru">' + btn("btn-ghost", "call", "Dovoláno", ' data-r="ok" title="Zapsat: dovolali jsme se"') + btn("btn-ghost", "call", "Nezvedá", ' data-r="no" title="Zapsat: nezvedá, připomenout zítra"') + "</span>") +
      btn("btn-ghost", "mail-stage", ICON.mail + "E-mail") + "</div>";
    if (lost) {
      var r = (S.LOST.filter(function (x) { return x[0] === it.closed.r; })[0] || [0, "Jiný důvod"])[1];
      return bar + '<div class="cd-lost"><span><strong>Uzavřeno bez obchodu</strong> · ' + esc(r) + (it.closed.note ? " — " + esc(it.closed.note) : "") + "<br><small>" + esc(S.stamp(it.closed.at)) + (it.closed.by ? " · " + esc(it.closed.by) : "") + "</small></span>" + btn("btn-ghost", "reopen", "Znovu otevřít") + "</div></div>";
    }
    return bar + '<div class="cd-plan"><label class="cd-own"><span>Řeší</span><select data-own><option value="">Nikdo</option>' + staff.map(function (s) { return '<option value="' + esc(s.id) + '"' + (s.id === it.owner ? " selected" : "") + ">" + esc(s.name) + (s.id === S.me().id ? " (já)" : "") + "</option>"; }).join("") + "</select></label>" +
        '<label class="cd-duen"><span>Další krok</span><input type="text" data-due="note" maxlength="160" placeholder="Co se má stát" value="' + esc(it.dueNote || "") + '" /></label>' +
        '<label class="cd-dued' + (ds ? " " + ds : "") + '"><span>Do kdy</span><input type="date" data-due="date" value="' + esc(it.due || "") + '" /></label>' +
        '<span class="cd-dueq">' + btn("btn-ghost", "due", "Dnes", ' data-d="0"') + btn("btn-ghost", "due", "Zítra", ' data-d="1"') + btn("btn-ghost", "due", "Za týden", ' data-d="7"') + (it.due || it.dueNote ? btn("btn-ghost", "due", "Hotovo", ' data-d="x" title="Další krok je hotový"') : "") + "</span></div>" +
      '<div class="cd-stepper" role="group" aria-label="Fáze případu">' + STAGES.map(function (s, i) {
        return '<button type="button" data-act="stage" data-key="' + s.key + '" class="' + (i < f.c ? "is-past" : "") + '"' + (i === f.c ? ' aria-current="step"' : "") + ' title="' + esc(s.label) + '" aria-label="Fáze ' + s.n + " " + esc(s.label) + '"><span class="n">' + s.n + '</span><span class="t">' + esc(s.short) + "</span></button>";
      }).join("") + "</div></div>";
  }
  var chk = function (it, key, i) { var l = C && C.linked(key, i); return key === "done" && i === 2 ? S.paid(it) : l ? C.isDone(it, l.k) : !!((it.checks[key] || [])[i]); };
  function tabPrehled(it, f) {
    var st = STAGES[f.c], list = CHECKS[st.key] || [], done = list.filter(function (x, i) { return chk(it, st.key, i); }).length, m = market(it);
    var miss = S.isLost(it) ? [] : missing(it, S.NEED[st.key] || []), dup = S.dupes(it), d = draft(it.id), last = it.activity.filter(function (a) { return a.k === "note"; }).slice(0, 2);
    return (dup.length ? '<div class="cd-warn">' + ICON.warn + "<span>Možná duplicita: " + dup.slice(0, 4).map(function (x) { return '<button type="button" class="cd-link" data-open-case="' + esc(x.id) + '">' + esc(x.id) + "</button> (" + esc(x.why) + ", " + (x.lost ? "uzavřený" : esc(STAGES[S.IDX[x.key]].short)) + ")"; }).join(", ") + "</span></div>" : "") +
      (miss.length ? '<div class="cd-warn">' + ICON.warn + "<span>Chybí: " + miss.map(function (x) { return esc(x.l); }).join(", ") + "</span>" + btn("btn-ghost", "fill", "Doplnit", ' data-k="' + miss[0].k + '"') + "</div>" : "") +
      '<div class="sheet-sec"><h3>Fáze ' + st.n + " · " + esc(st.label) + ' <span class="cd-count">' + done + " / " + list.length + '</span></h3><p class="cd-lead">' + esc(K.NEXT[st.key] || "") + '</p><ul class="cd-checks">' + list.map(function (x, i) {
        if (st.key === "done" && i === 2) return '<li><button type="button" class="cd-chkbtn' + (S.paid(it) ? " on" : "") + '" data-act="tab" data-tab="kontrola"><i aria-hidden="true"></i><span>' + esc(x) + "</span><em>" + (S.paid(it) ? "hotovo" : S.approvals(it).length + "/2 · otevřít kontrolu") + "</em></button></li>";
        return '<li><label><input type="checkbox" data-chk="' + i + '"' + (chk(it, st.key, i) ? " checked" : "") + " /><span>" + esc(x) + "</span></label></li>";
      }).join("") + "</ul></div>" +
      '<div class="sheet-sec"><h3>Tři čísla případu</h3><div class="sh-three"><div><span>Výkupní cena</span><strong>' + czk(it.vykup) + "</strong></div><div><span>Měsíční rezervační poplatek</span><strong>" + czk(it.fee) +
        "</strong></div><div><span>Cena zpětného odkupu</span><strong>" + czk(it.vykup) + '</strong></div></div><p class="cd-fine">Odhad hodnoty ' + czk(m) + " · výkup " + pct(m ? it.vykup / m : 0) + " · poplatek " + pct(m ? it.fee / m : 0) + " měsíčně · rezervace " + months(term(it)) + "</p></div>" +
      '<div class="sheet-sec"><h3>Poznámka</h3><div class="cd-note-new"><textarea id="cd_note" rows="2" data-draft="note" placeholder="Co jste s klientem domluvili…" aria-label="Nová poznámka">' + esc(d.note || "") + "</textarea>" + btn("btn-primary", "note-add", "Přidat") + "</div>" +
      (last.length ? '<ul class="cd-time">' + last.map(timeRow).join("") + "</ul>" : "") + "</div>";
  }

  // nesedící tvar údaje: jen upozornění pod polem
  function wrong(k, v) {
    v = String(v == null ? "" : v); if (!v) return "";
    return k === "email" && !window.AKbackend.validEmail(v) ? "Zkontrolujte tvar e-mailu." : k === "ico" && !S.icoOk(v) ? "IČO nemá správný tvar (8 číslic včetně kontrolní)." : k === "phone" && S.digits(v).length < 9 ? "Telefon má mít aspoň 9 číslic." : "";
  }
  function tabUdaje(it) {
    var F = fields(it), secs = {}, order = [];
    Object.keys(F).forEach(function (k) { var s = F[k].sec; if (!secs[s]) { secs[s] = []; order.push(s); } secs[s].push(k); });
    var L = lineOf(it);
    return order.map(function (s) {
      return '<div class="sheet-sec"><h3>' + esc(s) + '</h3><div class="cd-form">' + secs[s].map(function (k) {
        var fd = F[k], v = val(it, k), id = "cdf_" + k;
        var ctl = fd.opts ? '<select id="' + id + '" data-f="' + k + '">' + fd.opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(v) ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>"
          : '<input id="' + id + '" data-f="' + k + '" type="' + (fd.type || "text") + '"' + (fd.n || fd.mode ? ' inputmode="numeric"' : "") + ' value="' + esc(v) + '" autocomplete="off" />';
        if (k === "ico") ctl = '<span class="cd-inbtn">' + ctl + btn("btn-ghost", "ares", "Načíst z ARES") + "</span>";
        return '<div class="cd-field' + (v === "" ? " is-empty" : "") + '"><label for="' + id + '">' + esc(fd.l) + "</label>" + ctl + '<small class="cd-ferr" data-err="' + k + '">' + esc(wrong(k, v)) + "</small></div>";
      }).join("") + (s === "Klient" ? '<div class="cd-ares" id="cdAres" role="status"></div>' : "") + "</div>" + (s === "Obchod" ? '<p class="cd-fine">Sazby řady ' + esc(L.label) + ": výkup " + pct(L.rate) + " a poplatek " + pct(L.fee) + " z odhadní hodnoty měsíčně. " +
        '<button type="button" class="cd-link" data-act="recalc">Přepočítat výkup a poplatek z odhadu</button></p>' : "") + "</div>";
    }).join("") + '<p class="cd-fine">Změny se ukládají hned a propisují se do smluv i e-mailů.</p>';
  }

  function tabSmlouvy(it) {
    var c = ctx(it), gen = DOCS.filter(function (d) { return it.docs[d.key].s !== "none"; }).length, sg = DOCS.filter(function (d) { return it.docs[d.key].s === "signed"; }).length;
    return '<div class="sheet-sec"><div class="cd-bar"><span><strong>' + gen + "</strong> z " + DOCS.length + " připraveno · <strong>" + sg + "</strong> podepsáno</span><span class=\"cd-bar-a\">" + btn("btn-ghost", "doc-all", "Připravit vše") + btn("btn-primary", "doc-send", "Napsat klientovi") + "</span></div>" +
      '<ul class="cd-docs">' + DOCS.map(function (d) {
        var st = it.docs[d.key], miss = missing(it, d.need);
        var next = st.s === "none" ? btn("btn-primary", "doc-gen", "Připravit", ' data-key="' + d.key + '"') : st.s === "ready" ? btn("btn-ghost", "doc-set", "Označit odeslané", ' data-key="' + d.key + '" data-s="sent"')
          : st.s === "sent" && d.sign ? btn("btn-ghost", "doc-set", "Označit podepsané", ' data-key="' + d.key + '" data-s="signed"') : "";
        return '<li class="cd-doc"><span class="doc-ico">' + ICON.doc + '</span><div class="cd-doc-m"><strong>' + esc(d.name(c)) + '</strong><span class="cd-st s-' + st.s + '">' + DSTAT[st.s] + (st.at ? " · " + esc(st.at) : "") + "</span>" +
          (miss.length ? '<span class="cd-miss">Chybí: ' + miss.map(function (x) { return esc(x.l); }).join(", ") + ' · <button type="button" class="cd-link" data-act="fill" data-k="' + miss[0].k + '">doplnit</button></span>' : "") +
          '</div><div class="cd-doc-a">' + btn("btn-ghost", "doc-view", "Náhled", ' data-key="' + d.key + '"') + next + "</div></li>";
      }).join("") + '</ul><p class="cd-fine">Jsou to podklady s údaji případu. Znění smluv dodává advokát; hotové dokumenty přiložte k e-mailu ve svém poštovním programu.</p></div>';
  }
  function viewDoc(it, key) {
    var d = docByKey(key), st = it.docs[key];
    return '<div class="cd-viewbar">' + btn("btn-ghost", "back", ICON.back + "Zpět na smlouvy") + '<span class="cd-st s-' + st.s + '">' + DSTAT[st.s] + "</span></div>" +
      '<div class="cd-viewbar cd-tools">' + btn("btn-primary", "doc-print", "Tisk / uložit PDF", ' data-key="' + key + '"') + btn("btn-ghost", "doc-dl", "Stáhnout pro Word", ' data-key="' + key + '"') +
      (st.s === "none" ? btn("btn-ghost", "doc-gen", "Označit připravené", ' data-key="' + key + '"') : "") + "</div>" +
      '<div class="cd-paper">' + docHTML(it, key) + "</div>";
  }

  function tabMaily(it, f) {
    var q = it.mails.filter(function (m) { return m.s === "queued"; }), sent = it.mails.filter(function (m) { return m.s === "sent"; }), stKey = STAGES[f.c].key;
    var row = function (m) {
      var t = tplByKey(m.tpl), i = ' data-tpl="' + esc(m.tpl) + '" data-at="' + esc(m.at) + '" data-s="' + esc(m.s) + '" data-n="' + twins(it, m.tpl, m.at, m.s).indexOf(it.mails.indexOf(m)) + '"';
      return '<li class="cd-mail"><span class="doc-ico">' + ICON.mail + '</span><div class="cd-doc-m"><strong>' + esc(t ? t.name : m.tpl) + '</strong><span class="cd-st s-' + (m.s === "sent" ? "signed" : "ready") + '">' +
        (m.s === "sent" ? (m.via === "admin" ? "Odesláno z administrace" : "Označeno jako odeslané") : "Připraveno " + esc(m.how || "")) + " · " + esc(m.at) + '</span></div><div class="cd-doc-a">' +
        (m.s === "queued" ? btn("btn-primary", "mail-open", "Otevřít", i) + btn("btn-ghost", "mail-drop", "Zahodit", i) : btn("btn-ghost", "mail-open", "Zobrazit", i)) + "</div></li>";
    };
    return '<div class="sheet-sec"><h3>Připravené k odeslání <span class="cd-count">' + q.length + "</span></h3>" + (q.length ? '<ul class="cd-docs">' + q.map(row).join("") + "</ul>" : '<p class="cd-fine">Nic nečeká. E-mail se připraví při přesunu do další fáze, nebo ho vyberte ze šablon. Odesíláte ho vždy vy.</p>') + "</div>" +
      '<div class="sheet-sec"><h3>Napsat ze šablony</h3><div class="cd-tpls">' + TPL.map(function (t) {
        return '<button type="button" data-act="mail-new" data-tpl="' + t.key + '"' + (t.stage === stKey ? ' class="is-rec"' : "") + "><strong>" + esc(t.name) + "</strong><span>" + (t.stage === stKey ? "doporučeno pro tuto fázi" : t.stage ? "fáze " + esc(STAGES.filter(function (s) { return s.key === t.stage; })[0].short) : "kdykoliv") + "</span></button>";
      }).join("") + "</div></div>" +
      (sent.length ? '<div class="sheet-sec"><h3>Odeslané</h3><ul class="cd-docs">' + sent.map(row).join("") + "</ul></div>" : "") +
      '<details class="cd-more"><summary>Nastavení: automatická příprava a znění šablon</summary><p class="cd-fine">Platí pro všechny případy, ale jen v tomto prohlížeči.</p><h3>Při přesunu do fáze připravit</h3><ul class="cd-autos">' +
        STAGES.filter(function (s) { return TPL.some(function (t) { return t.stage === s.key; }) && s.key !== "lead"; }).map(function (s) {
          var t = TPL.filter(function (x) { return x.stage === s.key; })[0];
          return '<li><label class="cd-switch"><input type="checkbox" data-auto="' + s.key + '"' + (cfg.auto[s.key] ? " checked" : "") + ' /><i></i><span>Fáze <strong>' + s.n + " · " + esc(s.label) + "</strong> → e-mail „" + esc(t.name) + "“</span></label></li>";
        }).join("") +
        '<li><label class="cd-switch"><input type="checkbox" data-auto="__docs"' + (cfg.autoDocs ? " checked" : "") + " /><i></i><span>Fáze <strong>5 · Schválení</strong> → připravit podklady pro smluvní dokumentaci</span></label></li></ul>" +
      '<h3>Znění šablon</h3><ul class="cd-tpl-list">' + TPL.map(function (t) {
        return "<li><span>" + esc(t.name) + (cfg.tpl[t.key] ? ' <em>upraveno</em>' : "") + '</span><button type="button" class="cd-link" data-act="tpl-edit" data-tpl="' + t.key + '">upravit</button></li>';
      }).join("") + "</ul></details>";
  }
  function viewMail(it, v) {
    var m = v.i != null ? it.mails[v.i] : null, t = tplByKey(v.tpl), x = tplText(t);
    var ro = m && m.s === "sent", dr = ro ? null : draft(it.id)[mkey(v)], withDocs = t.key === "smlouvy";
    var subj = dr ? dr.subject : m && m.subject != null ? m.subject : merge(x.subject, it), body = dr ? dr.body : m && m.body != null ? m.body : merge(x.body, it), to = dr && dr.to ? dr.to : it.email || "";
    return '<div class="cd-viewbar">' + btn("btn-ghost", "back", ICON.back + "Zpět na e-maily") + '<span class="cd-st s-' + (ro ? "signed" : "ready") + '">' + esc(t.name) + "</span></div>" +
      (!it.email ? '<div class="cd-warn">' + ICON.warn + "<span>Případ nemá e-mail klienta.</span>" + btn("btn-ghost", "fill", "Doplnit", ' data-k="email"') + "</div>" : "") +
      '<div class="cd-form one"><div class="cd-field"><label for="cdm_to">Komu</label><input id="cdm_to" type="email" value="' + esc(to) + '" data-m="to"' + (ro ? " readonly" : "") + " /></div>" +
      '<div class="cd-field"><label for="cdm_s">Předmět</label><input id="cdm_s" type="text" value="' + esc(subj) + '" data-m="subject"' + (ro ? " readonly" : "") + " /></div>" +
      '<div class="cd-field"><label for="cdm_b">Text</label><textarea id="cdm_b" rows="14" data-m="body"' + (ro ? " readonly" : "") + ">" + esc(body) + "</textarea></div></div>" +
      (withDocs && !ro ? '<div class="cd-warn">' + ICON.warn + "<span>Smlouvy se posílají jako příloha, kterou administrace přiložit neumí. Otevřete zprávu ve svém poštovním programu, přiložte dokumenty a pak ji tu označte jako odeslanou.</span></div>" : "") +
      '<div class="cd-viewbar cd-tools">' + (ro || withDocs || !window.AKmail ? "" : btn("btn-primary", "mail-direct", "Odeslat z administrace")) + (ro ? "" : btn(withDocs || !window.AKmail ? "btn-primary" : "btn-ghost", "mail-send", "Otevřít v e-mailu") + btn("btn-ghost", "mail-done", "Označit jako odeslané")) + btn("btn-ghost", "mail-copy", "Kopírovat text") + "</div>";
  }
  function viewTpl(key) {
    var t = tplByKey(key), x = tplDraft && tplDraft.key === key ? tplDraft : tplText(t);
    return '<div class="cd-viewbar">' + btn("btn-ghost", "back", ICON.back + "Zpět na e-maily") + '<span class="cd-st s-ready">Šablona</span></div>' +
      '<h3 class="cd-h">' + esc(t.name) + '</h3><p class="cd-fine">Změna platí pro všechny případy. Zástupné výrazy ve složených závorkách se při psaní e-mailu nahradí údaji případu.</p>' +
      '<div class="cd-form one"><div class="cd-field"><label for="cdt_s">Předmět</label><input id="cdt_s" type="text" value="' + esc(x.subject) + '" /></div>' +
      '<div class="cd-field"><label for="cdt_b">Text</label><textarea id="cdt_b" rows="14">' + esc(x.body) + "</textarea></div></div>" +
      '<div class="cd-place" aria-label="Zástupné výrazy">' + PLACE.map(function (p) { return '<button type="button" data-act="tpl-ins" data-p="' + p + '">{{' + p + "}}</button>"; }).join("") + "</div>" +
      '<div class="cd-viewbar cd-tools">' + btn("btn-primary", "tpl-save", "Uložit šablonu", ' data-tpl="' + key + '"') + (cfg.tpl[key] ? btn("btn-ghost", "tpl-reset", "Vrátit výchozí znění", ' data-tpl="' + key + '"') : "") + "</div>";
  }

  var CLS = { stage: "is-stage", mail: "is-mail", doc: "is-doc", note: "is-note", call: "is-call", check: "is-check" };
  function timeRow(a) { return '<li class="' + (CLS[a.k] || "") + '"><span class="when">' + esc(a.t) + (a.by ? " · " + esc(a.by) : "") + "</span><span>" + esc(a.x) + "</span></li>"; }
  function tabHistorie(it) {
    var l = it.activity.filter(function (a) { return a.t !== "ukázková data"; }), born = S.created(it);
    if (born && !l.some(function (a) { return /^Případ založen/.test(a.x); })) l = l.concat([{ t: S.stamp(born), k: "info", x: "Případ založen" + (it.channel ? " · " + it.channel : "") }]);
    return '<div class="sheet-sec"><h3>Historie případu</h3><ul class="cd-time">' + l.map(timeRow).join("") + "</ul></div>";
  }

  var TABS = [["prehled", "Přehled"], ["udaje", "Údaje"], ["kontrola", "Kontrola"], ["smlouvy", "Smlouvy"], ["maily", "E-maily"], ["historie", "Historie"]];
  // Změna pole se uloží při jeho opuštění, tedy i stiskem tlačítka vedle. Kdyby se panel v tu chvíli
  // překreslil, tlačítko by zmizelo pod myší a klik se ztratil; překreslení proto počká na puštění.
  var pressed = false, later = false;
  sheet.addEventListener("pointerdown", function () { pressed = true; later = false; }, true);
  sheet.addEventListener("click", function () { pressed = false; }, true);
  ["pointerup", "pointercancel"].forEach(function (ev) { window.addEventListener(ev, function () { if (pressed || later) setTimeout(function () { pressed = false; if (later) { later = false; if (K.current() === ui.id) fill(ui.id); } }, 40); }, true); });
  function fill(id) {
    var f = K.find(id); if (!f) return false;
    if (pressed && ui.id === id) { later = true; return true; }
    later = false;
    var it = f.item, st = STAGES[f.c], prev = STAGES[f.c - 1], next = STAGES[f.c + 1], L = lineOf(it), lost = S.isLost(it);
    ensure(it, f.c);
    if (ui.id !== id) { ui.id = id; ui.tab = "prehled"; ui.view = null; }
    seek(it);
    if (tplDraft && !(ui.view && ui.view.type === "tpl" && ui.view.key === tplDraft.key)) dropTpl();
    var vw = ui.view, body = sheet.querySelector("#shBody"), sig = [id, ui.tab].concat(vw ? [vw.type, vw.key, vw.tpl, vw.at] : []).join("|"), keep = body.dataset.sig === sig ? body.scrollTop : 0;
    var more = keep || body.dataset.sig === sig ? body.querySelector("details.cd-more") : null, moreOpen = !!(more && more.open);
    var a = document.activeElement, inside = sheet.contains(a), sel = "";      // po překreslení vrátit kurzor na stejný prvek
    if (inside) {
      var by = function (k) { return "[data-" + k + '="' + CSS.escape(a.getAttribute("data-" + k)) + '"]'; }, has = function (k) { return a.hasAttribute("data-" + k); };
      if (has("act")) sel = ["act", "tab", "key", "d", "r", "k", "p", "tpl", "at", "s", "n"].filter(has).map(by).join("");
      else sel = ["chk", "ct", "f", "own", "due", "m", "draft", "step", "close", "pay", "auto"].filter(has).slice(0, 1).map(by).join("") || (a.tagName === "SUMMARY" ? "details.cd-more summary" : /^tel:/.test(a.getAttribute("href") || "") ? 'a[href^="tel:"]' : "");
    }
    sheet.querySelector("#shId").innerHTML = '<span class="kb-line" data-l="' + LN.of(it) + '">' + esc(L.short) + "</span> <span>" + esc(it.id) + "</span>" + K.ageChip(it, f.key) + '<button type="button" class="cd-link" data-act="link">kopírovat odkaz</button>';
    sheet.querySelector("#shTitle").textContent = it.name;
    sheet.querySelector("#shSub").textContent = [it.car, it.ico ? "IČO " + it.ico : "", it.city, it.channel].filter(Boolean).join(" · ");
    var sg = DOCS.filter(function (d) { return it.docs[d.key].s === "signed"; }).length, q = it.mails.filter(function (m) { return m.s === "queued"; }).length;
    var badge = { smlouvy: sg ? sg + "/" + DOCS.length : "", maily: q || "", kontrola: C ? C.progress(it).n + "/" + C.STEPS.length : "" };
    var content = ui.view ? (ui.view.type === "doc" ? viewDoc(it, ui.view.key) : ui.view.type === "mail" ? viewMail(it, ui.view) : viewTpl(ui.view.key))
      : ui.tab === "udaje" ? tabUdaje(it) : ui.tab === "smlouvy" ? tabSmlouvy(it) : ui.tab === "maily" ? tabMaily(it, f) : ui.tab === "historie" ? tabHistorie(it) : ui.tab === "kontrola" && C ? '<div data-ct-case="' + esc(id) + '">' + C.html(it) + "</div>" : tabPrehled(it, f);
    body.innerHTML = topBar(it, f) + '<div class="cd-tabs" role="tablist">' + TABS.map(function (t) {
      return '<button type="button" role="tab" data-act="tab" data-tab="' + t[0] + '" aria-selected="' + (ui.tab === t[0] ? "true" : "false") + '">' + t[1] + (badge[t[0]] ? '<span class="cd-badge' + (t[0] === "maily" ? " hot" : "") + '">' + badge[t[0]] + "</span>" : "") + "</button>";
    }).join("") + '</div><div class="cd-pane" role="tabpanel">' + content + "</div>";
    if (moreOpen && body.querySelector("details.cd-more")) body.querySelector("details.cd-more").open = true;
    body.dataset.sig = sig; body.scrollTop = keep;
    sheet.querySelector("#shFoot").innerHTML = lost ? '<button type="button" class="btn btn-ghost" data-close>Zavřít</button>'
      : (prev ? '<button type="button" class="btn btn-ghost" data-step="-1">← ' + esc(prev.short) + "</button>" : "") + '<button type="button" class="btn btn-ghost cd-losebtn" data-act="lose">Uzavřít bez obchodu</button>' +
        (next ? '<button type="button" class="btn btn-primary" data-step="1">Posunout: ' + esc(next.short) + " →</button>" : '<button type="button" class="btn btn-primary" data-close>Zavřít</button>');
    if (ui.focus) { var want = ui.focus; ui.focus = null; setTimeout(function () { var el = sheet.querySelector(want); if (el) { el.focus(); el.scrollIntoView({ block: "center" }); } }, 60); }
    else if (sel) { var back = sheet.querySelector(sel); if (back) back.focus({ preventScroll: true }); }
    if (inside && !sheet.contains(document.activeElement)) sheet.focus({ preventScroll: true });      // prvek zmizel: kurzor zůstane aspoň v detailu
    return true;
  }
  function refresh(touch) { if (touch) K.touch(ui.id); fill(ui.id); }
  function cur() { var f = K.find(ui.id); return f ? f.item : null; }
  function copy(text) {
    var ok = function () { K.toast("Zkopírováno do schránky"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () { K.toast("Kopírování se nepodařilo"); });
    else { var t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); ok(); } catch (e) { K.toast("Kopírování se nepodařilo"); } t.remove(); }
  }
  function mailVals() { return { to: (sheet.querySelector('[data-m="to"]') || {}).value || "", subject: (sheet.querySelector('[data-m="subject"]') || {}).value || "", body: (sheet.querySelector('[data-m="body"]') || {}).value || "" }; }

  // ---------- události ----------
  sheet.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b || !ui.id) return;
    var it = cur(); if (!it) return;
    ensure(it, K.find(ui.id).c);      // sloučení s cizí změnou mohlo výchozí kolonky odebrat
    var a = b.dataset.act, key = b.dataset.key, c = ctx(it);
    seek(it);
    if (!ui.view && /^mail-(direct|send|done|copy)$/.test(a)) return fill(ui.id);
    if (a === "tab") { ui.tab = b.dataset.tab; ui.view = null; return fill(ui.id); }
    if (a === "back") { ui.view = null; return fill(ui.id); }
    if (a === "link") return copy(location.origin + location.pathname + "#pripad=" + ui.id);
    if (a === "call") { K.logCall(ui.id, b.dataset.r); return; }
    if (a === "due") { var dn = sheet.querySelector('[data-due="note"]'); dueLater = null; return b.dataset.d === "x" ? S.plan(ui.id, "", "") : S.plan(ui.id, S.addDays(+b.dataset.d), dn && dn.value !== dn.defaultValue ? dn.value : it.dueNote); }
    if (a === "reopen") return S.reopen(ui.id);
    if (a === "lose") { if (window.AKtools) window.AKtools.lose(ui.id, b); return; }
    if (a === "ares") return loadAres(it, b);
    if (a === "ares-use") { var r0 = aresRow; if (!r0) return; if (r0.name) it.name = r0.name; if (r0.city) it.city = r0.city; act(it, "edit", "Název a sídlo doplněny z ARES"); aresRow = null; K.toast("Doplněno z ARES"); return refresh(true); }
    if (a === "stage") { if (!b.hasAttribute("aria-current")) K.moveTo(ui.id, key, 0, { reveal: true }); return; }
    if (a === "fill") { ui.tab = "udaje"; ui.view = null; ui.focus = '[data-f="' + b.dataset.k + '"]'; return fill(ui.id); }
    if (a === "recalc") { var L = lineOf(it), m = market(it); it.market = m; it.vykup = Math.round(m * L.rate / 1000) * 1000; it.fee = Math.round(m * L.fee / 100) * 100; act(it, "edit", "Přepočet podle sazeb řady " + L.label + ": výkup " + czk(it.vykup) + ", poplatek " + czk(it.fee)); return refresh(true); }
    if (a === "doc-view") { ui.view = { type: "doc", key: key }; return fill(ui.id); }
    if (a === "doc-gen") { if (generate(it, key)) act(it, "doc", "Připraveno: " + docByKey(key).name(c)); return refresh(true); }
    if (a === "doc-all") { var n = DOCS.filter(function (d) { return generate(it, d.key); }).length; if (n) act(it, "doc", "Připraveno podkladů: " + n); K.toast(n ? "Připraveno podkladů: " + n : "Všechny podklady už jsou připravené"); return refresh(true); }
    if (a === "doc-set") { it.docs[key].s = b.dataset.s; it.docs[key].at = stamp(); act(it, "doc", docByKey(key).name(c) + ": " + DSTAT[b.dataset.s].toLowerCase()); return refresh(true); }
    if (a === "doc-send") {     // dokumenty se označí jako odeslané až s odeslaným e-mailem
      if (!DOCS.some(function (d) { return it.docs[d.key].s !== "none"; })) { K.toast("Nejdřív připravte podklady"); return; }
      var qi = it.mails.map(function (m) { return m.tpl + m.s; }).indexOf("smlouvyqueued");
      ui.tab = "maily"; ui.view = qi >= 0 ? mview(it, qi) : { type: "mail", tpl: "smlouvy" }; return fill(ui.id);
    }
    if (a === "doc-print") return printDoc(it, key);
    if (a === "doc-dl") return downloadDoc(it, key);
    if (a === "mail-stage") { var st = STAGES[K.find(ui.id).c].key, t = TPL.filter(function (x) { return x.stage === st; })[0] || TPL[0]; ui.tab = "maily"; ui.view = { type: "mail", tpl: t.key }; return fill(ui.id); }
    if (a === "mail-new") { ui.view = { type: "mail", tpl: b.dataset.tpl }; return fill(ui.id); }
    if (a === "mail-open" || a === "mail-drop") {
      var mi = mfind(it, b.dataset); if (mi < 0) { K.toast("Tenhle e-mail už ve frontě není, vyřídil ho nejspíš jiný správce."); return fill(ui.id); }
      if (a === "mail-open") { ui.view = mview(it, mi); return fill(ui.id); }
      dropDraft(ui.id, mkey(mview(it, mi))); var d0 = it.mails.splice(mi, 1)[0]; act(it, "mail", "Připravený e-mail zahozen: " + (tplByKey(d0.tpl) || { name: d0.tpl }).name); return refresh(true);
    }
    if (a === "mail-copy") { var v1 = mailVals(); return copy(v1.subject + "\n\n" + v1.body); }
    if (a === "mail-direct") {
      var M = window.AKmail, vd = mailVals(), td = tplByKey(ui.view.tpl), cid = ui.id, vi = ui.view.i, vk = mkey(ui.view), from = M && M.from(), was = vi == null ? null : it.mails[vi];
      if (!vd.to) { K.toast("Doplňte e-mail příjemce"); return; }
      if (!from) { K.toast("Nemáte přiřazenou adresu pro odesílání — viz sekce Pošta"); return; }
      if (!window.confirm((M.live ? "Odeslat e-mail na " : "Ukázka (nic se neodešle). Zapsat e-mail pro ") + vd.to + " z adresy " + from + "?")) return;
      var sig = M.signature(), text = sig && vd.body.indexOf(sig) < 0 ? vd.body.replace(/\s+$/, "") + "\n\n" + sig : vd.body;
      b.disabled = true;
      M.send({ from: from, to: vd.to, subject: vd.subject, body: text, case_id: cid }).then(function (r) {
        var f = K.find(cid); if (!f) return;
        var t0 = f.item; ensure(t0, f.c);
        if (r.demo) { act(t0, "mail", "Ukázka: e-mail „" + td.name + "“ zapsán do Pošty (neodeslán)"); K.toast("Ukázka: e-mail se neodeslal, je zapsaný v sekci Pošta"); K.touch(cid); b.disabled = false; return; }
        var i2 = null; if (was) t0.mails.some(function (m, n) { if (m.tpl === was.tpl && m.at === was.at && m.s === "queued") { i2 = n; return true; } });
        if (i2 == null) { t0.mails.unshift({ tpl: td.key, s: "queued", at: stamp(), how: "ručně" }); i2 = 0; }
        Object.assign(t0.mails[i2], { s: "sent", at: stamp(), subject: vd.subject, body: text, via: "admin" }); dropDraft(cid, vk);
        act(t0, "mail", "E-mail „" + td.name + "“ odeslán z administrace (" + vd.to + ")");
        K.toast("E-mail odeslán");
        if (ui.id === cid && ui.view && ui.view.type === "mail" && mkey(ui.view) === vk) ui.view = null;
        K.touch(cid);      // ne přímé překreslení: během odesílání už člověk může psát do jiného pole
      }, function (err) { b.disabled = false; K.toast(err.message); });
      return;
    }
    if (a === "mail-send" || a === "mail-done") {
      var v = mailVals(), t2 = tplByKey(ui.view.tpl);
      if (a === "mail-send") {
        if (!v.to) { K.toast("Doplňte e-mail příjemce"); return; }
        var ml = document.createElement("a"); ml.href = "mailto:" + encodeURIComponent(v.to) + "?subject=" + encodeURIComponent(v.subject) + "&body=" + encodeURIComponent(v.body.replace(/\r?\n/g, "\r\n")); ml.click();
        act(it, "mail", "E-mail „" + t2.name + "“ otevřen v poštovním programu"); K.touch(ui.id); return;
      }
      dropDraft(ui.id, mkey(ui.view));
      if (t2.key === "smlouvy") { var rd = DOCS.filter(function (d) { return it.docs[d.key].s === "ready"; }); rd.forEach(function (d) { it.docs[d.key].s = "sent"; it.docs[d.key].at = stamp(); }); if (rd.length) act(it, "doc", "Smluvní dokumentace odeslána klientovi (" + rd.length + ")"); }
      var i = ui.view.i; if (i == null) { it.mails.unshift({ tpl: t2.key, s: "queued", at: stamp(), how: "ručně" }); i = 0; }
      Object.assign(it.mails[i], { s: "sent", at: stamp(), subject: v.subject, body: v.body });
      act(it, "mail", "E-mail „" + t2.name + "“ označen jako odeslaný" + (v.to ? " (" + v.to + ")" : "")); ui.view = null; K.toast("Označeno jako odeslané"); return refresh(true);
    }
    if (a === "tpl-edit") { ui.view = { type: "tpl", key: b.dataset.tpl }; return fill(ui.id); }
    if (a === "tpl-ins") { var ta = sheet.querySelector("#cdt_b"), p = "{{" + b.dataset.p + "}}", s0 = ta.selectionStart; ta.value = ta.value.slice(0, s0) + p + ta.value.slice(ta.selectionEnd); ta.focus(); ta.selectionStart = ta.selectionEnd = s0 + p.length; keepTpl(); return; }
    if (a === "tpl-save") { cfg.tpl[b.dataset.tpl] = { subject: sheet.querySelector("#cdt_s").value, body: sheet.querySelector("#cdt_b").value }; saveCfg(); K.toast("Šablona uložena"); ui.view = null; tplDraft = null; return fill(ui.id); }
    if (a === "tpl-reset") { delete cfg.tpl[b.dataset.tpl]; saveCfg(); K.toast("Vráceno výchozí znění"); tplDraft = null; return fill(ui.id); }
    if (a === "note-add") { var n0 = sheet.querySelector("#cd_note"), tx = n0.value.trim(); if (!tx) { n0.focus(); return; } act(it, "note", tx); dropDraft(ui.id, "note"); K.toast("Poznámka přidána"); return refresh(true); }
  });
  sheet.addEventListener("change", function (e) {
    var it = cur(); if (!it) return;
    ensure(it, K.find(ui.id).c);
    var t = e.target;
    if (t.matches("[data-chk]")) {
      var st = STAGES[K.find(ui.id).c].key, i = +t.dataset.chk, ln = C && C.linked(st, i);
      if (ln) return C.set(ui.id, ln.k, t.checked);
      (it.checks[st] = it.checks[st] || [])[i] = t.checked; return refresh(true);
    }
    if (t.matches("[data-own]")) { S.assign(ui.id, t.value); return; }
    if (t.matches("[data-due]")) {      // ukládá se jen upravené pole, druhé mohl mezitím změnit někdo jiný
      if (t.dataset.due === "note") { S.plan(ui.id, it.due, t.value); return; }
      dueLater = { id: ui.id, v: t.value }; clearTimeout(dueT); dueT = setTimeout(function () { if (!half(t)) saveDue(); }, 900); return;
    }
    if (t.matches("[data-auto]")) { if (t.dataset.auto === "__docs") cfg.autoDocs = t.checked; else cfg.auto[t.dataset.auto] = t.checked; saveCfg(); K.toast(t.checked ? "Automatizace zapnuta" : "Automatizace vypnuta"); return; }
    if (t.matches("[data-f]")) {
      var k = t.dataset.f, F = fields(it)[k], v = t.value.trim(), old = val(it, k);
      if (F.n || k === "term") { v = v === "" ? "" : Number(String(v).replace(/[^\d]/g, "")); if (v !== "" && !isFinite(v)) v = old; }
      if ((k === "vykup" || k === "fee" || k === "name" || k === "car") && (v === "" || v === 0)) { t.value = old; K.toast("Toto pole nemůže být prázdné"); return; }
      var er = sheet.querySelector('[data-err="' + k + '"]'); if (er) er.textContent = wrong(k, v);      // jen upozornění, hodnota se uloží
      if (String(v) === String(old)) return;
      it[k] = v; act(it, "edit", F.l + ": " + (v === "" ? "smazáno" : F.opts ? (F.opts.filter(function (o) { return String(o[0]) === String(v); })[0] || [0, v])[1] : v));
      t.closest(".cd-field").classList.toggle("is-empty", v === "");
      K.touch(ui.id);
      if (k === "line") fill(ui.id);      // jiná řada = jiné popisky polí; ostatní pole překreslí změna po opuštění
    }
  });

  // Datum psané na klávesnici hlásí prohlížeč po každé číslici roku a prázdné, když se část maže. Uloží se až hotové.
  var dueT = 0, dueLater = null, yearOk = function (v) { return !v || +v.slice(0, 4) >= 2020 && +v.slice(0, 4) <= 2100; };
  var half = function (el) { return !!(el.validity && el.validity.badInput) || !yearOk(el.value); };
  function saveDue() {
    clearTimeout(dueT); var p = dueLater, f = p && K.find(p.id); if (!f || !yearOk(p.v)) return;
    dueLater = null; S.plan(p.id, p.v, f.item.dueNote);
  }
  sheet.addEventListener("focusout", function (e) {
    var el = e.target; if (!el.dataset || el.dataset.due !== "date") return;
    var y = el.value ? +el.value.slice(0, 4) : 0, f = K.find((dueLater || ui).id);
    if (y >= 20 && y < 100) { el.value = 2000 + y + el.value.slice(4); dueLater = { id: (dueLater || ui).id, v: el.value }; }      // rok zapsaný dvěma číslicemi
    if (half(el)) { clearTimeout(dueT); dueLater = null; el.value = (f && f.item.due) || ""; K.toast("Datum není úplné, termín jsme nezměnili."); return; }
    saveDue();
  });
  S.on("leave", function () { var el = sheet.querySelector('[data-due="date"]'); if (!(dueLater && el && ui.id === dueLater.id && half(el))) saveDue(); });
  // zavřená úprava šablony: rozepsané znění se zahodí, ale dá se vrátit
  function dropTpl() {
    var d = tplDraft, t = tplByKey(d.key), was = t && tplText(t); tplDraft = null;
    if (!t || d.subject === was.subject && d.body === was.body) return;
    var id = ui.id; K.toast("Rozepsané znění šablony se neuložilo", function () { if (K.current() !== id) K.open(id); ui.tab = "maily"; ui.view = { type: "tpl", key: d.key }; tplDraft = d; fill(id); });
  }
  function keepTpl() { if (ui.view && ui.view.type === "tpl") tplDraft = { key: ui.view.key, subject: sheet.querySelector("#cdt_s").value, body: sheet.querySelector("#cdt_b").value }; }
  sheet.addEventListener("input", function (e) {      // rozepsaný text se průběžně drží v této záložce prohlížeče
    var t = e.target; if (!ui.id) return;
    if (t.dataset.draft) { if (t.value.trim()) draft(ui.id)[t.dataset.draft] = t.value; else delete draft(ui.id)[t.dataset.draft]; saveDrafts(); }
    else if (t.id === "cdt_s" || t.id === "cdt_b") keepTpl();
    else if (t.dataset.m && ui.view && ui.view.type === "mail") { draft(ui.id)[mkey(ui.view)] = mailVals(); saveDrafts(); }
  });
  sheet.addEventListener("keydown", function (e) { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && e.target.id === "cd_note") { e.preventDefault(); sheet.querySelector('[data-act="note-add"]').click(); } });
  var aresRow = null;
  function loadAres(it, b) {
    var id = it.id, box = function () { return ui.id === id && sheet.querySelector("#cdAres"); }, put = function (h) { var x = box(); if (x) x.innerHTML = h; };
    b.disabled = true; put("Načítám z ARES…"); aresRow = null;
    S.ares((sheet.querySelector('[data-f="ico"]') || {}).value || it.ico).then(function (r) {
      aresRow = r; b.disabled = false;
      put("<div><strong>" + esc(r.name) + "</strong><span>" + esc(r.city || "sídlo neuvedeno") + (r.ended ? " · <b>zaniklý subjekt</b>" : "") + "</span></div>" + (r.name === it.name && r.city === it.city ? "<em>Souhlasí s případem</em>" : btn("btn-primary", "ares-use", "Doplnit do případu")));
    }, function (e) { b.disabled = false; put('<span class="bad">' + esc(e.message) + "</span>"); });
  }

  window.AKcase = {
    fill: fill,
    reset: function (id, tab) {
      if (ui.id !== id || tab) { ui.id = id; ui.tab = "prehled"; ui.view = null; aresRow = null; }
      var f = K.find(id); if (!f || !tab) return;
      ensure(f.item, f.c);
      if (tab === "mail") { var qi = f.item.mails.map(function (m) { return m.s; }).indexOf("queued"); ui.tab = "maily"; ui.view = { type: "mail", tpl: (TPL.filter(function (x) { return x.stage === f.key; })[0] || TPL[0]).key }; if (qi >= 0) ui.view = mview(f.item, qi); }
      else if (/^fill:/.test(tab)) { ui.tab = "udaje"; ui.focus = '[data-f="' + tab.slice(5) + '"]'; }
      else if (tab === "plan") ui.focus = '[data-due="note"]';
      else ui.tab = tab;
    },
    back: function () { if (!ui.view) return false; ui.view = null; fill(ui.id); return true; },
    docs: DOCS, templates: TPL
  };
})();
