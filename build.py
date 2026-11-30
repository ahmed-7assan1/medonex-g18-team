"""Build the Pages bundle (dist/) from src/.
Usage: SUPABASE_ANON_KEY=<public anon key> python3 build.py [dev]
The anon key is the public Supabase browser key (not a secret) but is kept out of git.
'pages' builds the read-only GitHub Pages copy into pages/ (no key needed).
'dev' keeps the DEV_MODE stubs (local testing only). Never deploy a dev build."""
import os, re, sys
mode = sys.argv[1] if len(sys.argv) > 1 else ''
dev = mode == 'dev'
pages = mode == 'pages'
anon = os.environ.get('SUPABASE_ANON_KEY', '').strip()
if not anon and not pages:
    sys.exit('Set SUPABASE_ANON_KEY (public Supabase anon key).')
root = os.path.dirname(os.path.abspath(__file__))
if pages:
    # Read-only GitHub Pages copy. Browsers block cross-origin reads of the live API (no CORS headers),
    # so this build serves a snapshot of the public data (public.json) and has no Manage/Sign in.
    import json, urllib.request
    LIVE = 'https://g18-team.medonex.me'
    req = urllib.request.Request(LIVE + '/api/public', headers={'user-agent': 'g18-pages-build'})
    d = json.load(urllib.request.urlopen(req))
    for m in d['members']:
        if m.get('photo') and m['photo'].startswith('/'):
            m['photo'] = LIVE + m['photo']
    out = os.path.join(root, 'pages'); os.makedirs(out, exist_ok=True)
    json.dump(d, open(out + '/public.json', 'w'), ensure_ascii=False, indent=1)
    h = open(root + '/src/index.html').read()
    assert "fetch('/api/public')" in h and '<script src="/admin.js" defer></script>' in h
    h = h.replace("fetch('/api/public')", "fetch('./public.json')").replace('<script src="/admin.js" defer></script>', '')
    note = ('<div style="position:fixed;left:0;right:0;bottom:0;z-index:50;padding:10px 14px;text-align:center;font:500 13px/1.3 system-ui,sans-serif;'
            'background:rgba(20,20,20,.92);color:#fff">Read-only copy. To edit names, photos or references open '
            '<a href="' + LIVE + '" style="color:#fff;text-decoration:underline">g18-team.medonex.me</a></div>')
    h = h.replace('</body>', note + '\n</body>')
    open(out + '/index.html', 'w').write(h)
    open(out + '/.nojekyll', 'w').write('')
    print('built', out, len(d['members']), 'members', len(d['refs']), 'refs')
    sys.exit(0)
out = os.path.join(root, 'devdist' if dev else 'dist')
os.makedirs(out, exist_ok=True)
w = open(root + '/src/_worker.js.tpl').read().replace('__ANON__', anon)
if not dev:
    w = re.sub(r'/\*DEV\*/.*?/\*ENDDEV\*/', '', w, flags=re.S)
open(out + '/_worker.js', 'w').write(w)
for f in ('index.html', 'admin.js'):
    open(out + '/' + f, 'w').write(open(root + '/src/' + f).read().replace('__ANON__', anon))
print('built', out)
