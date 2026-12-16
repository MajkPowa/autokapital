/* =========================================================================
   CashAuto — lišta a nastavení cookies (souhlas s nepovinnými nástroji)
   Web sám používá jen nezbytné místní úložiště. Analytické a marketingové nástroje
   se smí spustit až po souhlasu: před jejich načtením vždy ověřte
   AKconsent.allows("analytics") / AKconsent.allows("marketing"), případně
   poslouchejte událost „ak:consent“ (detail = aktuální volba).
   Volba se ukládá v prohlížeči (ak_consent_v1) a po 12 měsících se ptáme znovu.
   ========================================================================= */
(function () {
  "use strict";
  var KEY = "ak_consent_v1", YEAR = 365 * 864e5, listeners = [];
  function read() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || "null"); return c && c.v === 1 && Date.now() - c.ts < YEAR ? c : null; } catch (e) { return null; }
  }
  function write(analytics, marketing) {
    var c = { v: 1, analytics: !!analytics, marketing: !!marketing, ts: Date.now() };
    try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) { /* volba platí jen do zavření stránky */ }
    current = c; close();
    listeners.forEach(function (fn) { try { fn(c); } catch (e) { /* posluchač nesmí rozbít lištu */ } });
    try { document.dispatchEvent(new CustomEvent("ak:consent", { detail: c })); } catch (e) { /* starší prohlížeč */ }
  }
  var current = read(), box = null, lastFocus = null;

  var CSS = ".ck{position:fixed;left:0;right:0;bottom:0;z-index:2147483000;display:flex;justify-content:center;padding:12px;pointer-events:none;font:400 15px/1.5 Inter,system-ui,sans-serif}" +
    ".ck-box{pointer-events:auto;width:100%;max-width:760px;background:#0F1512;color:#F4F1EA;border-radius:16px;padding:18px 20px;box-shadow:0 18px 50px rgba(0,0,0,.35)}" +
    ".ck-box h2{margin:0 0 6px;font:800 18px/1.2 Archivo,Inter,sans-serif;color:#F4F1EA}.ck-box p{margin:0;color:#cfd3cd}.ck-box a{color:#D4F23A}" +
    ".ck-row{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.ck-btn{flex:1 1 150px;min-height:46px;padding:0 16px;border-radius:999px;border:2px solid #D4F23A;background:#D4F23A;color:#0F1512;font:700 15px/1 Inter,sans-serif;cursor:pointer}" +
    ".ck-btn.ghost{background:transparent;color:#F4F1EA;border-color:rgba(244,241,234,.45)}.ck-btn:focus-visible,.ck-opt input:focus-visible{outline:3px solid #fff;outline-offset:2px}" +
    ".ck-opts{display:grid;gap:10px;margin-top:14px}.ck-opt{display:flex;gap:12px;align-items:flex-start;padding:12px;border:1px solid rgba(244,241,234,.2);border-radius:12px}" +
    ".ck-opt input{width:22px;height:22px;margin:1px 0 0;accent-color:#D4F23A;flex:none}.ck-opt strong{display:block;color:#F4F1EA}.ck-opt span{color:#cfd3cd;font-size:14px}" +
    "@media (max-width:520px){.ck{padding:8px}.ck-box{padding:16px}.ck-btn{flex-basis:100%}}";

  function el(tag, attrs, html) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function close() { if (box) { box.remove(); box = null; if (lastFocus && lastFocus.focus) lastFocus.focus(); } }
  function mount(inner, label) {
    close();
    if (!document.getElementById("ckStyle")) { var st = el("style", { id: "ckStyle" }); st.textContent = CSS; document.head.appendChild(st); }
    box = el("div", { "class": "ck" });
    var b = el("div", { "class": "ck-box", role: "dialog", "aria-label": label, "aria-modal": "false" }, inner);
    box.appendChild(b); document.body.appendChild(box);
    return b;
  }
  var LINK = 'Podrobnosti najdete v <a href="cookies.html">informacích o cookies</a>.';
  function banner() {
    var b = mount('<h2>Cookies a vaše soukromí</h2><p>Pro fungování webu používáme jen nezbytné úložiště v prohlížeči. Analytické a marketingové nástroje spustíme pouze s vaším souhlasem. ' + LINK + '</p>' +
      '<div class="ck-row"><button type="button" class="ck-btn" data-ck="none">Jen nezbytné</button><button type="button" class="ck-btn" data-ck="all">Povolit vše</button><button type="button" class="ck-btn ghost" data-ck="set">Nastavení</button></div>', "Cookies a vaše soukromí");
    wire(b);
  }
  function settings() {
    lastFocus = document.activeElement;
    var c = current || { analytics: false, marketing: false };
    var b = mount('<h2>Nastavení cookies</h2><p>Vyberte, co nám povolíte. Volbu můžete kdykoli změnit odkazem „Nastavení cookies“ v patičce. ' + LINK + '</p>' +
      '<div class="ck-opts">' +
      '<label class="ck-opt"><input type="checkbox" checked disabled /><span><strong>Nezbytné</strong>Přihlášení do klientské zóny, přenesení hodnoty z kalkulačky do žádosti a zapamatování této volby. Bez nich web nefunguje, proto je nelze vypnout.</span></label>' +
      '<label class="ck-opt"><input type="checkbox" id="ckA"' + (c.analytics ? " checked" : "") + ' /><span><strong>Analytické</strong>Měření návštěvnosti, abychom věděli, které stránky fungují. V současnosti žádný takový nástroj nepoužíváme.</span></label>' +
      '<label class="ck-opt"><input type="checkbox" id="ckM"' + (c.marketing ? " checked" : "") + ' /><span><strong>Marketingové</strong>Meta Pixel (Facebook, Instagram): měření účinnosti našich reklam a jejich zobrazování lidem, které by mohly zajímat.</span></label>' +
      '</div><div class="ck-row"><button type="button" class="ck-btn ghost" data-ck="none">Jen nezbytné</button><button type="button" class="ck-btn" data-ck="save">Uložit výběr</button></div>', "Nastavení cookies");
    wire(b); var f = b.querySelector("#ckA"); if (f) f.focus();
  }
  function wire(b) {
    b.addEventListener("click", function (e) {
      var t = e.target.closest("[data-ck]"); if (!t) return;
      var a = t.getAttribute("data-ck");
      if (a === "all") write(true, true);
      else if (a === "none") write(false, false);
      else if (a === "set") settings();
      else if (a === "save") write(b.querySelector("#ckA").checked, b.querySelector("#ckM").checked);
    });
    b.addEventListener("keydown", function (e) { if (e.key === "Escape" && current) close(); });
  }

  window.AKconsent = {
    get: function () { return current; },
    allows: function (cat) { return cat === "necessary" ? true : !!(current && current[cat]); },
    open: settings,
    onChange: function (fn) { listeners.push(fn); }
  };
  // odkaz „Nastavení cookies“ kdekoli na stránce: <a href="#" data-consent-open>
  document.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("[data-consent-open]"); if (t) { e.preventDefault(); settings(); } });
  function start() { if (!current) banner(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
