"""Builds data/pulse.json for the homepage "Supply Chain Pulse" strip (global view).

Runs on a schedule in GitHub Actions (.github/workflows/pulse.yml). Standard library only, no API keys.
- Chokepoint transits: IMF PortWatch (daily ship counts through Suez / Panama, satellite AIS based).
- Energy and commodities: FRED CSV downloads (Brent crude, IMF global commodity price index).
- Headlines: public RSS feeds from global trade and logistics outlets; only headline, source, date, link are kept.
If a source fails, the last good values in data/pulse.json are kept for it.
"""
import csv, io, json, os, re, sys, urllib.parse, urllib.request
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from xml.etree import ElementTree as ET

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "pulse.json")
UA = {"User-Agent": "Mozilla/5.0 (compatible; portfolio-pulse/1.0)"}
PORTWATCH = ("https://services9.arcgis.com/weJ1QsnbMYJlCHdG/arcgis/rest/services/"
             "Daily_Chokepoints_Data/FeatureServer/0/query")

INDICATORS = [
    {"id": "suez", "kind": "portwatch", "name": "Suez Canal", "label": "Suez Canal Transits", "unit": "ships / day", "dec": 0,
     "note": "Ships through Suez per day (7-day average), Asia-Europe trade route",
     "source": "https://portwatch.imf.org/pages/cb5856222a5b4105adc6ee7e880a1730"},
    {"id": "panama", "kind": "portwatch", "name": "Panama Canal", "label": "Panama Canal Transits", "unit": "ships / day", "dec": 0,
     "note": "Ships through Panama per day (7-day average), Asia-Americas trade route",
     "source": "https://portwatch.imf.org/pages/cb5856222a5b4105adc6ee7e880a1730"},
    {"id": "DCOILBRENTEU", "kind": "fred", "label": "Brent Crude", "unit": "$ / bbl", "dec": 2, "freq": "daily",
     "note": "Global oil benchmark, the main driver of bunker fuel and freight costs"},
    {"id": "PALLFNFINDEXM", "kind": "fred", "label": "Global Commodities", "unit": "IMF index", "dec": 1, "freq": "monthly",
     "note": "IMF index of all primary commodity prices (2016 = 100)"},
]
FEEDS = [
    ("The Loadstar", "https://theloadstar.com/feed/"),
    ("Splash247", "https://splash247.com/feed/"),
    ("Container News", "https://container-news.com/feed/"),
    ("Seatrade Maritime", "https://www.seatrade-maritime.com/rss.xml"),
    ("Supply Chain Dive", "https://www.supplychaindive.com/feeds/news/"),
    ("FreightWaves", "https://www.freightwaves.com/feed"),
    ("SupplyChainBrain", "https://www.supplychainbrain.com/rss"),
    ("gCaptain", "https://gcaptain.com/feed/"),
]


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
        return r.read()


def monthly(pts, n=24):
    """Average daily/weekly points into calendar months; keep the last n months for the sparkline."""
    acc = {}
    for d, v in pts:
        acc.setdefault(d[:7], []).append(v)
    return [sum(v) / len(v) for _, v in sorted(acc.items())][-n:]


def year_ago(pts, last_date):
    target = f"{int(last_date[:4]) - 1}{last_date[4:]}"
    return next((v for d, v in reversed(pts) if d <= target), None)


def pack(spec, pts, value, date_str, freq):
    dec = spec["dec"]
    ya = year_ago(pts, date_str) if freq != "7d" else None
    return {
        "id": spec["id"], "label": spec["label"], "unit": spec["unit"], "note": spec["note"], "freq": freq,
        "value": round(value, dec), "dec": dec, "date": date_str,
        "yoy_pct": round((value / ya - 1) * 100, 1) if ya else None,
        "spark": [round(v, dec + 1) for v in monthly(pts)],
        "source": spec.get("source") or f"https://fred.stlouisfed.org/series/{spec['id']}",
    }


def fred(spec):
    rows = list(csv.reader(io.StringIO(get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={spec['id']}").decode())))
    pts = [(d, float(v)) for d, v in rows[1:] if v not in ("", ".")]
    return pack(spec, pts, pts[-1][1], pts[-1][0], spec["freq"])


def portwatch(spec):
    since = (date.today() - timedelta(days=800)).isoformat()
    q = urllib.parse.urlencode({
        "where": f"portname='{spec['name']}' AND date >= DATE '{since}'",
        "outFields": "date,n_total", "orderByFields": "date ASC", "resultRecordCount": 2000, "f": "json"})
    feats = json.loads(get(f"{PORTWATCH}?{q}"))["features"]
    pts = [(f["attributes"]["date"], float(f["attributes"]["n_total"])) for f in feats if f["attributes"]["n_total"] is not None]
    avg7 = lambda end: [v for d, v in pts if end - timedelta(days=6) <= date.fromisoformat(d) <= end]
    last = date.fromisoformat(pts[-1][0])
    now7, then7 = avg7(last), avg7(last - timedelta(days=364))
    out = pack(spec, pts, sum(now7) / len(now7), pts[-1][0], "daily")
    out["yoy_pct"] = round((sum(now7) / len(now7)) / (sum(then7) / len(then7)) * 100 - 100, 1) if then7 else None
    return out


def clean(t):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", t or "")).strip()


def headlines(name, url):
    root = ET.fromstring(get(url))
    out = []
    for it in root.iter("item"):
        title, link, pub = clean(it.findtext("title")), (it.findtext("link") or "").strip(), it.findtext("pubDate")
        if not title or not link.startswith("http"):
            continue
        try:
            ts = parsedate_to_datetime(pub).astimezone(timezone.utc).isoformat()
        except Exception:
            ts = None
        out.append({"title": title, "link": link, "source": name, "date": ts})
        if len(out) >= 6:
            break
    return out


def main():
    try:
        old = json.load(open(OUT, encoding="utf-8"))
    except Exception:
        old = {"indicators": [], "news": []}
    old_ind = {i["id"]: i for i in old.get("indicators", [])}

    ind = []
    for spec in INDICATORS:
        try:
            ind.append(portwatch(spec) if spec["kind"] == "portwatch" else fred(spec))
        except Exception as e:
            print("indicator failed", spec["id"], e, file=sys.stderr)
            if spec["id"] in old_ind:
                ind.append(old_ind[spec["id"]])

    news, ok_sources = [], set()
    for name, url in FEEDS:
        try:
            got = headlines(name, url)
            news += got
            ok_sources.add(name)
        except Exception as e:
            print("feed failed", name, e, file=sys.stderr)
    current = {name for name, _ in FEEDS}
    news += [n for n in old.get("news", []) if n["source"] in current and n["source"] not in ok_sources]  # last good items of failed feeds only
    news.sort(key=lambda n: n["date"] or "", reverse=True)
    seen, uniq, per = set(), [], {}
    for n in news:  # newest first, at most 3 per source so no single outlet floods the ticker
        k = n["title"].lower()[:70]
        if k not in seen and per.get(n["source"], 0) < 3:
            seen.add(k)
            per[n["source"]] = per.get(n["source"], 0) + 1
            uniq.append(n)
    rounds = {}  # interleave sources: each source's 1st story, then 2nd, then 3rd
    for n in uniq:
        rounds.setdefault(sum(1 for m in uniq[:uniq.index(n)] if m["source"] == n["source"]), []).append(n)
    uniq = [n for r in sorted(rounds) for n in rounds[r]]

    data = {"updated": datetime.now(timezone.utc).isoformat(timespec="minutes"), "indicators": ind, "news": uniq[:21]}
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print(f"{len(ind)} indicators, {len(uniq[:21])} headlines")


if __name__ == "__main__":
    main()
