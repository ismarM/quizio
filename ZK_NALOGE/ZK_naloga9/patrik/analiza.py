"""Naloga 9 – navzkrižna preverba in razvrstitev po ravneh tveganja.

Uporaba: python3 analiza.py <mapa z dokazili>
Bere sonar-projekt.json, sonar-datoteke.json in ckgo.json.
"""
import collections
import json
import statistics
import sys
from pathlib import Path

d = Path(sys.argv[1] if len(sys.argv) > 1 else "dokazila")
sonar_files = json.loads((d / "sonar-datoteke.json").read_text())["components"]
sonar_proj = {m["metric"]: m["value"] for m in json.loads((d / "sonar-projekt.json").read_text())["component"]["measures"]}
ck = json.loads((d / "ckgo.json").read_text())

# --- mejne vrednosti (glej POROCILO.md, razdelek 3) ---
def risk_cc(v):     # SEI / McCabe, metoda
    return "nizko" if v <= 10 else "zmerno" if v <= 20 else "visoko" if v <= 50 else "zelo visoko"

def risk_wmc(v):    # Lanza & Marinescu 2006, Java (nizko 5, povpr. 14, visoko 31, zelo visoko 47)
    return "nizko" if v <= 14 else "zmerno" if v <= 31 else "visoko" if v <= 47 else "zelo visoko"

def risk_cbo(v):    # Rosenberg (NASA SATC) <= 5; Sahraoui idr. > 14
    return "nizko" if v <= 5 else "zmerno" if v <= 14 else "visoko"

def risk_lcom4(v):  # Hitz & Montazeri: 1 = kohezivno, > 1 = kandidat za delitev
    return "nizko" if v == 1 else "zmerno" if v == 2 else "visoko"

print("== Projekt (SonarQube) ==")
for k in ("ncloc", "lines", "files", "functions", "classes", "complexity"):
    print(f"  {k:12} {sonar_proj.get(k)}")

print("\n== Navzkrižna preverba CC: SonarQube vs. ckgo (po datotekah) ==")
mine = collections.Counter()
for f in ck["functions"]:
    mine[f["file"]] += f["cc"]
mismatch = 0
for x in sonar_files:
    m = {k["metric"]: float(k["value"]) for k in x["measures"]}
    p = x["path"].removeprefix("backend/")
    if int(m.get("complexity", 0)) != mine[p]:
        mismatch += 1
        print(f"  RAZLIKA {p}: sonar={m.get('complexity')} ckgo={mine[p]}")
print(f"  datotek: {len(sonar_files)}, razlik: {mismatch}, "
      f"vsota CC sonar={sonar_proj['complexity']} ckgo={sum(mine.values())}")

print("\n== Funkcije in metode po CC ==")
fs = ck["functions"]
cnt = collections.Counter(risk_cc(f["cc"]) for f in fs)
for r in ("nizko", "zmerno", "visoko", "zelo visoko"):
    print(f"  {r:12} {cnt[r]:3}  ({100 * cnt[r] / len(fs):.1f} %)")
ccs = [f["cc"] for f in fs]
print(f"  n={len(fs)} povprečje={statistics.mean(ccs):.2f} mediana={statistics.median(ccs)} max={max(ccs)}")
for f in fs:
    if f["cc"] > 10:
        name = (f.get("receiver", "") + "." if f.get("receiver") else "") + f["name"]
        print(f"  {risk_cc(f['cc']):7} CC={f['cc']:3}  {name:38} {f['file']}:{f['line']}")

print("\n== Razredi (tipi z metodami) ==")
print(f"  {'tip':24} {'NOM':>3} {'WMC':>4} {'tv.':13} {'CBO':>4} {'tv.':8} {'CBO_all':>7} {'LCOM4':>5} tv.")
for t in ck["types"]:
    print(f"  {t['type']:24} {t['nom']:3} {t['wmc']:4} {risk_wmc(t['wmc']):13} {t['cbo']:4} "
          f"{risk_cbo(t['cbo']):8} {t['cbo_all']:7} {t['lcom4']:5} {risk_lcom4(t['lcom4'])}")
