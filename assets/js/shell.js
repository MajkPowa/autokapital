/* =========================================================================
   CashAuto — Shared chrome (icons, logo, marketing header + footer)
   Pages set <body data-shell="marketing" data-active="home|agro|tech">
   to auto-render the header into #site-header and footer into #site-footer.
   All chrome links are root-absolute.
   ========================================================================= */
(function () {
  "use strict";

  // ---- Inline icon set (stroke-based, currentColor) ----
  const I = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    menu: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    x: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l2-5a3 3 0 0 1 2.8-2h8.4A3 3 0 0 1 21 8l2 5"/><path d="M2 13h20v5a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" transform="translate(-1 0)"/><circle cx="7" cy="16" r="1.4"/><circle cx="17" cy="16" r="1.4"/></svg>',
    tractor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15V9h6l2-5h4v11"/><path d="M10 9V4"/><circle cx="7" cy="17" r="3.5"/><circle cx="18" cy="18" r="2.5"/><path d="M10.5 17h5"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6h12v10H2z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="6" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/></svg>',
    calc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h2M14 10h2M8 14h2M14 14h2M8 18h2M14 18h2"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/></svg>',
    doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v0H5"/><rect x="3" y="7" width="18" height="13" rx="2"/><circle cx="16" cy="13.5" r="1.4"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 16H3z"/><path d="M12 9v4M12 16.5v.5"/></svg>',
    bell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    chat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.5 7.2L4 20l1-4.5A8 8 0 1 1 21 12z"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M5 20h14"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4l6 6L8 22H2v-6z"/><path d="M13 5l6 6"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 0 1 14-5l2 2M20 12a8 8 0 0 1-14 5l-2-2"/><path d="M18 4v5h-5M6 20v-5h5"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
    layers: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>',
    target: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="4"/><path d="M11 11l8 8M16 16l2-2M19 19l2-2"/></svg>',
  };

  // ---- Piktogramy v6 „Signál“ (mřížka 24, tah 2 px, třída .a = barevná výplň) ----
  // Stejné tvary jsou staticky vložené v HTML stránek (tools/apply-pictograms.py je čte odsud).
  const P = {
    bolt: '<path class="a" d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5z"/><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5z"/>',
    shield: '<path class="a" d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/><path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/>',
    visit: '<path class="a" d="M5 10.4 12 5l7 5.4V19H5z"/><path d="M3 11l9-7 9 7"/><path d="M5 10v9h14v-9"/><path d="M10 19v-5h4v5"/>',
    screen: '<rect class="a" x="3" y="4" width="18" height="13" rx="2"/><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 12l3-3 2.5 2.5L17 8"/>',
    van: '<path class="a" d="M2 6h11v10H2z"/><path d="M2 16V6h11v10"/><path d="M13 9h4.5l3.5 4v3h-8"/><path d="M9 16h5"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    tractor: '<circle class="a" cx="7" cy="17" r="3.5"/><path d="M4 13.5V9h6l2-5h4v10.5"/><path d="M10 9V4"/><circle cx="7" cy="17" r="3.5"/><circle cx="18" cy="18" r="2.5"/><path d="M10.5 17h5"/>',
    truck: '<path class="a" d="M2 6h12v10H2z"/><path d="M2 6h12v10H2z"/><path d="M14 9h4l3 3v4h-7"/><circle cx="6" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    doc: '<path class="a" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    back: '<circle class="a" cx="12" cy="12" r="5.2"/><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 3v5h5"/><path d="M12 8v4l2.5 1.5"/>',
    clock: '<circle class="a" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    seed: '<path class="a" d="M12 12c-4 0-7-3-7-7 4 0 7 3 7 7z"/><path d="M12 22V12"/><path d="M12 12c-4 0-7-3-7-7 4 0 7 3 7 7z"/><path d="M12 14c4 0 7-3 7-7-4 0-7 3-7 7z"/>',
    fuel: '<path class="a" d="M4 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14z"/><path d="M4 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14"/><path d="M3 20h14M16 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V10l-3-3"/><path d="M7 8h6"/>',
    wrench: '<path class="a" d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94z"/>',
    users: '<circle class="a" cx="9" cy="8" r="3.2"/><circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6M18 20a6 6 0 0 0-3-5.2"/>',
    calendar: '<path class="a" d="M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4H3z"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    bag: '<path class="a" d="M7 9h10l1.5 11h-13z"/><path d="M7 9h10l1.5 11h-13z"/><path d="M9 9V6.5a3 3 0 0 1 6 0V9"/>',
    chart: '<rect class="a" x="8.4" y="4" width="3.2" height="16"/><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    map: '<path class="a" d="M9 4 3 6v14l6-2z"/><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',
    tyre: '<circle class="a" cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>',
    cover: '<path class="a" d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/><path d="M12 2l8 3v6c0 5-3.5 8.5-8 11-4.5-2.5-8-6-8-11V5z"/>',
    case: '<path class="a" d="M4 7h16v13H4z"/><path d="M4 7h16v13H4z"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M4 12h16"/>',
    tick: '<path d="M4 12.5l5 5L20 6.5"/>',
    calc: '<rect class="a" x="7" y="5" width="10" height="4" rx="1"/><rect x="4" y="2" width="16" height="20" rx="2"/><rect x="7" y="5" width="10" height="4" rx="1"/><path d="M8 13h2M14 13h2M8 17h2M14 17h2"/>',
    seal: '<circle class="a" cx="12" cy="9" r="6"/><circle cx="12" cy="9" r="6"/><path d="M8.8 14.2 7 21l5-2.800L17 21l-1.800-6.800"/><path d="M9.500 9l1.800 1.800 3.400-3.400"/>',
    pin: '<path class="a" d="M12 2.500a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7z"/><path d="M12 2.500a7 7 0 0 0-7 7c0 5 7 12 7 12s7-7 7-12a7 7 0 0 0-7-7z"/><circle cx="12" cy="9.500" r="2.500"/>',
    cash: '<rect class="a" x="2.500" y="6" width="19" height="12" rx="2"/><rect x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.800"/><path d="M6 9.500v0M18 14.500v0"/>',
    timer: '<circle class="a" cx="12" cy="13.500" r="8"/><circle cx="12" cy="13.500" r="8"/><path d="M9.500 2.500h5M12 13.500l3-3.500M18.500 6l1.500 1.500"/>',
    receipt: '<path class="a" d="M5 3h14v18l-2.300-1.700L14.300 21 12 19.300 9.700 21l-2.400-1.700L5 21z"/><path d="M5 3h14v18l-2.300-1.700L14.300 21 12 19.300 9.700 21l-2.400-1.700L5 21z"/><path d="M9 8h6M9 12h6M9 15.500h3"/>',
    tagoff: '<path class="a" d="M3.500 12V5.500a2 2 0 0 1 2-2H12l8.500 8.500-8.500 8.500z"/><path d="M8.600 3.500H12l8.500 8.500-3.300 3.300M14.700 17.800 12 20.500 3.500 12V8.600"/><path d="M3 3l18 18"/>',
    phoneapp: '<rect class="a" x="6" y="2.500" width="12" height="19" rx="2.500"/><rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M9.500 14.500V12M12 14.500V8.500M14.500 14.500v-4M11 18.200h2"/>',
    umbrella: '<path class="a" d="M3 12.500a9 9 0 0 1 18 0z"/><path d="M3 12.500a9 9 0 0 1 18 0zM12 3.500V2M12 12.500v6.300a2.200 2.200 0 0 0 4.400 0"/>',
    road: '<path class="a" d="M8 3h8l5 18H3z"/><path d="M8 3 3 21M16 3l5 18M12 4v2.500M12 10.500V13M12 17v3"/>',
    sack: '<path class="a" d="M8.500 7.500C5.500 10 4 13 4 16.200A4.800 4.800 0 0 0 8.800 21h6.400a4.800 4.800 0 0 0 4.800-4.800c0-3.200-1.500-6.200-4.500-8.700z"/><path d="M8.500 7.500C5.500 10 4 13 4 16.200A4.800 4.800 0 0 0 8.800 21h6.400a4.800 4.800 0 0 0 4.800-4.800c0-3.200-1.500-6.200-4.500-8.700z"/><path d="M8.500 7.500 7 3h10l-1.500 4.500zM12 17v-5M12 14.500c-1.700 0-2.700-1-2.700-2.500M12 14.500c1.700 0 2.700-1 2.700-2.500"/>',
    key: '<circle class="a" cx="8" cy="15.500" r="5"/><circle cx="8" cy="15.500" r="5"/><path d="M11.700 11.800 20.500 3M16 7.500l3 3M8 15.500v0"/>',
    contract: '<path class="a" d="M6 2.500h8.500L19 7v14.500H6a1 1 0 0 1-1-1v-17a1 1 0 0 1 1-1z"/><path d="M14.500 2.500H6a1 1 0 0 0-1 1v17a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7z"/><path d="M14.500 2.500V7H19M8.500 11h7M8.500 17.500c1-2.500 2-2.500 2.700 0s1.700 1.500 2.500 0h1.800"/>',
    phone: '<path class="a" d="M5.500 3h3.700l1.900 4.700-2.400 1.700a12 12 0 0 0 5.900 5.900l1.700-2.400 4.700 1.900v3.700a2.200 2.200 0 0 1-2.400 2.200A16.600 16.600 0 0 1 3.300 5.400 2.200 2.200 0 0 1 5.500 3z"/><path d="M5.500 3h3.700l1.900 4.700-2.400 1.700a12 12 0 0 0 5.900 5.900l1.700-2.400 4.700 1.900v3.700a2.200 2.200 0 0 1-2.400 2.200A16.600 16.600 0 0 1 3.300 5.400 2.200 2.200 0 0 1 5.500 3z"/>',
    mail: '<rect class="a" x="2.500" y="5" width="19" height="14" rx="2"/><rect x="2.500" y="5" width="19" height="14" rx="2"/><path d="m3.500 7 8.500 6.500L20.500 7"/>',
    camera: '<path class="a" d="M4 7.500h3.500L9 5h6l1.500 2.500H20a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500H4A1.500 1.500 0 0 1 2.500 18V9A1.500 1.500 0 0 1 4 7.500z"/><path d="M4 7.500h3.500L9 5h6l1.500 2.500H20a1.500 1.500 0 0 1 1.500 1.500v9a1.500 1.500 0 0 1-1.500 1.500H4A1.500 1.500 0 0 1 2.500 18V9A1.500 1.500 0 0 1 4 7.500z"/><circle cx="12" cy="13" r="3.500"/>',
    user: '<circle class="a" cx="12" cy="8" r="4"/><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  };

  const pic = (name) => `<svg class="pic" data-pic="${name}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ""}</svg>`;

  // Logo — dvojité lomítko v dlaždici (asfalt + dynamická barva) a wordmark v Archivu
  const LOGO_MARK = '<svg class="logo-mark" width="34" height="28" viewBox="0 0 34 28" aria-hidden="true"><rect class="lm-bg" width="34" height="28" rx="7"/><path class="lm-s" d="M11.6 6h5.200l-4.300 16H7.300z"/><path class="lm-s" d="M21.500 6h5.200l-4.300 16h-5.200z"/></svg>';
  const LOGO_IMG = LOGO_MARK + '<span class="brand-word"><span class="bw-cash">Cash</span><span class="bw-auto">Auto</span></span>';
  const LOGO_WHITE = LOGO_MARK + '<span>CashAuto</span>';
  // Sub-brand wordmarky
  const SUB = {
    agro: '<span class="brand-word"><span class="bw-ink">Agro</span><span class="bw-cash">Cash</span></span>',
    tech: '<span class="brand-word"><span class="bw-ink">Tech</span><span class="bw-cash">Cash</span></span>',
    auto: '<span class="brand-word"><span class="bw-cash">Cash</span><span class="bw-ink">Auto</span></span>',
  };

  const PHONE = { tel: "+420773280222", label: "773 280 222" };
  // Aktivovat až po dodání ověřeného WhatsApp Business čísla v mezinárodním formátu.
  // Prázdná hodnota nezobrazuje odkaz; demo telefon se pro WhatsApp nepoužívá.
  const WHATSAPP_NUMBER = "";
  function whatsappLink(className) {
    if (!/^\+?[1-9]\d{7,14}$/.test(WHATSAPP_NUMBER)) return "";
    const number = WHATSAPP_NUMBER.replace(/^\+/, "");
    const message = encodeURIComponent("Dobrý den, zajímají mě podmínky výkupu se zpětným odkupem pro podnikatele.");
    return `<a class="${className}" href="https://wa.me/${number}?text=${message}" target="_blank" rel="noopener noreferrer">Napsat na WhatsApp</a>`;
  }

  function familyHTML(active) {
    return `<div class="brand-family"><div class="container brand-family-inner">
      <p><strong>Provoz se nezastaví.</strong><span> Rodina CashAuto</span></p>
      <nav aria-label="Produktové řady CashAuto">${[
        ["home", "/", "CashAuto"], ["agro", "/agrocash.html", "AgroCash"], ["tech", "/techcash.html", "TechCash"]
      ].map(([key, href, label]) => `<a href="${href}"${active === key ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>
    </div></div>`;
  }

  // Jediný zdroj sazeb pro srovnání i kalkulačky: AK.verticals v data.js.
  function renderPricingComparison() {
    const verticals = window.AK && window.AK.verticals;
    if (!verticals) return;
    const percent = n => (n * 100).toLocaleString("cs-CZ", { maximumFractionDigits: 1 }) + " %";
    const current = document.body.getAttribute("data-vertical") || "auto";
    document.querySelectorAll("[data-pricing-comparison]").forEach(host => {
      host.innerHTML = `<section class="section alt pricing-comparison" aria-labelledby="pricing-title"><div class="container">
        <div class="section-head center"><span class="eyebrow">Podmínky vedle sebe</span><h2 class="mt-3" id="pricing-title">Tři řady. Přehledné ceny.</h2>
          <p class="lead">Orientační sazby podle typu majetku. Přesné částky v Kč uvidíte vždy před podpisem.</p></div>
        <div class="pricing-table-wrap" role="region" aria-label="Srovnání orientačních cen produktových řad" tabindex="0"><table class="pricing-table">
          <caption>Výkup a měsíční rezervační poplatek z odhadní hodnoty majetku</caption>
          <thead><tr><th scope="col">Produktová řada</th><th scope="col">Výkup</th><th scope="col">Poplatek za měsíc</th></tr></thead>
          <tbody>${["auto", "agro", "tech"].map(key => {
            const v = verticals[key];
            const href = key === "auto" ? "/" : key === "agro" ? "/agrocash.html" : "/techcash.html";
            return `<tr${key === current ? ' class="pricing-current"' : ""}><th scope="row"><a href="${href}">${v.name}</a><span>${v.label}</span></th><td>${percent(v.vykupRate)}</td><td>${percent(v.feeRate)}</td></tr>`;
          }).join("")}</tbody></table></div>
        <div class="pricing-foot">
          <p><strong>Obě procenta vycházejí z odhadní hodnoty, nikoli z vyplacené částky.</strong> Nižší procentní sazba proto sama o sobě neznamená nižší poplatek v Kč.</p>
          <p>Cena je orientační; konečnou cenu stanovíme po posouzení majetku. Orientační propočet není závazná nabídka a podmínky každé žádosti posuzujeme individuálně.</p>
          <p class="cost-warning">Pozor! Tato služba není zdarma — za rezervaci možnosti zpětného odkupu platíte měsíční poplatek.</p>
        </div>
      </div></section>`;
    });
  }

  // Kotvy „Jak to funguje“ / „Kalkulačka“ / „Časté dotazy“ vedou na sekci AKTUÁLNÍ stránky
  // (agrocash.html a techcash.html mají vlastní), jinak na hlavní stránku. Volá se až při renderu (DOM je k dispozici).
  function own(id) {
    return document.getElementById(id) ? location.pathname + "#" + id : "/#" + id;
  }

  // Hlavní menu = obsah; tři produktové řady nese pás rodiny značek (viditelný na všech šířkách).
  // Mobilní menu obsahuje obojí.
  const LINES = [
    { label: "CashAuto", href: "/", key: "home" },
    { label: "AgroCash", href: "/agrocash.html", key: "agro" },
    { label: "TechCash", href: "/techcash.html", key: "tech" },
  ];
  const NAV = [
    { label: "Jak to funguje", anchor: "jak-to-funguje", key: "" },
    { label: "Kalkulačka", anchor: "kalkulacka", key: "" },
    { label: "Časté dotazy", anchor: "faq", key: "" },
  ];

  function navLinks(active, items) {
    return (items || NAV).map(n => {
      const href = n.anchor ? own(n.anchor) : n.href;
      const cls = n.key && n.key === active ? ' class="active" aria-current="page"' : "";
      return `<li><a href="${href}"${cls}>${n.label}</a></li>`;
    }).join("");
  }

  // Stránka žádosti: CTA „Chci nabídku“ by jen znovu načetlo formulář (a smazalo rozpracované kroky) → nabízíme telefon
  const ON_ZADOST = /\/zadost(?:\.html)?$/.test(location.pathname);

  // CTA do žádosti nese vertikálu (agro/tech), aby žádost ukázala správné typy strojů.
  // Na /zadost.html?typ=… nemá body ještě data-vertical (doplní ho až app.js), proto fallback na parametr v URL.
  // Povoleny jen známé hodnoty — parametr z URL se vkládá do href.
  function zadostHref() {
    const v = document.body.getAttribute("data-vertical") || new URLSearchParams(location.search).get("typ");
    return "/zadost.html" + (v === "agro" || v === "tech" ? "?typ=" + v : "");
  }

  function headerHTML(active) {
    const callBtn = (size) => `<a class="btn btn-primary ${size}" href="tel:${PHONE.tel}" aria-label="Zavolat ${PHONE.label}"><span class="hide-xs">Zavolat </span>${PHONE.label}</a>`;
    const headerCta = ON_ZADOST ? callBtn("btn-sm") : `<a class="btn btn-primary btn-sm" href="${zadostHref()}">Chci nabídku</a>`;
    const mobileCta = ON_ZADOST ? callBtn("btn-lg") : `<a class="btn btn-primary btn-lg" href="${zadostHref()}">Chci nabídku</a>
          <a class="btn btn-ghost btn-lg" href="tel:${PHONE.tel}">Zavolat ${PHONE.label}</a>`;
    const headerPhone = ON_ZADOST ? "" : `<a class="nav-phone desktop-only" href="tel:${PHONE.tel}">${PHONE.label}</a>`;
    // Mobilní menu je SOUROZENEC hlavičky (position:fixed pod hlavičkou); zavřené je visibility:hidden,
    // takže jeho odkazy nejsou ve fokusovém pořadí.
    return `
    <a class="skip-link" href="#main">Přeskočit na obsah</a>
    <div class="top-sentinel" id="topSentinel" aria-hidden="true"></div>
    <header class="site-header">
      <div class="container nav-inner">
        <a class="brand" href="/" aria-label="CashAuto — domů">${LOGO_IMG}</a>
        <nav aria-label="Hlavní navigace"><ul class="nav-links">${navLinks(active)}</ul></nav>
        <div class="nav-actions">
          ${headerPhone}
          <a class="nav-call" href="tel:${PHONE.tel}" aria-label="Zavolat ${PHONE.label}">${pic("phone")}</a>
          <a class="nav-plain desktop-only" href="/prihlaseni.html">Přihlásit se</a>
          ${headerCta}
          <button class="nav-toggle" id="navToggle" aria-label="Otevřít menu" aria-expanded="false" aria-controls="mobileMenu">${I.menu}</button>
        </div>
      </div>
      <span class="scroll-progress" aria-hidden="true"></span>
    </header>
    ${familyHTML(active)}
    <div class="mobile-menu" id="mobileMenu">
      <nav aria-label="Mobilní navigace"><ul class="nav-links">${navLinks(active, LINES)}${navLinks(active)}
        <li><a href="/kontakt.html">Kontakt</a></li>
        <li><a href="/prihlaseni.html">Přihlásit do klientské zóny</a></li>
      </ul></nav>
      <div class="mm-actions">
        ${mobileCta}
        ${whatsappLink("btn btn-ghost btn-lg")}
      </div>
    </div>`;
  }

  function footerHTML() {
    return `
    <footer class="site-footer">
      <div class="container">
        <div class="lane" aria-hidden="true"></div>
        <div class="footer-grid cols-4">
          <div class="footer-brand">
            <a class="brand" href="/" aria-label="CashAuto — domů">${LOGO_IMG}</a>
            <p class="mt-3"><strong>Provoz se nezastaví.</strong> Výkup vozu, stroje či tahače se zpětným odkupem pro podnikatele.</p>
          </div>
          <div class="footer-contact">
            <p class="footer-title">Kontakt</p>
            <ul class="footer-links">
              <li><a class="fc" href="tel:${PHONE.tel}">${pic("phone")}+420 ${PHONE.label}</a></li>
              <li><a class="fc" href="mailto:info@cashauto.cz">${pic("mail")}info@cashauto.cz</a></li>
              ${whatsappLink("") ? `<li>${whatsappLink("")}</li>` : ""}
              <li class="fc">${pic("clock")}Po–Pá 8–18</li>
            </ul>
          </div>
          <div>
            <p class="footer-title">Služby</p>
            <ul class="footer-links">
              <li><a href="/">CashAuto — firemní vozy</a></li>
              <li><a href="/agrocash.html">AgroCash — zemědělská technika</a></li>
              <li><a href="/techcash.html">TechCash — autodopravci</a></li>
              <li><a href="${own("kalkulacka")}">Orientační kalkulačka</a></li>
              <li><a href="${zadostHref()}">Nezávazná žádost</a></li>
            </ul>
          </div>
          <div>
            <p class="footer-title">Informace</p>
            <ul class="footer-links">
              <li><a href="${own("faq")}">Časté dotazy</a></li>
              <li><a href="/kontakt.html">Kontakt a údaje o provozovateli</a></li>
              <li><a href="/ochrana-osobnich-udaju.html">Ochrana osobních údajů</a></li>
              <li><a href="/cookies.html">Cookies</a> <a href="#" data-consent-open>Nastavení cookies</a></li>
              <li><a href="/portal.html">Klientská zóna</a></li>
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <p><strong>Povinné informace:</strong> Službu CashAuto provozuje Habitanti mining s.r.o. · IČO 09828524 · DIČ CZ09828524 · Sídlo a adresa pro doručování: Kaprova 42/14, Staré Město, 110&nbsp;00 Praha&nbsp;1 · zapsaná v obchodním rejstříku vedeném Městským soudem v Praze, oddíl C, vložka 343120.</p>
          <p>Pozor! Tato služba není zdarma — za rezervaci možnosti zpětného odkupu platíte měsíční poplatek. Služba je určena výhradně podnikatelům a firmám s IČO. Informace na webu nejsou závaznou nabídkou ani právním poradenstvím; podmínky vždy stanoví smlouva.</p>
          <p>© 2026 Habitanti mining s.r.o. — CashAuto, AgroCash a TechCash</p>
        </div>
      </div>
    </footer>`;
  }

  // Expose for all pages
  window.AK = window.AK || {};
  window.AK.icons = I;
  window.AK.logoImg = LOGO_IMG;
  window.AK.logoWhite = LOGO_WHITE;
  window.AK.subBrand = SUB;
  window.AK.phone = PHONE;
  window.AK.icon = (name) => I[name] || "";
  window.AK.picSet = P;
  window.AK.pic = pic;

  // Běžící pás: <div class="marquee" data-marquee="a|b|c"> → dvě kopie obsahu (druhá aria-hidden), smyčka v CSS
  function buildMarquees() {
    document.querySelectorAll("[data-marquee]").forEach(el => {
      const items = (el.getAttribute("data-marquee") || "").split("|").map(t => t.trim()).filter(Boolean);
      if (!items.length) return;
      const set = items.map(t => `<span>${t}</span>`).join("");
      el.innerHTML = `<div class="marquee-track">${set.repeat(4)}</div>`;
    });
  }
  // Nekonečné pásy běží jen ve viewportu (třída .is-inview); hlavička se „zhutní“ po odscrollování.
  // Vše přes IntersectionObserver — žádné posluchače scrollu.
  function observeMotion() {
    const loops = document.querySelectorAll(".marquee, .lane, .calc-band");
    if (!("IntersectionObserver" in window)) { loops.forEach(el => el.classList.add("is-inview")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("is-inview", e.isIntersecting)), { rootMargin: "80px 0px" });
    loops.forEach(el => io.observe(el));
    const top = document.getElementById("topSentinel");
    if (top) new IntersectionObserver(es => es.forEach(e => document.documentElement.classList.toggle("is-scrolled", !e.isIntersecting))).observe(top);
  }

  // Auto-render marketing chrome
  document.addEventListener("DOMContentLoaded", function () {
    if (document.body.getAttribute("data-shell") === "marketing") {
      const active = document.body.getAttribute("data-active") || "";
      const h = document.getElementById("site-header");
      const f = document.getElementById("site-footer");
      if (h) h.outerHTML = headerHTML(active);
      if (f) f.outerHTML = footerHTML();
      renderPricingComparison();
      buildMarquees();
      observeMotion();
      document.querySelectorAll(".site-header svg, .mobile-menu svg, .site-footer svg").forEach(s => s.setAttribute("aria-hidden", "true"));
      // hlavní obsah pro skip-link (mobilní menu je sourozenec hlavičky, proto první prvek ZA ním)
      const main = document.querySelector("main") || document.querySelector(".mobile-menu + *");
      if (main && !main.id) main.id = "main";
      // mobile toggle
      const tog = document.getElementById("navToggle");
      const menu = document.getElementById("mobileMenu");
      const family = document.querySelector(".brand-family");
      if (tog && menu) {
        tog.addEventListener("click", () => {
          const open = menu.classList.toggle("open");
          if (family) family.inert = open;
          tog.setAttribute("aria-expanded", String(open));
          tog.setAttribute("aria-label", open ? "Zavřít menu" : "Otevřít menu");
          tog.innerHTML = open ? I.x : I.menu;
          // zámek patří na <html>: s overflow na <body> odjela přilepená hlavička i s křížkem mimo obraz
          document.documentElement.style.overflow = open ? "hidden" : "";
          document.documentElement.classList.toggle("menu-open", open);
        });
        menu.querySelectorAll("a").forEach(a => a.addEventListener("click", () => { if (menu.classList.contains("open")) tog.click(); }));
        document.addEventListener("keydown", e => {
          if (e.key === "Escape" && menu.classList.contains("open")) { tog.click(); tog.focus(); }
        });
      }
    }
  });
})();
