/* =========================================================================
   CashAuto — nastavení ostrého provozu
   Dokud jsou obě hodnoty prázdné, web běží v UKÁZKOVÉM režimu: účty i případy
   existují jen v prohlížeči návštěvníka a nic se nikam neodesílá.

   Ostrý režim zapnete doplněním adresy projektu a veřejného (anon) klíče ze
   Supabase → Project Settings → API. Anon klíč je určený ke zveřejnění; data
   chrání pravidla v databázi (tools/supabase-schema.sql). NIKDY sem nedávejte
   service_role klíč. Postup: tools/OSTRY-PROVOZ.md
   ========================================================================= */
window.AK_CONFIG = {
  supabaseUrl: "https://ydqxgisyyelcachmeuaz.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InlkcXhnaXN5eWVsY2FjaG1ldWF6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NTEzNjAsImV4cCI6MjExMjQyNzM2MH0.9Rjr3l7Mk4aZfTHUS2X1YRBxmhbndFehOTQCla_8wQE",
  /* Meta Pixel (dataset) — načte se jen se souhlasem s marketingem; prázdné = vypnuto */
  metaPixelId: "2625500814544609",
  /* Kopie žádostí do sdílené tabulky leadů (Google Apps Script, webová aplikace) — prázdné = vypnuto */
  leadSheetUrl: "https://script.google.com/macros/s/AKfycbxk1QYkm8wa_NfPCPv17KpI7O9dTrpix1NaEXEun9AFZjPqhPdoNRtDitKqx0fXIBuBwQ/exec",
  leadSheetKey: "ca-leady-2026"
};
