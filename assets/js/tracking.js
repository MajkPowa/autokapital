/* =========================================================================
   CashAuto — měření reklamy (Meta Pixel) a evidence leadů
   - Meta Pixel se načte JEN s marketingovým souhlasem z lišty cookies
     (AKconsent.allows("marketing")); bez souhlasu se nic nenačítá ani neukládá.
   - UTM parametry z adresy se čtou přímo z URL; do sessionStorage se uloží
     jen s marketingovým souhlasem (aby vydržely přechod mezi stránkami).
   - AK.trackLead(data) po odeslání žádosti: událost Lead pro Meta (se souhlasem)
     a kopie žádosti do sdílené tabulky leadů (Apps Script, AK_CONFIG.leadSheetUrl).
   Nastavení: assets/js/config.js → metaPixelId, leadSheetUrl, leadSheetKey.
   ========================================================================= */
(function () {
  "use strict";
  var AK = window.AK = window.AK || {};
  var CFG = window.AK_CONFIG || {};
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"];
  var SKEY = "ak_utm";

  function allows() { return !!(window.AKconsent && window.AKconsent.allows && window.AKconsent.allows("marketing")); }

  function urlUtm() {
    var q = new URLSearchParams(location.search), o = {}, any = false;
    UTM_KEYS.forEach(function (k) { var v = q.get(k); if (v) { o[k] = String(v).slice(0, 120); any = true; } });
    return any ? o : null;
  }
  AK.utm = function () {
    var u = urlUtm();
    if (u) return u;
    if (!allows()) return {};
    try { return JSON.parse(sessionStorage.getItem(SKEY) || "{}") || {}; } catch (e) { return {}; }
  };
  function rememberUtm() {
    var u = urlUtm();
    if (u && allows()) { try { sessionStorage.setItem(SKEY, JSON.stringify(u)); } catch (e) {} }
  }

  var loaded = false;
  function loadPixel() {
    var id = String(CFG.metaPixelId || "").replace(/\D/g, "");
    if (loaded || !id || !allows()) return;
    loaded = true;
    /* eslint-disable */
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    /* eslint-enable */
    window.fbq("init", id);
    window.fbq("track", "PageView");
  }

  function onConsent() { rememberUtm(); loadPixel(); }
  document.addEventListener("ak:consent", onConsent);
  onConsent();

  /* Kopie žádosti do tabulky leadů + událost Lead. Nikdy nevyhazuje chybu. */
  AK.trackLead = function (c) {
    try {
      var id = "w" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      if (loaded && window.fbq) window.fbq("track", "Lead", { content_category: c.line || "auto" }, { eventID: id });
      var url = String(CFG.leadSheetUrl || "");
      if (!/^https:\/\/script\.google\.com\//.test(url)) return;
      var body = JSON.stringify({
        key: CFG.leadSheetKey || "", id: id, line: c.line, name: c.name, ico: c.ico, phone: c.phone, email: c.email,
        car: c.car, year: c.year, km: c.km, market: c.market, vykup: c.vykup, fee: c.fee, term: c.term,
        purpose: c.purpose, businessAsset: c.businessAsset, utm: AK.utm()
      });
      var blob = new Blob([body], { type: "text/plain;charset=UTF-8" });
      if (!(navigator.sendBeacon && navigator.sendBeacon(url, blob))) {
        fetch(url, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=UTF-8" }, body: body }).catch(function () {});
      }
    } catch (e) { /* evidence leadů nesmí rozbít odeslání žádosti */ }
  };
})();
