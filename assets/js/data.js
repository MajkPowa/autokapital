/* =========================================================================
   CashAuto — společná data webu (window.AK), načítají je všechny stránky
   verticals = sazby, rozsahy kalkulaček a typy vozidel a strojů · operator = údaje o provozovateli

   Sem patří jen údaje, které smí vidět každý návštěvník. Ukázkový klient je v data-portal.js,
   ukázkové případy a přehledy administrace v data-admin.js.
   ========================================================================= */
window.AK = window.AK || {};
(function () {
  "use strict";

  // Provozovatel služby (stejné údaje jako patička webu v shell.js) — plní se do šablon smluv a e-mailů v administraci a klientské zóně
  const operator = { brand: "CashAuto", name: "Habitanti mining s.r.o.", ico: "09828524", dic: "CZ09828524", seat: "Kaprova 42/14, Staré Město, 110 00 Praha 1",
    reg: "zapsaná v obchodním rejstříku vedeném Městským soudem v Praze, oddíl C, vložka 343120", email: "info@cashauto.cz", phone: "773 280 222", web: "cashauto.cz" };

  // ----- Vertikály (produktové řady) -----
  // Sazby jsou ORIENTAČNÍ konfigurace prototypu: výkupní cena jako podíl odhadní hodnoty,
  // měsíční rezervační poplatek jako podíl odhadní hodnoty. U strojů/tahačů s vyšší hodnotou
  // je poplatek procentuálně nižší (absolutní částky rostou). Vše se klientovi ukazuje v Kč.
  const verticals = {
    auto: {
      key: "auto", name: "CashAuto", label: "Firemní vozy", who: "OSVČ, řemeslníci, malé firmy",
      vykupRate: 0.70, feeRate: 0.04, min: 100000, max: 1200000, step: 10000, def: 300000,
      unit: "vozu", thing: "auto",
      segments: [
        { key: "hatchback", short: "Malý vůz", label: "Malé / hatchback", base: 280000 },
        { key: "kombi", short: "Kombi", label: "Střední třída / kombi", base: 420000 },
        { key: "suv", short: "SUV, pick‑up", label: "SUV", base: 620000 },
        { key: "mpv", short: "Dodávka", label: "MPV / dodávka do 3,5 t", base: 480000 },
        { key: "premium", short: "Vyšší třída", label: "Prémiové / vyšší třída", base: 900000 },
      ],
    },
    agro: {
      key: "agro", name: "AgroCash", label: "Zemědělská technika", who: "farmy, zemědělské podniky, agro-služby",
      vykupRate: 0.65, feeRate: 0.03, min: 300000, max: 6000000, step: 50000, def: 1500000,
      unit: "stroje", thing: "stroj",
      segments: [
        { key: "traktor", short: "Traktor", label: "Traktor", base: 1800000 },
        { key: "kombajn", short: "Kombajn", label: "Sklízecí mlátička / kombajn", base: 4200000 },
        { key: "secka", short: "Řezačka", label: "Řezačka / sklízeč pícnin", base: 3200000 },
        { key: "postrikovac", short: "Postřikovač, rozmetadlo", label: "Postřikovač / rozmetadlo", base: 1400000 },
        { key: "seci", short: "Secí a půdní stroje", label: "Secí stroj / půdní technika", base: 900000 },
        { key: "manipulator", short: "Manipulátor", label: "Teleskopický manipulátor / nakladač", base: 1600000 },
        { key: "lis", short: "Lis, návěs, přívěs", label: "Lis / návěs / přívěs", base: 700000 },
      ],
    },
    tech: {
      key: "tech", name: "TechCash", label: "Autodopravci", who: "dopravci, spediční a servisní firmy",
      vykupRate: 0.65, feeRate: 0.035, min: 400000, max: 6000000, step: 50000, def: 1800000,
      unit: "vozidla", thing: "vůz",
      // base = orientační cena NOVÉHO vozidla (bez DPH) — estimateMarketValue (app.js) z ní odečítá
      // stáří (0,95/rok), nájezd (škála 1,5 mil. km) a stav. Kalibrace na ukázkový tahač webu:
      // tahač 2021, 350 000 km, dobrý stav ≈ 1 820 000 Kč, tj. v pásmu hero příkladu 1 800 000 Kč.
      segments: [
        { key: "tahac", short: "Tahač", label: "Tahač návěsů", base: 3300000 },
        { key: "naves", short: "Návěs", label: "Návěs (plachta / chladírenský / sklápěč)", base: 1150000 },
        { key: "nakladni", short: "Nákladní vůz", label: "Nákladní vůz (valník / skříň / sklápěč)", base: 2700000 },
        { key: "dodavka", short: "Dodávka", label: "Dodávka do 3,5 t", base: 950000 },
        { key: "specialni", short: "Speciál", label: "Speciál (odtah, cisterna, hák)", base: 3400000 },
        { key: "minibus", short: "Minibus, autobus", label: "Minibus / autobus", base: 2600000 },
      ],
    },
  };

  Object.assign(window.AK, {
    operator, verticals,
  });
})();
