/* =========================================================================
   CashAuto — ukázkový klient (doplňuje window.AK z data.js), načítá jen portal.html
   Smyšlená osoba, vozidlo, platby i dokumenty. Vidí je jen ukázkový klient, skutečným klientům
   se zobrazují případy z databáze (portal-account.js).
   ========================================================================= */
(function () {
  "use strict";

  // Aktivní případ — výkup se zpětným odkupem
  const activeCase = {
    id: "AK-2026-04812",
    product: "Výkup se zpětným odkupem",
    status: "Aktivní · auto používáte",
    statusKind: "success",
    marketValue: 300000,     // odhad hodnoty vozu
    vykup: 210000,           // výkupní cena (vyplaceno klientovi)
    offer: 210000,           // alias (výkupní cena)
    fee: 12000,              // měsíční rezervační poplatek (4 % z hodnoty vozu)
    buyback: 210000,         // cena zpětného odkupu (= výkupní cena, podle smlouvy)
    monthsElapsed: 2,
    payoutDate: "26. 3. 2026",
    nextPaymentDate: "26. 6. 2026",
    earlyBuybackAvailable: true,
    acceptProbability: 92,
  };

  const vehicle = {
    brand: "Škoda",
    model: "Octavia Combi 1.6 TDI",
    year: 2018,
    vin: "TMBJJ7NE0J0123456",
    spz: "5AK 4812",
    mileage: 132000,
    fuel: "Diesel",
    transmission: "Manuál",
    owners: 2,
    stk: "platná do 3/2027",
    insurance: "Povinné ručení, platné",
    role: "Vlastník: Habitanti mining s.r.o. · Provozovatel: Jan Novák (OSVČ, IČO 76522901)",
    photos: 6,
    conditionScore: 82,
  };

  // Průběh případu — 7 fází (žádost → telefonát → posouzení → technik → schválení → pojištění → přepis a podpis)
  // + užívání vozu a zpětný odkup
  const processSteps = [
    { title: "1 · Žádost přijata", meta: "18. 3. 2026 · online formulář", state: "done" },
    { title: "2 · Telefonát — ověření údajů", meta: "18. 3. 2026 · 14 minut", state: "done" },
    { title: "3 · Posouzení žádosti a orientační nabídka", meta: "19. 3. 2026 · výkup 210 000 Kč", state: "done" },
    { title: "4 · Návštěva technika", meta: "23. 3. 2026 · prohlídka vozu u vás", state: "done" },
    { title: "5 · Schválení výkupu", meta: "24. 3. 2026", state: "done" },
    { title: "6 · Pojištění vozidla", meta: "25. 3. 2026 · převod pojištění", state: "done" },
    { title: "7 · Přepis a podpis — hotovo", meta: "26. 3. 2026 · výplata 210 000 Kč", state: "done" },
    { title: "Užíváte vůz · rezervační poplatek", meta: "12 000 Kč / měsíc", state: "active" },
    { title: "Zpětný odkup", meta: "možný kdykoliv · cena 210 000 Kč", state: "todo" },
  ];

  // Platby klienta — měsíční rezervační poplatky
  const payments = [
    { date: "26. 4. 2026", label: "Rezervační poplatek — duben", amount: 12000, state: "Uhrazeno" },
    { date: "26. 5. 2026", label: "Rezervační poplatek — květen", amount: 12000, state: "Uhrazeno" },
    { date: "26. 6. 2026", label: "Rezervační poplatek — červen", amount: 12000, state: "Splatné" },
    { date: "kdykoliv", label: "Zpětný odkup vozu (volitelný)", amount: 210000, state: "Možné" },
  ];

  const documents = [
    { name: "Kupní smlouva na vozidlo", meta: "PDF · 25. 3. 2026", kind: "Smlouva", signed: true },
    { name: "Předávací protokol ke kupní smlouvě", meta: "PDF · 26. 3. 2026", kind: "Protokol", signed: true },
    { name: "Smlouva o výpůjčce", meta: "PDF · 25. 3. 2026", kind: "Smlouva", signed: true },
    { name: "Předávací protokol k výpůjčce", meta: "PDF · 26. 3. 2026", kind: "Protokol", signed: true },
    { name: "Smlouva o právu zpětné koupě", meta: "PDF · 25. 3. 2026", kind: "Odkup", signed: true },
    { name: "Informační dokument pro klienta", meta: "PDF · 24. 3. 2026", kind: "Informace", signed: false },
  ];

  Object.assign(window.AK, {
    activeCase, vehicle, processSteps, payments, documents,
  });
})();
