/* =========================================================================
   CashAuto — případy v administraci: data, ukládání a výpočty (admin.html)
   Jediné místo, které případy drží a ukládá. Nic nevykresluje; obrazovky (kanban.js,
   admin-today.js, admin-tools.js, case-detail.js) si berou data odtud a hlásí změny přes touch().

   OSTRÝ režim (Supabase)
   • Ukládá se vždy jen případ, který se změnil, a jen změněné sloupce.
   • Před zápisem se kontroluje, zda případ mezitím nezměnil jiný správce (updated_at). Pokud ano,
     změny se sloučí po jednotlivých polích — nikdo nikomu nic nepřepíše.
   • Každých 30 s a při návratu na záložku se načtou změny ostatních; nové žádosti se ohlásí.
   • Neuložené změny přežijí odhlášení i výpadek (sessionStorage této záložky).
   UKÁZKA: stav žije jen v localStorage tohoto prohlížeče.

   Pole navíc, která administrace ukládá k případu (sloupec data):
     owner, ownerName … kdo případ řeší · due, dueNote … termín a další krok · stageAt … od kdy je ve fázi
     closed {r, note, at, by, stage} … uzavřeno bez obchodu · control {krok: {at, by}}, payout [{id, name, at}] … kontrola případu
   ========================================================================= */
(function () {
  "use strict";
  var AK = window.AK || {}, B = window.AKbackend, LN = window.AKline;
  if (!AK.pipeline || !document.getElementById("pipelineBoard")) return;
  var LIVE = !!(B && B.live), STORE = "ak_pipeline_v4", DAY = 864e5, NB = "\u00A0";
  var META = { id: 1, line: 1, _stage: 1, _pos: 1, _created: 1, _updated: 1 };

  // ---------- fáze ----------
  var SHORT = { lead: "Lead", call: "Call", scoring: "Posouzení", technik: "Technik", approval: "Schválení", insurance: "Pojištění", done: "Hotovo" };
  // po kolika dnech bez posunu se případ ozve v seznamu „Dnes“ (lead: první kontakt do jednoho dne; hotovo: výplata již do 72 hodin)
  var LIMIT = { lead: 1, call: 2, scoring: 2, technik: 5, approval: 5, insurance: 7, done: 3 };
  var NEXT = {
    lead: "Na řadě je první telefonát s klientem.",
    call: "Ověřte údaje ze žádosti telefonátem.",
    scoring: "Zkontrolujte návrh výkupní ceny a schvalte rozmezí.",
    technik: "Technik zkontroluje stav a doklady podle checklistu.",
    approval: "Připravte smluvní dokumentaci a proveďte identifikaci a kontrolu klienta.",
    insurance: "Klient dokládá pojištění; poskytněte součinnost při převodu.",
    done: "Přepis a podpis jsou hotové. Výplatu schvalují dvě osoby."
  };
  var STAGES = AK.pipeline.map(function (c, i) {
    return { key: c.key, n: i + 1, label: String(c.label).replace(/^\d+\s*·\s*/, "").replace(/\s*—\s*hotovo$/i, ""), short: SHORT[c.key] || c.label, limit: LIMIT[c.key] || 5 };
  });
  var IDX = {}; STAGES.forEach(function (s, i) { IDX[s.key] = i; });
  var LOST = [["rozmyslel", "Klient si to rozmyslel"], ["nedovolali", "Klienta se nepodařilo zastihnout"], ["nabidka", "Nabídka klientovi nevyhovovala"], ["predmet", "Vozidlo nebo stroj nesplňuje podmínky"],
    ["ico", "Není podnikatel nebo nemá IČO"], ["jinak", "Klient zvolil jinou možnost"], ["duplicita", "Duplicitní žádost"], ["jine", "Jiný důvod"]];
  var LABEL = { name: "Název / jméno", ico: "IČO", contact: "Kontaktní osoba", phone: "Telefon", email: "E-mail", city: "Sídlo / město", car: "Vozidlo / stroj", year: "Rok výroby", km: "Nájezd / motohodiny", spz: "SPZ", vin: "VIN / výrobní číslo",
    market: "Odhad hodnoty", vykup: "Výkupní cena", fee: "Měsíční rezervační poplatek", term: "Doba rezervace", risk: "Riziko", segment: "Segment / typ", channel: "Kanál", owner: "Kdo řeší", due: "Termín", dueNote: "Další krok", stage: "Fáze", docs: "Stav dokumentu" };
  // co má být u případu vyplněné, než opustí danou fázi
  var NEED = { lead: ["phone", "ico"], call: ["phone", "email", "ico"], scoring: ["market", "year"], technik: ["phone", "city"], approval: ["ico", "city", "year", "vin", "km", "email"], insurance: ["vin", "email"], done: [] };

  // ---------- pomocné ----------
  var pad = function (n) { return (n < 10 ? "0" : "") + n; };
  var nowIso = function () { return new Date().toISOString(); };
  var ts = function (iso) { var t = iso ? Date.parse(iso) : NaN; return isNaN(t) ? 0 : t; };
  var czk = function (n) { return Number(n || 0).toLocaleString("cs-CZ").replace(/\s/g, NB) + NB + "Kč"; };
  var czkM = function (n) { n = Number(n || 0); return n >= 1e6 ? (n / 1e6).toLocaleString("cs-CZ", { maximumFractionDigits: n >= 1e7 ? 1 : 2 }) + NB + "mil." + NB + "Kč" : czk(n); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var norm = function (s) { return String(s == null ? "" : s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); };
  var digits = function (s) { return String(s == null ? "" : s).replace(/\D/g, ""); };
  var plural = function (n, one, few, many) { return n === 1 ? one : n > 1 && n < 5 ? few : many; };
  var dayKey = function (d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  var today = function () { return dayKey(new Date()); };
  var addDays = function (n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return dayKey(d); };
  function dateText(iso) { var d = new Date(iso); return isNaN(d) ? "" : d.getDate() + "." + NB + (d.getMonth() + 1) + "." + NB + d.getFullYear(); }
  function stamp(iso) { var d = iso ? new Date(iso) : new Date(); return isNaN(d) ? "" : dateText(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  // „23. 12. 2026 19:05“ → čas (starší záznamy historie nemají strojový čas)
  function parseStamp(t) { var m = /^(\d+)\.\s*(\d+)\.\s*(\d{4})(?:\s+(\d+):(\d+))?/.exec(String(t || "").replace(/\u00A0/g, " ")); return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 12), +(m[5] || 0)).getTime() : 0; }
  // JSON se seřazenými klíči: databáze pořadí klíčů nezachovává, porovnává se proto obsah
  function canon(v) {
    if (v === undefined) return "";
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(function (x) { return canon(x) || "null"; }).join(",") + "]";
    return "{" + Object.keys(v).filter(function (k) { return v[k] !== undefined; }).sort().map(function (k) { return JSON.stringify(k) + ":" + canon(v[k]); }).join(",") + "}";
  }
  var clone = function (v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); };

  // ---------- stav ----------
  var cols = STAGES.map(function (s) { return { key: s.key, items: [] }; });
  var staff = [], base = {}, dirty = {}, busy = {}, tries = {}, since = "", loaded = !LIVE, loadError = "", changed = false;
  var subs = { change: [], status: [], lead: [], move: [], note: [], leave: [] };
  function on(ev, fn) { subs[ev].push(fn); }
  function emit(ev, a, b, c, d) { subs[ev].forEach(function (fn) { try { fn(a, b, c, d); } catch (e) { if (window.console) console.error(e); } }); }
  function find(id) {
    for (var c = 0; c < cols.length; c++) for (var i = 0; i < cols[c].items.length; i++) if (cols[c].items[i].id === id) return { c: c, i: i, item: cols[c].items[i], key: cols[c].key };
    return null;
  }
  function all() { var out = []; cols.forEach(function (c, ci) { c.items.forEach(function (it) { out.push({ it: it, key: c.key, c: ci }); }); }); return out; }
  var sess = function () { return (B && B.session && B.session()) || null; };
  var me = function () { var s = sess(); return s ? { id: s.user.id, name: s.profile.name || String(s.user.email || "").split("@")[0] } : { id: "", name: "" }; };
  var byPos = function (a, b) { return (a._pos || 0) - (b._pos || 0) || ts(b._created) - ts(a._created); };
  function act(it, kind, text) { (it.activity = it.activity || []).unshift({ t: stamp(), at: nowIso(), k: kind, x: text, by: me().name }); if (it.activity.length > 80) it.activity.length = 80; }

  // ---------- výpočty nad případem ----------
  var created = function (it) { return it._created || it.created || ""; };
  function stageSince(it, key) {
    if (it.stageAt) return it.stageAt;
    if (key === "lead") return created(it);
    var a = (it.activity || []).filter(function (x) { return x.k === "stage"; })[0], t = a ? ts(a.at) || parseStamp(a.t) : 0;
    return t ? new Date(t).toISOString() : it._updated || created(it);
  }
  var ageDays = function (iso) { var t = ts(iso); return t ? Math.max(0, (Date.now() - t) / DAY) : 0; };
  function ageShort(d) { return d < 1 / 24 ? Math.max(1, Math.round(d * 1440)) + NB + "min" : d < 1 ? Math.floor(d * 24) + NB + "h" : Math.floor(d) + NB + "d"; }
  function ageLong(d) {
    if (d < 1 / 24) { var m = Math.max(1, Math.round(d * 1440)); return m + NB + plural(m, "minutu", "minuty", "minut"); }
    if (d < 1) { var h = Math.floor(d * 24); return h + NB + plural(h, "hodinu", "hodiny", "hodin"); }
    var n = Math.floor(d); return n + NB + plural(n, "den", "dny", "dní");
  }
  var isLost = function (it) { return !!(it.closed && it.closed.at); };
  // platná schválení výplaty: každý člověk jednou a jen lidé, kteří jsou mezi správci
  function approvals(it) {
    var seen = {}, known = {}; staff.forEach(function (s) { known[s.id] = 1; });
    return (it.payout || []).filter(function (x) { if (!x || !x.id || seen[x.id] || (staff.length && !known[x.id])) return false; seen[x.id] = 1; return true; });
  }
  var paid = function (it) { return approvals(it).length >= 2 || !!((it.checks || {}).done || [])[2]; };
  // ok · warn (blíží se hranice) · late (stojí déle, než je obvyklé)
  function pace(it, key) {
    if (isLost(it) || (key === "done" && paid(it))) return "ok";
    var d = ageDays(stageSince(it, key)), lim = STAGES[IDX[key]].limit;
    return d > lim ? "late" : d > lim * 0.6 ? "warn" : "ok";
  }
  function dueState(it) { if (!it.due) return ""; var t = today(); return it.due < t ? "late" : it.due === t ? "today" : "later"; }
  function dueText(it) {
    if (!it.due) return "";
    var p = it.due.split("-"), d = Math.round((new Date(+p[0], p[1] - 1, +p[2], 12) - new Date(new Date().setHours(12, 0, 0, 0))) / DAY);
    return d === 0 ? "dnes" : d === 1 ? "zítra" : d === -1 ? "včera" : +p[2] + "." + NB + +p[1] + ".";
  }
  var has = function (it, k) { var v = it[k]; return k === "market" ? !!(v || it.vykup) : !(v == null || v === "" || (v === 0 && k !== "km")); };
  function missing(it, key) { return (NEED[key] || []).filter(function (k) { return !has(it, k); }); }
  function dupes(it) {
    var ph = digits(it.phone).slice(-9), em = norm(it.email).trim(), ic = digits(it.ico), out = [];
    all().forEach(function (x) {
      var o = x.it; if (o === it || o.id === it.id) return;
      var why = ic.length === 8 && digits(o.ico) === ic ? "stejné IČO" : em && norm(o.email).trim() === em ? "stejný e-mail" : ph.length === 9 && digits(o.phone).slice(-9) === ph ? "stejný telefon" : "";
      if (why) out.push({ id: o.id, name: o.name, key: x.key, why: why, lost: isLost(o) });
    });
    return out;
  }
  var ownerName = function (it) { if (!it.owner) return ""; var p = staff.filter(function (s) { return s.id === it.owner; })[0]; return p ? p.name : it.ownerName || "Správce"; };
  var initials = function (n) { var p = String(n || "").trim().split(/\s+/); return ((p[0] || "").charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : "")).toUpperCase(); };
  // proč je případ dnes na řadě (nejdůležitější důvod první); prázdné = nic se neděje
  function reasons(it, key) {
    if (isLost(it)) return [];
    var out = [], ds = dueState(it), age = ageDays(stageSince(it, key)), st = STAGES[IDX[key]], calls = (it.activity || []).filter(function (a) { return a.k === "call"; }).length;
    if (ds === "late") out.push({ k: "due", hot: 1, x: "Termín " + dueText(it) + (it.dueNote ? " · " + it.dueNote : "") });
    else if (ds === "today") out.push({ k: "due", x: "Dnes" + (it.dueNote ? " · " + it.dueNote : "") });
    if (key === "lead" && !ds) out.push({ k: "lead", hot: age > 1, x: (calls ? "Zkusit zavolat znovu" : "Nová žádost, ještě jsme nevolali") + " · čeká " + ageLong(age) });
    var q = (it.mails || []).filter(function (m) { return m.s === "queued"; }).length;
    if (key !== "lead" && !ds && pace(it, key) === "late") out.push({ k: "stuck", hot: age > st.limit * 2, x: key === "done" ? "Výplata ještě není schválená · " + ageLong(age) + " od podpisu" : "Bez posunu " + ageLong(age) + " · " + st.label });
    if (q) out.push({ k: "mail", x: q === 1 ? "E-mail čeká na odeslání" : q + " " + plural(q, "e-mail", "e-maily", "e-mailů") + " k odeslání" });
    var miss = key === "lead" ? [] : missing(it, key);
    if (miss.length) out.push({ k: "miss", x: "Chybí: " + miss.map(function (k) { return LABEL[k]; }).join(", ") });
    return out;
  }

  // ---------- sloučení souběžných úprav ----------
  var isObj = function (v) { return v && typeof v === "object" && !Array.isArray(v); };
  function mergeList(b, m, t) {
    var has2 = function (list, x) { var c = canon(x); return list.some(function (y) { return canon(y) === c; }); };
    var flat = b.concat(m, t).every(function (x) { return x == null || typeof x !== "object"; });
    if (flat) {      // odškrtnuté položky podle pořadí; nevyplněné místo je totéž co neodškrtnuté
      var at = function (l, i) { return l[i] == null ? false : l[i]; }, out = [];
      for (var i = 0; i < Math.max(m.length, t.length); i++) out.push(at(m, i) === at(b, i) ? at(t, i) : at(m, i));
      return out;
    }
    var fresh = m.filter(function (x) { return !has2(b, x); });
    t.forEach(function (x) { if (!has2(b, x) && !has2(fresh, x)) fresh.push(x); });
    fresh = fresh.filter(function (x, i) { return !(x && x.id) || !fresh.some(function (y, j) { return j < i && y && y.id === x.id; }); });      // schválení výplaty: jeden člověk jednou
    fresh.sort(function (x, y) { return ts(y && y.at) - ts(x && x.at); });
    return fresh.concat(b.filter(function (x) { return has2(m, x) && has2(t, x); }));
  }
  var LISTS = { activity: 1, mails: 1, payout: 1 }, BOXES = { checks: 1, docs: 1, control: 1 };
  function merge3(b, m, t, path, clash) {
    var out = {}, keys = {};
    [b, m, t].forEach(function (o) { Object.keys(o || {}).forEach(function (k) { keys[k] = 1; }); });
    Object.keys(keys).forEach(function (k) {
      var vb = (b || {})[k], vm = (m || {})[k], vt = (t || {})[k], cb = canon(vb), cm = canon(vm), ct = canon(vt), v;
      if (!path && LISTS[k]) { vb = vb || []; vm = vm || []; vt = vt || []; }          // prázdné se neukládá, chybějící seznam je prázdný seznam
      if (path === "checks") { vb = vb || []; vm = vm || []; vt = vt || []; }
      if (!path && BOXES[k]) { vb = vb || {}; vm = vm || {}; vt = vt || {}; }
      if (cm === ct || cm === cb) v = vt;
      else if (ct === cb) v = vm;
      else if (Array.isArray(vm) && Array.isArray(vt)) v = mergeList(Array.isArray(vb) ? vb : [], vm, vt);
      else if (isObj(vm) && isObj(vt)) v = merge3(isObj(vb) ? vb : {}, vm, vt, path || k, clash);
      else { v = vm; if (LABEL[path || k] && (path !== "docs" || k === "s")) clash.push({ k: path || k, mine: vm, theirs: vt }); }
      if (v !== undefined) out[k] = v;
    });
    return out;
  }

  // ---------- řádek databáze ↔ případ ----------
  // Žádost z webu může vložit kdokoliv, i mimo náš formulář. Data z databáze proto projdou touto kontrolou:
  // co nemá správný tvar, se zahodí nebo převede, aby jeden vadný řádek nezastavil celou administraci.
  var TEXTS = ["name", "car", "contact", "ico", "phone", "email", "city", "segment", "channel", "purpose", "spz", "vin", "risk", "owner", "ownerName", "dueNote", "stageAt", "created"];
  var DOCST = { ready: "připraveno", sent: "odesláno klientovi", signed: "podepsáno" };
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var flat = function (o) { Object.keys(o).forEach(function (k) { if (o[k] !== null && typeof o[k] === "object") delete o[k]; }); return o; };      // záznam = jen texty, čísla, ano/ne
  var num = function (v) { v = typeof v === "string" ? Number(v.replace(/\s/g, "").replace(",", ".")) : v; return typeof v === "number" && isFinite(v) ? v : 0; };
  function tidy(d) {
    if (!isObj(d)) return {};
    Object.keys(LISTS).forEach(function (k) { if (d[k] === undefined) return; d[k] = Array.isArray(d[k]) ? d[k].filter(isObj).map(flat) : []; if (!d[k].length) delete d[k]; });
    Object.keys(BOXES).forEach(function (k) {
      if (d[k] === undefined) return; if (!isObj(d[k])) { delete d[k]; return; }
      Object.keys(d[k]).forEach(function (x) {
        var v = d[k][x];
        if (k === "checks") { if (Array.isArray(v) && Array.from(v).some(Boolean)) d[k][x] = Array.from(v, Boolean); else delete d[k][x]; }
        else if (k === "docs") { if (!isObj(v) || !own(DOCST, flat(v).s)) delete d[k][x]; }      // „nepřipraveno“ je výchozí stav a neukládá se
        else if (isObj(v)) flat(v); else delete d[k][x];
      });
      if (!Object.keys(d[k]).length) delete d[k];
    });
    if (d.mails) d.mails = d.mails.filter(function (m) { return typeof m.tpl === "string"; });
    if (d.closed !== undefined && !(isObj(d.closed) && flat(d.closed).at)) delete d.closed;
    if (d.due !== undefined && !(typeof d.due === "string" && /^\d{4}-\d\d-\d\d$/.test(d.due))) delete d.due;
    TEXTS.forEach(function (k) { if (d[k] == null || typeof d[k] === "string") return; if (typeof d[k] === "object") delete d[k]; else d[k] = String(d[k]); });
    ["vykup", "fee", "market"].forEach(function (k) { if (d[k] != null) d[k] = num(d[k]); });
    ["year", "km", "term"].forEach(function (k) { if (d[k] != null && typeof d[k] === "object") delete d[k]; });
    return d;
  }
  // Kopie bez klíče __proto__ (choval by se jako skryté vlastnosti) a bez hlubokého vnoření (zahltilo by prohlížeč).
  var lossy = false;
  function copy(v, depth) {
    if (v === null || typeof v !== "object") return v;
    if (depth > 6) { lossy = true; return null; }
    if (Array.isArray(v)) return v.map(function (x) { return copy(x, depth + 1); });
    var o = {}; Object.keys(v).forEach(function (k) { if (k === "__proto__") lossy = true; else o[k] = copy(v[k], depth + 1); }); return o;
  }
  // řádek, na který ještě žádný správce nesáhl, nemůže mít schválení ani splněné kroky
  var STAFF_ONLY = ["control", "payout", "checks", "docs", "mails", "closed"];
  function cleanData(row) {
    lossy = !isObj(row.data); var d = lossy ? {} : copy(row.data, 0), raw = canon(d);
    if (row.stage === "lead" && row.updated_at === row.created_at) STAFF_ONLY.forEach(function (k) { delete d[k]; });
    // cut: v databázi zatím zůstává původní podoba; první uložení případu ji přepíše vyčištěnou
    tidy(d); return { d: d, cut: lossy || canon(d) !== raw };
  }
  function clean(row) {
    var c; try { c = cleanData(row); } catch (e) { c = { d: { name: "Nečitelná žádost" }, cut: false }; }      // vadný řádek nesmí zastavit ostatní
    return { id: row.id, stage: IDX[row.stage] == null ? "lead" : row.stage, position: row.position, line: row.line, data: c.d, cut: c.cut, created_at: row.created_at, updated_at: row.updated_at };
  }
  function dataOf(it) { var d = {}; Object.keys(it).forEach(function (k) { if (!META[k]) d[k] = it[k]; }); return tidy(clone(d)); }
  var DEF = { name: "Bez názvu", car: "", vykup: 0, fee: 0, segment: "", channel: "", risk: "low" };
  function fillItem(it, row) {     // objekt zůstává stejný, aby na něj otevřený detail nepřestal ukazovat
    Object.keys(it).forEach(function (k) { delete it[k]; });
    Object.assign(it, clone(row.data) || {});
    Object.keys(DEF).forEach(function (k) { if (it[k] == null) it[k] = DEF[k]; });
    it.id = row.id; it.line = row.line || "auto"; it._pos = row.position || 0; it._created = row.created_at; it._updated = row.updated_at;
    return it;
  }
  function keep(row) { base[row.id] = { stage: row.stage, position: row.position, line: row.line, data: clone(row.data) || {}, updated_at: row.updated_at, cut: !!row.cut }; }
  function putInto(it, key) {
    var f = find(it.id); if (f) cols[f.c].items.splice(f.i, 1);
    var l = cols[IDX[key] == null ? 0 : IDX[key]].items; l.push(it); l.sort(byPos);
  }
  // cizí nebo novější verze řádku + moje neuložené změny → sloučený případ
  function absorb(row) {
    var f = find(row.id);
    if (!f) { putInto(fillItem({}, row), row.stage); keep(row); return "new"; }
    var b = base[row.id], mineStage = f.key, clash = [];
    var minePos = f.item._pos, mineLine = f.item.line, mine = dataOf(f.item);
    var d = merge3(withDef(b.data), mine, withDef(row.data), "", clash);
    var pick = function (vb, vm, vt) { return vm === vb ? vt : vm; };
    var stage = pick(b.stage, mineStage, row.stage);
    if (mineStage !== b.stage && row.stage !== b.stage && row.stage !== mineStage) clash.push({ k: "stage", mine: STAGES[IDX[mineStage]].label, theirs: (STAGES[IDX[row.stage]] || {}).label });
    fillItem(f.item, { id: row.id, data: d, line: pick(b.line, mineLine, row.line), position: pick(b.position, minePos, row.position), created_at: row.created_at, updated_at: row.updated_at });
    putInto(f.item, stage); keep(row);
    var who = function (v) { var p = staff.filter(function (s) { return s.id === v; })[0]; return p ? p.name : v ? "jiný správce" : "nikdo"; };
    clash.forEach(function (c) { var show = c.k === "owner" ? who : text; act(f.item, "info", "Souběžná úprava (" + LABEL[c.k] + "): zůstává „" + show(c.mine) + "“, jiný správce uložil „" + show(c.theirs) + "“"); });
    return clash.length ? "clash" : "ok";
  }
  function withDef(d) { var o = clone(d) || {}; Object.keys(DEF).forEach(function (k) { if (o[k] == null) o[k] = DEF[k]; }); return o; }
  var text = function (v) { return v == null || v === "" ? "prázdné" : typeof v === "object" ? "změna" : own(DOCST, String(v)) ? DOCST[v] : String(v); };

  // ---------- ukládání ----------
  var status = { state: LIVE ? "loading" : "demo", at: 0, msg: "" };
  function setStatus(state, msg) { status = { state: state, at: state === "saved" ? Date.now() : status.at, msg: msg || "" }; emit("status", status); }
  var count = function (o) { return Object.keys(o).length; };
  function unsaved() { return count(dirty) + count(busy); }
  var flushT = 0, retryT = 0, retryN = 0;
  function touch(id) {
    changed = true;
    if (!LIVE) { saveLocal(); emit("change", id); return; }
    if (id) dirty[id] = 1;
    clearTimeout(flushT); flushT = setTimeout(flush, 350);
    if (status.state !== "error") setStatus("saving");
    emit("change", id);
  }
  function saveLocal() { try { localStorage.setItem(STORE, JSON.stringify({ cols: cols })); } catch (e) { /* soukromé okno: stav drží jen do zavření stránky */ } }
  function settle() {
    if (unsaved()) return;
    retryN = 0; try { sessionStorage.removeItem(skey()); } catch (e) { /* bez úložiště */ }
    setStatus("saved"); waiting.splice(0).forEach(function (fn) { fn(true); });
  }
  function flush() { clearTimeout(flushT); clearTimeout(retryT); Object.keys(dirty).forEach(function (id) { if (!busy[id]) saveOne(id); }); }
  function saveOne(id) {
    var f = find(id), b = base[id]; delete dirty[id];
    if (!f || !b) return settle();
    var d = dataOf(f.item), p = {};
    if (f.key !== b.stage) p.stage = f.key;
    if ((f.item._pos || 0) !== (b.position || 0)) p.position = f.item._pos || 0;
    if ((f.item.line || "auto") !== (b.line || "auto")) p.line = f.item.line || "auto";
    if (canon(d) !== canon(b.data) || b.cut && count(p)) p.data = d;
    if (!count(p)) return settle();
    busy[id] = 1; setStatus("saving");
    B.cases.patch(id, p, b.updated_at).then(function (row) {
      if (row) { row = clean(row); tries[id] = 0; keep(row); f.item._updated = row.updated_at; delete busy[id]; if (dirty[id]) saveOne(id); else settle(); return; }
      // mezitím ho uložil někdo jiný (nebo případ zmizel)
      return B.cases.row(id).then(function (fresh) {
        delete busy[id];
        if (!fresh) { drop(id); emit("note", "Případ " + id + " už v databázi není."); emit("change"); return settle(); }
        var r = absorb(clean(fresh)); tries[id] = (tries[id] || 0) + 1;
        if (r === "clash") emit("note", id + ": stejný údaj upravil i jiný správce. Obě hodnoty najdete v historii případu.");
        emit("change", id);
        if (tries[id] > 6) { tries[id] = 0; throw new Error("Případ právě upravuje víc lidí."); }
        dirty[id] = 1; saveOne(id);
      });
    }).catch(function (e) {
      delete busy[id]; dirty[id] = 1; retryN++;
      setStatus("error", e.message);
      if (retryN === 1) emit("note", "Změny zatím nejsou uložené: " + e.message);
      if (e.code !== "no_session") { clearTimeout(retryT); retryT = setTimeout(flush, Math.min(60000, 3000 * Math.pow(2, Math.min(5, retryN - 1)))); }
    });
  }
  function drop(id) { var f = find(id); if (f) cols[f.c].items.splice(f.i, 1); delete base[id]; delete dirty[id]; delete busy[id]; }
  var waiting = [];
  // uložit hned a počkat na výsledek (před odhlášením); nejdéle ms
  function flushNow(ms) {
    if (!LIVE || !unsaved()) return Promise.resolve(true);
    return new Promise(function (ok) { var t = setTimeout(function () { stash(); ok(false); }, ms || 4000); waiting.push(function (v) { clearTimeout(t); ok(v); }); flush(); });
  }
  // neuložené změny přežijí odhlášení nebo pád spojení v této záložce
  var uid = "", skey = function () { return "ak_unsaved_" + (uid || me().id || "x"); };      // uid: klíč musí sedět i po odhlášení
  function stash() {
    if (!LIVE) return;
    var o = {}; Object.keys(dirty).concat(Object.keys(busy)).forEach(function (id) { var f = find(id); if (f && base[id]) o[id] = { b: base[id], stage: f.key, pos: f.item._pos, line: f.item.line, data: dataOf(f.item) }; });
    try { if (count(o)) sessionStorage.setItem(skey(), JSON.stringify(o)); else sessionStorage.removeItem(skey()); } catch (e) { /* bez úložiště */ }
  }
  function unstash() {
    var o = null; try { o = JSON.parse(sessionStorage.getItem(skey()) || "null"); sessionStorage.removeItem(skey()); } catch (e) { return; }
    if (!o) return;
    var n = 0;
    Object.keys(o).forEach(function (id) {
      var f = find(id), s = o[id]; if (!f || !base[id]) return;
      var server = { id: id, stage: f.key, position: f.item._pos, line: f.item.line, data: dataOf(f.item), created_at: f.item._created, updated_at: base[id].updated_at };
      fillItem(f.item, { id: id, data: s.data, line: s.line, position: s.pos, created_at: f.item._created, updated_at: f.item._updated }); putInto(f.item, s.stage);
      base[id] = s.b; absorb(server); dirty[id] = 1; n++;
    });
    if (n) { emit("note", "Obnovili jsme neuložené změny z minula (" + n + ")."); flush(); }
  }

  // ---------- načítání a změny ostatních ----------
  var lastFull = 0, lastPull = 0, pulling = null, newest = "";
  function pull(full) {
    if (!LIVE) return Promise.resolve();
    if (pulling) return pulling;
    full = full || !loaded || Date.now() - lastFull > 6e5;
    pulling = B.cases.rows(full ? "" : since).then(function (rows) {
      var first = !loaded, fresh = [], any = first;
      rows = rows.map(clean);
      var top = Date.now() + 3e5;                       // čas z budoucnosti neposouvá hranici dalšího načítání
      rows.forEach(function (r) {
        if (r.updated_at > newest && ts(r.updated_at) < top) newest = r.updated_at;
        var b = base[r.id];
        // známá verze, nebo opožděná odpověď se starší verzí, než jakou jsem mezitím sám uložil
        if (b && (b.updated_at === r.updated_at || r.updated_at < b.updated_at && ts(b.updated_at) < top)) return;
        if (busy[r.id]) return;                         // právě ho ukládám; případný rozdíl vyřeší odpověď serveru
        any = true;
        if (absorb(r) === "new" && !first && r.stage === "lead") fresh.push(find(r.id).item);
      });
      if (full) {
        var seen = {}; rows.forEach(function (r) { seen[r.id] = 1; });
        Object.keys(base).forEach(function (id) { if (!seen[id] && !busy[id] && !justMade[id]) { drop(id); any = true; } });
        justMade = {}; lastFull = Date.now();
      }
      // Hranici určují jen načtené řádky, nikdy vlastní uložení: jinak by se přeskočilo, co mezitím přišlo od ostatních.
      // Pět sekund přesahu pokryje zápisy, které databáze dokončila o chvíli později.
      if (newest) since = new Date(ts(newest) - 5000).toISOString();
      loaded = true; loadError = ""; lastPull = Date.now();
      if (first) unstash();
      if (!unsaved()) setStatus("saved");
      if (any) emit("change");
      if (fresh.length) emit("lead", fresh);
      newFaces(rows);
    }).catch(function (e) {
      loadError = e.message; if (!unsaved()) setStatus("offline", e.message);
      if (!loaded) emit("change");
      throw e;
    });
    var done = function () { pulling = null; };
    pulling.then(done, done);
    return pulling;
  }
  // seznam správců; znovu se načte, když se u případu objeví někdo, koho tahle záložka ještě nezná
  var asked = {};
  function loadStaff() { return B.listStaff().then(function (l) { staff = l; emit("change"); }, function () { asked = {}; }); }      // nepovedené načtení se zopakuje s dalším dotazem
  function newFaces(rows) {
    if (!staff.length) return void loadStaff();
    var known = {}, miss = false; staff.forEach(function (s) { known[s.id] = 1; });
    rows.forEach(function (r) { [r.data.owner].concat((r.data.payout || []).map(function (x) { return x.id; })).forEach(function (i) { if (i && typeof i === "string" && !known[i] && !asked[i]) { asked[i] = 1; miss = true; } }); });
    if (miss) loadStaff();
  }
  var quiet = function () { /* stav už hlásí ukazatel ukládání */ };
  var justMade = {};

  // ---------- změny ----------
  function placeAt(it, list, idx) {      // číslo pořadí jen pro přesunutou kartu; ostatní se nepřepisují
    var p = list[idx - 1], n = list[idx + 1];
    if (!p && !n) { it._pos = 0; return; }
    if (!p) { it._pos = (n._pos || 0) - 10; return; }
    if (!n) { it._pos = (p._pos || 0) + 10; return; }
    var a = p._pos || 0, b = n._pos || 0;
    if (b - a > 1) { it._pos = Math.floor((a + b) / 2); return; }
    list.forEach(function (x, i) { var v = i * 10; if (x._pos !== v) { x._pos = v; if (x !== it) touch(x.id); } });
  }
  function move(id, toKey, toIdx, undo) {
    var f = find(id), tc = IDX[toKey]; if (!f || tc == null) return null;
    var from = { key: f.key, i: f.i, stageAt: stageSince(f.item, f.key) };
    cols[f.c].items.splice(f.i, 1);
    var list = cols[tc].items;
    if (toIdx == null || toIdx > list.length) toIdx = list.length;
    if (toIdx < 0) toIdx = 0;
    list.splice(toIdx, 0, f.item);
    if (from.key === toKey && from.i === toIdx) return null;
    placeAt(f.item, list, toIdx);
    if (from.key !== toKey) {
      f.item.stageAt = undo && undo.stageAt ? undo.stageAt : nowIso();
      emit("move", f.item, from.key, toKey, !!undo);
    }
    touch(id);
    return from;
  }
  function create(d, note) {
    var item = Object.assign({}, DEF, d), line = item.line || "auto"; delete item.line; delete item.id;
    item.stageAt = nowIso();
    act(item, "info", "Případ založen ručně" + (item.channel ? " · " + item.channel : "")); if (note) act(item, "note", note);
    var top = cols[0].items[0], pos = top ? Math.min(0, (top._pos || 0) - 10) : 0;
    if (!LIVE) {
      var nums = all().map(function (x) { return +digits(x.it.id.split("-")[1]) || 0; });
      item.id = "AK-" + (Math.max.apply(null, nums.concat(5999)) + 1); item.line = line; item._pos = pos; item._created = nowIso();
      cols[0].items.unshift(item); touch(item.id); return Promise.resolve(item);
    }
    return B.cases.create({ stage: "lead", position: pos, line: line, data: item }).then(function (row) { justMade[row.id] = 1; if (!find(row.id)) absorb(clean(row)); emit("change", row.id); return find(row.id).item; });
  }
  function assign(id, who) {
    var f = find(id); if (!f) return;
    var p = staff.filter(function (s) { return s.id === who; })[0];
    if ((f.item.owner || "") === (who || "")) return;
    if (p) { f.item.owner = p.id; f.item.ownerName = p.name; } else { delete f.item.owner; delete f.item.ownerName; }
    act(f.item, "edit", p ? "Řeší: " + p.name : "Bez řešitele"); touch(id);
  }
  function plan(id, date, note) {
    var f = find(id); if (!f) return;
    var it = f.item; date = date || ""; note = String(note || "").trim();
    if ((it.due || "") === date && (it.dueNote || "") === note) return;
    if (date) it.due = date; else delete it.due;
    if (note) it.dueNote = note; else delete it.dueNote;
    act(it, "edit", date ? "Další krok " + dateText(date) + (note ? ": " + note : "") : note ? "Další krok: " + note : "Další krok hotový"); touch(id);
  }
  function lose(id, r, note) {
    var f = find(id); if (!f) return;
    var l = (LOST.filter(function (x) { return x[0] === r; })[0] || LOST[LOST.length - 1]);
    f.item.closed = { r: l[0], note: String(note || "").trim(), at: nowIso(), by: me().name, stage: f.key }; delete f.item.due; delete f.item.dueNote;
    act(f.item, "stage", "Uzavřeno bez obchodu: " + l[1] + (f.item.closed.note ? " — " + f.item.closed.note : "")); touch(id);
  }
  function reopen(id) { var f = find(id); if (!f || !isLost(f.item)) return; delete f.item.closed; f.item.stageAt = nowIso(); act(f.item, "stage", "Případ znovu otevřen ve fázi " + STAGES[f.c].label); touch(id); }
  // Je další krok o zavolání? („Zavolat po 15. hodině“ ano, „Klient má dovolenou“ nebo „Doložit povolení“ ne)
  var isCall = function (t) { return /(^|[^\p{L}])((za|do|ob|pro)?vol(at|ám|áme|ej|ejte|ání)(?!\p{L})|telefon(át|ov)|hovor)/iu.test(String(t || "")); };
  // Výsledek hovoru. Naplánovaný krok mění jen tehdy, když šlo o zavolání; prohlídka nebo podpis zůstávají v termínu.
  // Vrací "call" (nová žádost posunuta do další fáze), "kept" (jiný naplánovaný krok zůstal) nebo "".
  function call(id, res) {
    var f = find(id); if (!f) return ""; var it = f.item, other = !!(it.dueNote && !isCall(it.dueNote));
    act(it, "call", res === "ok" ? "Hovor: dovolali jsme se" : "Hovor: klient nezvedá");
    if (!other) { if (res === "ok") { delete it.due; delete it.dueNote; } else { it.due = addDays(1); it.dueNote = "Zavolat znovu"; } }
    if (res === "ok" && f.key === "lead") { move(id, "call", 0); return "call"; }
    touch(id); return other ? "kept" : "";
  }

  // ---------- veřejný registr ARES (jen podle IČO, na kliknutí) ----------
  function icoOk(v) { v = digits(v); if (v.length !== 8) return false; var sum = 0; for (var i = 0; i < 7; i++) sum += +v[i] * (8 - i); return (11 - sum % 11) % 10 === +v[7]; }
  function ares(ico) {
    ico = digits(ico);
    if (ico.length !== 8) return Promise.reject(new Error("IČO má mít 8 číslic."));
    return fetch("https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/" + ico, { headers: { Accept: "application/json" }, referrerPolicy: "no-referrer" }).then(function (r) {
      if (r.status === 404 || r.status === 400) throw new Error("IČO " + ico + " v ARES není.");
      if (!r.ok) throw new Error("ARES teď neodpovídá (" + r.status + ").");
      return r.json();
    }, function () { throw new Error("ARES se nepodařilo načíst. Zkontrolujte připojení."); }).then(function (j) {
      var osvc = /^10\d$/.test(String(j.pravniForma || ""));
      return { ico: ico, name: (j.obchodniJmeno || "") + (osvc ? " — OSVČ" : ""), city: ((j.sidlo || {}).textovaAdresa || "").trim(), osvc: osvc, ended: j.datumZaniku || "", since: j.datumVzniku || "" };
    });
  }

  // ---------- ukázková data ----------
  function seed() {
    var ages = { lead: [0.15, 0.7, 1.4, 2.2], call: [0.5, 1.3, 3.4], scoring: [0.4, 1.6, 3.1, 1.1], technik: [2.2, 6.5], approval: [1.2, 3.3, 7.4], insurance: [2.4, 8.2], done: [1.5, 9] };
    var n = 0, who = ["demo-staff", "demo-staff-2", "demo-staff-3"], nm = ["Ukázkový správce", "Ukázková kolegyně", "Ukázkový technik"];
    return AK.pipeline.map(function (c, ci) {
      return { key: c.key, items: c.items.map(function (x, i) {
        var it = Object.assign({}, x), a = (ages[c.key] || [])[i], d = a == null ? 1 + i : a;
        it._pos = i * 10; it.stageAt = new Date(Date.now() - d * DAY).toISOString(); it._created = new Date(Date.now() - (d + ci * 2.7 + (ci ? 0.4 : 0)) * DAY).toISOString();
        if (ci) { it.owner = who[n % 3]; it.ownerName = nm[n % 3]; }
        if (c.key === "call" && i === 1) { it.due = today(); it.dueNote = "Zavolat po 15. hodině"; }
        if (c.key === "technik" && i === 0) { it.due = addDays(2); it.dueNote = "Prohlídka u klienta"; }
        if (c.key === "scoring" && i === 0) { it.due = addDays(-1); it.dueNote = "Poslat orientační nabídku"; }
        if (c.key === "done" && i === 1) it.payout = [{ id: who[0], name: nm[0], at: it.stageAt }, { id: who[1], name: nm[1], at: it.stageAt }];
        // kontrola případu: co odpovídá fázi, ve které ukázkový případ je
        var ok = ci >= 4 ? ["biz", "asset", "purpose", "owner", "liens", "tech", "offer"] : ci >= 2 ? ["biz", "asset", "purpose"] : [];
        if (ci >= 5) ok = ok.concat(["ident", "docs", "regfee"]); if (ci === 6) ok = ok.concat(["kupni", "pujcka", "zpet", "ins"], i ? ["registr", "archive"] : []);
        if (ok.length) { it.control = {}; ok.forEach(function (k) { it.control[k] = { at: it.stageAt, by: it.ownerName }; }); }
        n++; return it;
      }) };
    });
  }
  function loadLocal() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE) || "null");
      if (!s || !Array.isArray(s.cols) || s.cols.length !== STAGES.length) return null;
      if (s.cols.some(function (c, i) { return c.key !== STAGES[i].key || !Array.isArray(c.items); })) return null;
      var fresh = {}; seed().forEach(function (c) { c.items.forEach(function (it) { fresh[it.id] = it; }); });
      s.cols.forEach(function (c) { c.items.forEach(function (it, i) { if (it._pos == null) it._pos = i * 10; if (!it.stageAt) it.stageAt = (fresh[it.id] || {}).stageAt || it.created || nowIso(); if (!it._created) it._created = it.created || (fresh[it.id] || {})._created || it.stageAt; }); });
      return s.cols;
    } catch (e) { return null; }
  }
  function resetDemo() { cols = seed(); changed = false; try { localStorage.removeItem(STORE); } catch (e) { /* nic */ } emit("change"); }

  // ---------- start ----------
  // rozepsaný termín z detailu se musí uložit dřív, než se posuzuje, jestli je něco neuložené
  ["beforeunload", "pagehide"].forEach(function (ev) { window.addEventListener(ev, function () { emit("leave"); }); });
  if (LIVE) {
    B.ready.then(function (s) {
      if (!s || s.role !== "staff") return;
      uid = s.user.id; try { sessionStorage.removeItem("ak_unsaved_x"); } catch (e) { /* bez úložiště */ }
      loadStaff();
      pull(true).catch(quiet);
      setInterval(function () { if (!document.hidden) pull().catch(quiet); }, 30000);
      document.addEventListener("visibilitychange", function () { if (document.hidden) { flush(); stash(); } else if (Date.now() - lastPull > 8000) pull().catch(quiet); });
      window.addEventListener("online", function () { flush(); pull().catch(quiet); });
      window.addEventListener("pagehide", stash);
      window.addEventListener("beforeunload", function (e) { if (!unsaved()) return; stash(); if (!me().id) return; flush(); e.preventDefault(); e.returnValue = ""; });      // po odhlášení se na nic neptat
    });
  } else {
    var saved = loadLocal(); cols = saved || seed(); changed = !!saved;
    if (B) {
      B.ready.then(function () { B.listStaff().then(function (l) { staff = l; emit("change"); }, quiet); });
      var added = 0;       // žádosti odeslané z formuláře v tomto prohlížeči → fáze „Nový lead“
      B.takeDemoApplications().forEach(function (a) { if (!find(a.id)) { cols[0].items.unshift(Object.assign({ _pos: -10 * (added + 1), _created: a.created }, a)); added++; } });
      if (added) { changed = true; saveLocal(); }
    }
  }

  window.AKstore = {
    LIVE: LIVE, STAGES: STAGES, IDX: IDX, NEXT: NEXT, LOST: LOST, LABEL: LABEL, NEED: NEED,
    on: on, cols: function () { return cols; }, all: all, find: find, staff: function () { return staff; }, me: me,
    loaded: function () { return loaded; }, error: function () { return loadError; }, changed: function () { return changed; }, status: function () { return status; }, unsaved: unsaved, lastPull: function () { return lastPull; },
    touch: touch, move: move, create: create, assign: assign, plan: plan, lose: lose, reopen: reopen, call: call, act: act, pull: pull, flushNow: flushNow, resetDemo: resetDemo,
    created: created, stageSince: stageSince, ageDays: ageDays, ageShort: ageShort, ageLong: ageLong, pace: pace, dueState: dueState, dueText: dueText, missing: missing, dupes: dupes, reasons: reasons,
    ares: ares, icoOk: icoOk, isLost: isLost, isCall: isCall, paid: paid, approvals: approvals, ownerName: ownerName, initials: initials, merge3: merge3,
    lineOf: function (it) { return LN ? LN.of(it) : it.line || "auto"; }, inLine: function (it) { var l = LN ? LN.get() : "all"; return l === "all" || LN.of(it) === l; },
    czk: czk, czkM: czkM, esc: esc, norm: norm, digits: digits, plural: plural, stamp: stamp, dateText: dateText, parseStamp: parseStamp, addDays: addDays, today: today, ts: ts, NB: NB
  };
})();
