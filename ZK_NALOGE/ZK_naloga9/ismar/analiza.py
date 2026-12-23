import csv
import json
import sys
from pathlib import Path
from collections import Counter

data = json.loads(Path(sys.argv[1]).read_text())
functions = data["functions"]
types = data["types"]
levels = ["nizko", "zmerno", "visoko", "zelo visoko"]
limits = {"cc": (10, 20, 50), "wmc": (14, 31, 47), "cbo": (5, 14), "lcom4": (1, 2)}


def risk(row, key):
    return sum(row[key] > limit for limit in limits[key])


def table(name, rows, fields, metrics):
    with open(name, "w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(fields + metrics + ["tveganje_" + m for m in metrics] + ["najvišje"])
        for row in rows:
            scores = [risk(row, m) for m in metrics]
            writer.writerow([row.get(k, "") for k in fields + metrics] +
                            [levels[s] for s in scores] + [levels[max(scores)]])


assert functions and types
for t in types:
    methods = [f for f in functions if Path(f["file"]).parent == Path(t["file"]).parent and f.get("receiver") == t["type"].split(".")[-1]]
    assert len(methods) == t["nom"] and sum(f["cc"] for f in methods) == t["wmc"]
    assert t["cbo"] == len(t["coupled"] or [])
    assert t["lcom4"] == len(t["lcom4_components"])
Path("meritve.json").write_text(json.dumps(data, indent=2) + "\n")
table("funkcije.csv", sorted(functions, key=lambda f: -f["cc"]),
      ["file", "line", "receiver", "name"], ["cc"])
table("tipi.csv", types, ["type", "nom"], ["wmc", "cbo", "lcom4"])
print(len(functions), "deklaracij,", sum(t["nom"] for t in types), "metod")
print(Counter(levels[risk(f, "cc")] for f in functions))
