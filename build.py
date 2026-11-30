"""Build the Pages bundle (dist/) from src/.
Usage: SUPABASE_ANON_KEY=<public anon key> python3 build.py [dev]
The anon key is the public Supabase browser key (not a secret) but is kept out of git.
'dev' keeps the DEV_MODE stubs (local testing only). Never deploy a dev build."""
import os, re, sys
dev = len(sys.argv) > 1 and sys.argv[1] == 'dev'
anon = os.environ.get('SUPABASE_ANON_KEY', '').strip()
if not anon:
    sys.exit('Set SUPABASE_ANON_KEY (public Supabase anon key).')
root = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(root, 'devdist' if dev else 'dist')
os.makedirs(out, exist_ok=True)
w = open(root + '/src/_worker.js.tpl').read().replace('__ANON__', anon)
if not dev:
    w = re.sub(r'/\*DEV\*/.*?/\*ENDDEV\*/', '', w, flags=re.S)
open(out + '/_worker.js', 'w').write(w)
for f in ('index.html', 'admin.js'):
    open(out + '/' + f, 'w').write(open(root + '/src/' + f).read().replace('__ANON__', anon))
print('built', out)
