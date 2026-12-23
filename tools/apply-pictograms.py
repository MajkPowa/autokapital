#!/usr/bin/env python3
"""Doplní do HTML stránek tvary ikon z jediného zdroje.

  <svg class="pic" data-pic="pin" …></svg>       pojmová ikona 24 × 24 → objekt P v assets/js/shell.js
  <svg class="veh" data-veh="traktor" …></svg>   silueta 72 × 44 → AK.vehicles v assets/js/vehicle-icons.js

Do HTML stačí napsat prázdné <svg> se jménem; skript doplní tvar a je idempotentní.
Použití:  python tools/apply-pictograms.py [--check]
"""
import re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
shell = (ROOT / "assets/js/shell.js").read_text(encoding="utf8")
P = dict(re.findall(r"^\s+(\w+): '(.*)',\s*$", shell[shell.index("const P = {"):shell.index("};", shell.index("const P = {"))], re.M))
V = dict(re.findall(r"^\s+(\w+): '(.*)',?\s*$", (ROOT / "assets/js/vehicle-icons.js").read_text(encoding="utf8"), re.M))
assert len(P) > 30 and len(V) > 15, "sady ikon nenalezeny"
SETS = {"pic": (P, "0 0 24 24"), "veh": (V, "0 0 72 44")}
PAT = re.compile(r'<svg class="(pic|veh)" data-(?:pic|veh)="(\w+)"[^>]*>.*?</svg>', re.S)


def fill(m):
    kind, name = m.groups()
    shapes, box = SETS[kind]
    if name not in shapes:
        raise SystemExit(f"neznámá ikona {kind}: {name}")
    return f'<svg class="{kind}" data-{kind}="{name}" viewBox="{box}" aria-hidden="true">{shapes[name]}</svg>'


check, stale = "--check" in sys.argv, 0
for f in sorted(ROOT.glob("*.html")):
    raw = f.read_bytes().decode("utf8")
    new = PAT.sub(fill, raw)
    if new == raw:
        continue
    stale += 1
    print(("neaktuální: " if check else "doplněno: ") + f.name)
    if not check:
        f.write_bytes(new.encode("utf8"))
sys.exit(1 if check and stale else 0)
