# medonex-g18-team

Source for https://g18-team.medonex.me (the G18 team page: "Meet the team" and the references).

This repo was rebuilt on Nov 30 2026. The client files (`src/index.html`, `src/admin.js`) are the exact
files served by the live site (a build with the public anon key gives byte-identical output). The Worker
(`src/_worker.js.tpl`) was reconstructed from the build history of the Nov 27 session, because Cloudflare
Pages does not let you download a deployed worker. See `docs/PARITY.md` for what was compared.

## Layout
- `src/_worker.js.tpl` Pages Functions worker (advanced mode `_worker.js`). Placeholder `__ANON__` for the public Supabase anon key. `/*DEV*/ ... /*ENDDEV*/` blocks are stripped in production builds.
- `src/index.html`, `src/admin.js` client.
- `build.py` builds `dist/` (needs `SUPABASE_ANON_KEY`).
- `wrangler.toml` bindings: D1 `DB` (id only). Secret `SB_SERVICE` lives only in Cloudflare.
- `migrations/` SQL. 0001 to 0003 are already applied on live. Later numbers are NOT applied until the owner says so.

## Bound to (same as the live site)
- Cloudflare Pages project `g18-team`, account `8d80483f64721ace30eb728de1010ea5`
- D1 database id `0a407abf-d2aa-44a5-b1f8-a5bb40157ec3` as binding `DB`
- Secret `SB_SERVICE` (Supabase read-only key for the site's User table), set in the dashboard
- Custom domain `g18-team.medonex.me`

## Deploy
Not automated. Cloudflare dashboard direct upload of `dist/` (zip of `_worker.js`, `index.html`, `admin.js`),
or `npx wrangler pages deploy dist --project-name g18-team` with a token. Keep the previous deployment for rollback.

## GitHub Pages (read-only copy)
`python3 build.py pages` writes `pages/` (index.html + public.json snapshot of the live public data, no Manage/Sign in).
It is published from the `gh-pages` branch (branch-based Pages, no Actions). Why read-only: the live API sends no CORS headers,
so a page on github.io cannot read it or write to it. Refresh the snapshot by rebuilding and pushing `gh-pages`.
