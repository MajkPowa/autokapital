// Oznámí vyhledávačům (Bing, Seznam a další účastníci IndexNow) nové a změněné adresy. Google IndexNow nepoužívá.
// Usage: node tools/indexnow.js                 všechny adresy ze sitemap.xml
//        node tools/indexnow.js /agrocash.html  jen vyjmenované adresy (i zrušené nebo přesměrované)
// Spouštět až PO nasazení. Klíč je veřejný soubor <klíč>.txt v kořeni webu.
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), HOST = "cashauto.cz";
const key = (fs.readdirSync(ROOT).find(f => /^[0-9a-f]{32}\.txt$/.test(f)) || "").replace(".txt", "");
if (!key) { console.error("Chybí soubor s klíčem IndexNow v kořeni webu."); process.exit(1); }
const args = process.argv.slice(2);
const urlList = args.length ? args.map(a => new URL(a, `https://${HOST}/`).href)
  : [...fs.readFileSync(path.join(ROOT, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
const body = JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${key}.txt`, urlList });
Promise.all(["https://www.bing.com/indexnow", "https://search.seznam.cz/indexnow"].map(async url => {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body });
  console.log(`${url}: HTTP ${r.status} (${urlList.length} adres)`);
  return r.ok;
})).then(ok => process.exit(ok.every(Boolean) ? 0 : 1), e => { console.error(e.message); process.exit(1); });
