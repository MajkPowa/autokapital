# CashAuto — zapnutí ostrého provozu

Web je statický (GitHub Pages), takže přihlášení a data potřebují službu, která běží na serveru.
Vše je připravené pro **Supabase** (ověřování účtů + databáze s pravidly přístupu, servery v EU).
Dokud ji nepropojíte, web běží v **ukázkovém režimu**: účty i žádosti existují jen v prohlížeči návštěvníka.

## Co se zapnutím změní

| | Ukázkový režim (teď) | Ostrý režim |
| --- | --- | --- |
| Účty a hesla | jen v prohlížeči, bez skutečné ochrany | spravuje Supabase, hesla jen jako otisk na serveru |
| Administrace | „ukázkový správce“ jedním klikem | jen účty s rolí správce; roli nejde nastavit z webu |
| Žádost z formuláře | uloží se do prohlížeče | uloží se do databáze, objeví se v administraci jako Nový lead |
| Případy v administraci | ukázkové případy | skutečné případy, společné pro všechny správce |
| Klientská zóna | ukázkový případ Jana Nováka | klient vidí jen své žádosti (podle potvrzeného e-mailu) |

## Postup (asi 20 minut)

1. **Založte projekt** na supabase.com (region EU, např. Frankfurt). Heslo k databázi si uložte do správce hesel.
2. **Databáze:** SQL Editor → vložte celý soubor `tools/supabase-schema.sql` → Run.
3. **Přihlašování** (Authentication → Sign In / Providers → Email):
   - Confirm email: **zapnuto** (bez potvrzeného e-mailu klient své případy neuvidí),
   - minimální délka hesla **10**, zapněte kontrolu uniklých hesel, pokud ji tarif nabízí.
4. **Adresy** (Authentication → URL Configuration):
   - Site URL: `https://cashauto.cz/prihlaseni.html` (odkazy z potvrzovacích e-mailů a pozvánek tak vedou rovnou na přihlášení)
   - Redirect URLs: `https://cashauto.cz/prihlaseni.html`
5. **Odesílání e-mailů** (Authentication → Emails → SMTP): nastavte vlastní SMTP (např. poštu na doméně cashauto.cz).
   Vestavěné odesílání Supabase je jen na zkoušku a má nízký limit. Texty e-mailů (potvrzení, obnova hesla) si přeložte do češtiny.
6. **Klíče** (Project Settings → API): zkopírujte *Project URL* a *anon public* klíč do `assets/js/config.js`:
   ```js
   window.AK_CONFIG = {
     supabaseUrl: "https://xxxxxxxx.supabase.co",
     supabaseAnonKey: "eyJ..."
   };
   ```
   Anon klíč je veřejný a do repozitáře patří. **Klíč `service_role` nikdy nikam nevkládejte.**
7. **Nasazení:** commit + push na `main`.
8. **První správce:** na webu si založte účet (Přihlásit se → Nový účet), potvrďte e-mail a v SQL Editoru spusťte
   `update public.profiles set role = 'staff' where email = 'vas@email.cz';`
9. **Zkouška:** odešlete žádost z formuláře → přihlaste se jako správce → žádost je na obrazovce Dnes i na nástěnce Případy ve fázi Nový lead.
   Přihlaste se e-mailem ze žádosti jako klient → v klientské zóně vidíte její průběh.

Pokud používáte vlastní doménu pro Supabase, doplňte ji do `connect-src` v hlavičce `prihlaseni.html`.

## Přístupy pro další správce (pozvánky)

Správci si účet nezakládají sami – pozvete je, aby heslo znali jen oni:

1. Supabase → Authentication → Users → **Invite user** → zadejte e-mail správce. Opakujte pro každého.
   (Vyžaduje nastavené vlastní SMTP z kroku 5; vestavěné odesílání posílá jen členům projektu.)
2. V SQL Editoru jim přidělte roli (e-maily nahraďte skutečnými):
   ```sql
   update public.profiles set role = 'staff'
   where lower(email) in ('prvni@firma.cz', 'druhy@firma.cz');
   ```
3. Pozvaný klikne na odkaz v e-mailu, na stránce Přihlášení si nastaví vlastní heslo (aspoň 10 znaků)
   a systém ho pustí do administrace.
4. Odebrání přístupu: `update public.profiles set role = 'client' where lower(email) = 'kdo@firma.cz';`
   a v Authentication → Users účet zablokujte nebo smažte.

Seznam e-mailů správců do veřejného repozitáře nepatří – SQL s konkrétními adresami si nechte jen u sebe
(soubory `tools/*.local.sql` git ignoruje).

## Pošta v administraci

Sekce **Pošta** a tlačítko **Odeslat z administrace** v detailu případu posílají e-maily ze schránek na doméně
cashauto.cz (Seznam Email Profi). V ukázkovém režimu se nic neodesílá, zpráva se jen zapíše do přehledu v prohlížeči.

1. **Schránky** (emailprofi.seznam.cz): napojte doménu `cashauto.cz` (volba „Vlastním doménu“), u registrátora domény
   nastavte MX záznamy, které vám Email Profi vygeneruje (jsou pro každou doménu jedinečné), a přidejte TXT záznam
   `v=spf1 include:spf.seznam.cz ~all`. Potom založte schránku `info@cashauto.cz` a jednu schránku pro každého správce.
   Web běží dál na GitHub Pages — záznamy A/CNAME neměňte.
2. **Databáze:** tabulky `mail_accounts` a `mail_messages` jsou součástí `tools/supabase-schema.sql`.
   Adresy přiřaďte správcům podle vzoru na konci části „pošta“ v tomto souboru (konkrétní adresy jen v `*.local.sql`).
3. **Hesla ke schránkám** uložte jen jako tajnou proměnnou funkce (nikdy do repozitáře ani do `config.js`):
   ```
   supabase secrets set MAIL_PASSWORDS='{"info@cashauto.cz":"…","jmeno@cashauto.cz":"…"}'
   ```
   Má-li schránka dvoufázové ověření, vytvořte pro ni v nastavení účtu Seznam heslo pro aplikace a použijte to.
4. **Serverová funkce** (zdroj: `supabase/functions/send-mail/index.ts`):
   ```
   supabase login
   supabase link --project-ref <ref projektu>
   supabase functions deploy send-mail
   ```
5. **Zkouška:** přihlaste se jako správce → Pošta → pošlete zprávu sami sobě. V přehledu Odeslané uvidíte stav;
   kopie každé zprávy přijde i do schránky odesílatele. Limit je 60 zpráv na správce za hodinu a 10 příjemců na zprávu —
   nástroj je na běžnou korespondenci s klienty, ne na hromadné rozesílky.
6. **E-maily přihlašování** (krok 5 výše): stejnou schránku `info@cashauto.cz` nastavte i v Supabase →
   Authentication → Emails → SMTP (`smtp.seznam.cz`, port 465, uživatel = celá adresa).

Kdo co vidí: správce smí psát jen ze své adresy a ze společné `info@`; přehled odeslaných vidí všichni správci.
Funkce zatím nebyla vyzkoušená na skutečném projektu — první odeslání proveďte na vlastní adresu.

Videomanuál k administraci je na `manual.html` (odkaz je i v nabídce administrace).

## Jak administrace pracuje s případy

- **Dnes** je pracovní seznam: termíny na dnešek, nové žádosti bez telefonátu, případy bez posunu, neodeslané e-maily
  a chybějící údaje. Kdy se případ ozve jako „bez posunu“, určují lhůty `LIMIT` v `assets/js/case-store.js`
  (ve dnech pro každou fázi). Jsou to naše výchozí hodnoty, upravte je podle skutečného provozu.
- **Ukládání:** každá změna se uloží sama a posílá se jen upravený případ. Když tentýž případ mezitím upravil jiný
  správce, změny se sloučí; pokud oba změnili stejný údaj, platí poslední zápis a předchozí hodnota zůstane v Historii.
  Stav ukládání je vpravo nahoře. Při výpadku se změny drží v prohlížeči a odešlou se po obnovení spojení.
- **Kontrola:** 17 kroků ke každému případu. Výplatu musí schválit dva různí správci.
- **Uzavřít bez obchodu** případ nemaže, jen ho skryje z otevřených; dá se znovu otevřít.
- **Odhlášení** po 30 minutách nečinnosti (dvě minuty předem se objeví upozornění). Rozepsané poznámky a e-maily
  zůstanou v dané záložce, rozepsaný formulář (nový případ, úprava šablony, uzavření případu) ne.
- **Doplnění databáze:** `tools/supabase-migrace-2026-12-23.sql` spusťte v SQL Editoru spolu s nasazením nové
  administrace (databáze založená později ho nepotřebuje). Zabrání tomu, aby žádost poslaná mimo formulář obsahovala
  schválení výplaty nebo splněnou kontrolu, a klientovi ukáže, že je jeho případ uzavřený. Dokud soubor nespustíte,
  administrace funguje, ale klient s uzavřeným případem ho dál vidí jako otevřený a má u něj slib, že se ozveme.
- **Odebrání správce:** jeho dřívější schválení výplaty se přestanou počítat. U případů, které ještě nejsou vyplacené,
  proto výplatu schvalte znovu.
- **Segmenty** jsou pevné údaje z analýzy roku 2025 pro vozy řady CashAuto, ne přehled skutečných případů.

## Co ostrý režim neřeší (zatím)

- **Doručená pošta v administraci:** administrace e-maily odesílá a eviduje (viz „Pošta v administraci“), ale doručenou poštu nenačítá. Odpovědi klientů čte každý ve své schránce na Seznamu.
- **Reklamní účty:** sekce Reklama a výkon má ukázková čísla, v ostrém režimu se proto nezobrazuje. Skutečné napojení Meta / Google / TikTok / Sklik vyžaduje serverovou funkci s přístupovými tokeny.
- **Platby, dokumenty a vozidlo v klientské zóně:** zobrazují se jen ukázkovému klientovi; skutečným klientům se ukazuje průběh žádosti, co bude dál a tři čísla uložená u případu (i po podpisu, proto je udržujte shodná se smlouvou).
- **Ostatní sekce administrace** (Měsíční report, Žádosti, Posouzení, Vozidla, Platby, Rizikové centrum, Dokumenty): mají jen ukázková data, v ostrém režimu se nezobrazují.
- **Nastavení automatických e-mailů a vlastní znění šablon** se pamatuje jen v prohlížeči daného správce.
- **Ochrana formuláře proti robotům:** je tam jen jednoduchá past. Při spamu zapněte CAPTCHA (Supabase → Authentication → Attack Protection) nebo omezení počtu žádostí.
- **Soubory:** nahrávání dokladů v žádosti je vypnuté.

## Než pustíte reklamu

- [ ] Texty webu odpovídají právnímu posouzení a smluvní dokumentaci; znění smluv dodává advokát (v administraci nejsou).
- [x] Skutečné telefonní číslo na webu (+420 773 280 222).
- [ ] Schránka `info@cashauto.cz` skutečně existuje a přijímá poštu (Seznam Email Profi + MX záznamy).
- [x] Zásady zpracování osobních údajů (znění advokáta, účinné od 9. 12. 2026), informace o cookies a lišta cookies.
- [ ] Měřicí a reklamní kódy spouštějte až po souhlasu: `AKconsent.allows("analytics")` / `AKconsent.allows("marketing")` (assets/js/consent.js) a doplňte je do `cookies.html`.
- [ ] Zpracovatelská smlouva se Supabase (DPA) a záznam o zpracování.
- [ ] Měřicí kódy a souhlasová lišta, pokud chcete vyhodnocovat kampaně.
- [ ] Po přejmenování společnosti upravit patičku (`assets/js/shell.js`), stránku Férovost a `AK.operator` v `assets/js/data.js`.
