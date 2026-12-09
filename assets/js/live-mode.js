/* CashAuto — úpravy stránek aplikace pro ostrý režim (Supabase).
   V ostrém režimu odstraní ukázkové části označené [data-demo-only] (vzorová data, ukázkové akce),
   ukáže části [data-live-only] a z ukázkových tlačítek klientské zóny udělá skutečný kontakt e-mailem.
   Načítá se na konci stránky PŘED app.js, aby se navigace stavěla už bez odstraněných sekcí. */
(function () {
  "use strict";
  var B = window.AKbackend;
  if (!B || !B.live) return;
  var MAIL = "info@cashauto.cz";

  if (document.body && document.body.getAttribute("data-active") === "aftersales") { location.replace("admin.html"); return; }

  document.querySelectorAll("[data-demo-only]").forEach(function (el) { el.parentNode && el.parentNode.removeChild(el); });
  document.querySelectorAll("[data-live-only]").forEach(function (el) { el.hidden = false; });

  // klientská zóna: požadavky a zprávy odcházejí e-mailem na info@ (žádné předstírané „přijali jsme“)
  function mailto(subject, body) {
    return "mailto:" + MAIL + "?subject=" + encodeURIComponent(subject) + (body ? "&body=" + encodeURIComponent(body) : "");
  }
  document.querySelectorAll("[data-live-mail]").forEach(function (b) {
    b.removeAttribute("data-demo");
    b.addEventListener("click", function (e) {
      e.preventDefault();
      var src = b.getAttribute("data-live-body") ? document.getElementById(b.getAttribute("data-live-body")) : null;
      var text = src ? String(src.value || "").trim() : "";
      if (src && !text) { src.focus(); return; }
      var s = window.AKsession, who = s && s.profile ? [s.profile.name, s.profile.company, s.user && s.user.email].filter(Boolean).join(" · ") : "";
      location.href = mailto(b.getAttribute("data-live-mail"), (text ? text + "\n\n" : "") + (who ? "— " + who : ""));
    });
  });
})();
