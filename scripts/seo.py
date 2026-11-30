"""Automated SEO for the portfolio (runs in GitHub Actions on every push; also runnable locally).

    python scripts/seo.py            # rebuild sitemap.xml, run checks, ping IndexNow for changed pages
    python scripts/seo.py --check    # checks only

Checks every page: title, description, canonical, Open Graph + Twitter tags, valid JSON-LD, Google Analytics tag,
at least one h1, image alt text, and that internal links resolve. Errors fail the run; warnings are annotations.
"""
import glob, html, json, os, re, subprocess, sys, urllib.request

BASE = 'https://punch-k.github.io/Portfolio/'
GA_ID = 'G-KE4GVETS40'
INDEXNOW_KEY = '8f3c1e9a6b2d4f7085c1a3e5b7d9f201'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = ('.github/', 'data/', 'assets/', 'scripts/', 'node_modules/')


def pages():
    out = []
    for f in glob.glob(os.path.join(ROOT, '**', '*.html'), recursive=True):
        rel = os.path.relpath(f, ROOT).replace('\\', '/')
        if rel.startswith(SKIP) or os.path.basename(rel).startswith(('_', 'google')): continue
        h = open(f, encoding='utf-8', errors='ignore').read()
        if re.search(r'<meta name="robots" content="[^"]*noindex', h): continue
        out.append((rel, h))
    return sorted(out)


def url_of(rel): return BASE + (rel[:-len('index.html')] if rel.endswith('index.html') else rel)


def lastmod(rel):
    try: return subprocess.run(['git', 'log', '-1', '--format=%cs', '--', rel], cwd=ROOT, capture_output=True, text=True).stdout.strip() or None
    except Exception: return None


def sitemap(ps):
    rows = []
    for rel, _ in ps:
        lm = lastmod(rel); pri = '1.0' if rel == 'index.html' else '0.8'
        rows.append('  <url><loc>%s</loc>%s<priority>%s</priority></url>' % (url_of(rel), '<lastmod>%s</lastmod>' % lm if lm else '', pri))
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + '\n'.join(rows) + '\n</urlset>\n'
    open(os.path.join(ROOT, 'sitemap.xml'), 'w', encoding='utf-8', newline='\n').write(xml)
    return len(rows)


def check(ps):
    errors, warns = [], []
    for rel, h in ps:
        head = h[:h.find('</head>')] if '</head>' in h else h
        t = re.search(r'<title>(.*?)</title>', head, re.S); d = re.search(r'<meta name="description" content="([^"]*)"', head)
        e = lambda m: errors.append((rel, m)); w = lambda m: warns.append((rel, m))
        if not t: e('missing <title>')
        elif not 15 <= len(html.unescape(t.group(1).strip())) <= 70: w('title is %d chars (aim 15-70)' % len(html.unescape(t.group(1).strip())))
        if not d: e('missing meta description')
        elif not 50 <= len(html.unescape(d.group(1))) <= 170: w('description is %d chars (aim 50-170)' % len(html.unescape(d.group(1))))
        if 'rel="canonical"' not in head: e('missing canonical link')
        for tag in ('og:title', 'og:description', 'og:image', 'og:url'):
            if 'property="%s"' % tag not in head: w('missing %s' % tag)
        if 'name="twitter:card"' not in head: w('missing twitter:card')
        for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', head, re.S):
            try: json.loads(block)
            except Exception as ex: e('invalid JSON-LD: %s' % ex)
        if 'application/ld+json' not in head: w('no structured data (JSON-LD)')
        if GA_ID not in head: e('Google Analytics tag missing')
        if not re.search(r'<h1[\s>]', h): w('no <h1>')
        noalt = len(re.findall(r'<img(?![^>]*\balt=)[^>]*>', h))
        if noalt: w('%d image(s) without alt text' % noalt)
        for href in re.findall(r'href="(?!https?:|mailto:|tel:|#|javascript:|\'|\{)([^"#?]+)', h):
            target = os.path.normpath(os.path.join(ROOT, os.path.dirname(rel), href))
            if href.endswith('/'): target = os.path.join(target, 'index.html')
            if not os.path.exists(target): e('broken internal link: %s' % href)
    return errors, warns


def indexnow(ps):
    try:
        changed = subprocess.run(['git', 'diff', '--name-only', 'HEAD~1', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.split()
    except Exception: changed = []
    urls = [url_of(rel) for rel, _ in ps if rel in changed]
    if not urls: print('IndexNow: no changed pages'); return
    body = json.dumps({'host': 'punch-k.github.io', 'key': INDEXNOW_KEY, 'keyLocation': BASE + INDEXNOW_KEY + '.txt', 'urlList': urls}).encode()
    req = urllib.request.Request('https://api.indexnow.org/indexnow', data=body, headers={'Content-Type': 'application/json; charset=utf-8'})
    try: print('IndexNow: %s for %d page(s)' % (urllib.request.urlopen(req, timeout=30).status, len(urls)))
    except Exception as ex: print('IndexNow ping failed (non-fatal):', ex)


if __name__ == '__main__':
    ps = pages()
    if '--check' not in sys.argv: print('sitemap.xml: %d pages' % sitemap(ps))
    errors, warns = check(ps)
    for rel, m in warns: print('::warning file=%s::%s' % (rel, m))
    for rel, m in errors: print('::error file=%s::%s' % (rel, m))
    print('SEO check: %d page(s), %d error(s), %d warning(s)' % (len(ps), len(errors), len(warns)))
    if '--check' not in sys.argv and os.environ.get('GITHUB_ACTIONS'): indexnow(ps)
    sys.exit(1 if errors else 0)
