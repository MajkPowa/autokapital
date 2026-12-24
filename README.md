# CashAuto — web cashauto.cz

> **Peníze z auta. Jezdíte dál.**
> Výkup firemních vozidel, zemědělské a nákladní techniky se zpětným odkupem · výhradně pro podnikatele a firmy s IČO

Zdrojový kód webu **https://cashauto.cz**. Službu provozuje Habitanti mining s.r.o., IČO 09828524
(kontakt: info@cashauto.cz, +420 773 280 222).

Vůz, stroj nebo tahač z obchodního majetku od podnikatele koupíme a vyplatíme výkupní cenu již do 72 hodin.
Podnikatel ho dál používá podle smlouvy o výpůjčce a má předem sjednanou možnost koupit ho za stejnou cenu zpět.
Za službu platí měsíční rezervační poplatek a jednorázový poplatek za přepis vozu. Výkupní cenu, poplatek i cenu
zpětného odkupu zná předem v Kč.

## Tři produktové řady
| Řada | Stránka | Pro koho | Výkupní cena | Měsíční rezervační poplatek |
| --- | --- | --- | --- | --- |
| **CashAuto** | [cashauto.cz](https://cashauto.cz/) | OSVČ, řemeslníci, malé firmy — firemní auta a dodávky | 70 % odhadní hodnoty | 4 % odhadní hodnoty |
| **AgroCash** | [cashauto.cz/agrocash.html](https://cashauto.cz/agrocash.html) | farmy — traktory, kombajny a další technika | 65 % | 3 % |
| **TechCash** | [cashauto.cz/techcash.html](https://cashauto.cz/techcash.html) | autodopravci — tahače, návěsy, nákladní vozy | 65 % | 3,5 % |

Příklad: vůz s odhadní hodnotou 300 000 Kč → výkupní cena 210 000 Kč → rezervační poplatek 12 000 Kč měsíčně →
cena zpětného odkupu 210 000 Kč. Cena je orientační; konečnou cenu stanovíme po posouzení vozu.
Sazby, rozsahy kalkulaček a typy strojů jsou v `assets/js/data.js` (`AK.verticals`).

## Co je v repozitáři
- **Veřejné stránky** — `index.html`, `agrocash.html`, `techcash.html`, `zadost.html` (žádost; `?typ=agro|tech` přepíná řadu),
  `kontakt.html`, `ochrana-osobnich-udaju.html`, `cookies.html`, `404.html`
- **Interní rozhraní (noindex)** — `portal.html` klientská zóna, `admin.html`, `aftersales.html`, `prihlaseni.html`, `manual.html`

## Design (v6 — „Signál“, mobile-first)
Barva reflexní vesty a jízdních pruhů — svět řemeslníků, dopravců a zemědělců. Motivem je dvojité lomítko `//` z loga
(šikmé dlaždice, běžící přerušované čáry, pásy).

- **Dvě hlavní barvy + jedna dynamická.** Asfalt `--ink #0F1512` a papír `--paper #F4F1EA` (ostatní neutrály jsou jen
  jejich odstíny). Dynamická `--dyn` zabírá zhruba 30 % plochy stránky (blok v heru, pás kalkulačky, srovnání řad,
  jedna celá sekce, závěrečná výzva) a je dynamická dvakrát: mění se podle řady přes `body[data-vertical]`
  (CashAuto reflexní `#D4F23A`, AgroCash sklizňová `#FFC738`, TechCash signální `#FF7A33`) a nese pohyb.
  Text na `--dyn` je vždy asfalt; `--dyn` se nikdy nepoužívá jako barva textu na papíře.
- **Písmo.** Titulky a čísla Archivo (variabilní, šířka 112 %, řez 800–900), text Inter. Obojí z Google Fonts, `display=swap`.
- **Pohyb** (jen `transform`/`opacity`, vše za `prefers-reduced-motion`, bez knihoven): titulek hera se setře zpoza lomítkové
  masky a dynamický blok vjede; částky se odvalují jako odometr (`AK.odo` v `app.js`); běžící pás a přerušované čáry
  (jen ve viewportu); odlesk na hlavních tlačítkách; scroll-reveal s postupným zpožděním; animované piktogramy kroků;
  mobilní CTA lišta a „zhutnění“ hlavičky přes IntersectionObserver (žádné posluchače scrollu); přechody mezi stránkami
  `@view-transition` a ukazatel průběhu čtení jako progresivní vylepšení.
- **Soubory.** Marketingové stránky načítají jen `assets/css/signal.css`. Demo portály (`portal`, `admin`, `aftersales`)
  mají původní `design-system.css` + `assets/css/signal-portal.css`, která jeho tokeny přemapuje na nový systém.
- **Grafika.** Fotografie v `assets/img/` (WebP ve dvou šířkách, `srcset`) vznikají skriptem `tools/gen-images.py`
  (sloty, prompty a export; klíč se čte z `.env`, surové soubory zůstávají mimo repozitář). OG obrázky sází
  `tools/make-og.py`. Piktogramy (mřížka 24, tah 2 px, výplň `.a`) jsou v objektu `P` v `assets/js/shell.js`;
  do HTML je staticky propisuje `tools/apply-pictograms.py`.

## Vyhledávače
- Canonical, Open Graph, JSON-LD (Organization, WebSite, Service, FAQPage, BreadcrumbList), `sitemap.xml`, `robots.txt`.
- Hlavičku, patičku a tabulku sazeb zapisuje do HTML `tools/prerender.js` ze `shell.js` a `data.js`, aby je viděli i roboti
  bez JavaScriptu. **Po každé změně `shell.js` nebo sazeb ho spusťte znovu.**
- Po změně obsahu upravte `lastmod` v `sitemap.xml` a po nasazení spusťte `node tools/indexnow.js`
  (oznámí změněné adresy Bingu a Seznamu; klíč je soubor `<klíč>.txt` v kořeni webu, je veřejný záměrně).

## Kontroly
```bash
node tools/check-links.js         # interní odkazy, kotvy, assety, sitemap, JS literály
node tools/check-seo.js           # title/description, canonical, OG, h1, JSON-LD vs. obsah, sitemap
node tools/prerender.js --check   # statická hlavička/patička/sazby odpovídají zdroji
python tools/apply-pictograms.py --check   # piktogramy v HTML odpovídají sadě v shell.js
```

## Technologie
Statický web — HTML5 + CSS + vanilla JS (`assets/js/data.js`, `shell.js`, `app.js`). Bez build kroku.
`data.js` načítají všechny stránky a patří do něj jen údaje pro každého návštěvníka; ukázkového klienta má `data-portal.js`
(jen `portal.html`), ukázkové případy a přehledy `data-admin.js` (jen `admin.html` a `aftersales.html`). I tyto dva soubory
jsou veřejně stažitelné, skutečné případy a interní čísla patří do databáze.
Fotky v `assets/img/`, starší zdrojové podklady v `Public/` (web je už nepoužívá). Odkazy v hlavičce/patičce jsou root-absolutní.

## Lokální spuštění
```bash
npx serve .
```
Pozn.: `serve` při přesměrování na clean URL zahodí query string — žádost s vertikálou testujte jako `/zadost?typ=agro`.

## Provoz
Napojení na databázi a přihlášení popisuje `tools/OSTRY-PROVOZ.md`. WhatsApp se v menu a patičce zobrazí po doplnění
ověřeného čísla do `WHATSAPP_NUMBER` v `shell.js`.
