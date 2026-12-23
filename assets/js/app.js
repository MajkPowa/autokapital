/* =========================================================================
   CashAuto — Shared app logic (výkup vozu se zpětným odkupem)
   Formatting, odometr, toast, tabs, sidebar, výkup calculators, wizard, FAQ.
   Model: výkupní cena = 70 % odhadní hodnoty; měsíční rezervační poplatek = 4 %
   z hodnoty vozu; cena zpětného odkupu = výkupní cena (podle smlouvy).
   ========================================================================= */
(function () {
  "use strict";
  const AK = (window.AK = window.AK || {});

  // ---------- Formatting ----------
  // Částky: tisícové oddělovače i mezera před „Kč“ jsou nezlomitelné (U+00A0), aby se „Kč“
  // v úzkých buňkách nezalomilo na samostatný řádek.
  AK.fmt = {
    num(n) { return Math.round(n).toLocaleString("cs-CZ").replace(/\s/g, "\u00a0"); },
    czk(n) { return AK.fmt.num(n) + "\u00a0Kč"; },
    pct(n) { return Math.round(n) + " %"; },
  };
  const round = (n, to) => Math.round(n / to) * to;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

  // ---------- Odometr: číslice se odvalují jako na tachometru ----------
  // AK.odo.set(el, "210 000 Kč") rozloží text na sloupce číslic (.od) a statické části (.ot).
  // Čtečky dostanou prostý text (.sr-only), vizuální vrstva je aria-hidden. Animuje se jen transform.
  // První odvalení proběhne, až když je prvek vidět (IntersectionObserver); bez JS zůstává prostý text.
  AK.odo = (function () {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const STRIP = "<i>" + "0123456789".split("").map(d => "<b>" + d + "</b>").join("") + "</i>";
    const esc = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const tokens = (text) => {
      const out = [];
      for (const ch of text) {
        if (ch >= "0" && ch <= "9") out.push({ d: +ch });
        else if (out.length && out[out.length - 1].s != null) out[out.length - 1].s += ch;
        else out.push({ s: ch });
      }
      return out;
    };
    const apply = (el) => {
      const vis = el._odoVis, tk = el._odoTokens;
      if (!vis || !tk) return;
      const strips = vis.querySelectorAll(".od > i");
      let j = 0;
      tk.forEach(t => { if (t.d != null && strips[j]) strips[j++].style.setProperty("--d", t.d); });
    };
    let io = null;
    const watch = (el) => {
      if (reduce || !("IntersectionObserver" in window)) { el._odoSeen = true; return; }
      if (!io) io = new IntersectionObserver(es => es.forEach(e => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target); e.target._odoSeen = true;
        requestAnimationFrame(() => apply(e.target));
      }), { threshold: 0.2 });
      io.observe(el);
    };
    function set(el, text) {
      if (!el) return;
      text = String(text);
      if (!el.classList.contains("odo")) { el.textContent = text; return; }
      if (!el._odoVis) {
        el.textContent = "";
        const sr = document.createElement("span"); sr.className = "sr-only";
        const vis = document.createElement("span"); vis.className = "odo-v"; vis.setAttribute("aria-hidden", "true");
        el.append(sr, vis); el._odoSr = sr; el._odoVis = vis;
        watch(el);
      }
      el._odoSr.textContent = text;
      const tk = tokens(text);
      const sig = tk.map(t => (t.d != null ? "d" : "s" + t.s)).join("|");
      const vis = el._odoVis;
      el._odoTokens = tk;
      if (vis._sig !== sig) {
        // přestavba: nové sloupce převezmou dosavadní hodnoty (zarovnáno zprava), aby se odvalil jen rozdíl
        const old = [...vis.querySelectorAll(".od > i")].map(i => i.style.getPropertyValue("--d") || "0");
        const nd = tk.filter(t => t.d != null).length;
        let k = 0;
        vis.innerHTML = tk.map(t => {
          if (t.d == null) return '<span class="ot">' + esc(t.s) + "</span>";
          const fromRight = nd - 1 - k; k++;
          const prev = old.length - 1 - fromRight >= 0 ? old[old.length - 1 - fromRight] : "0";
          return '<span class="od" style="--i:' + fromRight + '"><i style="--d:' + prev + '">' + STRIP.slice(3) + "</span>";
        }).join("");
        vis._sig = sig;
        if (el._odoSeen) { if (reduce) apply(el); else requestAnimationFrame(() => requestAnimationFrame(() => apply(el))); }
      } else if (el._odoSeen) apply(el);
    }
    return { set };
  })();
  // statická čísla (pásy s parametry): <div class="num odo">65 %</div>
  AK.initOdo = function () {
    document.querySelectorAll(".odo").forEach(el => { if (!el._odoVis) AK.odo.set(el, el.textContent.trim()); });
  };

  // ---------- Toast ----------
  AK.toast = function (msg) {
    let wrap = document.querySelector(".toast-wrap");
    if (!wrap) { wrap = document.createElement("div"); wrap.className = "toast-wrap"; document.body.appendChild(wrap); }
    const t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = '<span class="ico">' + (AK.icon ? AK.icon("check") : "✓") + "</span><span></span>";
    t.querySelector("span:last-child").textContent = msg;
    wrap.appendChild(t);
    setTimeout(() => { t.style.opacity = "0"; t.style.transition = "opacity .3s"; }, 2600);
    setTimeout(() => t.remove(), 3000);
  };

  // ---------- Výkup engine ----------
  const VYKUP_RATE = 0.70;   // výkupní cena = 70 % odhadní hodnoty
  const FEE_RATE = 0.04;     // měsíční rezervační poplatek = 4 % z hodnoty vozu
  const COND_FACTOR = { vyborny: 1.0, dobry: 0.93, prumerny: 0.84, horsi: 0.72 };
  // Odhad vychází z ceny NOVÉHO vozu segmentu, ze které se odečítá stáří, nájezd a stav.
  // Kalibrace: referenční vůz webu (kombi, 2018, 132 000 km, dobrý) ≈ 275 000–295 000 Kč,
  // tj. v pásmu ukázkové hodnoty 300 000 Kč. Hodnoty v AK.segmentBase (data.js) slouží jen jako záloha.
  const NEW_PRICE = {
    "Malé / hatchback": 500000,
    "Střední třída / kombi": 800000,
    "SUV": 1100000,
    "Rodinné MPV / van": 900000,
    "Prémiové / vyšší třída": 1700000,
  };
  // Roční pokles hodnoty (osobní vozy rychleji než stroje a tahače) a škála nájezdu podle vertikály
  // (auto = km, tech = km, agro = motohodiny). Faktor nájezdu má spodní mez 0,45.
  const AGE_FACTOR = { auto: 0.91, agro: 0.95, tech: 0.95 };
  const WEAR_SCALE = { auto: 600000, agro: 30000, tech: 1500000 };
  const WEAR_DEFAULT = { auto: 100000, agro: 6000, tech: 450000 };
  const SEGMENT_MAP = {
    "hatchback": "Malé / hatchback", "male": "Malé / hatchback",
    "kombi": "Střední třída / kombi", "stredni": "Střední třída / kombi",
    "suv": "SUV",
    "mpv": "Rodinné MPV / van", "van": "Rodinné MPV / van",
    "premium": "Prémiové / vyšší třída", "premiove": "Prémiové / vyšší třída",
  };

  // Vertikála (auto | agro | tech): z body[data-vertical], jinak z ?typ= (žádost), jinak auto
  AK.vertical = function () {
    const fromBody = document.body && document.body.getAttribute("data-vertical");
    const fromQuery = new URLSearchParams(location.search).get("typ");
    const key = fromBody || fromQuery || "auto";
    const V = AK.verticals || {};
    return V[key] || V.auto || { key: "auto", vykupRate: VYKUP_RATE, feeRate: FEE_RATE, segments: [] };
  };

  AK.valuation = {
    VYKUP_RATE, FEE_RATE,
    resolveSegment(s) { return (NEW_PRICE[s] || (AK.segmentBase && AK.segmentBase[s])) ? s : (SEGMENT_MAP[s] || "Střední třída / kombi"); },
    estimateMarketValue({ segment, year, mileage, condition, vertical }) {
      const V = vertical || AK.vertical();
      const vKey = V.key in WEAR_SCALE ? V.key : "auto";
      let base;
      if (vKey !== "auto") {
        const seg = (V.segments || []).find(x => x.key === segment) || (V.segments || [])[0];
        base = seg ? seg.base : 1500000;
      } else {
        const seg = this.resolveSegment(segment);
        base = NEW_PRICE[seg] || (AK.segmentBase && AK.segmentBase[seg]) || NEW_PRICE["Střední třída / kombi"];
      }
      const age = Math.max(0, new Date().getFullYear() - (year || 2018));
      const ageFactor = Math.pow(AGE_FACTOR[vKey], age);
      const wear = mileage == null ? WEAR_DEFAULT[vKey] : mileage;
      const mileageFactor = clamp(1 - wear / WEAR_SCALE[vKey], 0.45, 1);
      const condFactor = COND_FACTOR[condition] || 0.9;
      return round(base * ageFactor * mileageFactor * condFactor, vKey === "auto" ? 5000 : 10000);
    },
    // Výkup: výkupní cena + měsíční rezervační poplatek. Cena zpětného odkupu = výkupní cena.
    // Sazby lze předat (kalkulačky vertikál), jinak se vezmou z aktivní vertikály.
    // Stávající zatížení vozu (leasing apod.) se do orientační nabídky nepromítá — posuzuje se
    // individuálně po telefonátu, jak říká nápověda v žádosti i FAQ.
    buildOffer({ marketValue, vykupRate, feeRate }) {
      const V = AK.vertical();
      const vr = vykupRate || V.vykupRate || VYKUP_RATE;
      const fr = feeRate || V.feeRate || FEE_RATE;
      const vykup = round(marketValue * vr, 5000);
      const fee = round(marketValue * fr, 100);
      return {
        marketValue, vykup, fee, buyback: vykup, vykupRate: vr, feeRate: fr,
        fee1: fee, fee3: fee * 3, fee6: fee * 6, fee12: fee * 12,
      };
    },
    feeForMonths(marketValue, months) { return round(marketValue * (AK.vertical().feeRate || FEE_RATE), 100) * (months || 1); },
  };

  // ---------- Tabs ----------
  AK.initTabs = function (root) {
    (root || document).querySelectorAll("[data-tabs]").forEach(group => {
      const tabs = group.querySelectorAll(".tab");
      tabs.forEach(tab => tab.addEventListener("click", () => {
        const target = tab.getAttribute("data-target");
        const scope = group.getAttribute("data-tabs") === "self" ? group.parentElement : document;
        tabs.forEach(t => t.classList.toggle("active", t === tab));
        scope.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === target));
        if (history.replaceState) history.replaceState(null, "", "#" + target);
      }));
    });
    const hash = location.hash.replace("#", "");
    if (hash) { const t = document.querySelector('.tab[data-target="' + hash + '"]'); if (t) t.click(); }
  };

  // ---------- Sidebar + side-nav panel switching ----------
  AK.initSidebar = function () {
    const sb = document.querySelector(".sidebar");
    document.querySelectorAll("[data-sidebar-toggle]").forEach(btn =>
      btn.addEventListener("click", () => sb && sb.classList.toggle("open")));
    const links = [...document.querySelectorAll(".side-link[data-target]")];
    const title = document.getElementById("appTitle");
    const activate = (link) => {
      const target = link.getAttribute("data-target");
      links.forEach(l => l.classList.toggle("active", l === link));
      document.querySelectorAll(".app-content .tab-panel").forEach(p => p.classList.toggle("active", p.id === target));
      if (title && link.dataset.title) title.textContent = link.dataset.title;
      if (history.replaceState) history.replaceState(null, "", "#" + target);
      if (window.innerWidth <= 860 && sb) sb.classList.remove("open");
      window.scrollTo({ top: 0 });
    };
    links.forEach(l => l.addEventListener("click", e => { e.preventDefault(); activate(l); }));
    document.querySelectorAll(".side-link:not([data-target])").forEach(l =>
      l.addEventListener("click", () => { if (window.innerWidth <= 860 && sb) sb.classList.remove("open"); }));
    if (links.length) {
      const hash = location.hash.replace("#", "");
      const initial = links.find(l => l.getAttribute("data-target") === hash) || links[0];
      activate(initial);
    }
  };

  // ---------- Přenos hodnoty vozu z kalkulaček do žádosti ----------
  // Hodnota se ukládá jen po skutečné interakci s kalkulačkou (ne při prvním vykreslení) a platí 24 h.
  // V žádosti slouží pouze jako VÝCHOZÍ odhad: jakmile klient změní typ, rok, nájezd nebo stav,
  // počítá se z jeho údajů (viz computeWizardResult).
  const CARRY_TTL_MS = 24 * 60 * 60 * 1000;
  const VEHICLE_FIELDS = ["w_segment", "w_year", "w_mileage", "w_condition"];
  const vehicleSnapshot = () => VEHICLE_FIELDS.map(id => { const e = document.getElementById(id); return e ? String(e.value) : ""; }).join("|");
  let wizardDefaults = null; // snímek výchozích hodnot kroku 1 (po přizpůsobení vertikále)
  AK.rememberValue = function (v) {
    // hodnota se pamatuje per vertikála (auto/agro/tech), aby traktor nepřepsal odhad dodávky
    try { localStorage.setItem("ak_hodnota", JSON.stringify({ v: AK.vertical().key, k: v, t: Date.now() })); } catch (e) { /* private mode */ }
    // CTA odkazy na žádost nesou hodnotu i v query stringu (a zachovají ?typ= vertikály)
    document.querySelectorAll('a[href*="zadost.html"]').forEach(a => {
      const href = a.getAttribute("href");
      const base = href.split("?")[0];
      const params = new URLSearchParams(href.split("?")[1] || "");
      params.set("hodnota", String(v));
      const vKey = AK.vertical().key;
      if (vKey && vKey !== "auto") params.set("typ", vKey);
      a.setAttribute("href", base + "?" + params.toString());
    });
  };
  AK.recallValue = function () {
    const q = new URLSearchParams(location.search).get("hodnota");
    if (q && +q >= 50000) return +q;
    try {
      const s = localStorage.getItem("ak_hodnota");
      if (s) {
        const o = JSON.parse(s);
        const fresh = o && typeof o.t === "number" && (Date.now() - o.t) < CARRY_TTL_MS;
        if (fresh && o.v === AK.vertical().key && +o.k >= 50000) return +o.k;
      }
    } catch (e) { /* starý formát nebo private mode */ }
    return null;
  };

  // ---------- Hero calculator (odhad hodnoty → výkupní nabídka + rezervační poplatek) ----------
  AK.initHeroCalc = function () {
    const range = document.getElementById("heroRange");
    if (!range) return;
    const elValue = document.getElementById("heroValue");
    const elAmount = document.getElementById("heroAmount");   // výkupní nabídka
    const elFee = document.getElementById("heroFee");         // měsíční rezervační poplatek
    const elBuyback = document.getElementById("heroBuyback"); // cena zpětného odkupu
    const elTerm = document.getElementById("heroTerm");       // doba rezervace (měsíce)
    const elPeriod = document.getElementById("heroPeriod");   // poplatek za zvolenou dobu celkem
    // remember = true jen při skutečném posunu jezdce (ne při prvním vykreslení ani změně doby)
    function render(remember) {
      const value = +range.value;
      const o = AK.valuation.buildOffer({ marketValue: value });
      const months = +(elTerm && elTerm.value) || 3;
      // čtečka oznámí „300 000 Kč“ místo surového čísla 300000
      range.setAttribute("aria-valuetext", AK.fmt.czk(value));
      AK.odo.set(elValue, AK.fmt.czk(value));
      AK.odo.set(elAmount, AK.fmt.czk(o.vykup));
      AK.odo.set(elFee, AK.fmt.czk(o.fee) + " / měsíc");
      AK.odo.set(elBuyback, AK.fmt.czk(o.buyback));
      AK.odo.set(elPeriod, AK.fmt.czk(o.fee * months) + " za " + months + (months === 1 ? " měsíc" : (months < 5 ? " měsíce" : " měsíců")));
      if (remember) AK.rememberValue(value);
    }
    range.addEventListener("input", () => render(true));
    if (elTerm) { elTerm.addEventListener("input", () => render(false)); elTerm.addEventListener("change", () => render(false)); }
    render(false);
  };

  // ---------- Section 05 big calculator ----------
  AK.initBigCalc = function () {
    const valEl = document.getElementById("bigValue");        // odhad hodnoty (input or range)
    if (!valEl) return;
    const elAmount = document.getElementById("bigAmount");    // výkupní nabídka
    const elFee = document.getElementById("bigFee");          // měsíční rezervační poplatek
    const elTerm = document.getElementById("bigTerm");        // doba (měsíce)
    const elPeriod = document.getElementById("bigPeriod");    // poplatek za zvolenou dobu
    const elBuyback = document.getElementById("bigBuyback");  // cena zpětného odkupu
    function render(remember) {
      const value = +valEl.value || 300000;
      const o = AK.valuation.buildOffer({ marketValue: value });
      const months = +(elTerm && elTerm.value) || 3;
      if (valEl.type === "range") valEl.setAttribute("aria-valuetext", AK.fmt.czk(value));
      AK.odo.set(elAmount, AK.fmt.czk(o.vykup));
      AK.odo.set(elFee, AK.fmt.czk(o.fee));
      AK.odo.set(elPeriod, AK.fmt.czk(o.fee * months));
      AK.odo.set(elBuyback, AK.fmt.czk(o.buyback));
      if (remember && +valEl.value >= 50000) AK.rememberValue(value);
    }
    valEl.addEventListener("input", () => render(true));
    if (elTerm) { elTerm.addEventListener("input", () => render(false)); elTerm.addEventListener("change", () => render(false)); }
    render(false);
  };

  // ---------- FAQ accordion ----------
  AK.initFaq = function () {
    document.querySelectorAll(".faq-item .faq-q").forEach((q, i) => {
      // vazba tlačítko → panel odpovědi (aria-controls), panel dostane id, pokud ho nemá
      const panel = q.closest(".faq-item") && q.closest(".faq-item").querySelector(".faq-a");
      if (panel) { if (!panel.id) panel.id = "faq-a-" + (i + 1); q.setAttribute("aria-controls", panel.id); }
      q.setAttribute("aria-expanded", "false");
      q.addEventListener("click", () => {
        const item = q.closest(".faq-item");
        const open = item.classList.toggle("open");
        q.setAttribute("aria-expanded", String(open));
      });
    });
    // Dlouhý výpis: vidět je prvních osm otázek, zbytek odkryje tlačítko (v HTML jsou pořád všechny).
    document.querySelectorAll(".faq").forEach(list => {
      const items = [...list.querySelectorAll(".faq-item")], LIMIT = 8;
      if (items.length <= LIMIT + 2) return;
      list.classList.add("is-short");
      items.slice(LIMIT).forEach(x => x.classList.add("faq-extra"));
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "btn btn-ghost faq-more"; btn.textContent = "Zobrazit všechny dotazy (" + items.length + ")";
      btn.addEventListener("click", () => {
        list.classList.remove("is-short"); btn.remove();
        const q = items[LIMIT].querySelector(".faq-q"); if (q) q.focus({ preventScroll: true });
      });
      list.after(btn);
    });
  };

  // ---------- Posuvné pásy karet na telefonu: ukazatel pozice ----------
  AK.initCarousels = function () {
    document.querySelectorAll(".mobile-carousel").forEach(row => {
      const n = row.children.length;
      if (n < 2) return;
      const nav = document.createElement("div");
      nav.className = "car-nav"; nav.setAttribute("aria-hidden", "true");
      nav.innerHTML = '<span class="car-bar">' + "<i></i>".repeat(n) + '</span><span class="car-num"></span>';
      row.after(nav);
      const dots = [...nav.querySelectorAll("i")], num = nav.querySelector(".car-num");
      let raf = 0;
      const paint = () => {
        raf = 0;
        const max = row.scrollWidth - row.clientWidth;
        const k = max > 4 ? Math.round((row.scrollLeft / max) * (n - 1)) : 0;
        dots.forEach((d, i) => d.classList.toggle("on", i === k));
        num.textContent = (k + 1) + " / " + n;
      };
      row.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
      paint();
    });
  };

  // ---------- Srovnání na telefonu: výkup proti jedné zvolené cestě ----------
  AK.initCompare = function () {
    document.querySelectorAll("[data-compare]").forEach(wrap => {
      const heads = [...wrap.querySelectorAll("thead th")].slice(2);
      if (heads.length < 2) return;
      const sw = document.createElement("div");
      sw.className = "compare-switch"; sw.setAttribute("role", "group"); sw.setAttribute("aria-label", "S čím výkup porovnat");
      const pick = (k) => {
        wrap.setAttribute("data-vs", String(k));
        [...sw.children].forEach((b, i) => { b.classList.toggle("active", i === k); b.setAttribute("aria-pressed", String(i === k)); });
      };
      heads.forEach((h, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.textContent = h.textContent; b.addEventListener("click", () => pick(i)); sw.appendChild(b);
      });
      wrap.before(sw); pick(0);
    });
  };

  // ---------- Multi-step wizard (zadost.html) ----------
  // Reverzní lead-gate: nabídka se ukazuje PŘED kontaktem. Výpočet proběhne na každém
  // kroku obsahujícím #r_market; krok s [data-validate="contact"] se validuje před odchodem dál.
  AK.initWizard = function () {
    const wiz = document.querySelector("[data-wizard]");
    if (!wiz) return;
    const steps = [...wiz.querySelectorAll(".wizard-step")];
    const wps = [...document.querySelectorAll(".wizard-progress .wp")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let i = 0;
    const validateContact = (step) => {
      let ok = true;
      const req = (id, test) => {
        const inp = document.getElementById(id);
        if (!inp) return true;
        const field = inp.closest(".field") || inp.closest(".notice") || inp.parentElement;
        const valid = test(inp);
        if (field && field.classList) field.classList.toggle("invalid", !valid);
        if (!valid) ok = false;
        return valid;
      };
      req("c_name", el => el.value.trim().length >= 3);
      // B2B: IČO je povinné (8 číslic; mezery povoleny)
      req("c_ico", el => /^\d{8}$/.test(el.value.replace(/\s/g, "")));
      const phoneOk = (document.getElementById("c_phone") || { value: "" }).value.replace(/\s/g, "").length >= 9;
      const mailOk = /.+@.+\..+/.test((document.getElementById("c_email") || { value: "" }).value);
      req("c_phone", () => phoneOk || mailOk);
      req("c_email", () => phoneOk || mailOk);
      // účel je povinný údaj (podnikatelský charakter obchodu) — klient ho volí sám, bez předvolby
      const purpose = document.getElementById("c_purpose"), purposeRow = document.querySelector('[data-bind="c_purpose"]');
      if (purpose && purposeRow) {
        const has = !!purpose.value;
        purposeRow.style.outline = has ? "" : "2px solid var(--danger)";
        purposeRow.style.outlineOffset = has ? "" : "4px";
        if (!has) ok = false;
      }
      // potvrzení, že předmět výkupu je v obchodním majetku
      const agree = document.getElementById("c_agree");
      if (agree) {
        const wrapper = agree.closest("label") || agree.parentElement;
        wrapper.style.outline = agree.checked ? "" : "2px solid var(--danger)";
        wrapper.style.outlineOffset = agree.checked ? "" : "4px";
        if (!agree.checked) ok = false;
      }
      const errBox = step.querySelector(".wizard-error");
      if (errBox) errBox.classList.toggle("hide", ok);
      return ok;
    };
    // moveFocus: po přechodu na další/předchozí krok převezme fokus nadpis kroku — tlačítko, na kterém
    // byl fokus, se skryje (display:none) a bez toho by fokus spadl na <body>; čtečka tak přečte
    // název kroku (např. „Vaše orientační nabídka“). Při načtení stránky se fokus nepřesouvá.
    const show = (n, moveFocus) => {
      i = clamp(n, 0, steps.length - 1);
      steps.forEach((s, k) => s.classList.toggle("active", k === i));
      wps.forEach((w, k) => { w.classList.toggle("active", k === i); w.classList.toggle("done", k < i); });
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      if (steps[i].querySelector("#r_market")) AK.computeWizardResult();
      if (moveFocus) {
        const h = steps[i].querySelector("h2, h3");
        if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      }
    };
    wiz.addEventListener("click", e => {
      const nextBtn = e.target.closest("[data-next]");
      if (nextBtn) {
        const cur = steps[i];
        if (!cur.contains(nextBtn)) return;   // tlačítko z jiného (skrytého) kroku nic nespouští
        if (cur.hasAttribute("data-validate") && cur.getAttribute("data-validate") === "contact" && !validateContact(cur)) return;
        // úspěšné odeslání kontaktu (poslední krok s data-submit-toast)
        if (nextBtn.hasAttribute("data-submit-toast")) {
          if (AK.submitApplication) { AK.submitApplication(nextBtn, () => show(i + 1, true)); return; }   // skutečné odeslání (apply.js)
          AK.toast(nextBtn.getAttribute("data-submit-toast"));
        }
        show(i + 1, true);
      }
      if (e.target.closest("[data-prev]")) show(i - 1, true);
    });
    wiz.querySelectorAll(".choice-row").forEach(row => {
      row.addEventListener("click", e => {
        const c = e.target.closest(".choice"); if (!c) return;
        row.querySelectorAll(".choice").forEach(x => x.classList.remove("active"));
        c.classList.add("active");
        const target = row.getAttribute("data-bind");
        if (target) { const inp = document.getElementById(target); if (inp) inp.value = c.dataset.val; }
      });
    });
    // výchozí hodnoty kroku 1 (už po přizpůsobení vertikále) — proti nim se pozná, zda klient údaje upravil
    wizardDefaults = vehicleSnapshot();
    show(0, false);
  };

  // Result ids: r_market, r_amount (výkupní nabídka), r_fee (měsíční poplatek),
  // r_period (poplatek za zvolenou dobu), r_months, r_buyback (cena zpětného odkupu).
  // Žádná pravděpodobnost schválení — klientovi se procenta schválení neukazují.
  AK.computeWizardResult = function () {
    const get = id => { const e = document.getElementById(id); return e ? e.value : ""; };
    const segment = get("w_segment") || "Střední třída / kombi";
    const year = +get("w_year") || 2018;
    const mileage = +get("w_mileage") || null; // null = výchozí nájezd vertikály v estimateMarketValue
    const condition = get("w_condition") || "dobry";
    const months = +get("w_months") || 3;
    // Hodnota z landing kalkulačky (?hodnota= / localStorage, max. 24 h) je jen VÝCHOZÍ odhad: platí,
    // dokud klient nechá údaje o voze tak, jak byly. Jakmile změní typ, rok, nájezd nebo stav,
    // odhad se počítá z jeho údajů — pole nesmí být „mrtvá“.
    const carried = AK.recallValue ? AK.recallValue() : null;
    const untouched = wizardDefaults === null || vehicleSnapshot() === wizardDefaults;
    const market = (carried && untouched) ? carried : AK.valuation.estimateMarketValue({ segment, year, mileage, condition });
    const o = AK.valuation.buildOffer({ marketValue: market });
    AK.lastOffer = Object.assign({ months, year, mileage, condition, segment }, o);   // pro odeslání žádosti (apply.js)
    const set = (id, val) => AK.odo.set(document.getElementById(id), val);
    set("r_market", AK.fmt.czk(o.marketValue));
    set("r_amount", AK.fmt.czk(o.vykup));
    set("r_fee", AK.fmt.czk(o.fee));
    set("r_period", AK.fmt.czk(o.fee * months));
    set("r_months", months + (months === 1 ? " měsíc" : (months < 5 ? " měsíce" : " měsíců")));
    set("r_buyback", AK.fmt.czk(o.buyback));
    // sticky souhrn trojice čísel (viditelný během dalších kroků)
    set("os_vykup", AK.fmt.czk(o.vykup));
    set("os_fee", AK.fmt.czk(o.fee) + "/měs.");
    set("os_buyback", AK.fmt.czk(o.buyback));
    const sb = document.getElementById("offerSummaryBar"); if (sb) sb.classList.remove("hide");
  };

  // ---------- Animace: scroll reveal ----------
  AK.initReveal = function () {
    document.documentElement.classList.add("reveal-ready"); // ruší nouzový fallback z head scriptu
    const els = document.querySelectorAll("[data-reveal]");
    if (!els.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) { els.forEach(el => el.classList.add("revealed")); return; }
    // stagger: děti kontejneru [data-reveal-stagger] dostanou postupné zpoždění
    document.querySelectorAll("[data-reveal-stagger]").forEach(wrap => {
      [...wrap.children].forEach((child, i) => {
        if (!child.hasAttribute("data-reveal")) child.setAttribute("data-reveal", "");
        child.style.setProperty("--reveal-delay", Math.min(i * 90, 450) + "ms");
      });
    });
    // Mobilní carousel (≤860px): karty vpravo jsou mimo viewport, takže by se odkrývaly až při swipu
    // (uživatel by ~1 s viděl prázdnou šedou dlaždici) a „peek“ karta (~7 % viditelná) nedosáhne
    // threshold 0.12 vůbec. Proto se na mobilu odkrývá celý pás najednou jako jeden blok:
    // obal dostane data-reveal, karty nulové zpoždění a při protnutí obalu se odkryjí všechny.
    const carouselMq = window.matchMedia("(max-width: 860px)");
    if (carouselMq.matches) {
      document.querySelectorAll(".mobile-carousel[data-reveal-stagger]").forEach(wrap => {
        if (!wrap.hasAttribute("data-reveal")) wrap.setAttribute("data-reveal", "");
        [...wrap.children].forEach(child => child.style.setProperty("--reveal-delay", "0ms"));
      });
    }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        const el = en.target;
        el.classList.add("revealed"); io.unobserve(el);
        // pás carouselu: spolu s obalem (nebo první viditelnou kartou po zúžení okna) odkrýt i karty mimo viewport
        const wrap = el.classList.contains("mobile-carousel") ? el : (carouselMq.matches ? el.closest(".mobile-carousel") : null);
        if (wrap) wrap.querySelectorAll("[data-reveal]").forEach(c => { c.classList.add("revealed"); io.unobserve(c); });
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    document.querySelectorAll("[data-reveal]").forEach(el => io.observe(el));
  };

  // ---------- Animace: count-up čísel ([data-count="210000"] [data-count-suffix=" Kč"]) ----------
  AK.initCountUp = function () {
    const els = document.querySelectorAll("[data-count]");
    if (!els.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const run = (el) => {
      const target = +el.getAttribute("data-count") || 0;
      const suffix = el.getAttribute("data-count-suffix") || "";
      if (reduce) { el.textContent = AK.fmt.num(target) + suffix; return; }
      const dur = 1200; const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = AK.fmt.num(Math.round(target * eased)) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (!("IntersectionObserver" in window)) { els.forEach(run); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { run(en.target); io.unobserve(en.target); } });
    }, { threshold: 0.5 });
    els.forEach(el => io.observe(el));
  };

  // ---------- Sticky mobilní CTA lišta (marketingové stránky) ----------
  AK.initMobileCta = function () {
    if (document.body.getAttribute("data-shell") !== "marketing") return;
    if (/zadost/.test(location.pathname)) return; // na formuláři žádosti lištu nezobrazovat
    if (document.querySelector(".mobile-cta-bar")) return;
    const bar = document.createElement("div");
    bar.className = "mobile-cta-bar";
    const vKey = AK.vertical().key;
    const href = "/zadost.html" + (vKey && vKey !== "auto" ? "?typ=" + vKey : "");
    // stejná výzva jako v úvodu stránky; vlevo je hovor jedním klepnutím
    const LABELS = { auto: "Chci nabídku pro vůz", agro: "Chci nabídku pro stroj", tech: "Chci nabídku pro vozidlo" };
    const phone = AK.phone || { tel: "+420773280222", label: "773 280 222" };
    bar.innerHTML = '<a class="mc-call" href="tel:' + phone.tel + '" aria-label="Zavolat ' + phone.label + '">' + (AK.pic ? AK.pic("phone") : "") + "</a>" +
      '<a class="btn btn-primary" href="' + href + '">' + (document.getElementById("kalkulacka") ? LABELS[vKey] || LABELS.auto : "Chci nabídku") + "</a>";
    document.body.appendChild(bar);
    document.body.classList.add("has-mobile-cta");
    // Lišta vyjede, jakmile z viewportu zmizí hero i kalkulačka (mají vlastní CTA a varování o ceně),
    // a schová se u závěrečné výzvy a patičky. Sleduje se přes IntersectionObserver, bez posluchače scrollu.
    // Při otevřeném mobilním menu je skrytá (překryla by jeho spodní tlačítka).
    const menuOpen = () => { const m = document.getElementById("mobileMenu"); return !!(m && m.classList.contains("open")); };
    const first = document.querySelector("main > section, main > .hero, body > section");
    const guards = [first, ...document.querySelectorAll(".calc-band, .cta-dyn, .cta-band, .site-footer")].filter(Boolean);
    const seen = new Map(guards.map(g => [g, g === first]));
    const update = () => bar.classList.toggle("visible", !menuOpen() && ![...seen.values()].some(Boolean));
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => { es.forEach(e => seen.set(e.target, e.isIntersecting)); update(); });
      guards.forEach(g => io.observe(g));
    }
    // přepnutí menu (shell.js) — delegovaně, aby nezáleželo na pořadí inicializace; rAF počká na změnu třídy
    document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#navToggle")) requestAnimationFrame(update); });
  };

  // ---------- Žádost: přizpůsobení vertikále (?typ=agro|tech) ----------
  // Přepne typy strojů v #w_segment, popisky s [data-v-auto]/[data-v-agro]/[data-v-tech] a označí body.
  AK.initWizardVertical = function () {
    const wiz = document.querySelector("[data-wizard]");
    if (!wiz) return;
    const V = AK.vertical();
    document.body.setAttribute("data-vertical", V.key);
    // varianty textů: <span data-v="auto">…</span><span data-v="agro">…</span>
    document.querySelectorAll("[data-v]").forEach(el => { el.hidden = el.getAttribute("data-v") !== V.key; });
    const sel = document.getElementById("w_segment");
    if (sel && V.key !== "auto" && V.segments && V.segments.length) {
      sel.innerHTML = V.segments.map((s, i) => `<option value="${s.key}" data-short="${s.short || s.label}"${i === 0 ? " selected" : ""}>${s.label}</option>`).join("");
    }
    const druh = new URLSearchParams(location.search).get("druh");
    if (sel && druh && [...sel.options].some(o => o.value === druh)) sel.value = druh;
    initTypePicker(sel);
    // nájezd u strojů = motohodiny
    const mil = document.getElementById("w_mileage");
    const milLbl = document.querySelector('label[for="w_mileage"]');
    if (mil && V.key === "agro") { mil.value = 6000; mil.step = 100; if (milLbl) milLbl.textContent = "Motohodiny"; }
    if (mil && V.key === "tech") { mil.value = 450000; mil.step = 10000; if (milLbl) milLbl.textContent = "Nájezd (km)"; }
    // Výchozí doba rezervace v žádosti = výchozí doba hero kalkulačky dané vertikály (AgroCash 6 měsíců —
    // odkup po sklizni), aby klient přicházející z kalkulačky (?hodnota=) dostal stejný součet poplatku,
    // aniž by cokoli měnil. Třídy i aria-pressed se přepínají přímo: initWizard i inline syncPressed
    // v zadost.html se registrují až později a berou stav z tříd.
    const DEFAULT_MONTHS = { agro: "6" };
    const months = DEFAULT_MONTHS[V.key];
    const monthsRow = document.querySelector('[data-bind="w_months"]');
    const monthsInp = document.getElementById("w_months");
    if (months && monthsRow && monthsInp) {
      monthsRow.querySelectorAll(".choice").forEach(c => { const on = c.dataset.val === months; c.classList.toggle("active", on); c.setAttribute("aria-pressed", String(on)); });
      monthsInp.value = months;
    }
    const pill = document.getElementById("verticalPill");
    if (pill && V.key !== "auto") { pill.innerHTML = (AK.subBrand ? AK.subBrand[V.key] : V.name) + ' <span style="font-weight:600;opacity:.8">· ' + V.label + "</span>"; pill.classList.remove("hide"); }
  };

  // Dlaždice jsou jen jiná podoba <select id="w_segment">: hodnotu dál drží select (čte ji výpočet i odeslání).
  const TYPE_ICON = { mpv: "dodavka", naves: "plachta" };
  function initTypePicker(sel) {
    if (!sel || !AK.veh) return;
    const label = document.querySelector('label[for="w_segment"]');
    if (label && !label.id) label.id = "lbl_segment";
    const box = document.createElement("div");
    box.className = "type-grid"; box.setAttribute("role", "radiogroup"); box.setAttribute("aria-labelledby", "lbl_segment");
    const opts = [...sel.options];
    const btns = opts.map(o => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "type-opt"; b.setAttribute("role", "radio"); b.dataset.val = o.value;
      b.innerHTML = AK.veh(TYPE_ICON[o.value] || o.value) + "<span></span>";
      b.querySelector("span").textContent = o.getAttribute("data-short") || o.textContent;
      return b;
    });
    const pick = (i, user) => {
      btns.forEach((b, k) => { b.classList.toggle("active", k === i); b.setAttribute("aria-checked", String(k === i)); b.tabIndex = k === i ? 0 : -1; });
      if (user) { sel.selectedIndex = i; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    };
    btns.forEach((b, i) => { b.addEventListener("click", () => pick(i, true)); box.appendChild(b); });
    box.addEventListener("keydown", e => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const i = (sel.selectedIndex + step + btns.length) % btns.length;
      pick(i, true); btns[i].focus();
    });
    pick(Math.max(0, sel.selectedIndex), false);
    sel.hidden = true; sel.after(box);
    if (label) label.addEventListener("click", e => { e.preventDefault(); (btns[sel.selectedIndex] || btns[0]).focus(); });
  }

  // ---------- Niche ovladač kalkulačky: „Kdy čekáte tržby?“ (měsíce) / „Splatnost faktur“ (dny) → doba rezervace ----------
  // <select data-niche-ctl="heroTerm" data-map="months|days"> — vybere nejbližší DELŠÍ dostupnou dobu (1/3/6/12)
  // v segmentovém ovladači a v nápovědě zaokrouhlení přizná (srpen = 4 měsíce → „nastavíme na 6 měsíců
  // (nejbližší delší doba)“), aby součet poplatku za delší dobu nevypadal jako platba navíc.
  // Vazba je obousměrná: když klient přepne dobu přímo v segmentovém ovladači (klik / šipky), skrytý input
  // vyšle change a nápověda to řekne na rovinu („nastavili ručně“) — dva ovladače téhož čísla si neodporují.
  AK.initNicheCtl = function () {
    document.querySelectorAll("[data-niche-ctl]").forEach(sel => {
      const targetId = sel.getAttribute("data-niche-ctl");
      const target = document.getElementById(targetId);
      const group = document.querySelector('[data-segmented="' + targetId + '"]');
      const days = sel.getAttribute("data-map") === "days";
      const hint = document.getElementById(sel.getAttribute("aria-describedby") || "") || (sel.closest(".niche-ctl") && sel.closest(".niche-ctl").querySelector(".hint-line"));
      // kolik měsíců klient potřebuje (dny → měsíce nahoru) a nejbližší delší nabízená doba
      const needMonths = () => { const v = +sel.value; return days ? Math.ceil(v / 30) : v; };
      const termFor = (m) => m <= 1 ? 1 : m <= 3 ? 3 : m <= 6 ? 6 : 12;
      const label = (t) => t === 1 ? "1 měsíc" : t < 5 ? t + " měsíce" : t + " měsíců";
      const renderHint = () => {
        if (!hint) return;
        const need = needMonths();
        const term = termFor(need);
        const current = target ? +target.value || term : term;
        if (current !== term) {
          hint.textContent = "Dobu rezervace jste nastavili ručně na " + label(current) + " — odkoupit můžete kdykoliv dřív, bez penalizace.";
          return;
        }
        const rounded = need !== term ? " (nejbližší delší doba)" : "";
        hint.textContent = days
          ? "Splatnost " + sel.value + " dní — rezervaci nastavíme na " + label(term) + rounded + ". Odkoupit můžete kdykoliv dřív — hned po zaplacení faktur, bez penalizace."
          : (need === 1 ? "Zbývá 1 měsíc" : need < 5 ? "Zbývají " + need + " měsíce" : "Zbývá " + need + " měsíců") + " — rezervaci nastavíme na " + label(term) + rounded + ". Odkoupit můžete kdykoliv dřív — po sklizni nebo po výplatě dotací, bez penalizace.";
      };
      const apply = () => {
        const btn = group && group.querySelector('button[data-val="' + termFor(needMonths()) + '"]');
        if (btn) btn.click(); // initSegmented → change na skrytém inputu → renderHint
        renderHint();         // bez segmentového ovladače se aspoň přepíše nápověda
      };
      // měsíce do sklizně: naplnit názvy měsíců od příštího měsíce
      if (sel.getAttribute("data-map") === "months" && !sel.options.length) {
        const names = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
        const now = new Date().getMonth();
        for (let i = 1; i <= 12; i++) {
          const o = document.createElement("option"); o.value = String(i); o.textContent = names[(now + i) % 12] + (i === 12 ? " (za rok)" : ""); if (i === 6) o.selected = true; sel.appendChild(o);
        }
      }
      sel.addEventListener("change", apply);
      if (target) target.addEventListener("change", renderHint); // klik / šipky v segmentovém ovladači
      apply();
    });
  };

  // ---------- Segmentový ovladač (Apple-like) → skrytý input + event change ----------
  AK.initSegmented = function () {
    document.querySelectorAll("[data-segmented]").forEach(group => {
      const target = document.getElementById(group.getAttribute("data-segmented"));
      const btns = [...group.querySelectorAll("button")];
      // ARIA radiogroup: roving tabindex — Tab zastaví jen na zaškrtnuté volbě, mezi volbami se chodí šipkami / Home / End
      const set = (b) => {
        btns.forEach(x => { const on = x === b; x.classList.toggle("active", on); x.setAttribute("aria-checked", String(on)); x.tabIndex = on ? 0 : -1; });
        if (target) { target.value = b.dataset.val; target.dispatchEvent(new Event("change", { bubbles: true })); }
      };
      btns.forEach(b => b.addEventListener("click", () => set(b)));
      const cur = btns.find(b => b.classList.contains("active")) || btns[0]; // bez zaškrtnuté volby je Tab zastávkou první tlačítko
      btns.forEach(x => { x.tabIndex = x === cur ? 0 : -1; });
      group.addEventListener("keydown", e => {
        const i = btns.findIndex(b => b.classList.contains("active"));
        let n = -1;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (i + 1) % btns.length;
        if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (i - 1 + btns.length) % btns.length;
        if (e.key === "Home") n = 0;
        if (e.key === "End") n = btns.length - 1;
        if (n >= 0) { e.preventDefault(); set(btns[n]); btns[n].focus(); }
      });
    });
  };
  // Slider: vyplněná část dráhy (--pct) jako v iOS
  AK.initRangeFill = function () {
    document.querySelectorAll('input[type="range"].range').forEach(r => {
      const paint = () => { const pct = ((+r.value - +r.min) / ((+r.max - +r.min) || 1)) * 100; r.style.setProperty("--pct", pct.toFixed(2) + "%"); };
      r.addEventListener("input", paint); paint();
    });
  };

  // ---------- Boot ----------
  document.documentElement.classList.add("js");
  document.addEventListener("DOMContentLoaded", function () {
    AK.initTabs();
    AK.initSidebar();
    AK.initWizardVertical();
    AK.initSegmented();
    AK.initNicheCtl();
    AK.initRangeFill();
    AK.initHeroCalc();
    AK.initBigCalc();
    AK.initFaq();
    AK.initCarousels();
    AK.initCompare();
    AK.initWizard();
    AK.initReveal();
    AK.initCountUp();
    AK.initOdo();
    AK.initMobileCta();
    document.querySelectorAll("[data-demo]").forEach(el => {
      el.addEventListener("click", e => { e.preventDefault(); AK.toast(el.getAttribute("data-demo") || "Funkce v demu není aktivní"); });
      // klávesnicová aktivace pro ne-button prvky s role="button" (dropzone apod.)
      if (el.getAttribute("role") === "button") {
        el.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } });
      }
    });
  });
})();
