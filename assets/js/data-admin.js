/* =========================================================================
   CashAuto — ukázková data administrace (doplňuje window.AK z data.js)
   Načítají jen admin.html a aftersales.html.

   POZOR: soubor si může stáhnout kdokoli i bez přihlášení a repozitář je veřejný.
   Patří sem jen smyšlené údaje; skutečné případy a čísla patří do databáze.
   ========================================================================= */
(function () {
  "use strict";

  // ----- Případy (smyšlené) -----
  // Fáze: 1 lead → 2 call → 3 posouzení → 4 návštěva technikem → 5 schválení → 6 pojištění → 7 přepis & podpis (hotovo).
  // Klíče a názvy fází bere case-store.js odsud i v ostrém režimu; případy samotné jen v ukázce.
  // line: auto (výchozí, 70 % / 4 %) · agro (65 % / 3 %) · tech (65 % / 3,5 %); IČO mají záměrně neplatnou kontrolní číslici nebo nejsou v rejstříku
  const pipeline = [
    { key: "lead", label: "1 · Nový lead", items: [
      { id: "AK-5104", name: "Pavel Horák — OSVČ", ico: "08912334", car: "VW Passat B8", vykup: 175000, fee: 10000, segment: "kombi", channel: "GA/PPC", risk: "low", city: "Olomouc", contact: "Pavel Horák", email: "pavel.horak@example.com", year: 2017, km: 148000 },
      { id: "AK-5103", name: "Dvořák Pekařství s.r.o.", ico: "06244810", car: "Hyundai i30", vykup: 119000, fee: 6800, segment: "malý vůz", channel: "Facebook", risk: "low", city: "Plzeň", contact: "Martin Dvořák", email: "dvorak@example.com", year: 2016, km: 131000 },
      { id: "AG-2044", line: "agro", name: "Jaroslav Kříž — OSVČ", ico: "13320983", car: "Zetor Forterra 140", vykup: 585000, fee: 27000, segment: "traktor", channel: "Sklik", risk: "low", city: "Havlíčkův Brod", contact: "Jaroslav Kříž", email: "kriz@example.com", year: 2016, km: 5200 },
      { id: "TC-3020", line: "tech", name: "Logistika Hrubý s.r.o.", ico: "14296295", car: "MAN TGX 18.470", vykup: 975000, fee: 52500, segment: "tahač", channel: "GA/PPC", risk: "low", city: "Kolín", contact: "Radek Hrubý", email: "hruby@example.com", year: 2018, km: 742000 },
    ]},
    { key: "call", label: "2 · Call", items: [
      { id: "AK-5101", name: "Jiří Svoboda — OSVČ", ico: "71455902", car: "Dacia Duster", vykup: 98000, fee: 5600, segment: "SUV", channel: "Sklik", risk: "low", city: "Jihlava", contact: "Jiří Svoboda", email: "jiri.svoboda@example.com", year: 2015, km: 156000 },
      { id: "AK-5098", name: "Marešová Úklid s.r.o.", ico: "04578123", car: "Škoda Fabia", vykup: 91000, fee: 5200, segment: "malý vůz", channel: "GA/PPC", risk: "low", city: "Hradec Králové", contact: "Lenka Marešová", email: "maresova@example.com", year: 2016, km: 98000 },
      { id: "TC-3017", line: "tech", name: "Beneš Transport s.r.o.", ico: "15271602", car: "DAF XF 480", vykup: 1170000, fee: 63000, segment: "tahač", channel: "Facebook", risk: "low", city: "Mladá Boleslav", contact: "Ondřej Beneš", email: "benes.transport@example.com", year: 2019, km: 615000 },
    ]},
    { key: "scoring", label: "3 · Posouzení", items: [
      { id: "AK-5095", name: "Tomáš Král — OSVČ", ico: "72891445", car: "Ford Focus", vykup: 133000, fee: 7600, segment: "malý vůz", channel: "Instagram", risk: "med", city: "Liberec", contact: "Tomáš Král", email: "tomas.kral@example.com", year: 2016, km: 142000 },
      { id: "AK-5089", name: "Procházková Catering — OSVČ", ico: "69102887", car: "Kia Ceed", vykup: 154000, fee: 8800, segment: "malý vůz", channel: "Retention/CRM", risk: "low", city: "Ostrava", contact: "Jana Procházková", email: "prochazkova@example.com", year: 2018, km: 87000 },
      { id: "AG-2041", line: "agro", name: "Farma Dvořák s.r.o.", ico: "16246911", car: "John Deere 6130R", vykup: 975000, fee: 45000, segment: "traktor", channel: "GA/PPC", risk: "low", city: "Třebíč", contact: "Václav Dvořák", email: "farma.dvorak@example.com", year: 2018, km: 4100 },
      { id: "TC-3012", line: "tech", name: "Autodoprava Kolář — OSVČ", ico: "17222225", car: "Schmitz Cargobull — návěs", vykup: 390000, fee: 21000, segment: "návěs", channel: "Retention/CRM", risk: "med", city: "Opava", contact: "Milan Kolář", email: "kolar@example.com", year: 2017, km: 0 },
    ]},
    { key: "technik", label: "4 · Návštěva technikem", items: [
      { id: "AK-5085", name: "Novotný Stavby s.r.o.", ico: "27740551", car: "Škoda Kodiaq", vykup: 320000, fee: 18300, segment: "SUV", channel: "GA/PPC", risk: "low", city: "Pardubice", contact: "Petr Novotný", email: "novotny@example.com", year: 2019, km: 112000, spz: "5E1 0000", vin: "TMBLJ9NS0K8000000" },
      { id: "AG-2038", line: "agro", name: "Zemědělské družstvo Lipina", ico: "18197534", car: "Claas Lexion 650", vykup: 2080000, fee: 96000, segment: "kombajn", channel: "Sklik", risk: "med", city: "Znojmo", contact: "Josef Marek", email: "zd.lipina@example.com", year: 2015, km: 3350 },
    ]},
    { key: "approval", label: "5 · Schválení", items: [
      { id: "AK-5081", name: "Beneš Autodoprava — OSVČ", ico: "74520663", car: "VW Tiguan", vykup: 280000, fee: 16000, segment: "SUV", channel: "Facebook", risk: "med", city: "Praha", contact: "Karel Beneš", email: "benes@example.com", year: 2018, km: 126000, spz: "1AA 0000", vin: "WVGZZZ5NZJW000000" },
      { id: "AK-5077", name: "Jan Novák — OSVČ", ico: "76522901", car: "Škoda Octavia", vykup: 210000, fee: 12000, segment: "kombi", channel: "GA/PPC", risk: "low", city: "Brno", contact: "Jan Novák", email: "jan.novak@example.com", year: 2017, km: 162000, spz: "1BA 0000", vin: "TMBJG7NE0H0000000" },
      { id: "AG-2030", line: "agro", name: "Statek Vysočina s.r.o.", ico: "19172845", car: "New Holland T7.210", vykup: 1170000, fee: 54000, segment: "traktor", channel: "GA/PPC", risk: "low", city: "Žďár nad Sázavou", contact: "Hana Veselá", email: "statek@example.com", year: 2017, km: 6050 },
    ]},
    { key: "insurance", label: "6 · Pojištění", items: [
      { id: "AK-5072", name: "Křížová Květiny — OSVČ", ico: "70133289", car: "Toyota Corolla", vykup: 185000, fee: 10600, segment: "malý vůz", channel: "Retention/CRM", risk: "low", city: "Zlín", contact: "Eva Křížová", email: "krizova@example.com", year: 2019, km: 74000, spz: "1ZA 0000", vin: "SB1K93BE00E000000" },
      { id: "TC-3009", line: "tech", name: "Spedice Morava s.r.o.", ico: "20148154", car: "Volvo FH 500", vykup: 1560000, fee: 84000, segment: "tahač", channel: "GA/PPC", risk: "low", city: "Prostějov", contact: "Tomáš Urban", email: "spedice.morava@example.com", year: 2020, km: 498000 },
    ]},
    { key: "done", label: "7 · Přepis & podpis — hotovo", items: [
      { id: "AK-4812", name: "Jan Novák — OSVČ", ico: "76522901", car: "Škoda Octavia", vykup: 210000, fee: 12000, segment: "kombi", channel: "GA/PPC", risk: "low", city: "Brno", contact: "Jan Novák", email: "jan.novak@example.com", year: 2017, km: 162000, spz: "1BA 0000", vin: "TMBJG7NE0H0000000" },
      { id: "AK-4790", name: "Horáková Krejčovství — OSVČ", ico: "68845120", car: "Toyota Yaris", vykup: 105000, fee: 6000, segment: "malý vůz", channel: "Sklik", risk: "low", city: "České Budějovice", contact: "Marie Horáková", email: "horakova@example.com", year: 2015, km: 119000, spz: "1CA 0000", vin: "VNKKG3D300A000000" },
    ]},
  ];

  const adminLeads = [
    { id: "AK-5081", client: "Beneš Autodoprava — OSVČ", ico: "74520663", city: "Praha", car: "VW Tiguan 2.0 TDI", market: 400000, vykup: 280000, fee: 16000, product: "3 měsíce", vehicleScore: 82, risk: "med", stage: "Čeká na schválení" },
    { id: "AK-5077", client: "Jan Novák — OSVČ", ico: "76522901", city: "Brno", car: "Škoda Octavia Combi 1.6 TDI", market: 300000, vykup: 210000, fee: 12000, product: "3 měsíce", vehicleScore: 84, risk: "low", stage: "Čeká na schválení" },
    { id: "AK-5089", client: "Procházková Catering — OSVČ", ico: "69102887", city: "Ostrava", car: "Kia Ceed 1.5", market: 220000, vykup: 154000, fee: 8800, product: "6 měsíců", vehicleScore: 80, risk: "low", stage: "Předběžně oceněno" },
    { id: "AK-5103", client: "Dvořák Pekařství s.r.o.", ico: "06244810", city: "Plzeň", car: "Hyundai i30 1.6", market: 170000, vykup: 119000, fee: 6800, product: "1 měsíc", vehicleScore: 78, risk: "low", stage: "Nový lead" },
  ];

  const riskAlerts = [
    { kind: "warning", title: "Chybí doklad o vlastnictví vozidla", meta: "AK-5095 · Tomáš Král", action: "Vyžádat doklad" },
    { kind: "danger", title: "Rezervační poplatek neuhrazen", meta: "AK-4655 · 3 dny · 6 900 Kč", action: "Kontaktovat klienta" },
    { kind: "warning", title: "Blíží se konec lhůty pro zpětný odkup", meta: "AK-4790 · Horáková Krejčovství — OSVČ", action: "Kontaktovat klienta" },
    { kind: "info", title: "Nahrán nový doklad — čeká na ověření", meta: "AK-5089 · technický průkaz", action: "Ověřit dokument" },
    { kind: "danger", title: "Vozidlo zatížené zástavou / leasingem", meta: "AK-5070 · nutná ruční kontrola", action: "Eskalovat" },
  ];

  const adminVehicles = [
    { spz: "5AK 4812", model: "Škoda Octavia", state: "Aktivní", stk: "3/2027", ins: "OK", caseId: "AK-4812" },
    { spz: "2BX 9920", model: "Toyota Yaris", state: "Aktivní", stk: "11/2026", ins: "OK", caseId: "AK-4790" },
    { spz: "7CD 1180", model: "Renault Mégane", state: "Odkoupeno zpět", stk: "5/2027", ins: "—", caseId: "AK-4503" },
    { spz: "3EF 4521", model: "VW Tiguan", state: "K prodeji", stk: "1/2026", ins: "Pozor", caseId: "AK-4399" },
  ];

  // ----- Měsíční report podle kanálů (smyšlená čísla) -----
  // Funnel na kanál: náklady → návštěvníci → formulář (žádost) → kontaktováno → nabídka → kontrola dokumentace → smlouva.
  const channelReport = [
    { channel: "Online agency (GA/PPC)", costs: 85000, funnel: {
      visitors:  { plan: 5200, real: 5480 }, forms: { plan: 156, real: 171 }, contacted: { plan: 125, real: 138 },
      offers:    { plan: 94,  real: 103 },  docs:  { plan: 61,  real: 66 },  contracts: { plan: 34,  real: 38 } },
      paid: 7980000 },
    { channel: "SoMe Facebook", costs: 42000, funnel: {
      visitors:  { plan: 3100, real: 2890 }, forms: { plan: 78,  real: 71 },  contacted: { plan: 59,  real: 55 },
      offers:    { plan: 41,  real: 39 },   docs:  { plan: 26,  real: 24 },  contracts: { plan: 14,  real: 13 } },
      paid: 2730000 },
    { channel: "SoMe Instagram", costs: 28000, funnel: {
      visitors:  { plan: 2400, real: 2610 }, forms: { plan: 48,  real: 55 },  contacted: { plan: 36,  real: 42 },
      offers:    { plan: 25,  real: 29 },   docs:  { plan: 16,  real: 18 },  contracts: { plan: 8,   real: 10 } },
      paid: 1890000 },
    { channel: "SoMe LinkedIn", costs: 15000, funnel: {
      visitors:  { plan: 620,  real: 540 },  forms: { plan: 9,   real: 7 },   contacted: { plan: 7,   real: 6 },
      offers:    { plan: 5,   real: 4 },    docs:  { plan: 3,   real: 3 },   contracts: { plan: 2,   real: 2 } },
      paid: 860000 },
    { channel: "SoMe YouTube & ostatní", costs: 18000, funnel: {
      visitors:  { plan: 1500, real: 1320 }, forms: { plan: 22,  real: 19 },  contacted: { plan: 17,  real: 14 },
      offers:    { plan: 12,  real: 10 },   docs:  { plan: 8,   real: 6 },   contracts: { plan: 4,   real: 3 } },
      paid: 640000 },
    { channel: "Retention/CRM", costs: 9000, funnel: {
      visitors:  { plan: 1800, real: 1930 }, forms: { plan: 54,  real: 61 },  contacted: { plan: 47,  real: 54 },
      offers:    { plan: 38,  real: 44 },   docs:  { plan: 28,  real: 31 },  contracts: { plan: 19,  real: 22 } },
      paid: 4300000 },
    { channel: "Test new media (Sklik…)", costs: 12000, funnel: {
      visitors:  { plan: 900,  real: 1040 }, forms: { plan: 16,  real: 21 },  contacted: { plan: 12,  real: 16 },
      offers:    { plan: 9,   real: 12 },   docs:  { plan: 6,   real: 8 },   contracts: { plan: 3,   real: 5 } },
      paid: 1050000 },
  ];

  // Řádky funnelu v pořadí reportu (label → klíč)
  const reportRows = [
    { key: "visitors",  label: "Noví návštěvníci" },
    { key: "forms",     label: "Vyplněný formulář = žádost" },
    { key: "contacted", label: "Kontaktované kontakty" },
    { key: "offers",    label: "Odeslaná nabídka" },
    { key: "docs",      label: "Kontrola dokumentace" },
    { key: "contracts", label: "Uzavřená smlouva" },
  ];

  // ----- Aftersales (smyšlené): poplatky, prodloužení, odkupy, prodej vozů, péče o klienty -----
  const aftersalesCases = [
    { id: "AK-4812", client: "Jan Novák — OSVČ", car: "Škoda Octavia", spz: "5AK 4812", vykup: 210000, fee: 12000, feeState: "Uhrazeno", months: 2, buyback: 210000, phase: "Aktivní užívání", risk: "low" },
    { id: "AK-4790", client: "Horáková Krejčovství — OSVČ", car: "Toyota Yaris", spz: "2BX 9920", vykup: 105000, fee: 6000, feeState: "Splatné za 5 dní", months: 4, buyback: 105000, phase: "Aktivní užívání", risk: "low" },
    { id: "AK-4655", client: "Fiala Instalatérství — OSVČ", car: "Ford Mondeo", spz: "8GH 2214", vykup: 120000, fee: 6900, feeState: "Neuhrazeno 3 dny", months: 3, buyback: 120000, phase: "Připomenutí", risk: "high" },
    { id: "AK-4703", client: "Malá Grafika — OSVČ", car: "VW Golf", spz: "4JK 7731", vykup: 145000, fee: 8300, feeState: "Uhrazeno", months: 5, buyback: 145000, phase: "Žádost o odkup", risk: "low" },
    { id: "AK-4503", client: "Veselý Servis s.r.o.", car: "Renault Mégane", spz: "7CD 1180", vykup: 125000, fee: 7200, feeState: "—", months: 6, buyback: 125000, phase: "Odkoupeno zpět", risk: "low" },
  ];

  const buybackRequests = [
    { id: "AK-4703", client: "Malá Grafika — OSVČ", car: "VW Golf", buyback: 145000, requested: "28. 6. 2026", state: "Čeká na platbu", next: "Po připsání platby připravit přepis" },
    { id: "AK-4788", client: "Beran Zednictví — OSVČ", car: "Škoda Fabia", buyback: 89000, requested: "25. 6. 2026", state: "Platba přijata", next: "Objednat přepis na úřadě / Portál dopravy" },
    { id: "AK-4762", client: "Urbanová Kadeřnictví — OSVČ", car: "Kia Rio", buyback: 96000, requested: "20. 6. 2026", state: "Přepis dokončen", next: "Předat vůz + protokol, uzavřít případ" },
  ];

  const remarketingCars = [
    { spz: "3EF 4521", model: "VW Tiguan 2.0 TDI", year: 2017, km: 168000, price: 315000, state: "Inzerováno", note: "právo zpětné koupě zaniklo 4/2026" },
    { spz: "9LM 0083", model: "Peugeot 308 SW", year: 2016, km: 190000, price: 129000, state: "Příprava k prodeji", note: "čištění + STK" },
    { spz: "1NP 6612", model: "Hyundai Tucson", year: 2018, km: 141000, price: 289000, state: "Rezervace kupce", note: "záloha přijata" },
  ];

  const retentionCampaigns = [
    { name: "Návratoví klienti — e-mail sekvence", audience: "klienti 6–18 měsíců po odkupu", state: "Běží", kpi: "open rate 41 % · 22 smluv YTD" },
    { name: "Připomínka před koncem rezervace", audience: "aktivní případy 30 dní před koncem", state: "Běží", kpi: "SMS+e-mail · 93 % odkupů včas" },
    { name: "Reference & video příběhy", audience: "spokojení klienti po odkupu", state: "Příprava", kpi: "cíl: 10 videí do Q4" },
  ];

  Object.assign(window.AK, {
    pipeline, adminLeads, riskAlerts, adminVehicles, channelReport, reportRows,
    aftersalesCases, buybackRequests, remarketingCars, retentionCampaigns,
  });
})();
