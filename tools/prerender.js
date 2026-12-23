// Předvykreslí hlavičku, patičku a tabulku sazeb do statického HTML veřejných stránek.
// Důvod: roboti AI vyhledávačů (ChatGPT, Perplexity, Claude…) většinou nespouštějí JavaScript, takže bez toho
// nevidí menu, odkazy mezi stránkami, údaje o provozovateli ani srovnání sazeb.
// Zdroj je jediný: assets/js/shell.js + assets/js/data.js. V prohlížeči shell.js obsah nahradí stejným HTML.
// Usage: node tools/prerender.js          zapíše změny
//        node tools/prerender.js --check  jen ověří, že HTML odpovídá zdroji (exit 1 při rozdílu)
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const check = process.argv.includes("--check");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8");
// Interní stránky s noindex (prezentace, faze2) se nepředvykreslují; 404 ano, vidí ji návštěvníci i roboti.
const pages = fs.readdirSync(ROOT).filter(f => f.endsWith(".html") && /data-shell="marketing"/.test(read(f))
  && (f === "404.html" || !/<meta name="robots" content="noindex/.test(read(f))));

function render(file, html) {
  const attr = n => (html.match(new RegExp(`<body[^>]*\\s${n}="([^"]*)"`)) || [])[1] || null;
  const out = {};
  const slot = name => ({ set outerHTML(v) { out[name] = v; } });
  let ready;
  const document = {
    addEventListener: (type, fn) => { if (type === "DOMContentLoaded") ready = fn; },
    body: { getAttribute: attr },
    getElementById: id => id === "site-header" ? slot("header") : id === "site-footer" ? slot("footer")
      : html.includes(` id="${id}"`) ? {} : null,
    querySelectorAll: sel => sel === "[data-pricing-comparison]" && html.includes("data-pricing-comparison")
      ? [{ set innerHTML(v) { out.pricing = v; } }] : [],
    querySelector: () => null,
    documentElement: { classList: { toggle() {}, add() {} } },
  };
  const window = {};
  const ctx = vm.createContext({ window, document, URLSearchParams, location: { pathname: file === "index.html" ? "/" : "/" + file, search: "" } });
  vm.runInContext(read("assets/js/data.js"), ctx);
  vm.runInContext(read("assets/js/shell.js"), ctx);
  // Po vykreslení shell.js váže události na skutečné prvky; ty tu nejsou, výstup už ale máme.
  try { ready(); } catch (e) { if (!out.header || !out.footer) throw e; }
  const tidy = s => s.replace(/<svg(?![^>]*aria-hidden)/g, '<svg aria-hidden="true"').replace(/[ \t]+$/gm, "").trim();
  for (const k of Object.keys(out)) out[k] = tidy(out[k]);
  return out;
}

// Obsah mezi značkami <!--pre:x--> a <!--/pre:x--> patří tomuto skriptu.
function fill(html, name, open, content) {
  const re = new RegExp(`(${open})(?:<!--pre:${name}-->[\\s\\S]*?<!--/pre:${name}-->|(?:\\s*<noscript>[\\s\\S]*?</noscript>\\s*)?)(</div>)`);
  if (!re.test(html)) throw new Error("chybí místo pro " + name);
  return html.replace(re, (m, a, z) => `${a}<!--pre:${name}-->${content}<!--/pre:${name}-->${z}`);
}

let stale = 0;
for (const f of pages) {
  const before = read(f), eol = before.includes("\r\n") ? "\r\n" : "\n";
  let html = before.replace(/\r\n/g, "\n");
  // Vlastní předvykreslený obsah nesmí ovlivnit rozhodování o kotvách → vykresluje se z HTML bez něj.
  const bare = html.replace(/<!--pre:(\w+)-->[\s\S]*?<!--\/pre:\1-->/g, "");
  const o = render(f, bare);
  html = fill(html, "header", '<div id="site-header">', o.header);
  html = fill(html, "footer", '<div id="site-footer">', o.footer);
  if (o.pricing) html = fill(html, "pricing", '<div id="srovnani-parametru" data-pricing-comparison>', o.pricing);
  html = html.replace(/\n/g, eol);
  if (html === before) continue;
  stale++;
  if (check) console.log(`${f}: předvykreslený obsah neodpovídá shell.js/data.js → spusťte node tools/prerender.js`);
  else fs.writeFileSync(path.join(ROOT, f), html);
}
console.log(`${pages.length} stránek · ${stale} ${check ? "neaktuálních" : "přepsáno"}`);
process.exit(check && stale ? 1 : 0);
