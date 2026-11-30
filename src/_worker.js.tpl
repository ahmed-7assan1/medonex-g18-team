const SB = 'https://egxvmkhynsaikucsucjs.supabase.co';
const ANON = '__ANON__';
const J = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...h } });
const sbHeaders = (env) => (String(env.SB_SERVICE).startsWith('sb_') ? { apikey: env.SB_SERVICE } : { apikey: env.SB_SERVICE, Authorization: 'Bearer ' + env.SB_SERVICE });

async function authUser(req) {
  const t = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!t) return null;
  const r = await fetch(SB + '/auth/v1/user', { headers: { apikey: ANON, Authorization: 'Bearer ' + t } });
  if (!r.ok) return null;
  const u = await r.json();
  if (!u || !u.email) return null;
  return { authId: u.id, email: String(u.email).toLowerCase() };
}
// read-only lookup of the site's User row (id, name, handle, role) by email
async function siteUser(env, email) {
  if (!env.SB_SERVICE) return null;
  const r = await fetch(SB + '/rest/v1/User?select=id,name,handle,role&email=ilike.' + encodeURIComponent(email) + '&limit=1', { headers: sbHeaders(env) });
  if (!r.ok) return null;
  const a = await r.json();
  return a[0] || null;
}
async function who(req, env) {
  /*DEV*/ if (env.DEV_MODE) { const r = req.headers.get('x-dev-role'); if (!r) return null; return r === 'admin' ? { userId: 'dev-admin', name: 'Dev Admin', admin: true } : { userId: 'u-am', name: 'Ahmed M. Hassan', admin: false }; } /*ENDDEV*/
  const a = await authUser(req);
  if (!a) return null;
  const u = await siteUser(env, a.email);
  if (!u) return { ...a, noprofile: true, userId: null, admin: false };
  return { ...a, userId: u.id, name: u.name, handle: u.handle, admin: u.role === 'SUPER_ADMIN' };
}
const okImg = (s) => typeof s === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s) && s.length < 160000;
const clean = (s, n = 200) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

let ready = false;
async function init(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS rl (ip TEXT, ts INTEGER)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, member_id INTEGER, old_name TEXT, new_name TEXT, photo TEXT, actor TEXT, ip TEXT)'),
    env.DB.prepare("INSERT OR IGNORE INTO settings(k,v) VALUES('open_edit','1')"),
  ]);
  for (const q of ['ALTER TABLE members ADD COLUMN avatar TEXT', 'ALTER TABLE members ADD COLUMN avatar_at INTEGER']) { try { await env.DB.prepare(q).run(); } catch (e) {} }
  ready = true;
}
async function openOn(env) { const r = await env.DB.prepare("SELECT v FROM settings WHERE k='open_edit'").first(); return !r || r.v === '1'; }
async function ipHash(req) {
  const ip = req.headers.get('cf-connecting-ip') || 'x';
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('g18|' + ip));
  return [...new Uint8Array(d)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const badName = (n) => n.length < 2 || /[<>]|https?:|www\.|@/i.test(n);

// ---------- open references (add + edit only; delete stays admin-only)
const REF_MAX = 150;
const refErr = (m) => ({ error: m });
function refInput(b) {
  const raw = (k) => String(b[k] == null ? '' : b[k]).trim();
  const lim = { title: 300, authors: 300, source: 200, year: 8, url: 500 };
  for (const k of Object.keys(lim)) if (raw(k).length > lim[k]) return refErr('"' + k + '" is too long (max ' + lim[k] + ' characters).');
  const v = {}; for (const k of Object.keys(lim)) v[k] = clean(b[k], lim[k]);
  if (v.title.length < 2) return refErr('Title is required (at least 2 characters).');
  if (Object.values(v).some((x) => /[<>]/.test(x))) return refErr('No HTML or angle brackets, please.');
  if (v.year && !/^[0-9]{4}$/.test(v.year)) return refErr('Year must be 4 digits, like 2026.');
  if (v.url) {
    let g; try { g = new URL(v.url); } catch (e) { return refErr('The link must start with http:// or https://'); }
    if ((g.protocol !== 'https:' && g.protocol !== 'http:') || /\s/.test(v.url) || g.username || g.password || !g.hostname.includes('.')) return refErr('The link must be a normal http:// or https:// address.');
  }
  return v;
}
// Gate for open reference writes: switch, audit table present, per-IP + global rate limit.
async function refsGate(env, req) {
  if (!(await openOn(env))) return { res: J({ error: 'Editing is closed right now. Ask the page admin.' }, 403) };
  try { await env.DB.prepare('SELECT 1 FROM refs_audit LIMIT 1').first(); } catch (e) { return { res: J({ error: 'References editing is not ready yet.' }, 503) }; }
  const ip = await ipHash(req), key = 'r' + ip, now = Date.now();
  await env.DB.prepare('DELETE FROM rl WHERE ts<?').bind(now - 600000).run();
  const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM rl WHERE ip=?').bind(key).first();
  if (c.n >= 10) return { res: J({ error: 'Too many reference changes. Try again in a few minutes.' }, 429) };
  const g = await env.DB.prepare("SELECT COUNT(*) AS n FROM rl WHERE ip LIKE 'r%' AND ts>?").bind(now - 600000).first();
  if (g.n >= 60) return { res: J({ error: 'Busy right now. Try again in a few minutes.' }, 429) };
  return { ip, key, now };
}

async function body(req) { try { return await req.json(); } catch { return {}; } }

const okUrl = (u) => typeof u === 'string' && /^https:\/\/[^\s"'<>]{4,500}$/.test(u);
// read-only: refresh cached site-account avatar URLs for linked rows that have no G18 photo
async function refreshAvatars(env, rows) {
  if (env.DEV_MODE) return;
  const now = Date.now();
  const stale = rows.filter((x) => x.user_id && !x.has_photo && (!x.avatar_at || x.avatar_at < now - 6 * 3600000)).slice(0, 30);
  if (!stale.length || !env.SB_SERVICE) return;
  try {
    const ids = stale.map((x) => String(x.user_id).replace(/[^A-Za-z0-9-]/g, '')).join(',');
    const r = await fetch(SB + '/rest/v1/User?select=id,image&id=in.(' + ids + ')', { headers: sbHeaders(env) });
    if (!r.ok) return;
    const got = {}; for (const u of await r.json()) got[u.id] = okUrl(u.image) ? u.image : null;
    await env.DB.batch(stale.map((x) => env.DB.prepare('UPDATE members SET avatar=?,avatar_at=? WHERE id=?').bind(got[x.user_id] || null, now, x.id)));
    for (const x of stale) { x.avatar = got[x.user_id] || null; x.avatar_at = now; }
  } catch (e) {}
}
const memberPhoto = (x) => (x.has_photo ? '/api/photo/' + x.id + '?v=' + x.updated_at : x.user_id && okUrl(x.avatar) ? x.avatar : null);
async function publicData(env) {
  const m = await env.DB.prepare('SELECT id,name,user_id,avatar,avatar_at,(photo IS NOT NULL) AS has_photo,updated_at FROM members ORDER BY pos,id').all();
  await refreshAvatars(env, m.results);
  const r = await env.DB.prepare('SELECT id,title,authors,source,year,url FROM refs ORDER BY pos,id').all();
  return {
    members: m.results.map((x) => ({ id: x.id, name: x.name, registered: !!x.user_id, photo: memberPhoto(x) })),
    refs: r.results,
  };
}

async function nextPos(env, table) {
  const r = await env.DB.prepare('SELECT COALESCE(MAX(pos),0)+1 AS p FROM ' + table).first();
  return r.p;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      const m = req.method; let mm0;
      if (p === '/api/public' && m === 'GET') return J(await publicData(env), 200, { 'cache-control': 'public, max-age=30' });
      await init(env);
      if (p === '/api/open/state' && m === 'GET') return J({ open: await openOn(env) });
      if (p === '/api/open/refs' && m === 'POST') {
        const gt = await refsGate(env, req); if (gt.res) return gt.res;
        const v = refInput(await body(req)); if (v.error) return J(v, 400);
        const cnt = await env.DB.prepare('SELECT COUNT(*) AS n FROM refs').first();
        if (cnt.n >= REF_MAX) return J({ error: 'The list is full. Ask the page admin.' }, 409);
        const me1 = await who(req, env);
        const r = await env.DB.prepare('INSERT INTO refs(title,authors,source,year,url,pos) VALUES(?,?,?,?,?,?)').bind(v.title, v.authors, v.source, v.year, v.url, await nextPos(env, 'refs')).run();
        const id = r.meta.last_row_id;
        await env.DB.batch([
          env.DB.prepare('INSERT INTO rl(ip,ts) VALUES(?,?)').bind(gt.key, gt.now),
          env.DB.prepare('INSERT INTO refs_audit(ts,action,ref_id,old_json,new_json,actor,ip) VALUES(?,?,?,?,?,?,?)').bind(gt.now, 'add', id, null, JSON.stringify(v), me1 && me1.userId ? 'user:' + me1.userId : 'anon', gt.ip),
        ]);
        return J({ ok: true, id });
      }
      const mr = p.match(/^\/api\/open\/refs\/(\d+)$/);
      if (mr && m === 'PUT') {
        const gt = await refsGate(env, req); if (gt.res) return gt.res;
        const id = +mr[1];
        const old = await env.DB.prepare('SELECT title,authors,source,year,url FROM refs WHERE id=?').bind(id).first();
        if (!old) return J({ error: 'not found' }, 404);
        const v = refInput(await body(req)); if (v.error) return J(v, 400);
        if (JSON.stringify(old) === JSON.stringify(v)) return J({ ok: true, unchanged: true });
        const me1 = await who(req, env);
        await env.DB.batch([
          env.DB.prepare('UPDATE refs SET title=?,authors=?,source=?,year=?,url=? WHERE id=?').bind(v.title, v.authors, v.source, v.year, v.url, id),
          env.DB.prepare('INSERT INTO rl(ip,ts) VALUES(?,?)').bind(gt.key, gt.now),
          env.DB.prepare('INSERT INTO refs_audit(ts,action,ref_id,old_json,new_json,actor,ip) VALUES(?,?,?,?,?,?,?)').bind(gt.now, 'edit', id, JSON.stringify(old), JSON.stringify(v), me1 && me1.userId ? 'user:' + me1.userId : 'anon', gt.ip),
        ]);
        return J({ ok: true });
      }
      if (p === '/api/open/users' && m === 'GET') {
        if (!(await openOn(env))) return J({ error: 'Editing is closed right now. Ask the page admin.' }, 403);
        const sip = 's' + (await ipHash(req)); const nw = Date.now();
        const sc = await env.DB.prepare('SELECT COUNT(*) AS n FROM rl WHERE ip=? AND ts>?').bind(sip, nw - 600000).first();
        if (sc.n >= 40) return J({ error: 'Too many searches. Try again in a few minutes.' }, 429);
        await env.DB.prepare('INSERT INTO rl(ip,ts) VALUES(?,?)').bind(sip, nw).run();
        const q = clean(url.searchParams.get('q'), 40).replace(/[*,()%]/g, ' ').trim();
        if (q.length < 3) return J({ users: [] });
        /*DEV*/ if (env.DEV_MODE) return J({ users: [{ id: 'u-es', name: 'Esraa Samir', handle: 'esraa.s' }, { id: 'u-ea', name: 'Esraa Ali', handle: 'esraa.a' }].filter((u) => u.name.toLowerCase().includes(q.toLowerCase())) }); /*ENDDEV*/
        const r = await fetch(SB + '/rest/v1/User?select=id,name,handle&isBanned=eq.false&or=(name.ilike.*' + encodeURIComponent(q) + '*,handle.ilike.*' + encodeURIComponent(q) + '*)&order=name.asc&limit=8', { headers: sbHeaders(env) });
        if (!r.ok) return J({ error: 'lookup failed' }, 502);
        return J({ users: await r.json() });
      }
      mm0 = p.match(/^\/api\/open\/members\/(\d+)$/);
      if (mm0 && m === 'PUT') {
        if (!(await openOn(env))) return J({ error: 'Editing is closed right now. Ask the page admin.' }, 403);
        const me0 = await who(req, env);
        const ip = await ipHash(req);
        const now = Date.now();
        await env.DB.prepare('DELETE FROM rl WHERE ts<?').bind(now - 600000).run();
        const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM rl WHERE ip=?').bind(ip).first();
        if (c.n >= 12) return J({ error: 'Too many changes. Try again in a few minutes.' }, 429);
        const g = await env.DB.prepare('SELECT COUNT(*) AS n FROM rl WHERE ts>?').bind(now - 600000).first();
        if (g.n >= 120) return J({ error: 'Busy right now. Try again in a few minutes.' }, 429);
        const id = +mm0[1];
        const row = await env.DB.prepare('SELECT id,name,user_id FROM members WHERE id=?').bind(id).first();
        if (!row) return J({ error: 'not found' }, 404);
        if (row.user_id && !(me0 && me0.userId === row.user_id)) return J({ error: 'This profile belongs to a registered member. Sign in with that account to edit it.' }, 403);
        const b = await body(req);
        let changed = false, oldName = row.name, newName = row.name, photoNote = null;
        if (b.name !== undefined) {
          const n = clean(b.name, 80);
          if (badName(n)) return J({ error: 'Please enter a plain name (2 to 80 characters, no links).' }, 400);
          if (n !== row.name) { await env.DB.prepare('UPDATE members SET name=?,updated_at=? WHERE id=?').bind(n, now, id).run(); newName = n; changed = true; }
        }
        if (b.user_id !== undefined && b.user_id && !row.user_id) {
          const uid = clean(b.user_id, 64);
          const dup = await env.DB.prepare('SELECT id FROM members WHERE user_id=?').bind(uid).first();
          if (dup) return J({ error: 'That account is already on the page.' }, 409);
          let u = null;
          /*DEV*/ if (env.DEV_MODE) u = { id: uid, handle: clean(b.handle, 40) || 'dev' }; else /*ENDDEV*/ {
            const r = await fetch(SB + '/rest/v1/User?select=id,handle&isBanned=eq.false&id=eq.' + encodeURIComponent(uid) + '&limit=1', { headers: sbHeaders(env) });
            if (r.ok) u = (await r.json())[0] || null;
          }
          if (!u) return J({ error: 'Account not found.' }, 404);
          await env.DB.prepare('UPDATE members SET user_id=?,handle=?,avatar=NULL,avatar_at=NULL,updated_at=? WHERE id=?').bind(u.id, u.handle || null, now, id).run();
          newName = newName + ' [linked @' + (u.handle || '?') + ']'; changed = true;
        }
        if (b.photo !== undefined) {
          if (b.photo !== null && !okImg(b.photo)) return J({ error: 'bad photo' }, 400);
          await env.DB.prepare('UPDATE members SET photo=?,photo_by=?,updated_at=? WHERE id=?').bind(b.photo, b.photo ? 'open' : null, now, id).run();
          photoNote = b.photo ? 'set' : 'removed'; changed = true;
        }
        if (changed) {
          await env.DB.batch([
            env.DB.prepare('INSERT INTO rl(ip,ts) VALUES(?,?)').bind(ip, now),
            env.DB.prepare('INSERT INTO audit(ts,member_id,old_name,new_name,photo,actor,ip) VALUES(?,?,?,?,?,?,?)').bind(now, id, oldName, newName, photoNote, me0 && me0.userId ? 'user:' + me0.userId : 'anon', ip),
          ]);
        }
        return J({ ok: true });
      }
      let mm = p.match(/^\/api\/photo\/(\d+)$/);
      if (mm && m === 'GET') {
        const row = await env.DB.prepare('SELECT photo FROM members WHERE id=?').bind(+mm[1]).first();
        if (!row || !row.photo) return new Response('no photo', { status: 404 });
        const g = row.photo.match(/^data:(image\/[a-z]+);base64,(.*)$/);
        const bin = Uint8Array.from(atob(g[2]), (c) => c.charCodeAt(0));
        return new Response(bin, { headers: { 'content-type': g[1], 'cache-control': 'public, max-age=86400' } });
      }
      // everything below needs a signed-in site user
      const me = await who(req, env);
      if (!me) return J({ error: 'auth' }, 401);
      if (me.noprofile) { if (p === '/api/session') return J({ role: 'noprofile', name: null, member: null }); return J({ error: 'no profile' }, 403); }
      const mine = await env.DB.prepare('SELECT id,name,user_id,photo IS NOT NULL AS has_photo FROM members WHERE user_id=?').bind(me.userId).first();

      if (p === '/api/session' && m === 'GET') {
        return J({ role: me.admin ? 'admin' : mine ? 'member' : 'none', name: me.name, member: mine ? { id: mine.id, name: mine.name, photo: mine.has_photo ? '/api/photo/' + mine.id + '?v=' + Date.now() : null } : null });
      }
      if (p === '/api/me' && m === 'PUT') {
        if (!mine) return J({ error: 'not a team member' }, 403);
        const b = await body(req);
        if (b.name !== undefined) {
          const n = clean(b.name, 80);
          if (n.length < 2) return J({ error: 'name too short' }, 400);
          await env.DB.prepare('UPDATE members SET name=?,updated_at=? WHERE id=?').bind(n, Date.now(), mine.id).run();
        }
        if (b.photo !== undefined) {
          if (b.photo !== null && !okImg(b.photo)) return J({ error: 'bad photo' }, 400);
          await env.DB.prepare('UPDATE members SET photo=?,photo_by=?,updated_at=? WHERE id=?').bind(b.photo, b.photo ? 'member' : null, Date.now(), mine.id).run();
        }
        return J({ ok: true });
      }
      // ---- admin only
      if (!me.admin) return J({ error: 'forbidden' }, 403);

      if (p === '/api/admin/users' && m === 'GET') {
        const q = clean(url.searchParams.get('q'), 40).replace(/[*,()%]/g, ' ').trim();
        if (q.length < 2) return J({ users: [] });
        /*DEV*/ if (env.DEV_MODE) { const all = [['u-es','Esraa Samir','esraa.s'],['u-ea','Esraa Ali','esraa.a'],['u-am','Ahmed M. Hassan','ahmed'],['u-ey','Esraa Youssef','esraay']]; return J({ users: all.filter((u) => u[1].toLowerCase().includes(q.toLowerCase())).map((u) => ({ id: u[0], name: u[1], handle: u[2] })) }); } /*ENDDEV*/
        const r = await fetch(SB + '/rest/v1/User?select=id,name,handle&isBanned=eq.false&or=(name.ilike.*' + encodeURIComponent(q) + '*,handle.ilike.*' + encodeURIComponent(q) + '*)&order=name.asc&limit=8', { headers: sbHeaders(env) });
        if (!r.ok) return J({ error: 'lookup failed' }, 502);
        return J({ users: await r.json() });
      }
      if (p === '/api/admin/open' && m === 'POST') {
        const b = await body(req);
        await env.DB.prepare("INSERT OR REPLACE INTO settings(k,v) VALUES('open_edit',?)").bind(b.open ? '1' : '0').run();
        return J({ ok: true, open: !!b.open });
      }
      if (p === '/api/admin/audit' && m === 'GET') {
        const a = await env.DB.prepare('SELECT ts,member_id,old_name,new_name,photo,actor FROM audit ORDER BY id DESC LIMIT 50').all();
        let refs_audit = [];
        try { refs_audit = (await env.DB.prepare('SELECT ts,action,ref_id,old_json,new_json,actor FROM refs_audit ORDER BY id DESC LIMIT 50').all()).results; } catch (e) {}
        return J({ audit: a.results, refs_audit });
      }
      if (p === '/api/admin/list' && m === 'GET') {
        const a = await env.DB.prepare('SELECT id,name,user_id,handle,photo_by,avatar,avatar_at,(photo IS NOT NULL) AS has_photo,updated_at FROM members ORDER BY pos,id').all();
        await refreshAvatars(env, a.results);
        const r = await env.DB.prepare('SELECT * FROM refs ORDER BY pos,id').all();
        return J({ members: a.results.map((x) => ({ id: x.id, name: x.name, user_id: x.user_id, handle: x.handle, photo_by: x.photo_by, has_photo: x.has_photo, updated_at: x.updated_at, photo: memberPhoto(x) })), refs: r.results });
      }
      if (p === '/api/admin/members' && m === 'POST') {
        const b = await body(req);
        const name = clean(b.name, 80);
        if (name.length < 2) return J({ error: 'name too short' }, 400);
        let uid = null, handle = null;
        if (b.user_id) {
          uid = clean(b.user_id, 64);
          handle = clean(b.handle, 40) || null;
          const dup = await env.DB.prepare('SELECT id FROM members WHERE user_id=?').bind(uid).first();
          if (dup) return J({ error: 'already on the page' }, 409);
        }
        const r = await env.DB.prepare('INSERT INTO members(name,user_id,handle,pos,updated_at) VALUES(?,?,?,?,?)').bind(name, uid, handle, await nextPos(env, 'members'), Date.now()).run();
        return J({ ok: true, id: r.meta.last_row_id });
      }
      if (p === '/api/admin/members/order' && m === 'POST') {
        const b = await body(req);
        const ids = (b.ids || []).map(Number).filter(Boolean);
        await env.DB.batch(ids.map((id, i) => env.DB.prepare('UPDATE members SET pos=? WHERE id=?').bind(i + 1, id)));
        return J({ ok: true });
      }
      mm = p.match(/^\/api\/admin\/members\/(\d+)$/);
      if (mm) {
        const id = +mm[1];
        const row = await env.DB.prepare('SELECT id,user_id FROM members WHERE id=?').bind(id).first();
        if (!row) return J({ error: 'not found' }, 404);
        if (m === 'DELETE') { await env.DB.prepare('DELETE FROM members WHERE id=?').bind(id).run(); return J({ ok: true }); }
        if (m === 'PUT') {
          const b = await body(req);
          if (b.name !== undefined) {
            const n = clean(b.name, 80);
            if (n.length < 2) return J({ error: 'name too short' }, 400);
            await env.DB.prepare('UPDATE members SET name=?,updated_at=? WHERE id=?').bind(n, Date.now(), id).run();
          }
          if (b.unlink) { await env.DB.prepare('UPDATE members SET user_id=NULL,handle=NULL,avatar=NULL,avatar_at=NULL,updated_at=? WHERE id=?').bind(Date.now(), id).run(); row.user_id = null; }
          if (b.user_id !== undefined && !row.user_id && b.user_id) {
            const dup = await env.DB.prepare('SELECT id FROM members WHERE user_id=?').bind(clean(b.user_id, 64)).first();
            if (dup) return J({ error: 'that user is already on the page' }, 409);
            await env.DB.prepare('UPDATE members SET user_id=?,handle=?,avatar=NULL,avatar_at=NULL,updated_at=? WHERE id=?').bind(clean(b.user_id, 64), clean(b.handle, 40) || null, Date.now(), id).run();
            row.user_id = clean(b.user_id, 64);
          }
          if (b.photo !== undefined) {
            if (!row.user_id) return J({ error: 'photos are for registered users only' }, 400);
            if (b.photo !== null && !okImg(b.photo)) return J({ error: 'bad photo' }, 400);
            await env.DB.prepare('UPDATE members SET photo=?,photo_by=?,updated_at=? WHERE id=?').bind(b.photo, b.photo ? 'admin' : null, Date.now(), id).run();
          }
          return J({ ok: true });
        }
      }
      if (p === '/api/admin/refs' && m === 'POST') {
        const b = await body(req);
        const t = clean(b.title, 300);
        if (t.length < 2) return J({ error: 'title required' }, 400);
        const r = await env.DB.prepare('INSERT INTO refs(title,authors,source,year,url,pos) VALUES(?,?,?,?,?,?)').bind(t, clean(b.authors, 300), clean(b.source, 200), clean(b.year, 8), clean(b.url, 500), await nextPos(env, 'refs')).run();
        return J({ ok: true, id: r.meta.last_row_id });
      }
      mm = p.match(/^\/api\/admin\/refs\/(\d+)$/);
      if (mm) {
        const id = +mm[1];
        if (m === 'DELETE') { await env.DB.prepare('DELETE FROM refs WHERE id=?').bind(id).run(); return J({ ok: true }); }
        if (m === 'PUT') {
          const b = await body(req);
          const t = clean(b.title, 300);
          if (t.length < 2) return J({ error: 'title required' }, 400);
          await env.DB.prepare('UPDATE refs SET title=?,authors=?,source=?,year=?,url=? WHERE id=?').bind(t, clean(b.authors, 300), clean(b.source, 200), clean(b.year, 8), clean(b.url, 500), id).run();
          return J({ ok: true });
        }
      }
      return J({ error: 'not found' }, 404);
    } catch (e) {
      return J({ error: 'server error', d: env.DEV_MODE ? String(e && e.message) : undefined }, 500);
    }
  },
};
