#!/usr/bin/env python3
"""Rebuild sitemap.xml from the site's HTML pages.

Run from the repo root before committing page changes:  python3 scripts/build_sitemap.py
_lastmod.json stores a hash and a date per URL. A page whose HTML changed since the last run
gets today's date (America/New_York); unchanged pages keep their stored date. Pages listed in
EXCLUDE (and anything robots.txt disallows) stay out of the sitemap.
"""
import datetime, glob, hashlib, json, os
try:
    from zoneinfo import ZoneInfo
    TODAY = datetime.datetime.now(ZoneInfo("America/New_York")).date().isoformat()
except Exception:
    TODAY = datetime.date.today().isoformat()

BASE = "https://summervillefencingpros.com"
EXCLUDE = {"thank-you.html", "404.html"}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

def url_for(path):
    if path == "index.html":
        return BASE + "/"
    if path.endswith("/index.html"):
        return f"{BASE}/{path[:-len('index.html')]}"
    return f"{BASE}/{path}"

def priority(path):
    if path == "index.html": return "1.0"
    if path.startswith(("services/", "areas/")): return "0.8"
    if path.startswith("blog/"): return "0.7"
    if path in ("privacy.html", "terms.html"): return "0.3"
    return "0.6"

pages = sorted(p for p in glob.glob("*.html") + glob.glob("*/*.html")
               if p not in EXCLUDE and not p.startswith(("node_modules/", "src/")))
pages.sort(key=lambda p: (p != "index.html", p.count("/"), p))
try:
    manifest = json.load(open("_lastmod.json", encoding="utf-8"))
except (OSError, ValueError):
    manifest = {}
out, new_manifest = [], {}
for p in pages:
    digest = hashlib.sha256(open(p, "rb").read()).hexdigest()
    old = manifest.get(p)
    date = old["date"] if old and old.get("sha256") == digest else TODAY
    new_manifest[p] = {"sha256": digest, "date": date}
    out.append(f"  <url><loc>{url_for(p)}</loc><lastmod>{date}</lastmod><priority>{priority(p)}</priority></url>")
xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(out) + "\n</urlset>\n"
open("sitemap.xml", "w", encoding="utf-8").write(xml)
json.dump(new_manifest, open("_lastmod.json", "w", encoding="utf-8"), indent=1, sort_keys=True)
print(f"sitemap.xml: {len(pages)} URLs")
