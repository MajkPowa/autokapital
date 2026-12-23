/* CashAuto — úpravy stránek aplikace pro ostrý režim (Supabase).
   V ostrém režimu odstraní ukázkové části označené [data-demo-only] (vzorová data, ukázkové akce)
   a ukáže části [data-live-only]. Požadavky klienta e-mailem skládá portal-account.js.
   Načítá se na konci stránky PŘED app.js, aby se navigace stavěla už bez odstraněných sekcí. */
(function () {
  "use strict";
  var B = window.AKbackend;
  if (!B || !B.live) return;

  if (document.body && document.body.getAttribute("data-active") === "aftersales") { location.replace("admin.html"); return; }

  document.querySelectorAll("[data-demo-only]").forEach(function (el) { el.parentNode && el.parentNode.removeChild(el); });
  document.querySelectorAll("[data-live-only]").forEach(function (el) { el.hidden = false; });
})();
