/* Pilotage Création Perlyx : délais des projets, jalons et agenda automatique (30/12/2026).
   Chargé après pilotage-suivi.js et avant pilotage.js.
   - Réglages « Délais » (p_reglages/delais) : repris des CGV v0.7 (modèle non validé) et de la procédure commerciale ;
     les cases vides restent à fixer par la responsable, rien n'est inventé.
   - Jalons de chaque projet : démarrer après l'acompte encaissé, éléments du client, maquette, retours, validation tacite.
   - Agenda : les dates utiles sont copiées dans le planning (catégorie UNYX, marquées perlyx: 'auto') et tenues à jour.
     Un événement modifié ou supprimé à la main n'est plus touché. Rien n'est envoyé à l'extérieur. */
(window.PilotageExt = window.PilotageExt || []).push(function (A) {
'use strict';
const {S, X, esc, iso, pd, add, today, render, live, num, ds, put, toast, form, FX, HOOK, cliNom} = A;
const G = HOOK.gx;

/* ---------- réglages des délais ---------- */
const DDEF = {dDemarrage: '', dElements: '', dPresentation: '', dCorrections: 10, dTacite: 5, dRelances: '7, 15, 25', agenda: 'Activée'};
const DST = () => S.p_reglages.find(x => x.id === 'delais') || {id: 'delais'};
const DL = () => { const s = DST(), o = {}; for (const k in DDEF) o[k] = s[k] == null ? DDEF[k] : s[k]; return o; };
const nOrNull = v => v === '' || v == null || isNaN(+v) ? null : +v;
FX.x_delais = {col: 'p_reglages', t: 'délais des projets',
  help: 'Ces délais servent aux alertes et à ton agenda. Repris de tes CGV v0.7 (modèle non validé) : retours du client sous 10 jours après une présentation, validation réputée acquise 5 jours ouvrés après une relance écrite. Relances de devis à 7, 15 et 25 jours : ta procédure commerciale, délais proposés à confirmer. Les cases vides sont à fixer par toi : sans elles, l’alerte correspondante ne s’affiche pas.',
  f: [
    ['dDemarrage', 'Démarrer un projet … jours après l’encaissement de l’acompte (vide : le jour même)', 'number', null, {min: 0, max: 120}],
    ['dElements', 'Éléments du client (textes, photos, accès) attendus … jours après le début du projet', 'number', null, {min: 0, max: 120}],
    ['dPresentation', 'Présenter la maquette … jours après la réception des éléments', 'number', null, {min: 0, max: 120}],
    ['dCorrections', 'Retours du client attendus … jours après une présentation (CGV : 10)', 'number', null, {min: 0, max: 60}],
    ['dTacite', 'Validation réputée acquise … jours ouvrés après une relance écrite (CGV : 5)', 'number', null, {min: 0, max: 30}],
    ['dRelances', 'Relances d’un devis sans réponse : jours après son envoi, séparés par des virgules', 'text'],
    ['agenda', 'Ajouter ces dates à mon agenda', 'select', ['Activée', 'Désactivée']]],
  check: (o, errs) => { if (o.dRelances && !/^\s*\d+(\s*[,;]\s*\d+)*\s*$/.test(o.dRelances)) errs.push([document.querySelector('#px_dRelances'), 'Écris des nombres de jours séparés par des virgules, par exemple 7, 15, 25.']); }};
const relances = () => String(DL().dRelances || '').split(/[,;]/).map(x => parseInt(x, 10)).filter(n => n > 0).sort((a, b) => a - b);

/* champs des projets : les dates qui font avancer les jalons */
const pf = FX.p_projets.f, at = pf.findIndex(x => x[0] === 'notes');
pf.splice(at < 0 ? pf.length : at, 0,
  ['elements', 'Éléments du client reçus le', 'date'], ['presentation', 'Dernière présentation au client le', 'date'],
  ['relance', 'Relance écrite pour la validation le', 'date'], ['valide', 'Validation du client reçue le', 'date']);

/* ---------- jalons ---------- */
const ouvres = (d, n) => { const x = new Date(d); let k = 0; while (k < n) { x.setDate(x.getDate() + 1); if (x.getDay() % 6) k++; } return x; };
const days = s => { const d = pd(s); return d ? Math.round((d - today()) / 864e5) : null; };
const projDocs = p => G.docs().filter(d => d.projetId === p.id && d.statut !== 'Brouillon');
function acompteRecu(p) {
  const ac = projDocs(p).filter(d => d.type === 'acompte' && G.reste(d) <= 0.005 && G.total(d) > 0);
  const dates = ac.flatMap(d => live('p_recettes').filter(r => r.docId === d.id && r.statut === 'Encaissée').map(r => r.encaisse || r.date)).filter(pd).sort();
  return dates.length ? dates[dates.length - 1] : '';
}
const devisAccepte = p => projDocs(p).find(d => d.type === 'devis' && d.statut === 'Accepté');
const ouvert = p => !['Terminé', 'Archivé'].includes(p.statut) && !p.demo && !String(p.id).startsWith('demo-');
const act = p => `data-pa="ed" data-pc="p_projets" data-pi="${esc(p.id)}"`;

/* Chaque jalon : clé stable, titre, date, détail, et le niveau d'alerte s'il est passé. */
function jalons(p) {
  const L = [], c = DL(), qui = cliNom(p.clientId) || 'Projet interne', tj = iso(today());
  const J = (k, t, date, d, late, niv) => date && L.push({k: k + '-' + p.id, t, date, d: qui + ' · ' + d, late, niv: date < tj ? late : niv, act: act(p), cat: 'Projets'});
  const recu = acompteRecu(p), dv = devisAccepte(p);
  if (recu && ['À planifier', 'En attente'].includes(p.statut)) {
    const dd = iso(add(pd(recu), nOrNull(c.dDemarrage) || 0));
    J('dem', `Démarrer le projet : ${p.nom}`, dd, `acompte encaissé le ${ds(recu)}, passe le projet « En cours » et note sa date de début`, 'attention', dd <= tj ? 'attention' : 'info');
  }
  const debut = p.debut && !['À planifier', 'En attente'].includes(p.statut) ? p.debut : '';
  if (debut && !p.elements && nOrNull(c.dElements) != null) {
    const de = iso(add(pd(debut), +c.dElements));
    J('elt', de < tj ? `Éléments du client en retard : ${p.nom}` : `Éléments du client attendus : ${p.nom}`, de, de < tj ? 'relance le client, puis note la date de réception dans le projet' : 'textes, photos et accès à recevoir', 'urgent', 'info');
  }
  if (p.elements && !p.presentation && !p.valide && nOrNull(c.dPresentation) != null) {
    const dp = iso(add(pd(p.elements), +c.dPresentation));
    J('pre', `Présenter la maquette : ${p.nom}`, dp, `éléments reçus le ${ds(p.elements)}`, 'urgent', 'info');
  }
  if (p.presentation && !p.valide && !p.relance && nOrNull(c.dCorrections) != null) {
    const dc = iso(add(pd(p.presentation), +c.dCorrections));
    J('ret', dc < tj ? `Relancer par écrit pour la validation : ${p.nom}` : `Retours du client attendus : ${p.nom}`, dc, dc < tj ? `présentation du ${ds(p.presentation)} sans retour dans le délai des CGV ; note la date de ta relance écrite dans le projet` : `présentation du ${ds(p.presentation)}, retours dans les ${c.dCorrections} jours`, 'attention', 'info');
  }
  if (p.relance && !p.valide && nOrNull(c.dTacite) != null) {
    const dt = iso(ouvres(pd(p.relance), +c.dTacite));
    J('tac', `Validation réputée acquise : ${p.nom}`, dt, `${c.dTacite} jours ouvrés après ta relance du ${ds(p.relance)} (jours fériés non comptés à part : vérifie la date)`, 'attention', 'info');
  }
  if (!p.livraison && dv && num(dv.delai) > 0 && (debut || recu)) {
    const li = iso(add(pd(debut || recu), Math.round(num(dv.delai) * 7)));
    L.push({k: 'liv-' + p.id, t: `Livraison indicative : ${p.nom}`, date: li, d: `${qui} · ${dv.delai} semaine(s) prévues au devis ${dv.numero}, si les contenus sont arrivés ; note la livraison prévue dans le projet`, cat: 'Projets', act: act(p), agendaSeul: 1});
  }
  return L;
}
function relancesDevis() {
  const L = [], st = relances(), tj = iso(today());
  G.docs().filter(d => d.type === 'devis' && d.statut === 'Émis' && !d.reponse && pd(d.date) && !d.demo && !String(d.id).startsWith('demo-')).forEach(d => st.forEach((n, i) => {
    const dt = iso(add(pd(d.date), n));
    L.push({k: `drl${n}-` + d.id, t: `Relancer le devis ${d.numero} (relance ${i + 1})`, date: dt, d: `${cliNom(d.clientId)} · envoyé le ${ds(d.date)}, sans réponse`, cat: 'Devis', act: `href="#pilotage-doc-${esc(d.id)}"`, step: i, nSteps: st.length, did: d.id});
  }));
  return L;
}

/* ---------- alertes ---------- */
(HOOK.alertes = HOOK.alertes || []).push(({add_, c, t}) => {
  const lim = iso(add(t, c.jProj));
  live('p_projets').filter(ouvert).flatMap(jalons).filter(j => !j.agendaSeul && j.date <= lim)
    .forEach(j => add_({id: 'jl-' + j.k, sig: 'jl-' + j.k + '|' + j.date + '|' + j.t, niv: j.niv, cat: j.cat, date: j.date, t: j.t, d: j.d, act: j.act}));
  /* une seule alerte par devis : la dernière relance arrivée à échéance */
  const tj = iso(t), last = {};
  relancesDevis().filter(r => r.date <= tj).forEach(r => { last[r.did] = r; });
  Object.values(last).forEach(r => add_({id: 'drl-' + r.did, sig: 'drl-' + r.did + '|' + r.step, niv: 'attention', cat: 'Devis', date: r.date, t: r.t, d: r.d + (r.step + 1 === r.nSteps ? ' · dernière relance prévue' : ''), act: r.act}));
});

/* ---------- agenda automatique ---------- */
const NOTE = 'Ajouté par Pilotage Perlyx. Tu peux le déplacer, le modifier ou le supprimer : il ne sera alors plus mis à jour.';
const evId = k => 'px-' + String(k).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 120);
function voulus() {
  const L = [], tj = iso(today()), y = today().getFullYear(), keep = d => d && d >= iso(add(today(), -7));
  live('p_projets').filter(ouvert).forEach(p => {
    jalons(p).forEach(j => L.push([j.k, j.t, j.date, j.d]));
    if (pd(p.livraison)) L.push(['lp-' + p.id, `Livraison prévue : ${p.nom}`, p.livraison, `${cliNom(p.clientId) || 'Projet interne'} · avancement ${num(p.avancement)} %`]);
  });
  relancesDevis().forEach(r => L.push([r.k, r.t, r.date, r.d]));
  G.docs().filter(d => !d.demo && !String(d.id).startsWith('demo-')).forEach(d => {
    if (d.type === 'devis' && d.statut === 'Émis' && pd(d.validite)) L.push(['dv-' + d.id, `Fin de validité du devis ${d.numero}`, d.validite, cliNom(d.clientId)]);
    if (G.isFact(d) && d.statut !== 'Brouillon' && G.reste(d) > 0.005 && pd(d.echeance)) L.push(['fe-' + d.id, `Échéance de la facture ${d.numero}`, d.echeance, `${cliNom(d.clientId)} · à encaisser`]);
  });
  [y - 1, y].flatMap(G.urssafRows).filter(p => !p.d).forEach(p => L.push(['ur-' + p.k, `Déclaration URSSAF : ${p.l}`, iso(p.lim), 'Date habituelle, à vérifier sur ton compte URSSAF']));
  live('p_echeances').filter(e => e.statut !== 'Fait' && pd(e.date) && !e.demo).forEach(e => L.push(['ec-' + e.id, e.libelle || 'Échéance', e.date, e.organisme || '']));
  const out = new Map();
  L.filter(x => keep(x[2])).forEach(([k, titre, date, d]) => out.set(evId(k), {titre, date, note: (d ? d + '\n' : '') + NOTE}));
  return out;
}
const sigOf = e => [e.titre, e.date, e.note || ''].join('|');
let busy = false, timer = 0;
async function sync() {
  if (busy || !X.isReady?.() || DL().agenda === 'Désactivée') return;
  const db = X.db(); if (!db) return;
  busy = true;
  try {
    const want = voulus(), mine = new Map(S.events.filter(e => e.perlyx === 'auto').map(e => [e.id, e]));
    const st = S.p_reglages.find(x => x.id === 'agenda') || {id: 'agenda'}, ecrits = {...(st.ecrits || {})};
    const old = iso(add(today(), -7)); let n = 0, chg = false;
    for (const [id, w] of want) {
      const autre = S.events.find(e => e.id === id && e.perlyx !== 'auto'); if (autre) continue; /* repris à la main dans l’agenda */
      const ex = mine.get(id), body = {titre: w.titre, cat: 'UNYX', date: w.date, debut: '', fin: '', lieu: '', rebours: 'Non', recur: 'Aucune', note: w.note, perlyx: 'auto'};
      const sg = sigOf(body);
      if (!ex) {
        if (ecrits[id] && ecrits[id] === sg) continue; /* supprimé à la main : on ne le remet pas tant que rien ne change */
        await db.doc('events/' + id).set({...body, sig: sg}); ecrits[id] = sg; n++; chg = true; continue;
      }
      if (sigOf(ex) !== ex.sig) continue; /* modifié à la main : on n'y touche plus */
      if (ex.sig !== sg) { await db.doc('events/' + id).set({...body, sig: sg}); ecrits[id] = sg; n++; chg = true; }
    }
    for (const [id, ex] of mine) {
      if (want.has(id) || sigOf(ex) !== ex.sig || String(ex.date) < old) continue; /* modifiés à la main ou anciens : gardés */
      await db.doc('events/' + id).delete(); delete ecrits[id]; n++; chg = true;
    }
    for (const id of Object.keys(ecrits)) if (!want.has(id) && !mine.has(id)) { delete ecrits[id]; chg = true; }
    if (chg) await put('p_reglages', {...st, ecrits, maj: new Date().toISOString()}, 'Agenda', true);
    if (n) console.info(`Agenda Perlyx : ${n} date(s) mise(s) à jour.`);
  } catch (e) { console.error('Agenda Perlyx', e); }
  busy = false;
}
HOOK.syncAgenda = sync;
const prevAfter = HOOK.after;
HOOK.after = view => { prevAfter?.(view); clearTimeout(timer); timer = setTimeout(sync, 2500); };

/* ---------- boutons ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('[data-dl]'); if (!b) return;
  if (b.dataset.dl === 'cfg') form('x_delais', {...DDEF, ...DST()});
});
});
