/* Mon espace, version Firebase (hébergée sur GitHub Pages).
   Remplace les services de claude.ai par Firebase :
   - connexion par adresse e-mail et mot de passe (Firebase Authentication) ;
   - données dans Cloud Firestore, sous users/<ton identifiant>/<collection>/<élément> ;
   - fichiers (images, justificatifs) découpés en morceaux dans Firestore : pas besoin de Cloud Storage ;
   - téléchargements directs dans le navigateur.
   Les fonctions qui appellent Claude sont indisponibles. */
(function () {
  'use strict';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const CHUNK = 700000, MAXF = 8 * 1024 * 1024;
  const cfg = window.FIREBASE_CONFIG || {};
  const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
  const deep = (a, b) => { const o = {...(isObj(a) ? a : {})}; for (const k in b) o[k] = isObj(b[k]) && isObj(o[k]) ? deep(o[k], b[k]) : clone(b[k]); return o; };
  const err = (code, m) => Object.assign(new Error(m || code), {code});
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  /* ---------- écran de connexion ---------- */
  const CSS = `.fbx{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;padding:20px;background:var(--bg,#fbfaf7);color:var(--ink,#1d1a16);font:16px/1.5 Jost,system-ui,sans-serif}
.fbx form,.fbx .box{width:min(400px,100%);background:var(--card,#fff);border:1px solid var(--line,#e6dccb);border-radius:18px;padding:26px 22px;box-shadow:0 18px 50px rgba(0,0,0,.08)}
.fbx h1{font:600 1.7rem/1.2 "Cormorant Garamond",Georgia,serif;margin:0 0 6px}.fbx p{margin:0 0 14px;color:var(--mute,#6d655a)}
.fbx label{display:block;margin:12px 0 4px;font-weight:500}.fbx input{width:100%;box-sizing:border-box;min-height:46px;padding:10px 12px;border:1px solid var(--line,#d9c8a8);border-radius:12px;background:transparent;color:inherit;font:inherit}
.fbx input:focus-visible,.fbx button:focus-visible{outline:3px solid var(--gold,#b8892f);outline-offset:2px}
.fbx button{min-height:46px;border-radius:999px;border:1px solid var(--gold2,#a8781f);font:inherit;font-weight:600;cursor:pointer;padding:0 20px}
.fbx .main{width:100%;margin-top:18px;background:var(--ink,#1d1a16);color:var(--bg,#fbfaf7)}.fbx .lnk{background:none;border:none;color:var(--gold2,#8a6418);text-decoration:underline;padding:0;min-height:44px}
.fbx .msg{min-height:1.5em;margin-top:12px;color:var(--danger,#b3261e)}.fbx .ok{color:inherit}.fbx code{display:block;word-break:break-all;background:var(--card2,#f4efe6);padding:10px;border-radius:10px;margin:8px 0;font-size:.95rem}`;
  let box = null;
  function overlay(html) {
    if (!document.getElementById('fbxcss')) { const s = document.createElement('style'); s.id = 'fbxcss'; s.textContent = CSS; document.head.appendChild(s); }
    if (!box) { box = document.createElement('div'); box.className = 'fbx'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'fbxt'); }
    box.innerHTML = html; if (!box.isConnected) (document.body || document.documentElement).appendChild(box);
    box.querySelector('input,button')?.focus();
    return box;
  }
  const closeOverlay = () => { box?.remove(); box = null; };
  const whenBody = () => document.body ? Promise.resolve() : new Promise(r => document.addEventListener('DOMContentLoaded', r, {once: true}));

  /* ---------- démarrage ---------- */
  let F = null;
  const boot = (async () => {
    await whenBody();
    if (!cfg.apiKey || /COLLE/i.test(cfg.apiKey) || !cfg.projectId) {
      overlay(`<div class="box"><h1 id="fbxt">Configuration à faire</h1><p>Le fichier <b>firebase-config.js</b> n’est pas encore rempli. Suis l’étape 3 du guide : copie la configuration de ton projet Firebase dans ce fichier.</p></div>`);
      throw err('not_configured');
    }
    const [A, U, S] = await Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')]);
    const app = A.initializeApp(cfg), auth = U.getAuth(app);
    let fs;
    try { fs = S.initializeFirestore(app, {localCache: S.persistentLocalCache({tabManager: S.persistentMultipleTabManager()})}); }
    catch (e) { fs = S.getFirestore(app); }
    const user = await new Promise(res => {
      const ask = (msg = '') => {
        const b = overlay(`<form novalidate><h1 id="fbxt">Mon espace</h1><p>Connecte-toi pour retrouver tes données.</p>
<label for="fbxe">Adresse e-mail</label><input id="fbxe" type="email" autocomplete="username" required>
<label for="fbxp">Mot de passe</label><input id="fbxp" type="password" autocomplete="current-password" required>
<button class="main" type="submit">Se connecter</button><button class="lnk" type="button" id="fbxr">Mot de passe oublié</button><div class="msg" role="alert" id="fbxm">${esc(msg)}</div></form>`);
        const m = b.querySelector('#fbxm');
        b.querySelector('form').addEventListener('submit', async e => {
          e.preventDefault(); const em = b.querySelector('#fbxe').value.trim(), pw = b.querySelector('#fbxp').value;
          if (!em || !pw) { m.textContent = 'Indique ton adresse e-mail et ton mot de passe.'; return; }
          m.className = 'msg ok'; m.textContent = 'Connexion…';
          try { await U.signInWithEmailAndPassword(auth, em, pw); }
          catch (x) { m.className = 'msg'; m.textContent = /too-many/.test(x.code) ? 'Trop d’essais : attends quelques minutes.' : /network/.test(x.code) ? 'Pas de connexion internet.' : 'Adresse ou mot de passe incorrect.'; }
        });
        b.querySelector('#fbxr').addEventListener('click', async () => {
          const em = b.querySelector('#fbxe').value.trim(); if (!em) { m.className = 'msg'; m.textContent = 'Écris d’abord ton adresse e-mail.'; return; }
          try { await U.sendPasswordResetEmail(auth, em); } catch (x) { /* même message dans tous les cas */ }
          m.className = 'msg ok'; m.textContent = 'Si cette adresse a un compte, un e-mail pour changer le mot de passe vient de partir.';
        });
      };
      let asked = false;
      U.onAuthStateChanged(auth, u => { if (u) res(u); else if (!asked) { asked = true; ask(); } else ask(); });
    });
    /* accès autorisé ? (règles de sécurité) */
    try { await S.getDoc(S.doc(fs, 'users', user.uid, '_acces', 'test')); }
    catch (e) {
      if (e.code === 'permission-denied') {
        overlay(`<div class="box"><h1 id="fbxt">Accès à autoriser</h1><p>Tu es bien connectée, mais les règles de sécurité de ta base ne t’autorisent pas encore. Copie ton identifiant ci-dessous dans les règles (étape 5 du guide), publie-les, puis recharge la page.</p><code>${esc(user.uid)}</code><button class="main" type="button" id="fbxc">Copier l’identifiant</button><button class="lnk" type="button" id="fbxo">Se déconnecter</button></div>`);
        box.querySelector('#fbxc').onclick = () => navigator.clipboard?.writeText(user.uid).then(() => { box.querySelector('#fbxc').textContent = 'Identifiant copié'; });
        box.querySelector('#fbxo').onclick = () => U.signOut(auth).then(() => location.reload());
        throw err('permission_denied');
      }
      /* hors connexion : on continue avec le cache local */
    }
    closeOverlay();
    F = {S, U, auth, fs, uid: user.uid};
    addLogout();
    return F;
  })();
  boot.catch(() => {});

  function addLogout() {
    const put = () => { const n = document.querySelector('nav'); if (!n || n.querySelector('.fbxout')) return; const b = document.createElement('button'); b.type = 'button'; b.className = 'fbxout'; b.textContent = 'Se déconnecter'; b.style.cssText = 'margin:18px 16px;min-height:44px;border-radius:999px;border:1px solid var(--line);background:transparent;color:inherit;font:inherit;padding:0 16px;cursor:pointer'; b.onclick = () => F.U.signOut(F.auth).then(() => location.reload()); n.appendChild(b); };
    put(); setTimeout(put, 1500);
  }

  /* ---------- base de données ---------- */
  const col = c => F.S.collection(F.fs, 'users', F.uid, c);
  const ref = (c, id) => F.S.doc(F.fs, 'users', F.uid, c, id);
  /* un élément de plus de 900 000 caractères est découpé dans _gros (limite Firestore : 1 Mo par document) */
  const BIG = 900000, gref = (c, id, i) => F.S.doc(F.fs, 'users', F.uid, '_gros', c + '~' + id + '~' + i), bigCache = {};
  const parse = j => { try { return JSON.parse(j); } catch (e) { return {}; } };
  async function writeDoc(c, id, v) {
    const j = JSON.stringify(v), old = (raw[c] || {})[id];
    if (j.length <= BIG) { await F.S.setDoc(ref(c, id), {j, t: F.S.serverTimestamp()}); if (old && old.big) await dropBig(c, id, old.big); return; }
    const n = Math.ceil(j.length / BIG), ver = Date.now().toString(36);
    for (let i = 0; i < n; i++) await F.S.setDoc(gref(c, id, i), {c: j.slice(i * BIG, (i + 1) * BIG), ver});
    await F.S.setDoc(ref(c, id), {big: n, ver, t: F.S.serverTimestamp()});
    if (old && old.big > n) for (let i = n; i < old.big; i++) await F.S.deleteDoc(gref(c, id, i));
  }
  async function dropBig(c, id, n) { for (let i = 0; i < n; i++) await F.S.deleteDoc(gref(c, id, i)); }
  async function decAsync(c, id, d) {
    if (!d.big) return parse(d.j);
    const k = c + '/' + id; if (bigCache[k] && bigCache[k].ver === d.ver) return bigCache[k].v;
    let j = ''; for (let i = 0; i < d.big; i++) { const p = await F.S.getDoc(gref(c, id, i)); j += p.exists() ? p.data().c : ''; }
    const v = parse(j); bigCache[k] = {ver: d.ver, v}; return v;
  }
  const raw = {};
  const code = e => e && e.code === 'invalid-argument' ? 'too_large' : e && e.code === 'resource-exhausted' ? 'quota_exceeded' : (e && e.code) || 'error';
  const mem = {};
  const path = p => { const i = String(p).indexOf('/'); if (i < 1) throw err('invalid_path'); return [p.slice(0, i), p.slice(i + 1)]; };
  const db = {
    doc(p) { const [c, id] = path(p); return {
      async set(v) { await boot; try { await writeDoc(c, id, clone(v)); } catch (e) { throw err(code(e)); } },
      async update(v) {
        await boot; let cur = (mem[c] || {})[id];
        if (!cur) { const s = await F.S.getDoc(ref(c, id)); if (!s.exists()) throw err('not_found'); (raw[c] = raw[c] || {})[id] = s.data(); cur = await decAsync(c, id, s.data()); }
        try { await writeDoc(c, id, deep(cur, v)); } catch (e) { throw err(code(e)); }
      },
      async delete() { await boot; try { const old = (raw[c] || {})[id]; await F.S.deleteDoc(ref(c, id)); if (old && old.big) await dropBig(c, id, old.big); } catch (e) { throw err(code(e)); } },
      async get() { await boot; const s = await F.S.getDoc(ref(c, id)); const v = s.exists() ? await decAsync(c, id, s.data()) : undefined; return {id, exists: !!v, data: () => clone(v)}; }}; },
    collection(c) { return {onSnapshot(f, onErr) {
      let un = null, stop = false;
      let seq = 0;
      boot.then(() => { if (stop) return; un = F.S.onSnapshot(col(c), {includeMetadataChanges: true}, async s => {
        const my = ++seq, r = {}, list = s.docs.map(d => { r[d.id] = d.data(); return d; });
        let vals; try { vals = await Promise.all(list.map(d => decAsync(c, d.id, r[d.id]))); } catch (e) { onErr && onErr({code: code(e)}); return; }
        if (my !== seq) return;
        raw[c] = r; const m = mem[c] = {}; const docs = list.map((d, i) => { m[d.id] = vals[i]; return {id: d.id, data: () => clone(vals[i])}; });
        f({metadata: {fromCache: s.metadata.fromCache, hasPendingWrites: s.metadata.hasPendingWrites}, docs});
      }, e => onErr && onErr({code: code(e)})); }).catch(() => {});
      return () => { stop = true; un && un(); };
    }}; }
  };

  /* ---------- fichiers : /_blob/<id>, découpés en morceaux dans Firestore ---------- */
  const urls = {};
  const rid = () => 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const b64 = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = ko; r.readAsDataURL(b); });
  async function store(id, b) {
    if (!/^[\w-]{1,80}$/.test(id)) throw err('invalid_id');
    if (b.size > MAXF) throw err('too_large', 'Fichier trop lourd (8 Mo au plus).');
    await boot; const s = await b64(b), n = Math.max(1, Math.ceil(s.length / CHUNK));
    for (let i = 0; i < n; i++) await F.S.setDoc(F.S.doc(F.fs, 'users', F.uid, '_fichiers', id + '_' + i), {c: s.slice(i * CHUNK, (i + 1) * CHUNK)});
    await F.S.setDoc(F.S.doc(F.fs, 'users', F.uid, '_fichiers', id), {type: b.type || 'application/octet-stream', n, size: b.size, t: F.S.serverTimestamp()});
    return {id};
  }
  async function read(id) {
    await boot; const m = await F.S.getDoc(F.S.doc(F.fs, 'users', F.uid, '_fichiers', id)); if (!m.exists()) return null;
    const {type, n} = m.data(); let s = '';
    for (let i = 0; i < n; i++) { const p = await F.S.getDoc(F.S.doc(F.fs, 'users', F.uid, '_fichiers', id + '_' + i)); s += p.exists() ? p.data().c : ''; }
    const bin = atob(s), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], {type});
  }
  const assets = {
    upload: f => store(rid(), f),
    putWithId: (id, b) => store(id, b),
    async delete(id) {
      await boot; const r = F.S.doc(F.fs, 'users', F.uid, '_fichiers', id), m = await F.S.getDoc(r);
      if (m.exists()) { for (let i = 0; i < (m.data().n || 0); i++) await F.S.deleteDoc(F.S.doc(F.fs, 'users', F.uid, '_fichiers', id + '_' + i)); await F.S.deleteDoc(r); }
      if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
    }
  };
  const urlOf = async id => { if (urls[id]) return urls[id]; const b = await read(id); return b ? (urls[id] = URL.createObjectURL(b)) : null; };
  const RX = /^\/_blob\/([\w-]+)$/;
  const fixEl = async (el, attr) => { const v = el.getAttribute(attr) || '', m = v.match(RX); if (!m) return; try { const u = await urlOf(m[1]); if (u && el.getAttribute(attr) === v) el.setAttribute(attr, u); } catch (e) { /* fichier illisible */ } };
  const scan = root => { if (!root.querySelectorAll) return; if (root.matches?.('img[src^="/_blob/"]')) fixEl(root, 'src'); if (root.matches?.('a[href^="/_blob/"]')) fixEl(root, 'href'); root.querySelectorAll('img[src^="/_blob/"]').forEach(e => fixEl(e, 'src')); root.querySelectorAll('a[href^="/_blob/"]').forEach(e => fixEl(e, 'href')); };
  const mo = new MutationObserver(l => l.forEach(m => { if (m.type === 'attributes') scan(m.target); else m.addedNodes.forEach(scan); }));
  const startMo = () => { mo.observe(document.documentElement, {subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'href']}); scan(document.documentElement); };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', startMo) : startMo();
  const ofetch = window.fetch.bind(window);
  window.fetch = async (u, o) => { const m = typeof u === 'string' && u.match(RX); if (m) { const b = await read(m[1]); return b ? new Response(b) : new Response(null, {status: 404}); } return ofetch(u, o); };

  /* ---------- téléchargements ---------- */
  const downloads = {
    async save({filename, data, mimeType}) {
      const b = data instanceof Blob ? data : new Blob([data], {type: mimeType || (/\.json$/i.test(filename) ? 'application/json' : /\.pdf$/i.test(filename) ? 'application/pdf' : /\.csv$/i.test(filename) ? 'text/csv;charset=utf-8' : 'application/octet-stream')});
      const u = URL.createObjectURL(b), a = Object.assign(document.createElement('a'), {href: u, download: String(filename || 'fichier').replace(/[\\/:*?"<>|]/g, '-')});
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
    }
  };

  window.claude = {firebase: true, use: async n => { if (n === 'db') { await boot; return db; } if (n === 'assets') { await boot; return assets; } return n === 'downloads' ? downloads : null; }};
})();
