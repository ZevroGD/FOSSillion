#!/usr/bin/env python3
"""Rare-answer quiz. Usage: python dive.py build | python dive.py play"""
import datetime, difflib, json, random, sys, time, unicodedata
import urllib.error, urllib.parse, urllib.request

# Wikimedia asks for a contact URL.
UA = "DiveQuiz/0.1 (https://github.com/ZevroGD/FOSSillion)"

def country(extra):
    return "?item wdt:P31 wd:Q3624078 . " + extra + " FILTER NOT EXISTS { ?item wdt:P576 ?end }"

QUESTIONS = [
    ("Name a chemical element", "?item wdt:P31 wd:Q11344 ; wdt:P1086 ?n . FILTER(?n <= 118)"),
    ("Name a country in Africa", country("?item wdt:P30 wd:Q15 .")),
    ("Name a country in Europe", country("?item wdt:P30 wd:Q46 .")),
    ("Name a country in Asia", country("?item wdt:P30 wd:Q48 .")),
    ("Name a country in South America", country("?item wdt:P30 wd:Q18 .")),
    ("Name a landlocked country", country("?item wdt:P31 wd:Q123480 .")),
    ("Name an island country", country("?item wdt:P31 wd:Q112099 .")),
    ("Name an EU member state", country("?item p:P463 ?m . ?m ps:P463 wd:Q458 . FILTER NOT EXISTS { ?m pq:P582 ?left }")),
    ("Name a US state", "?item wdt:P31 wd:Q35657 ."),
    ("Name a Canadian province or territory",
     "VALUES ?type { wd:Q11828004 wd:Q9357527 } ?item wdt:P31 ?type . FILTER NOT EXISTS { ?item wdt:P576 ?end }"),
]

def get_json(url, params=None):
    if params:
        url += "?" + urllib.parse.urlencode(params)
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 404 or attempt == 3:
                raise
        except urllib.error.URLError:
            if attempt == 3:
                raise
        time.sleep(5 * (attempt + 1))

def items(where):
    q = ("SELECT DISTINCT ?item ?article WHERE { " + where +
         " ?article schema:about ?item ; schema:isPartOf <https://en.wikipedia.org/> . }")
    data = get_json("https://query.wikidata.org/sparql", {"query": q, "format": "json"})
    return {b["item"]["value"].rsplit("/", 1)[1]:
            urllib.parse.unquote(b["article"]["value"].rsplit("/wiki/", 1)[1])
            for b in data["results"]["bindings"]}

def names(ids):
    out = {}
    for i in range(0, len(ids), 50):
        data = get_json("https://www.wikidata.org/w/api.php", {
            "action": "wbgetentities", "ids": "|".join(ids[i:i+50]),
            "props": "labels|aliases", "languages": "en", "format": "json"})
        for qid, e in data["entities"].items():
            label = e.get("labels", {}).get("en", {}).get("value")
            if label:
                out[qid] = [label] + [a["value"] for a in e.get("aliases", {}).get("en", [])]
    return out

def views(title):
    end = datetime.date.today().replace(day=1)
    start = end.replace(year=end.year - 1)
    url = ("https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/"
           f"en.wikipedia/all-access/user/{urllib.parse.quote(title, safe='')}/monthly/"
           f"{start:%Y%m%d}00/{end:%Y%m%d}00")
    time.sleep(0.1)
    return sum(m["views"] for m in get_json(url)["items"])

def build():
    pack, cache = [], {}
    for prompt, where in QUESTIONS:
        print("Building:", prompt)
        found = items(where)
        # score these under their everyday names
        for qid, common in (("Q756617", "Denmark"), ("Q29999", "Netherlands")):
            if qid in found:
                found[qid] = common
        found = {q: t for t, q in {t: q for q, t in found.items()}.items()}
        labels = names(list(found))
        for qid, common in (("Q756617", "Denmark"), ("Q29999", "Netherlands")):
            if qid in labels:
                labels[qid] = [common] + labels[qid]
        answers = []
        for qid, title in found.items():
            if qid not in labels:
                continue
            if title not in cache:
                try:
                    cache[title] = views(title)
                except urllib.error.HTTPError as e:
                    print("  skipped", title, e.code)
                    continue
            answers.append({"name": labels[qid][0], "aliases": labels[qid][1:],
                            "views": cache[title]})
        if not answers:
            print("  no answers, check this query")
            continue
        answers.sort(key=lambda a: a["views"], reverse=True)
        for rank, a in enumerate(answers):
            a["score"] = 1 + round(99 * rank / max(1, len(answers) - 1))
        pack.append({"prompt": prompt, "answers": answers})
    with open("pack.json", "w", encoding="utf-8") as f:
        json.dump(pack, f, ensure_ascii=False, indent=1)
    print("Saved pack.json")

def norm(s):
    s = unicodedata.normalize("NFKD", s.casefold())
    return "".join(c for c in s if c.isalnum())

def match(guess, answers):
    g = norm(guess)
    if not g:
        return None
    table = {}
    for a in answers:
        for n in a["aliases"]:
            table.setdefault(norm(n), a)
    for a in answers:  # real names win over aliases
        table[norm(a["name"])] = a
    if g in table:
        return table[g]
    close = difflib.get_close_matches(g, table, n=1, cutoff=0.85)
    return table[close[0]] if close and len(g) > 3 else None

def play():
    with open("pack.json", encoding="utf-8") as f:
        pack = json.load(f)
    total = 0
    for q in random.sample(pack, min(7, len(pack))):
        a = match(input(f"\n{q['prompt']}: "), q["answers"])
        if a:
            total += a["score"]
            print(f"{a['name']}: {a['score']} points")
        else:
            print("Not on the list: 0 points")
        print("Rarest answer:", q["answers"][-1]["name"])
    print("\nTotal:", total)

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    {"build": build, "play": play}.get(cmd, lambda: print(__doc__))()
