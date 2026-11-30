(function () {
  'use strict';
  var SB = 'https://egxvmkhynsaikucsucjs.supabase.co';
  var ANON = '__ANON__';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var initials = function (n) { var p = String(n).trim().split(/\s+/); return ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase(); };
  var ICON_PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var auth = null, role = 'none', me = null, data = { members: [], refs: [] };
  try { auth = JSON.parse(localStorage.getItem('g18-auth') || 'null'); } catch (e) {}
  var devRole = null; try { devRole = localStorage.getItem('g18-dev-role'); } catch (e) {}
  var saveAuth = function () { try { auth ? localStorage.setItem('g18-auth', JSON.stringify(auth)) : localStorage.removeItem('g18-auth'); } catch (e) {} };

  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (t) { document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false }); });
  function toast(msg) {
    if (msg === 'cancelled') return;
    var t = document.createElement('div'); t.className = 'g-toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, 2200);
  }

  async function refresh() {
    if (!auth || !auth.refresh) return false;
    var r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify({ refresh_token: auth.refresh }) });
    if (!r.ok) { auth = null; saveAuth(); return false; }
    var j = await r.json(); auth = { access: j.access_token, refresh: j.refresh_token }; saveAuth(); return true;
  }
  async function api(path, opt, retry) {
    opt = opt || {}; var h = { 'content-type': 'application/json' };
    if (devRole) h['x-dev-role'] = devRole; else if (auth) h.Authorization = 'Bearer ' + auth.access;
    var r = await fetch(path, { method: opt.method || 'GET', headers: h, body: opt.body ? JSON.stringify(opt.body) : undefined });
    if (r.status === 401 && !retry && !devRole && (await refresh())) return api(path, opt, true);
    var j = {}; try { j = await r.json(); } catch (e) {}
    if (!r.ok) { var er = new Error(j.error || 'error'); er.status = r.status; throw er; }
    return j;
  }
  async function signIn(email, pw) {
    var r = await fetch(SB + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: ANON, 'content-type': 'application/json' }, body: JSON.stringify({ email: email, password: pw }) });
    var j = await r.json();
    if (!r.ok) throw new Error(j.error_description || j.msg || 'Sign-in failed');
    auth = { access: j.access_token, refresh: j.refresh_token }; saveAuth();
  }
  function signOut() { auth = null; saveAuth(); try { localStorage.removeItem('g18-dev-role'); } catch (e) {} devRole = null; role = 'none'; me = null; closeAll(); setBtn(); }

  // ---------- photo crop (drag + zoom, circle guide, 320px JPEG out)
  function resizeImage(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('Could not read that image')); };
      img.onload = function () {
        var W = img.naturalWidth, H = img.naturalHeight, done = false;
        var el = openSheet('<div class="g-head"><h2>Crop photo</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' +
          '<div class="g-crop" id="gCrop"><img id="gCropImg" alt="" draggable="false"><div class="g-cropmask"></div></div>' +
          '<div class="g-zoom"><span>-</span><input type="range" id="gZoom" min="1" max="4" step="0.01" value="1"><span>+</span></div>' +
          '<p class="g-meta" style="text-align:center">Drag to move, pinch or use the slider to zoom. The circle is what shows on the page.</p>' +
          '</div><div class="g-foot"><button class="g-b" id="gCropNo">Cancel</button><button class="g-b g-p" id="gCropOk">Use photo</button></div>', 'g-small');
        var box = $('#gCrop', el), im = $('#gCropImg', el), zr = $('#gZoom', el);
        var V = box.clientWidth || 280, base = V / Math.min(W, H), z = 1, x = 0, y = 0;
        im.src = u; im.style.width = W + 'px'; im.style.height = H + 'px';
        function clamp() { var s = base * z; x = Math.min(0, Math.max(V - W * s, x)); y = Math.min(0, Math.max(V - H * s, y)); }
        function draw() { clamp(); im.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + base * z + ')'; }
        function setZ(nz, cx, cy) { nz = Math.min(4, Math.max(1, nz)); var s0 = base * z, s1 = base * nz; cx = cx == null ? V / 2 : cx; cy = cy == null ? V / 2 : cy; x = cx - (cx - x) * s1 / s0; y = cy - (cy - y) * s1 / s0; z = nz; zr.value = z; draw(); }
        x = (V - W * base) / 2; y = (V - H * base) / 2; draw();
        var ptrs = {}, last = null;
        box.addEventListener('pointerdown', function (e) { box.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.clientX, y: e.clientY }; last = null; });
        box.addEventListener('pointermove', function (e) {
          var p = ptrs[e.pointerId]; if (!p) return; var ids = Object.keys(ptrs);
          if (ids.length >= 2) {
            var o = ptrs[ids.filter(function (i) { return +i !== e.pointerId; })[0]];
            var d0 = Math.hypot(p.x - o.x, p.y - o.y); p.x = e.clientX; p.y = e.clientY; var d1 = Math.hypot(p.x - o.x, p.y - o.y);
            if (d0 > 0) setZ(z * d1 / d0);
          } else { x += e.clientX - p.x; y += e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; draw(); }
        });
        var up = function (e) { delete ptrs[e.pointerId]; };
        box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
        box.addEventListener('wheel', function (e) { e.preventDefault(); var r = box.getBoundingClientRect(); setZ(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
        zr.addEventListener('input', function () { setZ(+zr.value); });
        function finish(ok) {
          if (done) return; done = true;
          if (ok) {
            var S = 320, c = document.createElement('canvas'); c.width = c.height = S; var cx = c.getContext('2d'), s = base * z;
            cx.fillStyle = '#fff'; cx.fillRect(0, 0, S, S); cx.drawImage(img, -x / s, -y / s, V / s, V / s, 0, 0, S, S);
            URL.revokeObjectURL(u); closeTop(); res(c.toDataURL('image/jpeg', 0.85));
          } else { URL.revokeObjectURL(u); closeTop(); rej(new Error('cancelled')); }
        }
        $('#gCropOk', el).addEventListener('click', function () { finish(true); });
        $('#gCropNo', el).addEventListener('click', function () { finish(false); });
        $('.g-x', el).addEventListener('click', function () { if (!done) { done = true; URL.revokeObjectURL(u); rej(new Error('cancelled')); } });
      };
      img.src = u;
    });
  }

  // ---------- sheet plumbing
  var stack = [];
  function scrim() { var s = $('.g-scrim'); if (!s) { s = document.createElement('div'); s.className = 'g-scrim'; s.addEventListener('click', function () { closeTop(); }); document.body.appendChild(s); } return s; }
  function openSheet(html, cls) {
    scrim(); var el = document.createElement('div'); el.className = 'g-sheet ' + (cls || ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.innerHTML = html;
    document.body.appendChild(el); stack.push(el); document.documentElement.classList.add('g-lock'); layout();
    requestAnimationFrame(function () { el.classList.add('in'); });
    var x = $('.g-x', el); if (x) x.addEventListener('click', function () { closeTop(); });
    return el;
  }
  function layout() { stack.forEach(function (el, i) { el.style.setProperty('--shift', (stack.length - 1 - i) * 440 + 'px'); el.classList.toggle('under', i < stack.length - 1); }); }
  function closeTop() { var el = stack.pop(); if (!el) return; el.classList.remove('in'); setTimeout(function () { el.remove(); }, 250); if (!stack.length) { var s = $('.g-scrim'); if (s) s.remove(); document.documentElement.classList.remove('g-lock'); } layout(); }
  function closeAll() { while (stack.length) closeTop(); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeTop(); });

  function avatar(name, photo, cls) { return photo ? '<img class="g-av ' + (cls || '') + '" referrerpolicy="no-referrer" src="' + esc(photo) + '" alt="">' : '<span class="g-av ' + (cls || '') + '">' + esc(initials(name)) + '</span>'; }

  // ---------- sign in
  function openSignIn() {
    var el = openSheet('<div class="g-head"><h2>Sign in</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div>' +
      '<div class="g-body"><p class="g-meta" style="margin:4px 0 14px">Use your Medonex account. Team members can edit their own name and photo. The page admin gets the manager.</p>' +
      '<label class="g-lbl">Email</label><input class="g-in" id="gEmail" type="email" autocomplete="username" inputmode="email">' +
      '<label class="g-lbl">Password</label><input class="g-in" id="gPw" type="password" autocomplete="current-password">' +
      '<p class="g-err" id="gErr"></p></div><div class="g-foot"><button class="g-b" id="gGoogle">Continue with Google</button><button class="g-b g-p" id="gGo">Sign in</button></div>', 'g-small');
    var go = $('#gGo', el);
    $('#gGoogle', el).addEventListener('click', function () { location.href = SB + '/auth/v1/authorize?provider=google&redirect_to=' + encodeURIComponent(location.origin + '/'); });
    async function run() {
      go.disabled = true; $('#gErr', el).textContent = '';
      try { await signIn($('#gEmail', el).value.trim(), $('#gPw', el).value); closeTop(); await boot(true); }
      catch (e) { $('#gErr', el).textContent = e.message; go.disabled = false; }
    }
    go.addEventListener('click', run); $('#gPw', el).addEventListener('keydown', function (e) { if (e.key === 'Enter') run(); });
    setTimeout(function () { $('#gEmail', el).focus(); }, 300);
  }

  // ---------- admin sheet
  var tab = 'members', adminEl = null, list = { members: [], refs: [] };
  async function loadList() { list = await api('/api/admin/list'); }
  function renderAdmin() {
    if (!adminEl) return;
    var isM = tab === 'members', body = '';
    if (isM) {
      body = '<div id="gAdd" class="g-hide"></div>' + list.members.map(function (m) {
        return '<div class="g-row" draggable="true" data-id="' + m.id + '">' + avatar(m.name, m.photo) + '<div class="g-grow"><div class="g-nm">' + esc(m.name) + '</div><div class="g-meta">' + (m.user_id ? 'Site user' + (m.handle ? ' · @' + esc(m.handle) : '') + (m.photo ? '' : ' · no photo') : 'Plain name') + '</div></div><button class="g-pen" data-edit="' + m.id + '" aria-label="Edit ' + esc(m.name) + '">' + ICON_PEN + '</button></div>';
      }).join('');
    } else {
      body = list.refs.map(function (r, i) {
        return '<div class="g-row"><span class="g-av">' + String(i + 1).padStart(2, '0') + '</span><div class="g-grow"><div class="g-nm">' + esc(r.title) + '</div><div class="g-meta">' + esc([r.authors, r.source, r.year].filter(Boolean).join(' · ')) + '</div></div><button class="g-pen" data-redit="' + r.id + '" aria-label="Edit reference">' + ICON_PEN + '</button></div>';
      }).join('');
    }
    $('#gTabM', adminEl).textContent = 'Members · ' + list.members.length; $('#gTabR', adminEl).textContent = 'References · ' + list.refs.length;
    $('#gTabM', adminEl).classList.toggle('on', isM); $('#gTabR', adminEl).classList.toggle('on', !isM);
    $('.g-body', adminEl).innerHTML = body;
    $('#gAddBtn', adminEl).textContent = isM ? '+ Add member' : '+ Add reference';
    $('#gHint', adminEl).textContent = isM ? 'Drag rows to reorder' : 'Shown in this order on the page';
    bindRows();
  }
  function bindRows() {
    var body = $('.g-body', adminEl);
    body.querySelectorAll('[data-edit]').forEach(function (b) { b.addEventListener('click', function () { openMemberEdit(+b.dataset.edit); }); });
    body.querySelectorAll('[data-redit]').forEach(function (b) { b.addEventListener('click', function () { openRefEdit(+b.dataset.redit); }); });
    var drag = null;
    body.querySelectorAll('.g-row[draggable]').forEach(function (row) {
      row.addEventListener('dragstart', function (e) { drag = row; row.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; });
      row.addEventListener('dragend', function () { row.classList.remove('drag'); });
      row.addEventListener('dragover', function (e) { e.preventDefault(); if (!drag || drag === row) return; var r = row.getBoundingClientRect(); body.insertBefore(drag, e.clientY < r.top + r.height / 2 ? row : row.nextSibling); });
      row.addEventListener('drop', async function (e) {
        e.preventDefault(); var ids = [].map.call(body.querySelectorAll('.g-row[data-id]'), function (x) { return +x.dataset.id; });
        try { await api('/api/admin/members/order', { method: 'POST', body: { ids: ids } }); await afterChange(); } catch (er) { toast(er.message); }
      });
    });
  }
  async function afterChange() { await loadList(); renderAdmin(); if (window.G18) window.G18.reload(); }

  function userSearch(box, onPick, plainLabel, path) {
    box.innerHTML = '<input class="g-in" placeholder="Search site users by name or @handle" autocomplete="off"><div class="g-dd"></div>';
    var inp = $('input', box), dd = $('.g-dd', box), t = null;
    function draw(users, q) {
      dd.innerHTML = users.map(function (u, i) { return '<button class="g-row g-pick" data-i="' + i + '">' + avatar(u.name) + '<div class="g-grow"><div class="g-nm">' + esc(u.name) + '</div><div class="g-meta">' + (u.handle ? '@' + esc(u.handle) + ' · ' : '') + 'registered user</div></div><span class="g-badge">Site user</span></button>'; }).join('') +
        (plainLabel && q ? '<button class="g-row g-pick" data-plain="1"><span class="g-av">+</span><div class="g-grow"><div class="g-nm">Add "' + esc(q) + '" as plain name</div><div class="g-meta">not a site user · no photo</div></div></button>' : '');
      dd.querySelectorAll('[data-i]').forEach(function (b) { b.addEventListener('click', function () { onPick(users[+b.dataset.i]); }); });
      var pl = $('[data-plain]', dd); if (pl) pl.addEventListener('click', function () { onPick(null, q); });
    }
    inp.addEventListener('input', function () {
      clearTimeout(t); var q = inp.value.trim(); if (q.length < 2) { dd.innerHTML = ''; return; }
      t = setTimeout(async function () { try { var r = await api((path || '/api/admin/users') + '?q=' + encodeURIComponent(q)); if (inp.value.trim() === q) draw(r.users, q); } catch (e) { toast(e.message); } }, 250);
    });
    setTimeout(function () { inp.focus(); }, 50);
  }

  function openAdmin() {
    adminEl = openSheet('<div class="g-head"><h2>Manage</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div>' +
      '<div class="g-tabs"><button id="gTabM">Members</button><button id="gTabR">References</button></div><div style="padding:8px 20px 0"><button class="g-b" id="gOpenT" style="font-size:12px;padding:6px 12px">Public editing: ...</button> <button class="g-b" id="gHist" style="font-size:12px;padding:6px 12px">Recent changes</button></div><div class="g-body"></div>' +
      '<div class="g-foot"><span class="g-meta" id="gHint"></span><button class="g-b g-p" id="gAddBtn">+ Add member</button></div>');
    var ot = $('#gOpenT', adminEl), openNow = true;
    function drawOT() { ot.textContent = 'Public editing: ' + (openNow ? 'ON (tap to close)' : 'OFF (tap to open)'); }
    fetch('/api/open/state').then(function (r) { return r.json(); }).then(function (st) { openNow = st.open; drawOT(); });
    $('#gHist', adminEl).addEventListener('click', async function () {
      try {
        var a = await api('/api/admin/audit'), rows = [];
        (a.audit || []).forEach(function (x) { rows.push({ ts: x.ts, t: 'Member #' + x.member_id + ': ' + (x.old_name === x.new_name ? (x.photo ? 'photo ' + x.photo : 'changed') : x.old_name + ' → ' + x.new_name) }); });
        (a.refs_audit || []).forEach(function (x) { var n = {}; try { n = JSON.parse(x.new_json || '{}'); } catch (e) {} var o = {}; try { o = JSON.parse(x.old_json || '{}'); } catch (e) {} rows.push({ ts: x.ts, t: 'Reference #' + x.ref_id + ' ' + x.action + ': ' + (x.action === 'edit' && o.title !== n.title ? o.title + ' → ' : '') + (n.title || '') + (n.url ? ' (' + n.url + ')' : '') }); });
        rows.sort(function (p, q) { return q.ts - p.ts; });
        var h = openSheet('<div class="g-head"><h2>Recent changes</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' + (rows.length ? rows.slice(0, 60).map(function (r) { return '<div class="g-row"><div class="g-grow"><div class="g-nm" style="white-space:normal">' + esc(r.t) + '</div><div class="g-meta">' + esc(new Date(r.ts).toLocaleString()) + '</div></div></div>'; }).join('') : '<p class="g-meta">Nothing yet.</p>') + '</div>', '');
      } catch (e) { toast(e.message); }
    });
    ot.addEventListener('click', async function () { try { var r = await api('/api/admin/open', { method: 'POST', body: { open: !openNow } }); openNow = r.open; drawOT(); toast(openNow ? 'Public editing is on' : 'Public editing is closed'); } catch (e) { toast(e.message); } });
    $('#gTabM', adminEl).addEventListener('click', function () { tab = 'members'; renderAdmin(); });
    $('#gTabR', adminEl).addEventListener('click', function () { tab = 'refs'; renderAdmin(); });
    $('#gAddBtn', adminEl).addEventListener('click', function () {
      if (tab === 'refs') return openRefEdit(0);
      var box = $('#gAdd', adminEl); box.classList.toggle('g-hide'); if (box.classList.contains('g-hide')) return;
      userSearch(box, async function (u, plain) {
        try {
          await api('/api/admin/members', { method: 'POST', body: u ? { name: u.name, user_id: u.id, handle: u.handle } : { name: plain } });
          toast(u ? u.name + ' added' : plain + ' added'); await afterChange();
        } catch (e) { toast(e.message); }
      }, true);
    });
    loadList().then(renderAdmin).catch(function (e) { toast(e.message); });
  }

  function openMemberEdit(id) {
    var m = list.members.filter(function (x) { return x.id === id; })[0]; if (!m) return;
    var photo = m.photo, changed = false, reg = !!m.user_id;
    var el = openSheet('<div class="g-head"><h2>Edit member</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' +
      (reg ? '<div class="g-center"><div id="gPh"></div><div class="g-actions"><label class="g-b">Change photo<input type="file" accept="image/*" hidden id="gFile"></label><button class="g-b" id="gRmPh">Remove photo</button></div></div>' : '<div class="g-center"><div id="gPh"></div><p class="g-meta">Photos are for registered site users. Link this name to a site user to add one.</p></div>') +
      '<label class="g-lbl">Name</label><input class="g-in" id="gName" value="' + esc(m.name) + '">' +
      '<label class="g-lbl">Site user</label><div id="gLink">' + (reg ? '<div class="g-row g-nobd">' + avatar(m.name) + '<div class="g-grow"><div class="g-nm">' + esc(m.name) + '</div><div class="g-meta">' + (m.handle ? '@' + esc(m.handle) + ' · ' : '') + 'registered user</div></div><span class="g-badge">Site user</span></div>' : '<button class="g-b" id="gLinkBtn">Link to a site user</button>') + '</div>' +
      (reg ? '<label class="g-lbl">Photo set by</label><p class="g-meta" style="font-size:14px;color:var(--fg)">' + (m.photo_by === 'member' ? 'The member' : m.photo_by === 'admin' ? 'You (admin)' : 'No photo yet') + '</p>' : '') +
      '</div><div class="g-foot"><button class="g-b g-danger" id="gDel">Remove from page</button><button class="g-b g-p" id="gSave">Save</button></div>');
    function drawPh() { $('#gPh', el).innerHTML = avatar($('#gName', el).value, photo, 'g-big'); }
    drawPh(); $('#gName', el).addEventListener('input', function () { if (!photo) drawPh(); });
    var f = $('#gFile', el); if (f) f.addEventListener('change', async function () { if (!f.files[0]) return; var fl = f.files[0]; f.value = ''; try { photo = await resizeImage(fl); changed = true; drawPh(); } catch (e) { toast(e.message); } });
    var rp = $('#gRmPh', el); if (rp) rp.addEventListener('click', function () { photo = null; changed = true; drawPh(); });
    var ul = document.createElement('button'); ul.className = 'g-b'; ul.textContent = 'Unlink account'; ul.style.marginTop = '8px'; ul.id = 'gUnlink';
    if (reg) { $('#gLink', el).appendChild(ul); ul.addEventListener('click', async function () { try { await api('/api/admin/members/' + id, { method: 'PUT', body: { unlink: true } }); toast('Unlinked'); closeTop(); await afterChange(); } catch (e) { toast(e.message); } }); }
    var lb = $('#gLinkBtn', el); if (lb) lb.addEventListener('click', function () {
      lb.remove(); userSearch($('#gLink', el), async function (u) {
        try { await api('/api/admin/members/' + id, { method: 'PUT', body: { user_id: u.id, handle: u.handle } }); toast('Linked to ' + u.name); closeTop(); await afterChange(); openMemberEdit(id); } catch (e) { toast(e.message); }
      }, false);
    });
    $('#gSave', el).addEventListener('click', async function () {
      var b = { name: $('#gName', el).value }; if (changed && reg) b.photo = photo;
      try { await api('/api/admin/members/' + id, { method: 'PUT', body: b }); toast('Saved'); closeTop(); await afterChange(); } catch (e) { toast(e.message); }
    });
    $('#gDel', el).addEventListener('click', async function () {
      if (!confirm('Remove ' + m.name + ' from the page?')) return;
      try { await api('/api/admin/members/' + id, { method: 'DELETE' }); toast('Removed'); closeTop(); await afterChange(); } catch (e) { toast(e.message); }
    });
  }

  function openRefEdit(id) {
    var r = id ? list.refs.filter(function (x) { return x.id === id; })[0] : { title: '', authors: '', source: '', year: '', url: '' }; if (!r) return;
    var F = function (k, l, ph) { return '<label class="g-lbl">' + l + '</label><input class="g-in" data-k="' + k + '" value="' + esc(r[k] || '') + '" placeholder="' + (ph || '') + '">'; };
    var el = openSheet('<div class="g-head"><h2>' + (id ? 'Edit reference' : 'Add reference') + '</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' +
      F('title', 'Title') + F('authors', 'Authors') + F('source', 'Journal or source') + F('year', 'Year', '2026') + F('url', 'Link (optional)', 'https://') +
      '</div><div class="g-foot">' + (id ? '<button class="g-b g-danger" id="gDel">Delete</button>' : '<span></span>') + '<button class="g-b g-p" id="gSave">Save</button></div>');
    $('#gSave', el).addEventListener('click', async function () {
      var b = {}; el.querySelectorAll('[data-k]').forEach(function (i) { b[i.dataset.k] = i.value; });
      try { await api(id ? '/api/admin/refs/' + id : '/api/admin/refs', { method: id ? 'PUT' : 'POST', body: b }); toast('Saved'); closeTop(); await afterChange(); } catch (e) { toast(e.message); }
    });
    var d = $('#gDel', el); if (d) d.addEventListener('click', async function () {
      if (!confirm('Delete this reference?')) return;
      try { await api('/api/admin/refs/' + id, { method: 'DELETE' }); toast('Deleted'); closeTop(); await afterChange(); } catch (e) { toast(e.message); }
    });
  }

  // ---------- member self-edit
  function openMine() {
    var photo = me && me.photo, changed = false, name = me ? me.name : '';
    var el = openSheet('<div class="g-head"><h2>My profile</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' +
      '<div class="g-center"><div id="gPh"></div><div class="g-actions"><label class="g-b">Change photo<input type="file" accept="image/*" hidden id="gFile"></label><button class="g-b" id="gRmPh">Remove photo</button></div></div>' +
      '<label class="g-lbl">Name shown on this page</label><input class="g-in" id="gName" value="' + esc(name) + '"><p class="g-meta" style="margin-top:10px">This only changes how you appear on the G18 page, not your Medonex account.</p>' +
      '</div><div class="g-foot"><button class="g-b" id="gOut">Sign out</button><button class="g-b g-p" id="gSave">Save</button></div>', 'g-small');
    function drawPh() { $('#gPh', el).innerHTML = avatar($('#gName', el).value, photo, 'g-big'); }
    drawPh(); $('#gName', el).addEventListener('input', function () { if (!photo) drawPh(); });
    var f = $('#gFile', el); f.addEventListener('change', async function () { if (!f.files[0]) return; var fl = f.files[0]; f.value = ''; try { photo = await resizeImage(fl); changed = true; drawPh(); } catch (e) { toast(e.message); } });
    $('#gRmPh', el).addEventListener('click', function () { photo = null; changed = true; drawPh(); });
    $('#gOut', el).addEventListener('click', signOut);
    $('#gSave', el).addEventListener('click', async function () {
      var b = { name: $('#gName', el).value }; if (changed) b.photo = photo;
      try { await api('/api/me', { method: 'PUT', body: b }); toast('Saved'); closeTop(); if (window.G18) window.G18.reload(); await boot(false); } catch (e) { toast(e.message); }
    });
  }

  function captureHash() {
    var h = location.hash || '';
    if (h.indexOf('access_token=') < 0) return;
    var q = new URLSearchParams(h.replace(/^#/, ''));
    if (q.get('access_token')) { auth = { access: q.get('access_token'), refresh: q.get('refresh_token') || '' }; saveAuth(); }
    history.replaceState(null, '', location.pathname + location.search);
  }
  function openNoProfile() {
    var el = openSheet('<div class="g-head"><h2>One more step</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' +
      '<p class="g-meta" style="margin:4px 0 14px">You are signed in with Google, but there is no Medonex profile for this account yet. Complete your details on Medonex (same Google account), then come back here and press Continue.</p>' +
      '<a class="g-b g-p" style="display:inline-block;text-decoration:none" href="https://www.medonex.me/auth" target="_blank" rel="noopener">Complete details on Medonex</a></div>' +
      '<div class="g-foot"><button class="g-b" id="gOut">Sign out</button><button class="g-b g-p" id="gCont">Continue</button></div>', 'g-small');
    $('#gOut', el).addEventListener('click', signOut);
    $('#gCont', el).addEventListener('click', async function () { closeTop(); await boot(true); });
  }

  // ---------- open edit (temporary, anyone)
  var openList = [];
  var openRefs = [], openTab = 'members';
  function openOpen() {
    var el = openSheet('<div class="g-head"><h2>Manage</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div>' +
      '<div class="g-tabs"><button id="gOTabM">Members</button><button id="gOTabR">References</button></div><div class="g-body">' +
      '<p class="g-meta" id="gOpenNote" style="margin:4px 0 12px"></p><div id="gOpenList"></div></div><div class="g-foot" id="gOpenFoot"><span></span><span></span></div>', '');
    function draw() {
      var isM = openTab === 'members';
      $('#gOTabM', el).classList.toggle('on', isM); $('#gOTabR', el).classList.toggle('on', !isM);
      $('#gOTabM', el).textContent = 'Members · ' + openList.length; $('#gOTabR', el).textContent = 'References · ' + openRefs.length;
      if (isM) {
        $('#gOpenNote', el).textContent = 'Find your name and tap the pencil to fix how it is written, add a photo or link your account. Open to everyone for now. Every change is logged.';
        $('#gOpenFoot', el).innerHTML = '<span></span><span></span>';
        $('#gOpenList', el).innerHTML = openList.map(function (m) {
          var locked = m.registered && !(me && me.id === m.id);
          return '<div class="g-row">' + avatar(m.name, m.photo) + '<div class="g-grow"><div class="g-nm">' + esc(m.name) + '</div></div>' +
            (locked ? '<span class="g-badge">Registered</span>' : '<button class="g-pen" data-oe="' + m.id + '" aria-label="Edit">' + ICON_PEN + '</button>') + '</div>';
        }).join('');
        el.querySelectorAll('[data-oe]').forEach(function (b) { b.addEventListener('click', function () { openOpenEdit(+b.dataset.oe, draw); }); });
      } else {
        $('#gOpenNote', el).textContent = 'Anyone can add or fix a reference for now. Links must start with http:// or https://. Every change is logged. Only the page admin can delete.';
        $('#gOpenFoot', el).innerHTML = '<span></span><button class="g-b g-p" id="gOAddRef">+ Add reference</button>';
        $('#gOAddRef', el).addEventListener('click', function () { openOpenRefEdit(0, draw); });
        $('#gOpenList', el).innerHTML = openRefs.map(function (r, i) {
          return '<div class="g-row"><span class="g-av">' + String(i + 1).padStart(2, '0') + '</span><div class="g-grow"><div class="g-nm">' + esc(r.title) + '</div><div class="g-meta">' + esc([r.authors, r.source, r.year].filter(Boolean).join(' · ')) + '</div></div><button class="g-pen" data-ore="' + r.id + '" aria-label="Edit reference">' + ICON_PEN + '</button></div>';
        }).join('');
        el.querySelectorAll('[data-ore]').forEach(function (b) { b.addEventListener('click', function () { openOpenRefEdit(+b.dataset.ore, draw); }); });
      }
    }
    $('#gOTabM', el).addEventListener('click', function () { openTab = 'members'; draw(); });
    $('#gOTabR', el).addEventListener('click', function () { openTab = 'refs'; draw(); });
    fetch('/api/open/state').then(function (r) { return r.json(); }).then(function (st) {
      if (!st.open) { $('#gOpenList', el).innerHTML = '<p class="g-meta">Editing is closed right now. Ask the page admin.</p>'; return; }
      return fetch('/api/public').then(function (r) { return r.json(); }).then(function (d) { openList = d.members; openRefs = d.refs; draw(); });
    }).catch(function (e) { toast('Could not load the list'); });
  }
  function openOpenRefEdit(id, redraw) {
    var r = id ? openRefs.filter(function (x) { return x.id === id; })[0] : { title: '', authors: '', source: '', year: '', url: '' }; if (!r) return;
    var F = function (k, l, ph) { return '<label class="g-lbl">' + l + '</label><input class="g-in" data-k="' + k + '" value="' + esc(r[k] || '') + '" placeholder="' + (ph || '') + '">'; };
    var el = openSheet('<div class="g-head"><h2>' + (id ? 'Edit reference' : 'Add reference') + '</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' +
      F('title', 'Title') + F('authors', 'Authors') + F('source', 'Journal or source') + F('year', 'Year', '2026') + F('url', 'Link (optional)', 'https://') +
      '<p class="g-meta" id="gErr" style="margin-top:10px;color:#e5484d"></p></div><div class="g-foot"><span class="g-meta">Changes are logged.</span><button class="g-b g-p" id="gSave">Save</button></div>', 'g-small');
    $('#gSave', el).addEventListener('click', async function () {
      var b = {}; el.querySelectorAll('[data-k]').forEach(function (i) { b[i.dataset.k] = i.value; });
      try {
        await api(id ? '/api/open/refs/' + id : '/api/open/refs', { method: id ? 'PUT' : 'POST', body: b });
        toast('Saved'); closeTop(); if (window.G18) window.G18.reload();
        var d = await (await fetch('/api/public')).json(); openList = d.members; openRefs = d.refs; redraw();
      } catch (e) { $('#gErr', el).textContent = e.message; }
    });
  }
  function openOpenEdit(id, redraw) {
    var m = openList.filter(function (x) { return x.id === id; })[0]; if (!m) return;
    var photo = m.photo, changed = false;
    var el = openSheet('<div class="g-head"><h2>Edit</h2><button class="g-x" aria-label="Close">' + ICON_X + '</button></div><div class="g-body">' +
      '<div class="g-center"><div id="gPh"></div><div class="g-actions"><label class="g-b">Add or change photo<input type="file" accept="image/*" hidden id="gFile"></label><button class="g-b" id="gRmPh">Remove photo</button></div></div>' +
      '<label class="g-lbl">Name</label><input class="g-in" id="gName" value="' + esc(m.name) + '"><label class="g-lbl">Medonex account</label><div id="gLink"><button class="g-b" id="gLinkBtn">Link to my site account</button></div><p class="g-meta" style="margin-top:10px">Only your own name, photo and account, please. Changes are logged.</p><p class="g-err" id="gErr"></p>' +
      '</div><div class="g-foot"><span></span><button class="g-b g-p" id="gSave">Save</button></div>', 'g-small');
    function drawPh() { $('#gPh', el).innerHTML = avatar($('#gName', el).value, photo, 'g-big'); }
    drawPh(); $('#gName', el).addEventListener('input', function () { if (!photo) drawPh(); });
    var f = $('#gFile', el); f.addEventListener('change', async function () { if (!f.files[0]) return; var fl = f.files[0]; f.value = ''; try { photo = await resizeImage(fl); changed = true; drawPh(); } catch (e) { toast(e.message); } });
    $('#gRmPh', el).addEventListener('click', function () { photo = null; changed = true; drawPh(); });
    var lb2 = $('#gLinkBtn', el); if (lb2) lb2.addEventListener('click', function () {
      lb2.remove(); userSearch($('#gLink', el), async function (u) {
        if (!u) return;
        try { await api('/api/open/members/' + id, { method: 'PUT', body: { user_id: u.id, handle: u.handle } }); toast('Linked to ' + u.name); closeTop(); var d = await (await fetch('/api/public')).json(); openList = d.members; redraw(); if (window.G18) window.G18.reload(); } catch (e) { toast(e.message); }
      }, false, '/api/open/users');
    });
    $('#gSave', el).addEventListener('click', async function () {
      var b = { name: $('#gName', el).value }; if (changed) b.photo = photo;
      try {
        await api('/api/open/members/' + id, { method: 'PUT', body: b });
        toast('Saved'); closeTop(); if (window.G18) window.G18.reload();
        var d = await (await fetch('/api/public')).json(); openList = d.members; redraw();
      } catch (e) { $('#gErr', el).textContent = e.message; }
    });
  }

  // ---------- header button + boot
  var btn = null, mbtn = null;
  function setBtn() {
    if (!btn) {
      var hi = $('.header-inner'); var tt = $('#themeToggle');
      mbtn = document.createElement('button'); mbtn.className = 'g-auth'; mbtn.type = 'button'; mbtn.textContent = 'Manage'; hi.insertBefore(mbtn, tt); mbtn.addEventListener('click', onManage);
      btn = document.createElement('button'); btn.className = 'g-auth'; btn.type = 'button'; hi.insertBefore(btn, tt); btn.addEventListener('click', onBtn);
    }
    btn.textContent = (auth || devRole) ? 'Sign out' : 'Sign in';
  }
  function onBtn() { if (auth || devRole) signOut(); else openSignIn(); }
  function onManage() { if (role === 'admin') { tab = 'members'; openAdmin(); } else openOpen(); }
  async function boot(autoOpen) {
    if (!auth && !devRole) { role = 'none'; setBtn(); return; }
    try {
      var s = await api('/api/session'); me = s.member; role = s.role === 'none' ? 'noteam' : s.role; setBtn();
      if (role === 'noprofile') { if (autoOpen !== false) openNoProfile(); return; }
      if (role === 'noteam') toast('You are signed in. Find your name under Manage.');
      if (autoOpen !== false && (role === 'admin' || (role === 'member' && !(me && me.photo)))) { if (role === 'admin') onManage(); else openMine(); }
    } catch (e) { if (e.status === 401) { auth = null; saveAuth(); } role = 'none'; setBtn(); }
  }
  window.G18Admin = { boot: boot };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { captureHash(); setBtn(); boot(true); }); else { captureHash(); setBtn(); boot(true); }
})();
