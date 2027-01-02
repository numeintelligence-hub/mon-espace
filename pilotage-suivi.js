/* Pilotage Création Perlyx, lot 3 : bibliothèque de documents, alertes et centre de notifications.
   Chargé après pilotage-gestion.js et avant pilotage.js. Rien n'est envoyé : les alertes restent dans la page. */
(window.PilotageExt = window.PilotageExt || []).push(function (A) {
'use strict';
const {S, V, esc, eur, iso, pd, add, today, $, render, live, num, sum, ds, attr, put, toast, form, FX, hd, nb, edb, tile, chips, search,
  expBtns, emptyBox, demoTag, demoBanner, qOf, EXP, COLS, DATA, HOOK, P, DEMO, LIBX, LBL, cli, cliNom, prj, CA, PIPE} = A;
const G = HOOK.gx;

/* ---------- collection ---------- */
if (!COLS.includes('p_fichiers')) COLS.push('p_fichiers');
if (!DATA.includes('p_fichiers')) DATA.push('p_fichiers');
S.p_fichiers = S.p_fichiers || [];
LBL.p_fichiers = 'Document';
LIBX.p_fichiers = o => o.nom || 'Document';
Object.assign(P, {fcat: 'Tous', fcli: '', atab: 'actives', acat: 'Toutes'});
const CATS = ['Contrat signé', 'Devis signé', 'Facture reçue', 'Document client', 'Juridique et administratif', 'Assurance et banque', 'Autre'];
const linkOk = u => /^https:\/\/[^\s"'<>]+$/i.test(String(u || ''));

/* ---------- bibliothèque de documents ---------- */
FX.p_fichiers = {t: 'document', help: 'Image ou PDF, ou un lien https vers le document. Les fichiers restent dans ton espace privé.', f: [
  ['nom', 'Nom du document', 'text', null, {req: 1}], ['categorie', 'Catégorie', 'select', CATS],
  ['clientId', 'Client', 'client'], ['projetId', 'Projet', 'projet'], ['date', 'Date du document', 'date'],
  ['justif', 'Fichier (image ou PDF)', 'file'], ['lien', 'Ou lien vers le document (https://…)'], ['note', 'Note', 'textarea']],
  check: (o, errs) => {
    const f = $('#px_justif');
    if (o.lien && !linkOk(o.lien)) errs.push([$('#px_lien'), 'Le lien doit commencer par https:// et ne pas contenir d’espace.']);
    if (!(f && f.files[0]) && !A.blobOk(o.justif) && !o.lien) errs.push([$('#px_lien'), 'Ajoute un fichier ou un lien.']);
  }};
EXP.p_fichiers = ['Documents rangés', [['Nom', f => f.nom], ['Catégorie', f => f.categorie], ['Client', f => cliNom(f.clientId)], ['Projet', f => prj(f.projetId)?.nom || ''], ['Date', f => f.date], ['Fichier', f => f.justifNom || ''], ['Lien', f => f.lien || ''], ['Note', f => f.note], ['Démo', f => f.demo ? 'Oui' : '']]];
function libRows() {
  const up = live('p_fichiers').map(f => ({k: 'up', id: f.id, nom: f.nom, cat: f.categorie || 'Autre', cli: f.clientId, date: f.date || String(f.cree || '').slice(0, 10), it: f,
    open: A.blobOk(f.justif) ? `<a class="btn sm" href="${esc(f.justif)}" target="_blank" rel="noopener">Ouvrir</a>` : linkOk(f.lien) ? `<a class="btn sm" href="${esc(f.lien)}" target="_blank" rel="noopener noreferrer">Ouvrir le lien</a>` : '<span class="small mute">Aucun fichier</span>',
    sub: [f.justifNom, prj(f.projetId)?.nom, f.note].filter(Boolean).join(' · ')}));
  const gen = G.docs().map(d => ({k: 'gen', id: d.id, nom: G.titre(d), cat: 'Généré ici', cli: d.clientId, date: d.date, it: d,
    open: `<a class="btn sm" href="#pilotage-doc-${esc(d.id)}">Voir</a><button class="btn sm" data-ga="pdf" data-gi="${esc(d.id)}">PDF</button>`, sub: [d.objet, G.etat(d)[0]].filter(Boolean).join(' · ')}));
  const jus = live('p_depenses').filter(x => A.blobOk(x.justif)).map(x => ({k: 'jus', id: x.id, nom: 'Justificatif · ' + (x.fournisseur || ''), cat: 'Justificatif de dépense', cli: '', date: x.date, it: x,
    open: `<a class="btn sm" href="${esc(x.justif)}" target="_blank" rel="noopener">Ouvrir</a>`, sub: [x.description, eur(A.ttc(x)), x.justifNom].filter(Boolean).join(' · ')}));
  return [...up, ...gen, ...jus].sort((p, q) => String(q.date).localeCompare(String(p.date)));
}
V['pilotage-documents'] = () => {
  const all = libRows(), cats = ['Tous', ...CATS, 'Justificatif de dépense', 'Généré ici'];
  const n = c => c === 'Tous' ? all.length : all.filter(r => r.cat === c).length;
  const rows = all.filter(r => (P.fcat === 'Tous' || r.cat === P.fcat) && (!P.fcli || r.cli === P.fcli));
  const clients = live('p_clients').sort((a, b) => String(a.nom).localeCompare(String(b.nom)));
  return hd('Documents', 'Contrats, devis signés, documents clients et justificatifs, rangés au même endroit. Les devis et factures créés ici et les justificatifs des dépenses s’y ajoutent seuls.', nb('p_fichiers', 'Document', {date: iso(today()), categorie: 'Contrat signé'}))
    + demoBanner()
    + `<div class="pxbar"><div class="row" role="group" aria-label="Catégories">${cats.filter(c => c === 'Tous' || n(c)).map(c => `<button class="chip" data-sa="fcat" data-sv="${esc(c)}" aria-pressed="${P.fcat === c}">${esc(c)} <span class="mute">${n(c)}</span></button>`).join('')}</div></div>`
    + `<div class="pxtools">${search('lib', 'Rechercher un document, un client')}<div class="row"><label><span class="sr">Client</span><select id="sx_cli"><option value="">Tous les clients</option>${clients.map(c => `<option value="${esc(c.id)}"${P.fcli === c.id ? ' selected' : ''}>${esc(c.nom)}</option>`).join('')}</select></label>${expBtns('p_fichiers')}</div></div>`
    + (rows.length ? `<ul class="list sxlib" id="pxt">${rows.map(r => `<li data-q="${qOf(r.nom, r.cat, cliNom(r.cli), r.sub)}"><span class="sxic" aria-hidden="true">${r.k === 'gen' ? '€' : r.k === 'jus' ? '◧' : '▤'}</span><div style="flex:1;min-width:0"><b>${esc(r.nom)}</b>${demoTag(r.it)}<div class="small mute">${esc([r.cat, cliNom(r.cli), ds(r.date)].filter(Boolean).join(' · '))}</div>${r.sub ? `<div class="small mute sxsub">${esc(r.sub)}</div>` : ''}</div><div class="row sxact">${r.open}${r.k === 'up' ? edb('p_fichiers', r.id) : ''}</div></li>`).join('')}</ul>`
      : emptyBox('Aucun document ici', '<p>Ajoute un contrat signé, un devis signé ou un document reçu d’un client : image ou PDF, ou un lien.</p>', nb('p_fichiers', 'Document', {date: iso(today()), categorie: 'Contrat signé'})))
    + `<p class="small mute" style="margin-top:14px">Conserve tes factures et leurs justificatifs au moins 10 ans. Une sauvegarde régulière (Données et historique) protège aussi ces documents.</p>`;
};

/* ---------- alertes ---------- */
const ACATS = ['Paiements', 'Devis', 'Prospects', 'Projets', 'Dépenses', 'Fiscalité', 'Données'];
const ADEF = {jFact: 3, jDevis: 7, jProj: 7, jDep: 7, jEch: 30, jSauv: 30};
const AST = () => S.p_reglages.find(x => x.id === 'alertes') || {id: 'alertes'};
const AL = () => { const a = AST(), o = {}; for (const k in ADEF) o[k] = a[k] === '' || a[k] == null ? ADEF[k] : num(a[k]); return o; };
const catOn = c => AST()['c_' + c] !== 'Désactivées';
const days = s => { const d = pd(s); return d ? Math.round((d - today()) / 864e5) : null; };
const when = n => n === 0 ? 'aujourd’hui' : n > 0 ? `dans ${n} jour${n > 1 ? 's' : ''}` : `depuis ${-n} jour${n < -1 ? 's' : ''}`;
const RANK = {urgent: 0, attention: 1, info: 2};
function alerts() {
  const L = [], c = AL(), t = today(), y = t.getFullYear();
  const add_ = o => { if (catOn(o.cat)) L.push({sig: o.id + '|' + (o.date || ''), ...o}); };
  /* paiements */
  G.docs().filter(d => G.isFact(d) && d.statut !== 'Brouillon' && G.reste(d) > 0.005 && G.avoirTot(d.id) < G.total(d) - 0.005).forEach(d => {
    const n = days(d.echeance); if (n == null) return;
    const base = {cat: 'Paiements', date: d.echeance, act: `href="#pilotage-doc-${esc(d.id)}"`, d: `${cliNom(d.clientId) || 'Client'} · reste ${eur(G.reste(d))} · échéance ${when(n)}`};
    if (n < 0) add_({...base, id: 'fr-' + d.id, niv: 'urgent', t: `Facture en retard : ${d.numero}`});
    else if (n <= c.jFact) add_({...base, id: 'fe-' + d.id, niv: 'attention', t: `Échéance proche : ${d.numero}`});
  });
  live('p_recettes').filter(r => !r.docId && A.retard_(r)).forEach(r => add_({id: 'rr-' + r.id, niv: 'urgent', cat: 'Paiements', date: iso(A.echeance(r)), t: `Paiement en retard : ${r.numero || r.description}`, d: `${cliNom(r.clientId) || 'Client'} · ${eur(r.montant)} · échéance ${when(days(iso(A.echeance(r))))}`, act: `data-pa="ed" data-pc="p_recettes" data-pi="${esc(r.id)}"`}));
  G.docs().filter(d => d.type === 'avoir' && d.statut === 'Émis' && num(d.aRembourser) > 0 && !d.rembourse).forEach(d => add_({id: 'rb-' + d.id, niv: 'attention', cat: 'Paiements', date: d.date, t: `Remboursement à faire : ${d.numero}`, d: `${eur(d.aRembourser)} à rembourser à ${cliNom(d.clientId) || 'ce client'}`, act: `href="#pilotage-doc-${esc(d.id)}"`}));
  /* devis */
  G.docs().filter(d => d.type === 'devis' && d.statut === 'Émis').forEach(d => {
    const n = days(d.validite); if (n == null) return;
    const base = {cat: 'Devis', date: d.validite, act: `href="#pilotage-doc-${esc(d.id)}"`};
    if (n < 0) add_({...base, id: 'dx-' + d.id, niv: 'attention', t: `Devis expiré sans réponse : ${d.numero}`, d: `${cliNom(d.clientId)} · ${eur(G.total(d))} · à relancer ou à classer refusé`});
    else if (n <= c.jDevis) add_({...base, id: 'dv-' + d.id, niv: 'info', t: `Devis bientôt expiré : ${d.numero}`, d: `${cliNom(d.clientId)} · ${eur(G.total(d))} · valable jusqu’au ${ds(d.validite)}`});
  });
  /* prospects */
  live('p_clients').filter(x => PIPE.indexOf(x.etape || PIPE[0]) < 5 && pd(x.prochaine) && pd(x.prochaine) <= t).forEach(x => add_({id: 'pr-' + x.id, niv: 'attention', cat: 'Prospects', date: x.prochaine, t: `À relancer : ${x.nom}`, d: `${x.action || 'Prochaine action'} · prévue ${when(days(x.prochaine))}`, act: `href="#pilotage-client-${esc(x.id)}"`}));
  /* projets */
  live('p_projets').filter(p => !['Terminé', 'Archivé'].includes(p.statut) && pd(p.livraison)).forEach(p => {
    const n = days(p.livraison), base = {cat: 'Projets', date: p.livraison, act: `data-pa="ed" data-pc="p_projets" data-pi="${esc(p.id)}"`, d: `${cliNom(p.clientId) || 'Projet interne'} · ${num(p.avancement)} % · livraison ${when(n)}`};
    if (n < 0) add_({...base, id: 'pj-' + p.id, niv: 'urgent', t: `Projet en retard : ${p.nom}`});
    else if (n <= c.jProj) add_({...base, id: 'pl-' + p.id, niv: 'info', t: `Livraison proche : ${p.nom}`});
  });
  /* dépenses */
  live('p_depenses').filter(x => x.statut === 'À payer' && pd(x.date)).forEach(x => {
    const n = days(x.date), base = {cat: 'Dépenses', date: x.date, act: `data-pa="ed" data-pc="p_depenses" data-pi="${esc(x.id)}"`, d: `${eur(A.ttc(x))} · ${x.description || x.categorie || ''} · ${when(n)}`};
    if (n < 0) add_({...base, id: 'dp-' + x.id, niv: 'urgent', t: `Dépense non payée : ${x.fournisseur}`});
    else if (n <= c.jDep) add_({...base, id: 'dq-' + x.id, niv: 'attention', t: `Dépense à payer : ${x.fournisseur}`});
  });
  const noJ = live('p_depenses').filter(x => pd(x.date)?.getFullYear() === y && !A.blobOk(x.justif) && !x.justifRef);
  if (noJ.length) add_({id: 'jus-' + y, sig: 'jus-' + y + '|' + noJ.length, niv: 'info', cat: 'Dépenses', date: iso(t), t: `${noJ.length} dépense${noJ.length > 1 ? 's' : ''} sans justificatif en ${y}`, d: 'Ajoute la facture d’achat ou note où elle est rangée.', act: 'href="#pilotage-compta" data-sa="ktab-achats"'});
  /* fiscalité */
  [y - 1, y].flatMap(G.urssafRows).filter(p => !p.d && p.b < t).forEach(p => {
    const n = days(iso(p.lim)), base = {cat: 'Fiscalité', date: iso(p.lim), act: `data-ga="decl" data-gv="${esc(p.k)}"`, d: `CA encaissé ${eur(p.ca)} · cotisations estimées ${eur(p.cot)} · date habituelle ${ds(iso(p.lim))}, à vérifier sur ton compte URSSAF`};
    if (n < 0) add_({...base, id: 'ur-' + p.k, niv: 'urgent', t: `Déclaration URSSAF à faire : ${p.l}`});
    else if (n <= c.jEch) add_({...base, id: 'uq-' + p.k, niv: 'attention', t: `Déclaration URSSAF bientôt : ${p.l}`});
  });
  const ech = live('p_echeances').filter(e => e.statut !== 'Fait');
  ech.filter(e => pd(e.date)).forEach(e => {
    const n = days(e.date), base = {cat: 'Fiscalité', date: e.date, act: `data-pa="ed" data-pc="p_echeances" data-pi="${esc(e.id)}"`, d: `${e.organisme || ''}${e.montant !== '' && e.montant != null ? ' · ' + eur(e.montant) : ''} · ${when(n)}`};
    if (n < 0) add_({...base, id: 'ed-' + e.id, niv: 'urgent', t: `Échéance dépassée : ${e.libelle}`});
    else if (n <= c.jEch) add_({...base, id: 'eq-' + e.id, niv: 'attention', t: `Échéance proche : ${e.libelle}`});
  });
  const nd = ech.filter(e => !pd(e.date)).length;
  if (nd) add_({id: 'end', sig: 'end|' + nd, niv: 'info', cat: 'Fiscalité', date: iso(t), t: `${nd} échéance${nd > 1 ? 's' : ''} sans date`, d: 'Reprends les dates sur tes comptes officiels.', act: 'href="#pilotage-compta" data-sa="ktab-echeances"'});
  const F = {...G.FDEF, ...G.FISC()}, ca = CA(new Date(y, 0, 1), new Date(y, 11, 31)), sb = G.prorata(num(F.seuilTva), y), sm = G.prorata(num(F.seuilTvaMaj), y), pl = G.prorata(num(F.plafond), y);
  if (sb && ca > sb) add_({id: 'tva-' + y, niv: 'urgent', cat: 'Fiscalité', date: iso(t), t: ca > sm ? 'Seuil majoré de TVA dépassé' : 'Seuil de base de TVA dépassé', d: `${eur(ca)} encaissés en ${y} : vérifie ta situation avec le service des impôts ou un expert-comptable.`, act: 'href="#pilotage-compta" data-sa="ktab-tva"'});
  else if (sb && ca > sb * 0.8) add_({id: 'tv8-' + y, niv: 'attention', cat: 'Fiscalité', date: iso(t), t: 'Seuil de TVA en approche', d: `${eur(ca)} encaissés sur ${eur(sb)} (seuil de base, estimation).`, act: 'href="#pilotage-compta" data-sa="ktab-tva"'});
  if (pl && ca > pl * 0.9) add_({id: 'pla-' + y, niv: ca > pl ? 'urgent' : 'attention', cat: 'Fiscalité', date: iso(t), t: ca > pl ? 'Plafond de la micro-entreprise dépassé' : 'Plafond de la micro-entreprise en approche', d: `${eur(ca)} encaissés sur ${eur(pl)} (estimation).`, act: 'href="#pilotage-compta" data-sa="ktab-tva"'});
  /* données */
  if (!G.entOk() && G.docs().length) add_({id: 'ent', niv: 'info', cat: 'Données', date: iso(t), t: 'Informations des documents à compléter', d: 'Nom et prénom, adresse et SIREN : sans eux, aucun document ne peut être émis.', act: 'data-ga="ent"'});
  const used = DATA.some(k => live(k).some(x => !x.demo)), last = AST().sauvegarde, n = last ? -days(last) : null;
  if (used && (n == null || n > c.jSauv)) add_({id: 'sv', sig: 'sv|' + (last || ''), niv: G.docs().some(d => d.statut !== 'Brouillon' && !d.demo) ? 'attention' : 'info', cat: 'Données', date: iso(t), t: 'Sauvegarde à faire', d: last ? `Dernière sauvegarde le ${ds(last)}.` : 'Aucune sauvegarde téléchargée pour l’instant.', act: 'data-pa="backup"'});
  (HOOK.alertes || []).forEach(f => { try { f({add_, c, t, days, when}); } catch (e) { console.error(e); } });
  return L.sort((p, q) => RANK[p.niv] - RANK[q.niv] || String(p.date).localeCompare(String(q.date)));
}
const hidden = a => { const s = AST(); return (s.snooze?.[a.id] && s.snooze[a.id] >= iso(today())) || s.ignore?.[a.id] === a.sig; };
const actives = () => alerts().filter(a => !hidden(a));
const fresh = l => { const v = AST().vu || {}; return l.filter(a => v[a.id] !== a.sig); };
async function saveSt(patch, label) { await put('p_reglages', {...AST(), ...patch}, label || 'Alertes', !label); }
HOOK.onBackup = () => saveSt({sauvegarde: iso(today())});
const NIV = {urgent: ['Urgent', 'bad'], attention: ['À traiter', 'wait'], info: ['Information', '']};
const aBtn = (a, l = 'Ouvrir') => /^href=/.test(a.act) ? `<a class="btn sm" ${a.act}>${l}</a>` : `<button class="btn sm" ${a.act}>${l}</button>`;
const aItem = (a, full) => `<li class="sxal sx-${a.niv}"><span class="st ${NIV[a.niv][1]}">${NIV[a.niv][0]}</span><div style="flex:1;min-width:0"><b>${esc(a.t)}</b><div class="small mute">${esc(a.cat)} · ${esc(a.d)}</div></div><div class="row sxact">${aBtn(a)}${full ? (hidden(a) ? `<button class="btn sm" data-sa="unhide" data-sv="${esc(a.id)}">Réafficher</button>` : `<button class="btn sm" data-sa="snooze" data-sv="${esc(a.id)}">Masquer 7 jours</button><button class="btn sm" data-sa="ignore" data-sv="${esc(a.id)}">Ignorer</button>`) : ''}</div></li>`;

/* centre de notifications */
const bell = document.createElement('button');
bell.className = 'pxbell'; bell.type = 'button'; bell.setAttribute('aria-haspopup', 'dialog'); bell.setAttribute('aria-expanded', 'false');
bell.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v3.6L4.3 16a.8.8 0 0 0 .7 1.2h14a.8.8 0 0 0 .7-1.2L18 12.6V9a6 6 0 0 0-6-6Zm-2.2 15.8a2.3 2.3 0 0 0 4.4 0" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg><span class="pxbadge" hidden></span><span class="sr">Notifications</span>';
const panel = document.createElement('section');
panel.className = 'pxpanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Centre de notifications'); panel.hidden = true; panel.tabIndex = -1;
document.body.append(bell, panel);
function badge() {
  const l = actives(), f = fresh(l), b = bell.querySelector('.pxbadge');
  b.hidden = !f.length; b.textContent = f.length > 9 ? '9+' : String(f.length);
  bell.querySelector('.sr').textContent = f.length ? `Notifications : ${f.length} nouvelle${f.length > 1 ? 's' : ''}` : 'Notifications';
  bell.classList.toggle('urg', l.some(a => a.niv === 'urgent'));
  return f;
}
function openPanel() {
  const l = actives(), f = new Set(fresh(l).map(a => a.id));
  panel.innerHTML = `<header><h2>Notifications</h2><button class="btn sm" data-sa="close" aria-label="Fermer">Fermer</button></header>`
    + (l.length ? `<ul class="list">${l.slice(0, 12).map(a => aItem(a).replace('<li class="sxal', `<li class="sxal${f.has(a.id) ? ' new' : ''}`)).join('')}</ul>` : '<p class="mute">Rien à signaler. Tout est à jour.</p>')
    + `<footer><a class="btn sm" href="#pilotage-alertes">Toutes les alertes${l.length > 12 ? ` (${l.length})` : ''}</a></footer>`;
  panel.hidden = false; bell.setAttribute('aria-expanded', 'true'); panel.focus();
  if (f.size) { const vu = {...(AST().vu || {})}; l.forEach(a => { vu[a.id] = a.sig; }); saveSt({vu}); }
}
const closePanel = () => { if (panel.hidden) return; panel.hidden = true; bell.setAttribute('aria-expanded', 'false'); };
bell.addEventListener('click', e => { e.stopPropagation(); panel.hidden ? openPanel() : closePanel(); });
document.addEventListener('click', e => { if (!panel.hidden && !panel.contains(e.target) && e.target !== bell) closePanel(); else if (e.target.closest('.pxpanel a, .pxpanel [data-pa], .pxpanel [data-ga]')) setTimeout(closePanel, 0); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { closePanel(); bell.focus(); } });
let told = false;
HOOK.after = view => {
  const on = view.startsWith('pilotage'); bell.hidden = !on; if (!on) { closePanel(); return; }
  const f = badge();
  if (!told && S.p_reglages.length + S.p_documents.length > 0) { told = true; const u = f.filter(a => a.niv === 'urgent').length; if (f.length) setTimeout(() => toast(`${f.length} nouvelle${f.length > 1 ? 's' : ''} alerte${f.length > 1 ? 's' : ''}${u ? ` dont ${u} urgente${u > 1 ? 's' : ''}` : ''} : touche la cloche.`), 900); }
};

/* tableau de bord : bloc « À surveiller » */
HOOK.watchBox = () => {
  const l = actives(); if (!l.length) return '';
  return `<section class="card pxwatch"><div class="row" style="justify-content:space-between"><h2>À surveiller</h2><a class="lnk" href="#pilotage-alertes">Toutes les alertes (${l.length})</a></div><ul class="list">${l.slice(0, 6).map(a => aItem(a)).join('')}</ul></section>`;
};

/* fiche client : devis, factures et documents */
HOOK.fiche = c => {
  const dl = G.docs().filter(d => d.clientId === c.id).sort((p, q) => String(q.date).localeCompare(String(p.date)));
  const fl = live('p_fichiers').filter(f => f.clientId === c.id);
  return `<div class="g2" style="margin-top:16px"><div class="card"><div class="row" style="justify-content:space-between"><h2>Devis et factures</h2><button class="btn sm" data-ga="new" data-gv="devis" data-gc="${esc(c.id)}">+ Devis</button></div>${dl.length ? `<ul class="list">${dl.map(d => `<li><div style="flex:1"><a href="#pilotage-doc-${esc(d.id)}"><b>${esc(G.titre(d))}</b></a><div class="small mute">${esc(ds(d.date))} · ${esc(eur(G.total(d)))}</div></div>${G.tag(d)}</li>`).join('')}</ul>` : '<p class="mute">Aucun devis ni facture pour ce client.</p>'}</div>
    <div class="card"><div class="row" style="justify-content:space-between"><h2>Documents</h2>${nb('p_fichiers', 'Document', {clientId: c.id, date: iso(today()), categorie: 'Document client'}, 'btn sm')}</div>${fl.length ? `<ul class="list">${fl.map(f => `<li><div style="flex:1"><b>${esc(f.nom)}</b><div class="small mute">${esc([f.categorie, ds(f.date)].filter(Boolean).join(' · '))}</div></div>${A.blobOk(f.justif) ? `<a class="btn sm" href="${esc(f.justif)}" target="_blank" rel="noopener">Ouvrir</a>` : linkOk(f.lien) ? `<a class="btn sm" href="${esc(f.lien)}" target="_blank" rel="noopener noreferrer">Lien</a>` : ''}${edb('p_fichiers', f.id)}</li>`).join('')}</ul>` : '<p class="mute">Aucun document rangé pour ce client.</p>'}</div></div>`;
};

/* page des alertes */
FX.x_alertes = {col: 'p_reglages', t: 'réglages des alertes', help: 'Combien de jours à l’avance te prévenir, et quelles familles d’alertes afficher. Les alertes restent dans la page : rien n’est envoyé.', f: [
  ['jFact', 'Échéance d’une facture : prévenir … jours avant', 'number', null, {min: 0, max: 60}], ['jDevis', 'Fin de validité d’un devis : jours avant', 'number', null, {min: 0, max: 60}],
  ['jProj', 'Livraison et étapes d’un projet : jours avant', 'number', null, {min: 0, max: 60}], ['jDep', 'Dépense à payer : jours avant', 'number', null, {min: 0, max: 60}],
  ['jEch', 'Échéances fiscales et URSSAF : jours avant', 'number', null, {min: 0, max: 120}], ['jSauv', 'Rappel de sauvegarde après … jours', 'number', null, {min: 1, max: 365}],
  ...ACATS.map(c => ['c_' + c, 'Alertes « ' + c + ' »', 'select', ['Activées', 'Désactivées']])]};
V['pilotage-alertes'] = () => {
  const all = alerts(), act = all.filter(a => !hidden(a)), hid = all.filter(hidden);
  const base = P.atab === 'masquees' ? hid : act, l = base.filter(a => P.acat === 'Toutes' || a.cat === P.acat);
  const cnt = k => act.filter(a => a.niv === k).length;
  const off = ACATS.filter(c => !catOn(c));
  return hd('Alertes', 'Tout ce qui demande ton attention, calculé à partir de tes données. Les alertes disparaissent seules quand la situation est réglée.', `<button class="btn" data-dl="cfg">Délais des projets</button><button class="btn" data-sa="cfg">Réglages des alertes</button>`)
    + demoBanner()
    + `<section class="tiles2">${tile('Urgentes', cnt('urgent'), 'Retards et dates dépassées')}${tile('À traiter', cnt('attention'), 'Dans les prochains jours')}${tile('Informations', cnt('info'), 'À garder en tête')}${tile('Masquées', hid.length, 'Masquées ou ignorées')}</section>`
    + (off.length ? `<p class="small mute">Désactivées : ${esc(off.join(', '))}.</p>` : '')
    + `<div class="pxtabs" role="tablist"><button role="tab" data-sa="atab" data-sv="actives" aria-selected="${P.atab === 'actives'}">Actives (${act.length})</button><button role="tab" data-sa="atab" data-sv="masquees" aria-selected="${P.atab === 'masquees'}">Masquées (${hid.length})</button></div>`
    + `<div class="pxbar"><div class="row" role="group" aria-label="Familles">${['Toutes', ...ACATS].filter(c => c === 'Toutes' || base.some(a => a.cat === c)).map(c => `<button class="chip" data-sa="acat" data-sv="${esc(c)}" aria-pressed="${P.acat === c}">${esc(c)}</button>`).join('')}</div></div>`
    + (l.length ? `<ul class="list sxlist">${l.map(a => aItem(a, true)).join('')}</ul>` : emptyBox(P.atab === 'masquees' ? 'Aucune alerte masquée' : 'Rien à signaler', '<p>Tout est à jour pour l’instant.</p>'))
    + `<p class="small mute" style="margin-top:14px">« Masquer 7 jours » la remet en place ensuite. « Ignorer » la cache tant que la situation ne change pas.</p>`;
};

/* ---------- démonstration ---------- */
DEMO.push(({D}) => [
  ['p_fichiers', {id: 'demo-fi1', nom: 'Contrat de création signé (démo)', categorie: 'Contrat signé', clientId: 'demo-c2', projetId: 'demo-p2', date: D(-60), note: 'Exemple fictif, sans fichier'}],
  ['p_fichiers', {id: 'demo-fi2', nom: 'Textes et photos reçus (démo)', categorie: 'Document client', clientId: 'demo-c2', projetId: 'demo-p2', date: D(-40), note: 'Exemple fictif, sans fichier'}],
  ['p_fichiers', {id: 'demo-fi3', nom: 'Attestation d’assurance (démo)', categorie: 'Assurance et banque', date: D(-20), note: 'Exemple fictif, sans fichier'}]]);

/* ---------- événements ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-sa]'); if (!b) return;
  const a = b.dataset.sa, v = b.dataset.sv;
  if (a === 'close') return closePanel();
  if (a === 'fcat' || a === 'atab' || a === 'acat') { P[a] = v; return render(); }
  if (a === 'cfg') return form('x_alertes', {...ADEF, ...AST()});
  if (a.startsWith('ktab-')) { P.ktab = a.slice(5); return; }
  const al = alerts().find(x => x.id === v); if (!al && a !== 'unhide') return;
  const s = AST();
  if (a === 'snooze') { await saveSt({snooze: {...(s.snooze || {}), [v]: iso(add(today(), 7))}}); toast('Alerte masquée 7 jours.'); }
  if (a === 'ignore') { await saveSt({ignore: {...(s.ignore || {}), [v]: al.sig}}); toast('Alerte ignorée tant que la situation ne change pas.'); }
  if (a === 'unhide') { const sn = {...(s.snooze || {})}, ig = {...(s.ignore || {})}; delete sn[v]; delete ig[v]; await saveSt({snooze: sn, ignore: ig}); }
});
document.addEventListener('change', e => { if (e.target.id === 'sx_cli') { P.fcli = e.target.value; render(); } });
});
