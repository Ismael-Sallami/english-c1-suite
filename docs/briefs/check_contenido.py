"""Comprueba que un examen cumple el encargo de contenido (docs/briefs/contenido-examen.md).

Uso: python3 docs/briefs/check_contenido.py N
"""
import json
import sys
from collections import Counter
from pathlib import Path

N = sys.argv[1]
p = Path(__file__).resolve().parents[2] / f"site/ise-digital/data/exams/exam-{N}.json"
e = json.loads(p.read_text())
errs = []
wc = lambda s: len(str(s).split())

sp = e["speaking"]
t1 = sp["t1"]
if len(t1.get("questions", [])) != 3: errs.append("t1: hacen falta 3 questions")
if len(t1.get("leads", [])) != 3: errs.append("t1: hacen falta 3 leads")
for i, q in enumerate(t1.get("questions", [])[:2]):
    if not 8 <= wc(q) <= 22: errs.append(f"t1 Q{i+1}: {wc(q)} palabras (10-20)")
t3 = sp["t3"]
if wc(t3.get("situation", "")) > 38: errs.append(f"t3 situation: {wc(t3['situation'])} palabras (<=35)")
if len(t3.get("bullets", [])) != 2: errs.append("t3: hacen falta 2 bullets")
if wc(t3.get("partnerLine", "")) > 22: errs.append(f"t3 partnerLine: {wc(t3['partnerLine'])} palabras (<=20)")
if wc(t3.get("newInfo", "")) > 38: errs.append(f"t3 newInfo: {wc(t3['newInfo'])} palabras (<=35)")
t4 = sp["t4"]
if not t4.get("lead"): errs.append("t4: falta lead")
if len(t4.get("bullets", [])) != 2: errs.append("t4: hacen falta 2 bullets")

lv = e["levelling"]
c = Counter(x.get("cefr") for x in lv)
if len(lv) != 15 or c != Counter({"B1": 2, "B2": 3, "C1": 5, "C2": 5}):
    errs.append(f"levelling: {len(lv)} ítems, reparto {dict(c)} (debe ser 2 B1, 3 B2, 5 C1, 5 C2)")
banned = {"ephemeral", "ubiquitous", "mitigate", "candid", "reluctant", "obdurate"}
for x in lv:
    if str(x.get("prompt", "")).lower().strip() in banned: errs.append(f"levelling: palabra prohibida {x['prompt']}")
    if "I'd rather you" in str(x.get("prompt", "")): errs.append("levelling: stem prohibido I'd rather you")

def longest_stats(sections, name):
    tot = longest = 0
    for s in sections:
        for q in s.get("questions", []):
            opts = q["options"]
            L = [wc(o) for o in opts]
            tot += 1
            if L[q["answer"]] == max(L) and L.count(max(L)) == 1: longest += 1
            if max(L) - min(L) > 4: errs.append(f"{name} '{q['q'][:40]}': longitudes {L} (dif > 4)")
    pct = 100 * longest / max(tot, 1)
    print(f"{name}: correcta = más larga en {longest}/{tot} ({pct:.0f} %)")
    if pct > 30: errs.append(f"{name}: correcta más larga en {pct:.0f} % (máx 30 %)")

longest_stats(e["reading"], "reading")
longest_stats(e["listening"], "listening")

w1 = e["writing"]["t1"]
inp = sum(wc(m.get("text", "")) for m in w1.get("thread", [])) + wc(w1.get("email", {}).get("text", "") if isinstance(w1.get("email"), dict) else w1.get("email", ""))
print(f"writing t1 input: {inp} palabras")
if inp > 60: errs.append(f"writing t1 input: {inp} palabras (~45)")
ins = e["writing"]["t2"]["instructions"]
if "formal" not in ins.lower(): errs.append("writing t2: falta 'formal'")
if " below" in ins: errs.append("writing t2: todavía dice 'below'")

if errs:
    print("FALLOS:"); [print(" -", x) for x in errs]; sys.exit(1)
print("CONTENIDO OK")
