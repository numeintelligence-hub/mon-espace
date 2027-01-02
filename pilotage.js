/* Pilotage Création Perlyx : tableau de bord d'entreprise, lot 1.
   Chargé par index.html, qui appelle window.Pilotage(X) et affiche ses vues.
   Données : collections p_* de la base privée de la page. Rien n'est envoyé ailleurs. */
window.Pilotage = function (X) {
'use strict';
const {S, V, esc, eur, iso, pd, add, today, uid, MOIS, $} = X;
const render = () => X.render();
const COLS = ['p_clients', 'p_recettes', 'p_depenses', 'p_mouvements', 'p_projets', 'p_reglages', 'p_historique'];
const DATA = ['p_clients', 'p_recettes', 'p_depenses', 'p_mouvements', 'p_projets'];

/* ---------- outils ---------- */
const live = c => (S[c] || []).filter(x => !x.corbeille);
const num = v => { const n = Number(v); return isFinite(n) ? n : 0; };
const sum = (l, f) => l.reduce((s, x) => s + num(f(x)), 0);
const monday = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const inR = (s, a, b) => { const d = pd(s); return !!d && d >= a && d <= b; };
const ds = s => { const d = pd(s); return d ? d.toLocaleDateString('fr-FR', {day: '2-digit', month: '2-digit', year: 'numeric'}) : ''; };
const pct = v => isFinite(v) ? (v * 100).toLocaleString('fr-FR', {maximumFractionDigits: 1}) + ' %' : '–';
const kE = v => Math.abs(v) >= 1000 ? (v / 1000).toLocaleString('fr-FR', {maximumFractionDigits: 1}) + ' k€' : Math.round(v).toLocaleString('fr-FR') + ' €';
const attr = o => esc(JSON.stringify(o));
const blobOk = u => /^\/_blob\/[\w-]+$/.test(String(u || ''));
const MC = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const C1 = 'var(--c1)', C2 = 'var(--c2)';

/* ---------- listes ---------- */
const PIPE = ['Nouveau prospect', 'Premier contact', 'Rendez-vous', 'Devis envoyé', 'Négociation', 'Client gagné', 'Client perdu'];
const PSTAT = ['À planifier', 'En attente', 'En cours', 'En validation', 'Terminé', 'Archivé'];
const DCAT = ['Logiciels et abonnements', 'Hébergement et noms de domaine', 'Matériel informatique', 'Publicité et communication', 'Formation', 'Banque et assurance', 'Déplacements', 'Sous-traitance', 'Fournitures', 'Frais administratifs', 'Autre'];
const MODES = ['Virement', 'Carte bancaire', 'Chèque', 'Espèces', 'PayPal', 'Autre'];
const RSTAT = ['En attente', 'Encaissée', 'Annulée'];
const MVT = {'Apport personnel': 1, 'Retrait personnel': -1, 'Cotisations URSSAF payées': -1, 'Impôt payé': -1, 'Autre entrée': 1, 'Autre sortie': -1};
const SOURCES = ['', 'Instagram', 'Bouche-à-oreille', 'Recommandation', 'Site internet', 'Démarchage', 'Salon ou événement', 'Autre'];
const HOOK = {}, CHARTS = {}, ROUTES = [['pilotage-client-', 'pilotage-clients']], DEMO = [], LIBX = {};
const LBL = {p_clients: 'Client', p_recettes: 'Recette', p_depenses: 'Dépense', p_mouvements: 'Mouvement', p_projets: 'Projet', p_reglages: 'Réglages', p_historique: 'Historique'};

/* ---------- réglages et calculs ---------- */
const RG = () => S.p_reglages.find(x => x.id === 'main') || {};
const taux = (at = today()) => { const f = S.p_reglages.find(x => x.id === 'fiscal') || {}; const t = RG().taux, base = t === '' || t == null ? 25.6 : num(t); if (f.acre === 'Oui' && (!f.acreFin || pd(f.acreFin) >= at)) return Math.round(base * (f.partAcre === '' || f.partAcre == null ? 75 : num(f.partAcre))) / 100; return base; };
const delai = () => { const t = RG().delai; return t === '' || t == null ? 30 : num(t); };
const cli = id => S.p_clients.find(x => x.id === id);
const cliNom = id => cli(id)?.nom || '';
const prj = id => S.p_projets.find(x => x.id === id);
const recs = () => live('p_recettes').filter(r => r.statut !== 'Annulée');
const encDate = r => r.statut === 'Encaissée' ? (r.encaisse || r.date) : '';
const echeance = r => pd(r.echeance) || (pd(r.date) ? add(pd(r.date), delai()) : null);
const retard = r => r.statut === 'En attente' && !!echeance(r) && echeance(r) < today();
const ttc = d => d.ttc !== '' && d.ttc != null ? num(d.ttc) : num(d.ht) + num(d.tva);
const CA = (a, b) => sum(recs().filter(r => inR(encDate(r), a, b)), r => r.montant);
const FACT = (a, b) => sum(recs().filter(r => inR(r.date, a, b)), r => r.montant);
const DEP = (a, b) => sum(live('p_depenses').filter(d => inR(d.date, a, b)), ttc);
const COT = (a, b) => CA(a, b) * taux() / 100;
const RES = (a, b) => CA(a, b) - DEP(a, b) - COT(a, b);
const attente = () => recs().filter(r => r.statut === 'En attente');
function treso(at = today()) {
  const g = RG(); if (g.solde === '' || g.solde == null) return null;
  const d0 = pd(g.dateSolde) || new Date(2000, 0, 1);
  const e = sum(recs().filter(r => inR(encDate(r), d0, at)), r => r.montant);
  const s = sum(live('p_depenses').filter(d => d.statut === 'Payée' && inR(d.paye || d.date, d0, at)), ttc);
  const m = sum(live('p_mouvements').filter(x => inR(x.date, d0, at)), x => (MVT[x.type] || 0) * num(x.montant));
  return num(g.solde) + e - s + m;
}
const prospects = () => live('p_clients').filter(c => PIPE.indexOf(c.etape || PIPE[0]) < 5);
const offert = p => p && p.offert === 'Oui';
const enCours = () => live('p_projets').filter(p => ['En cours', 'En validation'].includes(p.statut));
const devisAtt = () => HOOK.devisAtt ? HOOK.devisAtt() : live('p_clients').filter(c => ['Devis envoyé', 'Négociation'].includes(c.etape));
const ouvert = p => !['Terminé', 'Archivé'].includes(p.statut);
const projLate = p => ouvert(p) && !!pd(p.livraison) && pd(p.livraison) < today();
const caClient = id => sum(recs().filter(r => r.clientId === id && r.statut === 'Encaissée'), r => r.montant);
const factProjet = id => sum(recs().filter(r => r.projetId === id), r => r.montant);
function actifs() {
  const t = today(), y1 = add(t, -365);
  return live('p_clients').filter(c => c.etape === 'Client gagné' && (
    recs().some(r => r.clientId === c.id && inR(r.date, y1, t)) ||
    live('p_projets').some(p => p.clientId === c.id && ouvert(p)) ||
    inR(c.etapeDate || String(c.cree || '').slice(0, 10), y1, t)));
}
function conv() {
  const l = live('p_clients'), g = l.filter(c => c.etape === 'Client gagné').length, p = l.filter(c => c.etape === 'Client perdu').length;
  return g + p ? g / (g + p) : NaN;
}

/* ---------- périodes ---------- */
const P = {per: 'mois', ref: today(), ftab: 'synthese', ctab: 'pipeline', cf: 'Tous', pf: 'Actifs', dtab: 'reglages', q: {}};
function rng(per = P.per, ref = P.ref) {
  const y = ref.getFullYear(), m = ref.getMonth();
  if (per === 'jour') return [new Date(y, m, ref.getDate()), new Date(y, m, ref.getDate())];
  if (per === 'semaine') { const a = monday(ref); return [a, add(a, 6)]; }
  if (per === 'trimestre') { const q = Math.floor(m / 3) * 3; return [new Date(y, q, 1), new Date(y, q + 3, 0)]; }
  if (per === 'annee') return [new Date(y, 0, 1), new Date(y, 11, 31)];
  return [new Date(y, m, 1), new Date(y, m + 1, 0)];
}
function shifted(n, per = P.per, ref = P.ref) {
  const y = ref.getFullYear(), m = ref.getMonth();
  if (per === 'jour') return add(ref, n);
  if (per === 'semaine') return add(ref, 7 * n);
  if (per === 'trimestre') return new Date(y, m + 3 * n, 1);
  if (per === 'annee') return new Date(y + n, 0, 1);
  return new Date(y, m + n, 1);
}
function perLabel() {
  const [a, b] = rng(), y = a.getFullYear();
  if (P.per === 'jour') return a.toLocaleDateString('fr-FR', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'});
  if (P.per === 'semaine') return 'Semaine du ' + a.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long'}) + ' au ' + b.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
  if (P.per === 'trimestre') { const q = Math.floor(a.getMonth() / 3) + 1; return (q === 1 ? '1er' : q + 'e') + ' trimestre ' + y; }
  if (P.per === 'annee') return 'Année ' + y;
  return MOIS[a.getMonth()].replace(/^./, c => c.toUpperCase()) + ' ' + y;
}
const PREV = {jour: 'la veille', semaine: 'la semaine précédente', mois: 'le mois précédent', trimestre: 'le trimestre précédent', annee: 'l’année précédente'};

/* ---------- messages et confirmations ---------- */
const tst = document.createElement('div'); tst.className = 'pxtoast'; tst.setAttribute('role', 'status'); document.body.append(tst);
function toast(t) { tst.textContent = t; tst.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => tst.classList.remove('on'), 4200); }
const tip = document.createElement('div'); tip.className = 'pxtip'; tip.setAttribute('aria-hidden', 'true'); document.body.append(tip);
const dlg = () => $('#dlg');
function ask(title, html, ok = 'Confirmer', danger = false) {
  return new Promise(res => {
    const d = dlg(); let done = false;
    d.innerHTML = `<form id="pxa" class="pxform"><h2>${esc(title)}</h2><div>${html}</div><div class="row"><button class="btn main${danger ? ' danger' : ''}" type="submit">${esc(ok)}</button><button class="btn" type="button" id="pxno">Annuler</button></div></form>`;
    const fin = v => { if (done) return; done = true; if (d.open) d.close(); res(v); };
    $('#pxa').onsubmit = e => { e.preventDefault(); fin(true); };
    $('#pxno').onclick = () => fin(false);
    d.addEventListener('close', () => fin(false), {once: true});
    d.showModal();
  });
}

/* ---------- base : enregistrement, historique, corbeille ---------- */
const lib = (c, o) => LIBX[c] ? LIBX[c](o) : c === 'p_depenses' ? [o.fournisseur, o.description].filter(Boolean).join(' · ')
  : c === 'p_recettes' ? [o.numero, o.description].filter(Boolean).join(' · ')
  : c === 'p_mouvements' ? [o.type, eur(o.montant)].join(' · ')
  : c === 'p_reglages' ? 'Réglages ' + ({main: 'du pilotage', entreprise: 'des documents', fiscal: 'fiscaux'}[o.id] || '') : (o.nom || 'Sans nom');
const SKIP = new Set(['id', 'maj', 'cree']);
function diff(a = {}, b = {}) {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (SKIP.has(k)) continue;
    const x = a[k] ?? '', y = b[k] ?? '';
    if (String(x) !== String(y)) out.push({k, av: String(x).slice(0, 140), ap: String(y).slice(0, 140)});
  }
  return out.slice(0, 24);
}
async function log(a, col, ref, l, df = []) {
  const d = X.db(); if (!d) return;
  try { await d.doc('p_historique/' + uid()).set({t: new Date().toISOString(), a, col, ref, lib: String(l || '').slice(0, 160), diff: df}); } catch (e) { /* l'historique ne bloque pas */ }
}
async function put(col, o, action, quiet) {
  const d = X.db(); if (!d) { toast('Base de données indisponible : rien n’a été enregistré.'); return null; }
  const id = o.id || uid(), prev = S[col].find(x => x.id === id), body = {...o}, now = new Date().toISOString();
  delete body.id; body.maj = now; body.cree = prev?.cree || body.cree || now;
  try { await d.doc(col + '/' + id).set(body); }
  catch (e) { toast(e.code === 'quota_exceeded' ? 'Espace plein : rien n’a été enregistré.' : 'Enregistrement impossible (' + (e.code || 'erreur') + ').'); return null; }
  if (!quiet) { const a = action || (prev ? 'Modification' : 'Ajout'); await log(a, col, id, lib(col, body), prev ? diff(prev, body) : []); toast(a + ' enregistrée : ' + lib(col, body)); }
  return id;
}
async function trash(col, id) {
  const it = S[col].find(x => x.id === id); if (!it) return;
  if (!await ask('Mettre à la corbeille ?', `<p>« ${esc(lib(col, it))} » ira dans la corbeille. Tu pourras le restaurer depuis <b>Données et historique</b>.</p>`, 'Mettre à la corbeille')) return;
  await put(col, {...it, corbeille: new Date().toISOString()}, 'Mise à la corbeille');
}
async function restore(col, id) {
  const it = S[col].find(x => x.id === id); if (!it) return;
  const o = {...it}; delete o.corbeille; await put(col, o, 'Restauration');
}
async function purgeDoc(col, it) {
  const d = X.db(); if (!d) return false;
  try { await d.doc(col + '/' + it.id).delete(); } catch (e) { return false; }
  if (it.justifId) { try { const a = await X.assets(); await a?.delete(it.justifId); } catch (e) { /* fichier déjà absent */ } }
  return true;
}
async function purge(col, id) {
  const it = S[col].find(x => x.id === id); if (!it) return;
  if (!await ask('Supprimer définitivement ?', `<p>« ${esc(lib(col, it))} » sera effacé pour de bon, avec son justificatif s’il en a un.</p><p><b>Cette suppression ne peut pas être annulée.</b></p>`, 'Supprimer définitivement', true)) return;
  if (await purgeDoc(col, it)) { await log('Suppression définitive', col, id, lib(col, it)); toast('Supprimé définitivement.'); } else toast('Suppression impossible.');
}
async function emptyTrash() {
  const l = DATA.flatMap(c => S[c].filter(x => x.corbeille).map(x => [c, x]));
  if (!l.length) return;
  if (!await ask('Vider la corbeille ?', `<p>${l.length} élément${l.length > 1 ? 's' : ''} ser${l.length > 1 ? 'ont' : 'a'} effacé${l.length > 1 ? 's' : ''} pour de bon.</p><p><b>Cette suppression ne peut pas être annulée.</b></p>`, 'Vider la corbeille', true)) return;
  let n = 0; for (const [c, x] of l) if (await purgeDoc(c, x)) n++;
  await log('Corbeille vidée', 'p_historique', '', n + ' élément(s) supprimé(s)'); toast(n + ' élément(s) supprimé(s).');
}

/* ---------- formulaires ---------- */
const FX = {
  p_clients: {t: 'client ou prospect', f: [
    ['nom', 'Nom et prénom ou raison sociale', 'text', null, {req: 1}], ['type', 'Type', 'select', ['Professionnel', 'Particulier']],
    ['contact', 'Interlocuteur'], ['email', 'Adresse électronique', 'email'], ['tel', 'Téléphone', 'tel'],
    ['adresse', 'Adresse'], ['cp', 'Code postal'], ['ville', 'Ville'], ['siret', 'SIRET (professionnel)'],
    ['etape', 'Étape commerciale', 'select', PIPE], ['source', 'Origine du contact', 'select', SOURCES],
    ['valeur', 'Montant estimé de l’affaire (€)', 'number', null, {min: 0}],
    ['prochaine', 'Prochaine action le', 'date'], ['action', 'Prochaine action'], ['notes', 'Notes internes', 'textarea']]},
  p_recettes: {t: 'recette', help: 'Sans TVA : « TVA non applicable, article 293 B du CGI ». Le chiffre d’affaires compte ce qui est encaissé, à sa date d’encaissement.', f: [
    ['date', 'Date de la facture ou de la vente', 'date', null, {req: 1}], ['clientId', 'Client', 'client'], ['numero', 'Numéro de facture'],
    ['description', 'Description', 'text', null, {req: 1}], ['montant', 'Montant (€)', 'number', null, {req: 1, min: 0.01}],
    ['mode', 'Mode de paiement', 'select', MODES], ['statut', 'Statut du paiement', 'select', RSTAT], ['encaisse', 'Encaissée le', 'date'],
    ['echeance', 'Date d’échéance', 'date'], ['projetId', 'Projet lié', 'projet'], ['note', 'Note', 'textarea']]},
  p_depenses: {t: 'dépense', help: 'En franchise de TVA, la TVA payée sur tes achats ne se récupère pas : la dépense compte pour son montant TTC.', f: [
    ['date', 'Date', 'date', null, {req: 1}], ['fournisseur', 'Fournisseur', 'text', null, {req: 1}], ['categorie', 'Catégorie', 'select', DCAT],
    ['description', 'Description'], ['ht', 'Montant HT (€)', 'number', null, {req: 1, min: 0}], ['tva', 'TVA (€)', 'number', null, {min: 0}],
    ['ttc', 'Montant TTC (€), calculé', 'number', null, {ro: 1}], ['statut', 'Statut', 'select', ['Payée', 'À payer']], ['paye', 'Payée le', 'date'],
    ['justif', 'Justificatif (image ou PDF)', 'file'], ['justifRef', 'Ou emplacement du justificatif'], ['note', 'Note', 'textarea']]},
  p_mouvements: {t: 'mouvement du compte', help: 'Ni une vente, ni un achat : apports, retraits personnels, cotisations et impôts payés. Ils changent la trésorerie, pas le résultat.', f: [
    ['date', 'Date', 'date', null, {req: 1}], ['type', 'Type', 'select', Object.keys(MVT)], ['montant', 'Montant (€)', 'number', null, {req: 1, min: 0.01}], ['note', 'Note']]},
  p_projets: {t: 'projet', help: 'Site offert (famille, proche) : c’est un cadeau, sans contrepartie. Rien n’est facturé et rien ne compte dans ton chiffre d’affaires. Le budget reste vide ; la valeur normale sert seulement à suivre ce que tu offres.', f: [
    ['nom', 'Nom du projet', 'text', null, {req: 1}], ['clientId', 'Client associé', 'client'],
    ['type', 'Type de prestation', 'select', () => ['', ...new Set((S.u_catalogue || []).map(c => c.nom).filter(Boolean)), 'Autre']],
    ['statut', 'Statut', 'select', PSTAT], ['debut', 'Date de début', 'date'], ['livraison', 'Livraison prévue', 'date'],
    ['offert', 'Site offert (famille, proche)', 'select', ['Non', 'Oui']],
    ['valeur', 'Si offert : valeur normale du site (€), pour mémoire', 'number', null, {min: 0}],
    ['budget', 'Budget (€)', 'number', null, {min: 0}], ['cout', 'Coût estimé (€)', 'number', null, {min: 0}],
    ['avancement', 'Avancement (%)', 'number', null, {min: 0, max: 100}], ['notes', 'Notes', 'textarea'],
    ['docs', 'Documents associés (un par ligne : nom ou lien https)', 'textarea']]},
  p_reglages: {t: 'réglages', help: 'Taux par défaut : 25,6 % (activité libérale BNC, relevé dans ton classeur finance, vérifié le 01/01/2026). À confirmer avec l’URSSAF : c’est une estimation, pas une déclaration.', f: [
    ['solde', 'Solde du compte professionnel au départ (€)', 'number'], ['dateSolde', 'Date de ce solde', 'date'],
    ['taux', 'Taux de cotisations sociales (%)', 'number', null, {min: 0, max: 100}], ['delai', 'Délai de paiement par défaut (jours)', 'number', null, {min: 0, max: 365}]]}
};
function form(col, item = {}, pre = {}) {
  const cfg = FX[col], it = {...pre, ...item}, d = dlg(); col = cfg.col || col;
  const opt = (v, l, sel) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(l)}</option>`;
  const fld = ([k, l, t = 'text', o, r = {}]) => {
    const v = it[k] ?? '', id = 'px_' + k, req = r.req ? ' required aria-required="true"' : '', lab = `<span>${esc(l)}${r.req ? ' <span aria-hidden="true">*</span>' : ''}</span>`;
    if (t === 'select') { const opts = typeof o === 'function' ? o() : o; if (v && !opts.includes(v)) opts.push(v); return `<label>${lab}<select id="${id}">${opts.map(x => opt(x, x || '—', v)).join('')}</select></label>`; }
    if (t === 'client') return `<label>${lab}<select id="${id}">${opt('', '— Aucun —', v)}${live('p_clients').sort((a, b) => String(a.nom).localeCompare(String(b.nom))).map(c => opt(c.id, c.nom, v)).join('')}</select></label>`;
    if (t === 'projet') return `<label>${lab}<select id="${id}">${opt('', '— Aucun —', v)}${live('p_projets').map(p => opt(p.id, p.nom + (p.clientId ? ' · ' + cliNom(p.clientId) : ''), v)).join('')}</select></label>`;
    if (t === 'textarea') return `<label class="full">${lab}<textarea id="${id}">${esc(v)}</textarea></label>`;
    if (t === 'file') return `<label>${lab}<input id="${id}" type="file" accept="image/*,application/pdf">${blobOk(it.justif) ? `<span class="small">Actuel : ${esc(it.justifNom || 'justificatif')}</span>` : ''}</label>`;
    return `<label>${lab}<input id="${id}" type="${t === 'number' ? 'text' : t}" value="${esc(t === 'number' && v !== '' ? String(v).replace('.', ',') : v)}"${t === 'number' ? ' inputmode="decimal"' : ''}${r.ro ? ' readonly tabindex="-1"' : ''}${req}${t === 'email' ? ' autocomplete="off"' : ''}></label>`;
  };
  d.innerHTML = `<form id="pxf" class="pxform" novalidate><h2>${item.id ? 'Modifier' : 'Ajouter'} : ${esc(cfg.t)}</h2>${it.demo ? '<p><span class="tag">Démo</span> Donnée de démonstration</p>' : ''}${cfg.help ? `<p class="small mute">${esc(cfg.help)}</p>` : ''}
  <div class="two">${cfg.f.map(fld).join('')}</div><p class="small mute">* obligatoire</p><p id="pxerr" class="pxerr" role="alert"></p>
  <div class="row" style="justify-content:space-between"><div class="row"><button class="btn main" type="submit" id="pxok">Enregistrer</button><button class="btn" type="button" id="pxcancel">Annuler</button></div>${item.id && col !== 'p_reglages' ? '<button class="btn" type="button" id="pxtrash">Mettre à la corbeille</button>' : ''}</div></form>`;
  d.showModal();
  $('#pxcancel').onclick = () => d.close();
  if ($('#pxtrash')) $('#pxtrash').onclick = () => { d.close(); trash(col, item.id); };
  if (col === 'p_depenses') { const up = () => { $('#px_ttc').value = (Math.round((num($('#px_ht').value.replace(',', '.')) + num($('#px_tva').value.replace(',', '.'))) * 100) / 100).toFixed(2).replace('.', ','); }; $('#px_ht').oninput = up; $('#px_tva').oninput = up; up(); }
  if (col === 'p_recettes') {
    $('#px_statut').onchange = () => { if ($('#px_statut').value === 'Encaissée' && !$('#px_encaisse').value) $('#px_encaisse').value = iso(new Date()); };
    if ($('#px_date').value && !$('#px_echeance').value && !item.id) $('#px_echeance').value = iso(add(pd($('#px_date').value), delai()));
    $('#px_date').onchange = () => { if (!$('#px_echeance').value && $('#px_date').value) $('#px_echeance').value = iso(add(pd($('#px_date').value), delai())); };
  }
  $('#pxf').onsubmit = async e => {
    e.preventDefault();
    const o = {...it}, errs = [];
    for (const [k, l, t = 'text', , r = {}] of cfg.f) {
      if (t === 'file') continue;
      const el = $('#px_' + k); let v = String(el.value).trim(); el.removeAttribute('aria-invalid');
      if (t === 'number') v = v === '' ? '' : Number(v.replace(/\s/g, '').replace(',', '.'));
      if (r.req && v === '') { errs.push([el, `« ${l} » est obligatoire.`]); continue; }
      if (t === 'number' && v !== '') {
        if (!isFinite(v)) errs.push([el, `« ${l} » doit être un nombre.`]);
        else if (r.min != null && v < r.min) errs.push([el, `« ${l} » doit être au moins ${String(r.min).replace('.', ',')}.`]);
        else if (r.max != null && v > r.max) errs.push([el, `« ${l} » ne peut pas dépasser ${r.max}.`]);
      }
      if (t === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errs.push([el, 'L’adresse électronique n’est pas valide.']);
      if (t === 'date' && v && !pd(v)) errs.push([el, `« ${l} » n’est pas une date valide.`]);
      o[k] = v;
    }
    if (col === 'p_recettes') { if (o.statut === 'Encaissée' && !o.encaisse) o.encaisse = iso(new Date()); if (o.statut !== 'Encaissée') o.encaisse = ''; }
    if (col === 'p_depenses') { o.ttc = Math.round((num(o.ht) + num(o.tva)) * 100) / 100; if (o.statut === 'Payée' && !o.paye) o.paye = o.date; if (o.statut !== 'Payée') o.paye = ''; }
    if (col === 'p_projets' && o.debut && o.livraison && o.livraison < o.debut) errs.push([$('#px_livraison'), 'La livraison prévue est avant la date de début.']);
    if (col === 'p_projets' && o.offert === 'Oui' && num(o.budget) > 0) errs.push([$('#px_budget'), 'Un site offert n’a pas de budget : laisse le budget vide et note plutôt sa valeur normale.']);
    if (col === 'p_projets') { delete o.offertRetour; if (o.offert !== 'Oui') o.valeur = ''; }
    if (cfg.check) cfg.check(o, errs);
    if (col === 'p_reglages' && o.solde !== undefined && o.solde !== '' && !o.dateSolde) errs.push([$('#px_dateSolde'), 'Indique la date du solde de départ.']);
    if (col === 'p_clients' && o.etape !== item.etape) o.etapeDate = iso(new Date());
    if (errs.length) { errs.forEach(([el]) => el.setAttribute('aria-invalid', 'true')); $('#pxerr').textContent = errs.map(x => x[1]).join(' '); errs[0][0].focus(); return; }
    const fe = $('#px_justif');
    if (fe && fe.files[0]) {
      const a = await X.assets(); if (!a) { $('#pxerr').textContent = 'L’envoi de fichiers n’est pas disponible ici : note plutôt l’emplacement du justificatif.'; return; }
      const ok = $('#pxok'); ok.disabled = true; ok.textContent = 'Envoi du justificatif…';
      try { const f = fe.files[0], up = await a.upload(f), old = item.justifId; o.justif = '/_blob/' + up.id; o.justifId = up.id; o.justifNom = f.name.slice(0, 120); if (old && old !== up.id) { try { await a.delete(old); } catch (x) { /* ancien fichier déjà absent */ } } }
      catch (x) { ok.disabled = false; ok.textContent = 'Enregistrer'; $('#pxerr').textContent = x?.code === 'unsupported_type' ? 'Ce type de fichier n’est pas accepté (image ou PDF).' : 'Le justificatif n’a pas pu être envoyé.'; return; }
    }
    d.close();
    const nid = await put(col, o);
    if (nid && cfg.after) await cfg.after({...o, id: nid});
  };
}

/* ---------- graphiques (SVG dessinés à la largeur réelle) ---------- */
function scale(mn, mx) {
  if (mn === 0 && mx === 0) return [0, 100, 25];
  const raw = (mx - mn) / 4, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(s => s * mag).find(s => s >= raw);
  let lo = Math.floor(mn / step) * step, hi = Math.ceil(mx / step) * step; if (hi === lo) hi = lo + step;
  return [lo, hi, step];
}
const barPath = (x, y0, y1, w) => {
  const h = Math.abs(y0 - y1), r = Math.min(4, h, w / 2); if (h < 0.5) return '';
  return y1 < y0 ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
    : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
};
function axes(W, H, pl, pr, pt, pb, lo, hi, step, Y) {
  let s = '';
  for (let v = lo; v <= hi + step / 2; v += step) { const y = Y(v); s += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" class="${Math.abs(v) < 1e-9 ? 'zero' : 'grid'}"/><text x="${pl - 8}" y="${y}" text-anchor="end" dominant-baseline="central" class="ax">${esc(kE(v))}</text>`; }
  return s;
}
function labelsX(W, n, X_, labels, H, pb) {
  const every = W / n < 34 ? 3 : W / n < 52 ? 2 : 1;
  return labels.map((l, i) => i % every ? '' : `<text x="${X_(i)}" y="${H - pb + 18}" text-anchor="middle" class="ax">${esc(l)}</text>`).join('');
}
function barChart(el, o) {
  const W = Math.max(280, el.clientWidth), H = 230, pl = 62, pr = 8, pt = 12, pb = 28, n = o.labels.length, ns = o.series.length;
  const all = o.series.flatMap(s => s.v), [lo, hi, step] = scale(Math.min(0, ...all), Math.max(0, ...all));
  const Y = v => pt + (hi - v) / (hi - lo) * (H - pt - pb), band = (W - pl - pr) / n, gap = 2;
  const bw = Math.max(4, Math.min(26, (band * 0.72 - gap * (ns - 1)) / ns)), grp = ns * bw + (ns - 1) * gap;
  const Xc = i => pl + i * band + band / 2;
  let s = axes(W, H, pl, pr, pt, pb, lo, hi, step, Y);
  o.labels.forEach((l, i) => {
    o.series.forEach((se, k) => { const x = Xc(i) - grp / 2 + k * (bw + gap); s += `<path class="bar" d="${barPath(x, Y(0), Y(se.v[i]), bw)}" style="fill:${se.c}"/>`; });
    const t = (o.full ? o.full[i] : l) + ' : ' + o.series.map(se => (ns > 1 ? se.n + ' ' : '') + eur(se.v[i])).join(' · ');
    s += `<rect class="hit" x="${pl + i * band}" y="${pt}" width="${band}" height="${H - pt - pb}" data-tip="${esc(t)}" tabindex="0" role="img" aria-label="${esc(t)}"${o.click ? ` data-pa="${o.click}" data-pv="${i}"` : ''}/>`;
  });
  s += labelsX(W, n, Xc, o.labels, H, pb);
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="pxsvg">${s}</svg>`;
}
function lineChart(el, o) {
  const W = Math.max(280, el.clientWidth), H = 210, pl = 62, pr = 16, pt = 14, pb = 28, n = o.labels.length, v = o.v;
  const [lo, hi, step] = scale(Math.min(0, ...v), Math.max(0, ...v));
  const Y = y => pt + (hi - y) / (hi - lo) * (H - pt - pb), Xc = i => n === 1 ? (W + pl - pr) / 2 : pl + 10 + i * (W - pl - pr - 20) / (n - 1);
  let s = axes(W, H, pl, pr, pt, pb, lo, hi, step, Y);
  s += `<path class="ln" d="${v.map((y, i) => (i ? 'L' : 'M') + Xc(i) + ',' + Y(y)).join('')}" style="stroke:${o.c || C1}"/>`;
  v.forEach((y, i) => {
    const t = (o.full ? o.full[i] : o.labels[i]) + ' : ' + eur(y) + (o.extra ? o.extra(i) : '');
    s += `<circle cx="${Xc(i)}" cy="${Y(y)}" r="4" style="fill:${y < 0 ? 'var(--danger)' : (o.c || C1)}" class="pt"/>`;
    const w = n === 1 ? 60 : (W - pl - pr - 20) / (n - 1);
    s += `<rect class="hit" x="${Xc(i) - w / 2}" y="${pt}" width="${w}" height="${H - pt - pb}" data-tip="${esc(t)}" tabindex="0" role="img" aria-label="${esc(t)}"/>`;
  });
  s += labelsX(W, n, Xc, o.labels, H, pb);
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="pxsvg">${s}</svg>`;
}
function hbars(rows, color = C1, fmt = eur) {
  if (!rows.length) return '<p class="mute small">Rien à afficher pour l’instant.</p>';
  const mx = Math.max(1e-9, ...rows.map(r => Math.abs(r.v)));
  return `<ul class="hb">${rows.map(r => `<li data-tip="${esc(r.l + ' : ' + fmt(r.v))}"><span class="hbl">${esc(r.l)}</span><span class="hbt"><i style="width:${Math.max(r.v ? 2 : 0, Math.abs(r.v) / mx * 100)}%;background:${r.c || color}"></i></span><b>${esc(fmt(r.v))}</b></li>`).join('')}</ul>`;
}
let CD = {};
function months(y) { return MOIS.map((m, i) => { const a = new Date(y, i, 1), b = new Date(y, i + 1, 0), ca = CA(a, b), dep = DEP(a, b); return {m, i, ca, dep, fa: FACT(a, b), res: ca - dep, cot: ca * taux() / 100}; }); }
function drawOne(el) {
  if (CHARTS[el.dataset.chart]) return CHARTS[el.dataset.chart](el);
  const k = el.dataset.chart, full = MOIS.map(m => m.replace(/^./, c => c.toUpperCase()) + ' ' + CD.y);
  if (!CD.m && k !== 'fc') return;
  if (k === 'ca12') barChart(el, {labels: MC, full, series: [{n: 'Encaissé', c: C1, v: CD.m.map(x => x.ca)}], click: 'mon'});
  if (k === 'rd12') barChart(el, {labels: MC, full, series: [{n: 'Recettes', c: C1, v: CD.m.map(x => x.ca)}, {n: 'Dépenses', c: C2, v: CD.m.map(x => x.dep)}]});
  if (k === 'renta') lineChart(el, {labels: MC, full, v: CD.m.map(x => x.res), extra: i => CD.m[i].ca ? ' · marge ' + pct(CD.m[i].res / CD.m[i].ca) : ''});
  if (k === 'fc' && CD.fc) lineChart(el, {labels: CD.fc.map(x => x.court), full: CD.fc.map(x => x.m), v: CD.fc.map(x => x.bal), c: C2});
}
const ro = new ResizeObserver(es => es.forEach(en => drawOne(en.target)));

/* ---------- éléments communs ---------- */
const hd = (t, p, btn = '') => `<div class="head"><div><p class="pxk">Pilotage · Création Perlyx</p><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div><div class="row">${btn}</div></div>`;
const nb = (col, l, pre = {}, cls = 'btn main') => `<button class="${cls}" data-pa="new" data-pc="${col}" data-pp="${attr(pre)}">+ ${esc(l)}</button>`;
const edb = (col, id, l = 'Modifier') => `<button class="btn sm" data-pa="ed" data-pc="${col}" data-pi="${esc(id)}">${l}</button>`;
const demoTag = x => x.demo ? ' <span class="tag">Démo</span>' : '';
function demoBanner() {
  const n = DATA.reduce((s, c) => s + live(c).filter(x => x.demo).length, 0);
  return n ? `<p class="pxdemo" role="note"><span><b>Données de démonstration affichées</b> (${n} éléments repérés « Démo »). Elles sont comptées dans les chiffres tant que tu ne les supprimes pas.</span><button class="btn sm" data-pa="demodel">Supprimer la démo</button></p>` : '';
}
const chips = (act, list, cur) => `<div class="row" role="group">${list.map(([k, l]) => `<button class="chip" data-pa="${act}" data-pv="${esc(k)}" aria-pressed="${cur === k}">${esc(l)}</button>`).join('')}</div>`;
function kpi(label, v, prev, sub, inverse) {
  let dl = '';
  if (prev === 0 && v !== 0) dl = `<span class="dl">Nouveau par rapport à ${PREV[P.per]}</span>`;
  else if (prev) { const r = (v - prev) / Math.abs(prev), good = inverse ? r < 0 : r > 0; dl = `<span class="dl ${r === 0 ? '' : good ? 'up' : 'down'}">${r > 0 ? '▲' : r < 0 ? '▼' : '='} ${pct(Math.abs(r))} par rapport à ${PREV[P.per]}</span>`; }
  return `<div class="kpi"><span class="kl">${esc(label)}</span><b class="kv" data-n="${v}">${esc(eur(v))}</b>${dl}<span class="ks">${sub}</span></div>`;
}
const tile = (l, v, sub = '') => `<div class="tile2"><span>${esc(l)}</span><b>${esc(String(v))}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
const search = (k, ph) => `<label class="pxsearch"><span class="sr">Rechercher</span><input id="pxq" type="search" data-k="${k}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
const expBtns = col => `<button class="btn sm" data-pa="csv" data-pc="${col}">Export CSV</button><button class="btn sm" data-pa="xlsx" data-pc="${col}">Export Excel</button>`;
const statTag = r => r.statut === 'Encaissée' ? '<span class="st ok">Encaissée</span>' : r.statut === 'Annulée' ? '<span class="st">Annulée</span>' : retard(r) ? '<span class="st bad">En retard</span>' : '<span class="st wait">En attente</span>';
const qOf = (...a) => esc(a.filter(Boolean).join(' ').toLowerCase());
const emptyBox = (t, p, btn = '') => `<div class="empty"><b>${t}</b>${p}${btn ? `<div class="row" style="justify-content:center;margin-top:12px">${btn}</div>` : ''}</div>`;

/* ---------- vue : tableau de bord ---------- */
V.pilotage = () => {
  const [a, b] = rng(), pr = rng(P.per, shifted(-1)), y = P.ref.getFullYear(), ya = new Date(y, 0, 1), yb = new Date(y, 11, 31);
  const tr = treso(), att = attente(), late = att.filter(retard), any = DATA.some(c => live(c).length);
  CD = {y, m: months(y)};
  const deps = {}; live('p_depenses').filter(d => inR(d.date, a, b)).forEach(d => { deps[d.categorie || 'Autre'] = (deps[d.categorie || 'Autre'] || 0) + ttc(d); });
  const cl = live('p_clients'), won = cl.filter(c => c.etape === 'Client gagné');
  const byType = ['Professionnel', 'Particulier', ''].map(t => ({l: t || 'Non précisé', v: won.filter(c => (c.type || '') === t).length})).filter(r => r.v);
  const bySrc = {}; won.forEach(c => { const s = c.source || 'Non précisée'; bySrc[s] = (bySrc[s] || 0) + 1; });
  const top = won.map(c => ({l: c.nom, v: caClient(c.id)})).filter(r => r.v).sort((p, q) => q.v - p.v).slice(0, 5);
  const funnel = PIPE.map(s => ({l: s, v: cl.filter(c => (c.etape || PIPE[0]) === s).length, c: s === 'Client perdu' ? 'var(--mute)' : C1}));
  const pipeVal = sum(prospects(), c => c.valeur), cv = conv();
  const t = today(), soon = add(t, 7);
  const watch = [
    ...late.map(r => [`Facture en retard : ${r.numero || r.description}`, `${eur(r.montant)} · ${cliNom(r.clientId) || 'client non précisé'} · échéance ${ds(iso(echeance(r)))}`, 'p_recettes', r.id]),
    ...live('p_projets').filter(projLate).map(p => [`Projet en retard : ${p.nom}`, `Livraison prévue le ${ds(p.livraison)} · ${num(p.avancement)} %`, 'p_projets', p.id]),
    ...prospects().filter(c => pd(c.prochaine) && pd(c.prochaine) <= t).map(c => [`À relancer : ${c.nom}`, `${c.action || 'Prochaine action'} · prévue le ${ds(c.prochaine)}`, 'p_clients', c.id]),
    ...live('p_depenses').filter(d => d.statut === 'À payer' && pd(d.date) && pd(d.date) <= soon).map(d => [`Dépense à payer : ${d.fournisseur}`, `${eur(ttc(d))} · le ${ds(d.date)}`, 'p_depenses', d.id])];
  const onboarding = any ? '' : `<section class="card pxstart"><h2>Commence ici</h2><ol>
    <li><b>Saisis le solde de départ</b> de ton compte professionnel : la trésorerie se calculera seule. <button class="btn sm" data-pa="reg">Saisir</button></li>
    <li><b>Importe tes dossiers clients</b> déjà suivis dans Mon espace (${(S.u_clients || []).length} trouvés). <button class="btn sm" data-pa="import">Importer</button></li>
    <li><b>Ajoute ta première recette ou dépense.</b> ${nb('p_recettes', 'Recette', {date: iso(t), statut: 'En attente'}, 'btn sm')} ${nb('p_depenses', 'Dépense', {date: iso(t), statut: 'Payée'}, 'btn sm')}</li></ol>
    <p class="small mute">Pour voir le tableau de bord rempli, tu peux aussi <button class="lnk" data-pa="demo">charger des données de démonstration</button>, repérées « Démo » et supprimables en un clic.</p></section>`;
  return hd('Tableau de bord', 'Tous les chiffres sont calculés à partir de ce que tu enregistres ici.', nb('p_recettes', 'Recette', {date: iso(t), statut: 'En attente'}) + nb('p_depenses', 'Dépense', {date: iso(t), statut: 'Payée'}, 'btn'))
  + demoBanner() + onboarding
  + `<div class="pxbar">${chips('per', [['jour', 'Jour'], ['semaine', 'Semaine'], ['mois', 'Mois'], ['trimestre', 'Trimestre'], ['annee', 'Année']], P.per)}<div class="row"><button class="chip" data-pa="sh" data-pv="-1" aria-label="Période précédente">‹</button><b class="pxper" aria-live="polite">${esc(perLabel())}</b><button class="chip" data-pa="sh" data-pv="1" aria-label="Période suivante">›</button><button class="chip" data-pa="sh" data-pv="0">Aujourd’hui</button></div></div>`
  + `<section class="kpis" aria-label="Indicateurs de la période">${kpi('Chiffre d’affaires', CA(a, b), CA(...pr), 'Sommes encaissées sur la période')}${kpi('Facturé', FACT(a, b), FACT(...pr), 'Factures et ventes datées de la période')}${kpi('Dépenses', DEP(a, b), DEP(...pr), 'Achats TTC de la période', true)}${kpi('Résultat estimé', RES(a, b), RES(...pr), `Après cotisations estimées à ${String(taux()).replace('.', ',')} %, avant impôt. Ce n’est pas ton revenu personnel.`)}</section>`
  + `<section class="tiles2" aria-label="Situation de l’entreprise">${tile('Chiffre d’affaires ' + y, eur(CA(ya, yb)), 'Encaissé depuis le 1er janvier')}${tile('Dépenses ' + y, eur(DEP(ya, yb)))}${tile('Trésorerie disponible', tr == null ? 'À saisir' : eur(tr), tr == null ? '<button class="lnk" data-pa="reg">Saisir le solde de départ</button>' : 'Argent sur le compte, calculé')}${tile('Factures en attente', att.length, `${esc(eur(sum(att, r => r.montant)))}${late.length ? ` · <span class="warn">${late.length} en retard</span>` : ''}`)}${tile('Clients actifs', actifs().length)}${tile('Prospects', prospects().length)}${tile('Projets en cours', enCours().length)}${tile('Devis en attente', devisAtt().length, HOOK.devisSub ? HOOK.devisSub() : 'Prospects au stade devis ou négociation')}</section>`
  + (HOOK.watchBox ? HOOK.watchBox() : watch.length ? `<section class="card pxwatch"><h2>À surveiller</h2><ul class="list">${watch.slice(0, 8).map(w => `<li><span class="st bad" aria-hidden="true">!</span><div style="flex:1"><b>${esc(w[0])}</b><div class="small mute">${esc(w[1])}</div></div>${edb(w[2], w[3], 'Ouvrir')}</li>`).join('')}</ul>${watch.length > 8 ? `<p class="small mute">Et ${watch.length - 8} autre(s).</p>` : ''}</section>` : '')
  + `<div class="pxgrid">
    <figure class="card pxfig"><figcaption><h2>Chiffre d’affaires par mois</h2><p class="small mute">Encaissé en ${y}. Touche un mois pour l’afficher.</p></figcaption><div class="pxc" data-chart="ca12"></div></figure>
    <figure class="card pxfig"><figcaption><h2>Recettes et dépenses</h2><p class="small mute"><span class="lg" style="--c:${C1}"></span>Recettes encaissées <span class="lg" style="--c:${C2}"></span>Dépenses TTC</p></figcaption><div class="pxc" data-chart="rd12"></div>
      <details><summary>Voir les chiffres par mois</summary><div class="scroll"><table class="pxtab"><thead><tr><th>Mois</th><th>Encaissé</th><th>Dépenses</th><th>Résultat</th></tr></thead><tbody>${CD.m.map(x => `<tr><td>${esc(MC[x.i])}</td><td>${esc(eur(x.ca))}</td><td>${esc(eur(x.dep))}</td><td>${esc(eur(x.res))}</td></tr>`).join('')}</tbody></table></div></details></figure>
    <figure class="card pxfig"><figcaption><h2>Rentabilité mois par mois</h2><p class="small mute">Recettes encaissées moins dépenses, avant cotisations. Survole un point pour la marge.</p></figcaption><div class="pxc" data-chart="renta"></div></figure>
    <figure class="card pxfig"><figcaption><h2>Répartition des dépenses</h2><p class="small mute">${esc(perLabel())}, TTC.</p></figcaption>${hbars(Object.entries(deps).map(([l, v]) => ({l, v})).sort((p, q) => q.v - p.v), C2)}</figure>
    <figure class="card pxfig"><figcaption><h2>Répartition des clients</h2><p class="small mute">${won.length} client${won.length > 1 ? 's' : ''} gagné${won.length > 1 ? 's' : ''}.</p></figcaption><div class="g2c"><div><h3 class="h4">Par type</h3>${hbars(byType, C1, v => v + '')}</div><div><h3 class="h4">Par origine</h3>${hbars(Object.entries(bySrc).map(([l, v]) => ({l, v})).sort((p, q) => q.v - p.v), C1, v => v + '')}</div></div><h3 class="h4">Meilleurs clients (encaissé)</h3>${hbars(top)}</figure>
    <figure class="card pxfig"><figcaption><h2>Performances commerciales</h2><p class="small mute">Contacts à chaque étape du pipeline.</p></figcaption><div class="row pxmini"><div><span>Taux de conversion</span><b>${esc(pct(cv))}</b></div><div><span>Affaires en cours</span><b>${esc(eur(pipeVal))}</b></div><div><span>Panier moyen</span><b>${esc(won.length ? eur(sum(won, c => caClient(c.id)) / won.length) : '–')}</b></div></div>${hbars(funnel, C1, v => v + '')}<p class="small mute">Taux de conversion : clients gagnés sur affaires conclues (gagnées ou perdues).</p></figure>
  </div>`;
};

/* ---------- vue : finances ---------- */
function forecast() {
  const tr = treso(); if (tr == null) return null;
  const t = today(), y = t.getFullYear(), m = t.getMonth();
  const avg = [1, 2, 3].reduce((s, i) => s + sum(live('p_depenses').filter(d => d.statut === 'Payée' && inR(d.paye || d.date, new Date(y, m - i, 1), new Date(y, m - i + 1, 0))), ttc), 0) / 3;
  let bal = tr; const out = [];
  for (let i = 0; i < 4; i++) {
    const a = i ? new Date(y, m + i, 1) : new Date(2000, 0, 1), b = new Date(y, m + i + 1, 0);
    const ent = sum(attente().filter(r => { const e = echeance(r); return e && e >= a && e <= b; }), r => r.montant);
    const plan = sum(live('p_depenses').filter(d => d.statut === 'À payer' && inR(d.date, a, b)), ttc);
    const cot = ent * taux() / 100, rec = i ? avg : 0;
    bal = bal + ent - plan - rec - cot;
    out.push({m: MOIS[b.getMonth()] + ' ' + b.getFullYear(), court: MC[b.getMonth()], ent, plan, rec, cot, bal});
  }
  return {tr, avg, out};
}
V['pilotage-finances'] = () => {
  const tabs = [['synthese', 'Synthèse'], ['recettes', 'Recettes'], ['depenses', 'Dépenses'], ['mouvements', 'Autres mouvements']], t = today();
  let body = '';
  if (P.ftab === 'synthese') {
    const y = P.ref.getFullYear(), m = months(y), ca = sum(m, x => x.ca), dep = sum(m, x => x.dep), res = ca - dep, cot = ca * taux() / 100, fc = forecast();
    CD = {y, m, fc: fc && fc.out};
    body = `<div class="pxbar"><div class="row"><button class="chip" data-pa="yr" data-pv="-1" aria-label="Année précédente">‹</button><b class="pxper">Année ${y}</b><button class="chip" data-pa="yr" data-pv="1" aria-label="Année suivante">›</button></div></div>
    <section class="tiles2">${tile('Total des recettes', eur(ca), 'Encaissées en ' + y)}${tile('Total des dépenses', eur(dep), 'TTC, datées de ' + y)}${tile('Résultat de gestion', eur(res), 'Recettes moins dépenses')}${tile('Marge', ca ? pct(res / ca) : '–', 'Résultat de gestion sur recettes')}${tile('Cotisations estimées', eur(cot), String(taux()).replace('.', ',') + ' % des recettes, estimation')}${tile('Résultat après cotisations', eur(res - cot), 'Avant impôt sur le revenu')}</section>
    <p class="pxdef"><b>À ne pas confondre.</b> Le <b>chiffre d’affaires</b> est ce que tu encaisses. Le <b>résultat</b> est ce qui reste après dépenses et cotisations. La <b>trésorerie</b> est l’argent présent sur le compte. Ton <b>revenu personnel</b> est ce que tu retires du compte pour toi (« Retrait personnel »).</p>
    <div class="card"><h2>Évolution mensuelle ${y}</h2><div class="scroll"><table class="pxtab num"><thead><tr><th class="name">Mois</th><th>Encaissé</th><th>Facturé</th><th>Dépenses</th><th>Résultat</th><th>Marge</th><th>Évolution du CA</th></tr></thead><tbody>${m.map((x, i) => { const p = i ? m[i - 1].ca : null, ev = p ? (x.ca - p) / p : null; return `<tr><td class="name">${esc(MOIS[i].replace(/^./, c => c.toUpperCase()))}</td><td>${esc(eur(x.ca))}</td><td>${esc(eur(x.fa))}</td><td>${esc(eur(x.dep))}</td><td class="${x.res < 0 ? 'neg' : ''}">${esc(eur(x.res))}</td><td>${x.ca ? esc(pct(x.res / x.ca)) : '–'}</td><td>${ev == null ? '–' : (ev > 0 ? '▲ ' : ev < 0 ? '▼ ' : '') + esc(pct(Math.abs(ev)))}</td></tr>`; }).join('')}</tbody><tfoot><tr><th class="name">Total</th><th>${esc(eur(ca))}</th><th>${esc(eur(sum(m, x => x.fa)))}</th><th>${esc(eur(dep))}</th><th>${esc(eur(res))}</th><th>${ca ? esc(pct(res / ca)) : '–'}</th><th></th></tr></tfoot></table></div></div>
    <div class="card" style="margin-top:16px"><h2>Prévision de trésorerie</h2>${fc ? `<p class="small mute">Estimation à partir de tes données : trésorerie actuelle ${esc(eur(fc.tr))}, plus les factures en attente à leur échéance, moins les dépenses à payer, les cotisations estimées sur ces encaissements et tes dépenses habituelles (moyenne des 3 derniers mois : ${esc(eur(fc.avg))}). Ce n’est pas une garantie.</p><div class="pxc" data-chart="fc"></div><div class="scroll"><table class="pxtab num"><thead><tr><th class="name">Fin de mois</th><th>Encaissements attendus</th><th>Dépenses prévues</th><th>Dépenses habituelles</th><th>Cotisations estimées</th><th>Trésorerie estimée</th></tr></thead><tbody>${fc.out.map((x, i) => `<tr><td class="name">${esc(x.m)}${i ? '' : ' (y compris les retards)'}</td><td>${esc(eur(x.ent))}</td><td>${esc(eur(x.plan))}</td><td>${esc(eur(x.rec))}</td><td>${esc(eur(x.cot))}</td><td class="${x.bal < 0 ? 'neg' : ''}"><b>${esc(eur(x.bal))}</b></td></tr>`).join('')}</tbody></table></div>` : emptyBox('Solde de départ à saisir', 'La trésorerie et sa prévision se calculent à partir du solde de ton compte professionnel à une date donnée.', '<button class="btn main" data-pa="reg">Saisir le solde de départ</button>')}</div>`;
  }
  if (P.ftab === 'recettes') {
    const l = live('p_recettes').sort((p, q) => String(q.date).localeCompare(String(p.date))), ok = l.filter(r => r.statut === 'Encaissée'), at = l.filter(r => r.statut === 'En attente');
    body = `<section class="tiles2">${tile('Total facturé', eur(sum(l.filter(r => r.statut !== 'Annulée'), r => r.montant)))}${tile('Encaissé', eur(sum(ok, r => r.montant)))}${tile('En attente', eur(sum(at, r => r.montant)), at.filter(retard).length ? `<span class="warn">${at.filter(retard).length} en retard</span>` : '')}</section>
    <div class="pxtools">${search('rec', 'Rechercher un client, un numéro, une description…')}<div class="row">${nb('p_recettes', 'Recette', {date: iso(t), statut: 'En attente'})}${expBtns('p_recettes')}</div></div>
    ${l.length ? `<div class="card flat"><table class="pxtab stack" id="pxt"><thead><tr><th>Date</th><th>Client</th><th>N° de facture</th><th>Description</th><th>Montant</th><th>Paiement</th><th>Statut</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${l.map(r => `<tr data-q="${qOf(r.date, ds(r.date), cliNom(r.clientId), r.numero, r.description, r.mode, r.statut, retard(r) ? 'retard' : '')}"><td>${esc(ds(r.date))}</td><td>${r.clientId ? `<a href="#pilotage-client-${esc(r.clientId)}">${esc(cliNom(r.clientId))}</a>` : '<span class="mute">–</span>'}</td><td>${esc(r.numero || '–')}</td><td>${esc(r.description)}${demoTag(r)}</td><td class="r"><b>${esc(eur(r.montant))}</b></td><td>${esc(r.mode || '')}${r.encaisse ? `<div class="small mute">le ${esc(ds(r.encaisse))}</div>` : ''}</td><td>${statTag(r)}</td><td>${r.docId ? `<a class="btn sm" href="#pilotage-doc-${esc(r.docId)}">Facture</a>` : edb('p_recettes', r.id)}</td></tr>`).join('')}</tbody></table></div>` : emptyBox('Aucune recette', 'Chaque facture ou vente se note ici, avec son statut de paiement.')}`;
  }
  if (P.ftab === 'depenses') {
    const l = live('p_depenses').sort((p, q) => String(q.date).localeCompare(String(p.date)));
    body = `<section class="tiles2">${tile('Total HT', eur(sum(l, d => d.ht)))}${tile('TVA payée', eur(sum(l, d => d.tva)), 'Non récupérable en franchise')}${tile('Total TTC', eur(sum(l, ttc)))}${tile('À payer', eur(sum(l.filter(d => d.statut === 'À payer'), ttc)))}${tile('Sans justificatif', l.filter(d => !d.justif && !d.justifRef).length)}</section>
    <div class="pxtools">${search('dep', 'Rechercher un fournisseur, une catégorie…')}<div class="row">${nb('p_depenses', 'Dépense', {date: iso(t), statut: 'Payée'})}${expBtns('p_depenses')}</div></div>
    ${l.length ? `<div class="card flat"><table class="pxtab stack" id="pxt"><thead><tr><th>Date</th><th>Fournisseur</th><th>Catégorie</th><th>Description</th><th>HT</th><th>TVA</th><th>TTC</th><th>Justificatif</th><th>Statut</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${l.map(d => `<tr data-q="${qOf(d.date, ds(d.date), d.fournisseur, d.categorie, d.description, d.statut)}"><td>${esc(ds(d.date))}</td><td>${esc(d.fournisseur)}${demoTag(d)}</td><td>${esc(d.categorie || '')}</td><td>${esc(d.description || '')}</td><td class="r">${esc(eur(d.ht))}</td><td class="r">${esc(eur(d.tva))}</td><td class="r"><b>${esc(eur(ttc(d)))}</b></td><td>${blobOk(d.justif) ? `<a href="${esc(d.justif)}" target="_blank" rel="noopener">Voir</a>` : d.justifRef ? esc(d.justifRef) : '<span class="st bad">Manquant</span>'}</td><td>${d.statut === 'Payée' ? '<span class="st ok">Payée</span>' : '<span class="st wait">À payer</span>'}</td><td>${edb('p_depenses', d.id)}</td></tr>`).join('')}</tbody></table></div>` : emptyBox('Aucune dépense', 'Note chaque achat, avec son justificatif. Les cotisations et impôts vont dans « Autres mouvements ».')}`;
  }
  if (P.ftab === 'mouvements') {
    const l = live('p_mouvements').sort((p, q) => String(q.date).localeCompare(String(p.date)));
    body = `<p class="pxdef">Ici, ce qui bouge sur le compte sans être une vente ni un achat. Un <b>retrait personnel</b> est ton revenu : il baisse la trésorerie, pas le résultat.</p>
    <section class="tiles2">${Object.keys(MVT).map(k => tile(k, eur(sum(l.filter(x => x.type === k), x => x.montant)))).join('')}</section>
    <div class="pxtools">${search('mvt', 'Rechercher…')}<div class="row">${nb('p_mouvements', 'Mouvement', {date: iso(t), type: 'Apport personnel'})}${expBtns('p_mouvements')}</div></div>
    ${l.length ? `<div class="card flat"><table class="pxtab stack" id="pxt"><thead><tr><th>Date</th><th>Type</th><th>Montant</th><th>Note</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${l.map(x => `<tr data-q="${qOf(x.date, ds(x.date), x.type, x.note)}"><td>${esc(ds(x.date))}</td><td>${esc(x.type)}${demoTag(x)}</td><td class="r ${MVT[x.type] < 0 ? 'neg' : ''}"><b>${MVT[x.type] < 0 ? '−' : '+'} ${esc(eur(x.montant))}</b></td><td>${esc(x.note || '')}</td><td>${edb('p_mouvements', x.id)}</td></tr>`).join('')}</tbody></table></div>` : emptyBox('Aucun mouvement', 'Apports, retraits personnels, cotisations et impôts payés.')}`;
  }
  return hd('Finances', 'Recettes, dépenses et mouvements du compte. Les totaux, la marge et la prévision se calculent seuls.') + demoBanner()
    + `<div class="pxtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-pa="ftab" data-pv="${k}" aria-selected="${P.ftab === k}">${l}</button>`).join('')}</div>` + body;
};

/* ---------- vue : clients et pipeline ---------- */
function fiche(id) {
  const c = cli(id);
  if (!c) return hd('Client introuvable', '<a href="#pilotage-clients">Retour aux clients</a>');
  const rl = live('p_recettes').filter(r => r.clientId === id).sort((p, q) => String(q.date).localeCompare(String(p.date)));
  const pl = live('p_projets').filter(p => p.clientId === id), hist = S.p_historique.filter(h => h.ref === id).sort((p, q) => String(q.t).localeCompare(String(p.t))).slice(0, 12);
  const row = (l, v) => v ? `<dt>${l}</dt><dd>${v}</dd>` : '';
  return `<p><a href="#pilotage-clients">← Clients et pipeline</a></p>` + hd(esc(c.nom) + (c.demo ? ' <span class="tag">Démo</span>' : ''), esc([c.type, c.etape, c.ville].filter(Boolean).join(' · ')),
    edb('p_clients', id, 'Modifier la fiche') + nb('p_recettes', 'Recette', {clientId: id, date: iso(today()), statut: 'En attente'}, 'btn') + nb('p_projets', 'Projet', {clientId: id, statut: 'À planifier'}, 'btn'))
  + (c.corbeille ? '<p class="pxdemo">Ce client est dans la corbeille.</p>' : '')
  + `<section class="tiles2">${tile('Chiffre d’affaires généré', eur(caClient(id)), 'Encaissé')}${tile('Facturé', eur(sum(rl.filter(r => r.statut !== 'Annulée'), r => r.montant)))}${tile('En attente', eur(sum(rl.filter(r => r.statut === 'En attente'), r => r.montant)))}${tile('Projets', pl.length)}</section>
  <div class="g2"><div class="card"><h2>Coordonnées</h2><dl class="xdl">${row('Interlocuteur', esc(c.contact))}${row('Adresse électronique', c.email ? `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` : '')}${row('Téléphone', esc(c.tel))}${row('Adresse', esc([c.adresse, [c.cp, c.ville].filter(Boolean).join(' ')].filter(Boolean).join(', ')))}${row('SIRET', esc(c.siret))}${row('Origine', esc(c.source))}${row('Étape', esc(c.etape) + (c.etapeDate ? ` <span class="small mute">depuis le ${esc(ds(c.etapeDate))}</span>` : ''))}${row('Prochaine action', esc([c.action, c.prochaine && 'le ' + ds(c.prochaine)].filter(Boolean).join(' ')))}</dl>${!c.email && !c.tel ? '<p class="small mute">Coordonnées à compléter.</p>' : ''}</div>
  <div class="card"><h2>Notes internes</h2>${c.notes ? `<p style="white-space:pre-wrap">${esc(c.notes)}</p>` : '<p class="mute">Aucune note.</p>'}</div></div>
  <div class="card" style="margin-top:16px"><h2>Historique des commandes</h2>${pl.length ? `<ul class="list">${pl.map(p => `<li><div style="flex:1"><b>${esc(p.nom)}</b><div class="small mute">${esc([p.type, p.statut, p.livraison && 'livraison ' + ds(p.livraison)].filter(Boolean).join(' · '))}</div></div><b>${offert(p) ? 'Offert' : esc(eur(factProjet(p.id) || p.budget))}</b>${edb('p_projets', p.id, 'Ouvrir')}</li>`).join('')}</ul>` : '<p class="mute">Aucun projet pour ce client.</p>'}</div>
  <div class="card" style="margin-top:16px"><h2>Factures et paiements</h2>${rl.length ? `<table class="pxtab stack"><thead><tr><th>Date</th><th>N°</th><th>Description</th><th>Montant</th><th>Statut</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${rl.map(r => `<tr><td>${esc(ds(r.date))}</td><td>${esc(r.numero || '–')}</td><td>${esc(r.description)}</td><td class="r">${esc(eur(r.montant))}</td><td>${statTag(r)}</td><td>${edb('p_recettes', r.id)}</td></tr>`).join('')}</tbody></table>` : '<p class="mute">Aucune facture enregistrée.</p>'}</div>
  ${HOOK.fiche ? HOOK.fiche(c) : ''}
  ${hist.length ? `<details class="card" style="margin-top:16px"><summary>Historique des modifications de cette fiche</summary><ul class="list">${hist.map(h => `<li><div><b>${esc(h.a)}</b> <span class="small mute">${esc(new Date(h.t).toLocaleString('fr-FR'))}</span>${(h.diff || []).length ? `<div class="small mute">${h.diff.map(x => esc(fl(h.col, x.k)) + ' : ' + esc(x.av || 'vide') + ' → ' + esc(x.ap || 'vide')).join(' ; ')}</div>` : ''}</div></li>`).join('')}</ul></details>` : ''}`;
}
V['pilotage-clients'] = r => {
  if (r && r.startsWith('pilotage-client-')) return fiche(r.slice(16));
  const cl = live('p_clients'), t = today(), cv = conv(), yr = new Date(t.getFullYear(), 0, 1);
  const tabs = [['pipeline', 'Pipeline'], ['liste', 'Liste des contacts']];
  let body = '';
  if (P.ctab === 'pipeline') {
    body = `<section class="tiles2">${tile('Prospects en cours', prospects().length)}${tile('Affaires en cours', eur(sum(prospects(), c => c.valeur)), 'Montants estimés')}${tile('Taux de conversion', pct(cv), 'Gagnés sur affaires conclues')}${tile('Gagnés cette année', cl.filter(c => c.etape === 'Client gagné' && inR(c.etapeDate, yr, t)).length)}</section>
    <p class="small mute">Fais glisser une carte vers une autre colonne, ou utilise ses flèches.</p>
    <div class="kb" aria-label="Pipeline commercial">${PIPE.map((s, i) => { const l = cl.filter(c => (c.etape || PIPE[0]) === s); return `<section class="kcol${i === 6 ? ' lost' : i === 5 ? ' won' : ''}" data-drop="${esc(s)}" aria-label="${esc(s)}"><h3>${esc(s)} <span>${l.length}</span></h3><p class="small mute">${l.length && i < 5 ? esc(eur(sum(l, c => c.valeur))) : ''}</p>${l.map(c => `<article class="kcard" draggable="true" data-drag="${esc(c.id)}"><a href="#pilotage-client-${esc(c.id)}"><b>${esc(c.nom)}</b></a>${demoTag(c)}<div class="small mute">${esc([c.contact, c.ville].filter(Boolean).join(' · '))}</div>${num(c.valeur) ? `<div class="small">${esc(eur(c.valeur))}</div>` : ''}${c.prochaine ? `<div class="small ${pd(c.prochaine) <= t && i < 5 ? 'warn' : 'mute'}">${esc(c.action || 'Action')} · ${esc(ds(c.prochaine))}</div>` : ''}<div class="row kact">${i > 0 && i < 6 ? `<button class="chip" data-pa="mv" data-pi="${esc(c.id)}" data-pv="${esc(PIPE[i - 1])}" aria-label="Reculer ${esc(c.nom)} à ${esc(PIPE[i - 1])}">←</button>` : ''}${i === 6 ? `<button class="chip" data-pa="mv" data-pi="${esc(c.id)}" data-pv="Négociation" aria-label="Rouvrir ${esc(c.nom)}">Rouvrir</button>` : ''}${i < 5 ? `<button class="chip" data-pa="mv" data-pi="${esc(c.id)}" data-pv="${esc(PIPE[i + 1])}" aria-label="Avancer ${esc(c.nom)} à ${esc(PIPE[i + 1])}">→</button><button class="chip" data-pa="mv" data-pi="${esc(c.id)}" data-pv="Client perdu" aria-label="Marquer ${esc(c.nom)} comme perdu">Perdu</button>` : ''}</div></article>`).join('')}${i === 0 ? nb('p_clients', 'Prospect', {etape: PIPE[0], type: 'Professionnel'}, 'btn sm') : ''}</section>`; }).join('')}</div>`;
  } else {
    const f = P.cf, l = cl.filter(c => f === 'Tous' || (f === 'Clients' && c.etape === 'Client gagné') || (f === 'Prospects' && PIPE.indexOf(c.etape || PIPE[0]) < 5) || (f === 'Perdus' && c.etape === 'Client perdu')).sort((p, q) => String(p.nom).localeCompare(String(q.nom)));
    body = `<div class="pxtools">${chips('cf', [['Tous', 'Tous'], ['Clients', 'Clients'], ['Prospects', 'Prospects'], ['Perdus', 'Perdus']], f)}${search('cli', 'Rechercher un nom, une ville…')}<div class="row">${expBtns('p_clients')}</div></div>
    ${l.length ? `<div class="card flat"><table class="pxtab stack" id="pxt"><thead><tr><th>Nom</th><th>Type</th><th>Étape</th><th>Ville</th><th>CA encaissé</th><th>Projets</th><th>Prochaine action</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${l.map(c => `<tr data-q="${qOf(c.nom, c.contact, c.ville, c.email, c.etape, c.type, c.source)}"><td><a href="#pilotage-client-${esc(c.id)}"><b>${esc(c.nom)}</b></a>${demoTag(c)}</td><td>${esc(c.type || '')}</td><td>${esc(c.etape || PIPE[0])}</td><td>${esc(c.ville || '')}</td><td class="r">${esc(eur(caClient(c.id)))}</td><td>${live('p_projets').filter(p => p.clientId === c.id).length}</td><td>${esc([c.action, c.prochaine && ds(c.prochaine)].filter(Boolean).join(' · '))}</td><td>${edb('p_clients', c.id)}</td></tr>`).join('')}</tbody></table></div>` : emptyBox('Aucun contact', 'Ajoute un prospect ou un client.')}`;
  }
  return hd('Clients et pipeline', 'Tes contacts, de la première prise de contact au client gagné.', nb('p_clients', 'Contact', {etape: PIPE[0], type: 'Professionnel'})) + demoBanner()
    + `<div class="pxtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-pa="ctab" data-pv="${k}" aria-selected="${P.ctab === k}">${l}</button>`).join('')}</div>` + body;
};
async function move(id, etape) {
  const c = cli(id); if (!c || !PIPE.includes(etape) || c.etape === etape) return;
  await put('p_clients', {...c, etape, etapeDate: iso(new Date())}, 'Étape : ' + etape);
}

/* ---------- vue : projets ---------- */
V['pilotage-projets'] = () => {
  const all = live('p_projets'), f = P.pf, l = all.filter(p => f === 'Tous' || (f === 'Actifs' ? ouvert(p) : f === 'Offerts' ? offert(p) : p.statut === f))
    .sort((p, q) => String(p.livraison || '9999').localeCompare(String(q.livraison || '9999')));
  const act = all.filter(ouvert), late = act.filter(projLate), off = all.filter(offert);
  const marg = all.filter(p => factProjet(p.id) && p.cout !== '' && p.cout != null), mm = marg.length ? sum(marg, p => (factProjet(p.id) - num(p.cout)) / factProjet(p.id)) / marg.length : NaN;
  return hd('Projets et prestations', 'Chaque projet, son client, son budget, ce qui est facturé et ce qu’il rapporte.', nb('p_projets', 'Projet', {statut: 'À planifier', debut: iso(today())})) + demoBanner()
  + `<section class="tiles2">${tile('Projets actifs', act.length)}${tile('En retard', late.length, late.length ? '<span class="warn">Livraison dépassée</span>' : '')}${tile('Budget des projets actifs', eur(sum(act, p => p.budget)))}${tile('Marge moyenne', pct(mm), 'Projets facturés avec coût estimé')}${off.length ? tile('Sites offerts', off.length, 'Valeur offerte : ' + eur(sum(off, p => p.valeur))) : ''}</section>
  <div class="pxtools">${chips('pf', [['Actifs', 'Actifs'], ...PSTAT.map(s => [s, s]), ['Offerts', 'Offerts'], ['Tous', 'Tous']], f)}<div class="row">${expBtns('p_projets')}</div></div>
  ${l.length ? `<div class="pjgrid">${l.map(p => { const fa = factProjet(p.id), base = fa || num(p.budget), rent = base - num(p.cout), av = Math.max(0, Math.min(100, num(p.avancement))); return `<article class="card pj${projLate(p) ? ' late' : ''}"><div class="row" style="justify-content:space-between;align-items:flex-start"><div><h2 class="h3">${esc(p.nom)}${demoTag(p)}${offert(p) ? ' <span class="tag off">Offert</span>' : ''}</h2><p class="small mute">${p.clientId ? `<a href="#pilotage-client-${esc(p.clientId)}">${esc(cliNom(p.clientId))}</a>` : 'Projet interne'}${p.type ? ' · ' + esc(p.type) : ''}</p></div><span class="st ${p.statut === 'Terminé' ? 'ok' : projLate(p) ? 'bad' : 'wait'}">${esc(projLate(p) ? 'En retard' : p.statut || 'À planifier')}</span></div>
    <div class="prog" role="progressbar" aria-valuenow="${av}" aria-valuemin="0" aria-valuemax="100" aria-label="Avancement"><i style="width:${av}%"></i></div><p class="small mute">${av} % · ${esc(p.statut || 'À planifier')} · ${p.debut ? 'du ' + esc(ds(p.debut)) : ''}${p.livraison ? ' au ' + esc(ds(p.livraison)) : ''}</p>
    ${offert(p) ? `<dl class="pjn"><div><dt>Prix</dt><dd>Offert</dd></div><div><dt>Valeur normale</dt><dd>${p.valeur === '' || p.valeur == null ? '–' : esc(eur(p.valeur))}</dd></div><div><dt>Coût pour toi</dt><dd>${esc(eur(p.cout))}</dd></div></dl>` : `<dl class="pjn"><div><dt>Budget</dt><dd>${esc(eur(p.budget))}</dd></div><div><dt>Facturé</dt><dd>${esc(eur(fa))}</dd></div><div><dt>Coût estimé</dt><dd>${esc(eur(p.cout))}</dd></div><div><dt>Rentabilité${fa ? '' : ' prévue'}</dt><dd class="${rent < 0 ? 'neg' : ''}">${esc(eur(rent))}${base ? ` <small>${esc(pct(rent / base))}</small>` : ''}</dd></div></dl>`}
    ${p.notes ? `<p class="small" style="white-space:pre-wrap">${esc(String(p.notes).slice(0, 280))}</p>` : ''}
    ${p.docs ? `<ul class="small pjdocs">${String(p.docs).split('\n').map(x => x.trim()).filter(Boolean).map(x => /^https:\/\//.test(x) ? `<li><a href="${esc(x)}" target="_blank" rel="noopener">${esc(x.replace(/^https:\/\//, '').slice(0, 60))}</a></li>` : `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="row">${edb('p_projets', p.id)}${offert(p) ? '' : nb('p_recettes', 'Recette liée', {projetId: p.id, clientId: p.clientId || '', date: iso(today()), statut: 'En attente', description: p.nom}, 'btn sm')}</div></article>`; }).join('')}</div>` : emptyBox('Aucun projet ici', 'Ajoute un projet ou change de filtre.')}`;
};

/* ---------- vue : données, corbeille, historique ---------- */
const fl = (col, k) => (FX[col]?.f.find(f => f[0] === k) || [k, {etapeDate: 'Date d’étape', corbeille: 'Corbeille', demo: 'Démo', justifId: 'Justificatif', justifNom: 'Nom du justificatif'}[k] || k])[1];
V['pilotage-donnees'] = () => {
  const g = RG(), tabs = [['reglages', 'Réglages et accès'], ['sauvegarde', 'Import, démo et sauvegardes'], ['corbeille', 'Corbeille'], ['historique', 'Historique']];
  const trashL = DATA.flatMap(c => S[c].filter(x => x.corbeille).map(x => [c, x])).sort((p, q) => String(q[1].corbeille).localeCompare(String(p[1].corbeille)));
  let body = '';
  if (P.dtab === 'reglages') body = `<div class="g2"><div class="card"><h2>Réglages</h2><dl class="xdl"><dt>Solde de départ</dt><dd>${g.solde === '' || g.solde == null ? 'À saisir' : esc(eur(g.solde)) + ' au ' + esc(ds(g.dateSolde))}</dd><dt>Taux de cotisations</dt><dd>${esc(String(taux()).replace('.', ','))} % ${g.taux === '' || g.taux == null ? '(par défaut)' : ''}</dd><dt>Délai de paiement</dt><dd>${delai()} jours</dd></dl><p><button class="btn main" data-pa="reg">Modifier les réglages</button></p><p class="small mute">Les cotisations et la prévision sont des estimations. Elles ne remplacent ni une déclaration officielle, ni l’avis d’un expert-comptable.</p></div>
    <div class="card"><h2>Accès et confidentialité</h2><ul class="small"><li>La page est privée : elle s’ouvre seulement avec ton compte Claude, qui sert d’authentification.</li><li>La base n’est lisible et modifiable que par toi (règle « propriétaire »). Personne d’autre n’a de droit, même si la page était partagée un jour.</li><li>Rien n’est payé, déclaré ni transmis automatiquement. Les téléchargements demandent toujours ta confirmation.</li><li>Chaque ajout, modification, mise à la corbeille ou suppression est noté dans l’historique.</li></ul><p class="small mute">Plusieurs utilisateurs avec des droits différents : non prévu, tu es seule à utiliser l’outil.</p></div></div>`;
  if (P.dtab === 'sauvegarde') {
    const src = (S.u_clients || []).filter(c => !S.p_clients.some(x => x.id === 'imp-' + c.id) && !S.p_projets.some(x => x.id === 'imp-p-' + c.id));
    const nd = DATA.reduce((s, c) => s + S[c].filter(x => x.demo).length, 0);
    body = `<div class="g2"><div class="card"><h2>Importer mes dossiers clients</h2><p>Reprend les dossiers déjà suivis dans Mon espace : le client et son projet, avec l’étape et l’avancement des validations. Les classeurs Excel ne contenaient encore aucune recette, dépense, facture ou prospect : il n’y a donc aucun chiffre à importer.</p><p class="small mute">${src.length ? src.length + ' dossier(s) à importer : ' + esc(src.map(c => c.nom).join(', ')) + '.' : 'Tout est déjà importé.'}</p>${src.length ? '<button class="btn main" data-pa="import">Importer</button>' : ''}</div>
    <div class="card"><h2>Données de démonstration</h2><p>Un jeu fictif pour essayer l’outil : six contacts, des recettes, des dépenses et trois projets, tous marqués « Démo ».</p><div class="row">${nd ? `<button class="btn" data-pa="demodel">Supprimer les ${nd} données de démo</button>` : '<button class="btn main" data-pa="demo">Charger la démonstration</button>'}</div></div>
    <div class="card"><h2>Sauvegardes et exports</h2><p>Une sauvegarde complète contient tout le pilotage (corbeille et historique compris). Garde-la dans un dossier sûr : elle contient tes données clients.</p><div class="row"><button class="btn main" data-pa="backup">Sauvegarde complète (.json)</button><button class="btn" data-pa="xlsxall">Tout exporter en Excel</button></div><p class="small mute" style="margin-top:14px">Restaurer remet les éléments de la sauvegarde. Ceux qui existent déjà sont remplacés par leur version sauvegardée. Rien n’est effacé.</p><button class="btn" data-pa="restorebtn">Restaurer une sauvegarde…</button><input id="pxfile" type="file" accept="application/json,.json" hidden></div>
    <div class="card"><h2>Tout Mon espace</h2><p>Une sauvegarde de tout ton planner : agenda, habitudes, budget, bibliothèque, notes, données Perlyx et pilotage, avec les images et les justificatifs. C’est elle qui sert à passer de la page en ligne à la version locale, ou l’inverse.</p><div class="row"><button class="btn main" data-pa="backupall">Sauvegarde de tout Mon espace</button><button class="btn" data-pa="restoreallbtn">Restaurer tout Mon espace…</button></div><input id="pxfileall" type="file" accept="application/json,.json" hidden><p class="small mute" style="margin-top:14px">Le fichier peut être gros si tu as beaucoup d’images. Il contient des données personnelles : range-le dans un dossier sûr.</p></div></div>`;
  }
  if (P.dtab === 'corbeille') body = trashL.length ? `<div class="pxtools"><p class="mute" style="margin:0">${trashL.length} élément(s). Ils ne comptent plus dans les chiffres.</p><button class="btn" data-pa="emptytrash">Vider la corbeille</button></div><div class="card flat"><table class="pxtab stack"><thead><tr><th>Type</th><th>Élément</th><th>Mis à la corbeille</th><th><span class="sr">Actions</span></th></tr></thead><tbody>${trashL.map(([c, x]) => `<tr><td>${esc(LBL[c])}</td><td>${esc(lib(c, x))}${demoTag(x)}</td><td>${esc(new Date(x.corbeille).toLocaleString('fr-FR'))}</td><td><div class="row"><button class="btn sm" data-pa="restore" data-pc="${c}" data-pi="${esc(x.id)}">Restaurer</button><button class="btn sm danger" data-pa="purge" data-pc="${c}" data-pi="${esc(x.id)}">Supprimer définitivement</button></div></td></tr>`).join('')}</tbody></table></div>` : emptyBox('La corbeille est vide', 'Ce que tu supprimes arrive d’abord ici.');
  if (P.dtab === 'historique') {
    const h = [...S.p_historique].sort((p, q) => String(q.t).localeCompare(String(p.t)));
    body = `<div class="pxtools">${search('hist', 'Rechercher une action, un élément…')}<div class="row"><button class="btn sm" data-pa="csv" data-pc="p_historique">Export CSV</button></div></div>${h.length ? `<div class="card flat"><ul class="list" id="pxt">${h.slice(0, 300).map(x => `<li data-q="${qOf(x.a, x.lib, LBL[x.col])}"><div style="flex:1"><b>${esc(x.a)}</b> · ${esc(LBL[x.col] || '')} · ${esc(x.lib)}<div class="small mute">${esc(new Date(x.t).toLocaleString('fr-FR'))}</div>${(x.diff || []).length ? `<details><summary class="small">${x.diff.length} champ(s) modifié(s)</summary><ul class="small">${x.diff.map(dd => `<li>${esc(fl(x.col, dd.k))} : ${esc(dd.av || 'vide')} → ${esc(dd.ap || 'vide')}</li>`).join('')}</ul></details>` : ''}</div></li>`).join('')}</ul></div>${h.length > 300 ? '<p class="small mute">Les 300 dernières actions sont affichées. L’export CSV les contient toutes.</p>' : ''}` : emptyBox('Aucune action', 'L’historique se remplit à chaque modification.')}`;
  }
  return hd('Données et historique', 'Réglages, import, démonstration, sauvegardes, corbeille et journal des modifications.')
    + `<div class="pxtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-pa="dtab" data-pv="${k}" aria-selected="${P.dtab === k}">${l}${k === 'corbeille' && trashL.length ? ' (' + trashL.length + ')' : ''}</button>`).join('')}</div>` + body;
};

/* ---------- import, démonstration, sauvegarde ---------- */
async function importer() {
  const src = (S.u_clients || []).filter(c => !S.p_clients.some(x => x.id === 'imp-' + c.id) && !S.p_projets.some(x => x.id === 'imp-p-' + c.id));
  if (!src.length) { toast('Tout est déjà importé.'); return; }
  if (!await ask('Importer les dossiers clients ?', `<p>Seront créés : ${src.map(c => c.id === 'unyx' || /perlyx/i.test(c.nom || '') ? esc(c.nom) + ' (projet interne)' : esc(c.nom) + ' (client et projet)').join(', ')}. Les coordonnées et les montants restent à compléter : ils ne figurent pas dans les copies de Mon espace.</p>`, 'Importer')) return;
  let n = 0;
  for (const c of src) {
    const interne = c.id === 'unyx' || /perlyx/i.test(c.nom || ''), ok = (c.validations || []).filter(v => v.ok).length, tot = (c.validations || []).length || 7;
    const v7 = (c.validations || []).find(v => v.n === 'V7')?.ok, v4 = (c.validations || []).find(v => v.n === 'V4')?.ok;
    const nomP = String(c.projet || 'Projet').replace(/^(\d{4})-/, '').replace(/-/g, ' ').replace(/^./, x => x.toUpperCase()) + (/^\d{4}/.test(c.projet || '') ? ' (' + String(c.projet).slice(0, 4) + ')' : '');
    if (!interne) await put('p_clients', {id: 'imp-' + c.id, nom: c.nom, type: '', etape: 'Client gagné', etapeDate: iso(new Date()), source: '', notes: `Activité : ${c.activite || ''}\nImporté le ${ds(iso(new Date()))} depuis le dossier ${c.dossier || ''}. Coordonnées à compléter.`}, 'Import', true);
    await put('p_projets', {id: 'imp-p-' + c.id, nom: interne ? 'Site vitrine Création Perlyx' : nomP, clientId: interne ? '' : 'imp-' + c.id, type: '', statut: v7 ? 'Terminé' : v4 ? 'En validation' : 'En cours', avancement: Math.round(ok / tot * 100), notes: c.etape || '', budget: '', cout: '', debut: '', livraison: ''}, 'Import', true);
    n++;
  }
  await log('Import des dossiers clients', 'p_clients', '', n + ' dossier(s) : ' + src.map(c => c.nom).join(', '));
  toast(n + ' dossier(s) importé(s). Complète les coordonnées et les budgets.');
}
async function demoLoad() {
  if (DATA.some(c => S[c].some(x => x.demo))) { toast('La démonstration est déjà chargée.'); return; }
  if (!await ask('Charger la démonstration ?', '<p>Des contacts, recettes, dépenses et projets <b>fictifs</b> seront ajoutés, marqués « Démo ». Ils seront comptés dans les chiffres jusqu’à ce que tu les supprimes (un bouton le fait en une fois).</p>', 'Charger')) return;
  const t = today(), D = n => iso(add(t, n)), M = (m, d) => iso(new Date(t.getFullYear(), t.getMonth() + m, d));
  const L = [
    ['p_clients', {id: 'demo-c1', nom: 'Boulangerie du Port (démo)', type: 'Professionnel', contact: 'Contact fictif', ville: 'Ville fictive', etape: 'Client gagné', etapeDate: M(-4, 3), source: 'Instagram'}],
    ['p_clients', {id: 'demo-c2', nom: 'Studio Lumière Yoga (démo)', type: 'Professionnel', contact: 'Contact fictif', ville: 'Ville fictive', etape: 'Client gagné', etapeDate: M(-2, 10), source: 'Recommandation'}],
    ['p_clients', {id: 'demo-c3', nom: 'Cabinet Horizon Conseil (démo)', type: 'Professionnel', etape: 'Négociation', etapeDate: D(-6), source: 'Site internet', valeur: 1490, prochaine: D(-1), action: 'Rappeler pour le devis'}],
    ['p_clients', {id: 'demo-c4', nom: 'Particulier fictif (démo)', type: 'Particulier', etape: 'Devis envoyé', etapeDate: D(-9), source: 'Bouche-à-oreille', valeur: 690, prochaine: D(3), action: 'Relancer le devis'}],
    ['p_clients', {id: 'demo-c5', nom: 'Garage des Tilleuls (démo)', type: 'Professionnel', etape: 'Premier contact', etapeDate: D(-2), source: 'Démarchage', valeur: 1200}],
    ['p_clients', {id: 'demo-c6', nom: 'Fleurs et Cie (démo)', type: 'Professionnel', etape: 'Client perdu', etapeDate: M(-1, 12), source: 'Instagram'}],
    ['p_projets', {id: 'demo-p1', nom: 'Site vitrine (démo)', clientId: 'demo-c1', type: 'Perlyx Vitrine', statut: 'Terminé', debut: M(-4, 5), livraison: M(-3, 20), budget: 1290, cout: 180, avancement: 100}],
    ['p_projets', {id: 'demo-p2', nom: 'One page et réservation (démo)', clientId: 'demo-c2', type: 'Perlyx One Page', statut: 'En cours', debut: M(-2, 12), livraison: D(-3), budget: 890, cout: 120, avancement: 65}],
    ['p_projets', {id: 'demo-p3', nom: 'Refonte (démo)', clientId: 'demo-c3', type: 'Perlyx Vitrine', statut: 'À planifier', budget: 1490, cout: 200, avancement: 0}],
    ['p_recettes', {id: 'demo-r1', date: M(-4, 6), clientId: 'demo-c1', projetId: 'demo-p1', numero: 'DEMO-001', description: 'Acompte site vitrine', montant: 387, mode: 'Virement', statut: 'Encaissée', encaisse: M(-4, 8)}],
    ['p_recettes', {id: 'demo-r2', date: M(-3, 20), clientId: 'demo-c1', projetId: 'demo-p1', numero: 'DEMO-002', description: 'Solde site vitrine', montant: 903, mode: 'Virement', statut: 'Encaissée', encaisse: M(-3, 27)}],
    ['p_recettes', {id: 'demo-r3', date: M(-2, 12), clientId: 'demo-c2', projetId: 'demo-p2', numero: 'DEMO-003', description: 'Acompte one page', montant: 267, mode: 'Carte bancaire', statut: 'Encaissée', encaisse: M(-2, 12)}],
    ['p_recettes', {id: 'demo-r4', date: M(-1, 2), clientId: 'demo-c1', numero: 'DEMO-004', description: 'Maintenance mensuelle', montant: 49, mode: 'Virement', statut: 'Encaissée', encaisse: M(-1, 4)}],
    ['p_recettes', {id: 'demo-r5', date: M(0, 1) > iso(t) ? M(-1, 28) : M(0, 1), clientId: 'demo-c1', numero: 'DEMO-005', description: 'Maintenance mensuelle', montant: 49, mode: 'Virement', statut: 'En attente', echeance: D(-2)}],
    ['p_recettes', {id: 'demo-r6', date: D(-1), clientId: 'demo-c2', projetId: 'demo-p2', numero: 'DEMO-006', description: 'Solde one page', montant: 623, mode: 'Virement', statut: 'En attente', echeance: D(29)}],
    ['p_depenses', {id: 'demo-d1', date: M(-4, 2), fournisseur: 'Hébergeur fictif', categorie: 'Hébergement et noms de domaine', description: 'Hébergement annuel', ht: 59.88, tva: 11.98, ttc: 71.86, statut: 'Payée', paye: M(-4, 2), justifRef: 'Démo'}],
    ['p_depenses', {id: 'demo-d2', date: M(-3, 5), fournisseur: 'Logiciel fictif', categorie: 'Logiciels et abonnements', description: 'Abonnement design', ht: 10, tva: 2, ttc: 12, statut: 'Payée', paye: M(-3, 5)}],
    ['p_depenses', {id: 'demo-d3', date: M(-2, 5), fournisseur: 'Logiciel fictif', categorie: 'Logiciels et abonnements', description: 'Abonnement design', ht: 10, tva: 2, ttc: 12, statut: 'Payée', paye: M(-2, 5), justifRef: 'Démo'}],
    ['p_depenses', {id: 'demo-d4', date: M(-2, 18), fournisseur: 'Boutique fictive', categorie: 'Matériel informatique', description: 'Souris et support', ht: 74.17, tva: 14.83, ttc: 89, statut: 'Payée', paye: M(-2, 18), justifRef: 'Démo'}],
    ['p_depenses', {id: 'demo-d5', date: M(-1, 5), fournisseur: 'Logiciel fictif', categorie: 'Logiciels et abonnements', description: 'Abonnement design', ht: 10, tva: 2, ttc: 12, statut: 'Payée', paye: M(-1, 5), justifRef: 'Démo'}],
    ['p_depenses', {id: 'demo-d6', date: M(-1, 14), fournisseur: 'Réseau social fictif', categorie: 'Publicité et communication', description: 'Publication sponsorisée', ht: 25, tva: 5, ttc: 30, statut: 'Payée', paye: M(-1, 14), justifRef: 'Démo'}],
    ['p_depenses', {id: 'demo-d7', date: D(4), fournisseur: 'Registrar fictif', categorie: 'Hébergement et noms de domaine', description: 'Renouvellement du domaine', ht: 12.5, tva: 2.5, ttc: 15, statut: 'À payer'}],
    ['p_mouvements', {id: 'demo-m1', date: M(-4, 1), type: 'Apport personnel', montant: 300, note: 'Démo'}],
    ['p_mouvements', {id: 'demo-m2', date: M(-1, 10), type: 'Cotisations URSSAF payées', montant: 330, note: 'Démo'}],
    ['p_mouvements', {id: 'demo-m3', date: M(-1, 20), type: 'Retrait personnel', montant: 400, note: 'Démo'}]];
  toast('Chargement de la démonstration…');
  L.push(...DEMO.map(f => f({D, M})).flat());
  for (const [c, o] of L) await put(c, {...o, demo: true}, 'Démo', true);
  await log('Démonstration chargée', 'p_historique', '', L.length + ' éléments fictifs');
  toast('Démonstration chargée : ' + L.length + ' éléments fictifs.');
}
async function demoDel() {
  const l = DATA.flatMap(c => S[c].filter(x => x.demo).map(x => [c, x])); if (!l.length) return;
  if (!await ask('Supprimer la démonstration ?', `<p>Les ${l.length} éléments marqués « Démo » seront effacés définitivement. Tes vraies données ne sont pas touchées.</p>`, 'Supprimer la démo', true)) return;
  let n = 0; for (const [c, x] of l) if (await purgeDoc(c, x)) n++;
  await log('Démonstration supprimée', 'p_historique', '', n + ' éléments');
  toast('Démonstration supprimée.');
}

/* ---------- exports : CSV, Excel, sauvegarde ---------- */
const EXP = {
  p_recettes: ['Recettes', [['Date', r => r.date], ['Client', r => cliNom(r.clientId)], ['N° de facture', r => r.numero], ['Description', r => r.description], ['Montant (€)', r => num(r.montant)], ['Mode de paiement', r => r.mode], ['Statut', r => retard(r) ? 'En retard' : r.statut], ['Encaissée le', r => r.encaisse], ['Échéance', r => r.echeance], ['Projet', r => prj(r.projetId)?.nom || ''], ['Note', r => r.note], ['Démo', r => r.demo ? 'Oui' : '']]],
  p_depenses: ['Dépenses', [['Date', d => d.date], ['Fournisseur', d => d.fournisseur], ['Catégorie', d => d.categorie], ['Description', d => d.description], ['HT (€)', d => num(d.ht)], ['TVA (€)', d => num(d.tva)], ['TTC (€)', d => ttc(d)], ['Statut', d => d.statut], ['Payée le', d => d.paye], ['Justificatif', d => d.justifNom || d.justifRef || ''], ['Note', d => d.note], ['Démo', d => d.demo ? 'Oui' : '']]],
  p_mouvements: ['Autres mouvements', [['Date', x => x.date], ['Type', x => x.type], ['Montant (€)', x => (MVT[x.type] || 0) * num(x.montant)], ['Note', x => x.note], ['Démo', x => x.demo ? 'Oui' : '']]],
  p_clients: ['Clients et prospects', [['Nom', c => c.nom], ['Type', c => c.type], ['Interlocuteur', c => c.contact], ['Adresse électronique', c => c.email], ['Téléphone', c => c.tel], ['Adresse', c => c.adresse], ['Code postal', c => c.cp], ['Ville', c => c.ville], ['SIRET', c => c.siret], ['Étape', c => c.etape], ['Depuis le', c => c.etapeDate], ['Origine', c => c.source], ['Montant estimé (€)', c => c.valeur === '' || c.valeur == null ? '' : num(c.valeur)], ['CA encaissé (€)', c => caClient(c.id)], ['Prochaine action', c => c.action], ['Le', c => c.prochaine], ['Notes', c => c.notes], ['Démo', c => c.demo ? 'Oui' : '']]],
  p_projets: ['Projets', [['Projet', p => p.nom], ['Client', p => cliNom(p.clientId)], ['Type', p => p.type], ['Statut', p => p.statut], ['Début', p => p.debut], ['Livraison prévue', p => p.livraison], ['Avancement (%)', p => num(p.avancement)], ['Offert', p => offert(p) ? 'Oui' : 'Non'], ['Valeur normale si offert (€)', p => offert(p) && p.valeur !== '' && p.valeur != null ? num(p.valeur) : ''], ['Budget (€)', p => num(p.budget)], ['Facturé (€)', p => factProjet(p.id)], ['Coût estimé (€)', p => num(p.cout)], ['Rentabilité (€)', p => (factProjet(p.id) || num(p.budget)) - num(p.cout)], ['Notes', p => p.notes], ['Documents', p => p.docs], ['Démo', p => p.demo ? 'Oui' : '']]],
  p_historique: ['Historique', [['Date', h => h.t], ['Action', h => h.a], ['Type', h => LBL[h.col] || ''], ['Élément', h => h.lib], ['Détail', h => (h.diff || []).map(x => fl(h.col, x.k) + ' : ' + (x.av || 'vide') + ' → ' + (x.ap || 'vide')).join(' ; ')]]]
};
const rowsOf = col => { const [, c, lf] = EXP[col], l = lf ? lf() : col === 'p_historique' ? [...S.p_historique].sort((p, q) => String(q.t).localeCompare(String(p.t))) : live(col); return [c.map(x => x[0]), ...l.map(o => c.map(x => { const v = x[1](o); return v == null ? '' : v; }))]; };
const safe = v => typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
function csv(col) {
  const q = v => { if (typeof v === 'number') return String(Math.round(v * 100) / 100).replace('.', ','); v = String(safe(v) ?? ''); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  return '\ufeff' + rowsOf(col).map(r => r.map(q).join(';')).join('\r\n');
}
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), parts = [], cd = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.n), data = enc.encode(f.d), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(12, 0x21, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(14, 0x21, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    cd.push(new Uint8Array(c.buffer), name); off += 30 + name.length + data.length;
  }
  const len = cd.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, len, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...cd, new Uint8Array(e.buffer)]);
}
function xlsx(sheets) {
  const x = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
  const cn = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const X0 = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org/', SM = NS + 'spreadsheetml/2006/main', RL = NS + 'officeDocument/2006/relationships';
  const sh = sheets.map(s => {
    const rows = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => { const ref = cn(ci) + (ri + 1), st = ri ? '' : ' s="1"'; if (typeof v === 'number' && isFinite(v)) return `<c r="${ref}"${st}><v>${v}</v></c>`; if (v === '' || v == null) return ''; return `<c r="${ref}" t="inlineStr"${st}><is><t xml:space="preserve">${x(v)}</t></is></c>`; }).join('')}</row>`).join('');
    const cols = s.rows[0].map((h, ci) => `<col min="${ci + 1}" max="${ci + 1}" width="${Math.min(50, Math.max(10, ...s.rows.slice(0, 200).map(r => String(r[ci] ?? '').length + 2)))}" customWidth="1"/>`).join('');
    return `${X0}<worksheet xmlns="${SM}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${rows}</sheetData></worksheet>`;
  });
  const names = sheets.map(s => s.name.replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31));
  return zip([
    {n: '[Content_Types].xml', d: `${X0}<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sh.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`},
    {n: '_rels/.rels', d: `${X0}<Relationships xmlns="${NS}package/2006/relationships"><Relationship Id="rId1" Type="${RL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`},
    {n: 'xl/workbook.xml', d: `${X0}<workbook xmlns="${SM}" xmlns:r="${RL}"><sheets>${names.map((n, i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`},
    {n: 'xl/_rels/workbook.xml.rels', d: `${X0}<Relationships xmlns="${NS}package/2006/relationships">${sh.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sh.length + 1}" Type="${RL}/styles" Target="styles.xml"/></Relationships>`},
    {n: 'xl/styles.xml', d: `${X0}<styleSheet xmlns="${SM}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`},
    ...sh.map((d, i) => ({n: `xl/worksheets/sheet${i + 1}.xml`, d}))]);
}
let DL;
async function dl(name, data) {
  if (DL === undefined) { DL = null; try { DL = await window.claude?.use?.('downloads'); } catch (e) { /* indisponible */ } }
  if (!DL) { toast('Le téléchargement n’est pas disponible ici.'); return; }
  try { await DL.save({filename: name, data}); toast('Fichier prêt : ' + name); return true; }
  catch (e) { toast(e?.code === 'declined' ? 'Téléchargement annulé.' : e?.code === 'rate_limited' ? 'Patiente un instant, puis réessaie.' : e?.code === 'host_unavailable' ? 'Ouvre la page dans un navigateur pour télécharger.' : 'Le fichier n’a pas pu être enregistré.'); }
}
const stamp = () => iso(new Date());
async function backup() {
  const out = {app: 'Pilotage Création Perlyx', version: 1, date: new Date().toISOString(), collections: {}};
  for (const c of COLS) out.collections[c] = S[c].map(x => ({...x}));
  if (await dl(`pilotage-sauvegarde-${stamp()}.json`, JSON.stringify(out, null, 1))) await HOOK.onBackup?.();
}
/* ---------- sauvegarde de tout Mon espace (planner + pilotage + fichiers) ---------- */
const ALLC = () => X.allCols || COLS;
const blobIds = o => [...new Set((JSON.stringify(o).match(/\/_blob\/[\w-]+/g) || []).map(u => u.slice(7)))];
const toData = b => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
async function backupAll() {
  const out = {app: 'Mon espace', version: 1, date: new Date().toISOString(), collections: {}, fichiers: {}};
  for (const c of ALLC()) out.collections[c] = (S[c] || []).map(x => ({...x}));
  const ids = blobIds(out.collections); let miss = 0;
  if (ids.length) toast(`Préparation de ${ids.length} fichier(s)…`);
  for (const id of ids) { try { const r = await fetch('/_blob/' + id); if (!r.ok) throw 0; out.fichiers[id] = await toData(await r.blob()); } catch (e) { miss++; } }
  if (await dl(`mon-espace-sauvegarde-complete-${stamp()}.json`, JSON.stringify(out))) { await HOOK.onBackup?.(); if (miss) toast(`Sauvegarde prête, mais ${miss} fichier(s) n’ont pas pu être lus.`); }
}
async function restoreAll(file) {
  let o; try { o = JSON.parse(await file.text()); } catch (e) { toast('Ce fichier n’est pas une sauvegarde lisible.'); return; }
  if (!o || o.app !== 'Mon espace' || typeof o.collections !== 'object') { toast(o && o.app === 'Pilotage Création Perlyx' ? 'C’est une sauvegarde du pilotage seul : utilise « Restaurer une sauvegarde ».' : 'Ce fichier n’est pas une sauvegarde de Mon espace.'); return; }
  const cols = ALLC().filter(c => Array.isArray(o.collections[c]));
  const n0 = sum(cols, c => o.collections[c].length), nf = Object.keys(o.fichiers || {}).length;
  if (!n0) { toast('Cette sauvegarde est vide.'); return; }
  if (!await ask('Restaurer tout Mon espace ?', `<p>Sauvegarde du ${esc(new Date(o.date).toLocaleString('fr-FR'))} : ${n0} éléments et ${nf} fichier(s). Les éléments qui existent déjà sont remplacés par leur version sauvegardée. Rien d’autre n’est effacé.</p>`, 'Restaurer')) return;
  const d = X.db(); if (!d) { toast('Base de données indisponible.'); return; }
  const map = {}, a = nf ? await X.assets() : null; let bad = 0;
  if (nf && !a) toast('Les fichiers ne peuvent pas être ajoutés ici : seules les données seront restaurées.');
  if (a) { toast('Ajout des fichiers…'); for (const [id, u] of Object.entries(o.fichiers)) { try { if (!/^data:[\w.+/-]*;base64,/.test(u)) throw 0; const b = await (await fetch(u)).blob(); const r = a.putWithId ? await a.putWithId(id, b) : await a.upload(new File([b], 'fichier', {type: b.type})); map[id] = r.id; } catch (e) { bad++; } } }
  const fix = x => { let t = JSON.stringify(x); for (const [k, v] of Object.entries(map)) if (k !== v) t = t.split(k).join(v); return JSON.parse(t); };
  let n = 0; toast('Restauration en cours…');
  for (const c of cols) for (const x of o.collections[c]) { if (!x || typeof x !== 'object' || !/^[\w.:-]{1,120}$/.test(String(x.id || ''))) continue; const b = fix(x); const id = b.id; delete b.id; try { await d.doc(c + '/' + id).set(b); n++; } catch (e) { /* ignoré */ } }
  toast(`${n} élément(s) restauré(s)${nf ? `, ${nf - bad} fichier(s)` : ''}${bad ? ` (${bad} fichier(s) illisible(s))` : ''}.`);
}
async function restoreFile(file) {
  let o; try { o = JSON.parse(await file.text()); } catch (e) { toast('Ce fichier n’est pas une sauvegarde lisible.'); return; }
  if (!o || o.app !== 'Pilotage Création Perlyx' || typeof o.collections !== 'object') { toast('Ce fichier n’est pas une sauvegarde du pilotage.'); return; }
  const items = COLS.flatMap(c => (Array.isArray(o.collections[c]) ? o.collections[c] : []).filter(x => x && typeof x === 'object' && /^[\w-]{1,80}$/.test(String(x.id || ''))).map(x => [c, x]));
  if (!items.length) { toast('Cette sauvegarde est vide.'); return; }
  if (!await ask('Restaurer cette sauvegarde ?', `<p>Sauvegarde du ${esc(new Date(o.date).toLocaleString('fr-FR'))} : ${items.length} éléments. Ceux qui existent déjà seront remplacés par leur version sauvegardée. Rien d’autre n’est effacé.</p>`, 'Restaurer')) return;
  const d = X.db(); if (!d) { toast('Base de données indisponible.'); return; }
  let n = 0; toast('Restauration en cours…');
  for (const [c, x] of items) { const b = {...x}; delete b.id; try { await d.doc(c + '/' + x.id).set(b); n++; } catch (e) { /* élément ignoré */ } }
  await log('Restauration d’une sauvegarde', 'p_historique', '', n + ' élément(s) du ' + new Date(o.date).toLocaleDateString('fr-FR'));
  toast(n + ' élément(s) restauré(s).');
}

/* ---------- événements ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-pa]'); if (!b) return;
  const d = b.dataset, a = d.pa;
  if (a === 'new') return form(d.pc, {}, d.pp ? JSON.parse(d.pp) : {});
  if (a === 'ed') { const it = (S[d.pc] || []).find(x => x.id === d.pi); if (it) form(d.pc, it); return; }
  if (a === 'reg') return form('p_reglages', RG().id ? RG() : {id: 'main'});
  if (a === 'per') { P.per = d.pv; return render(); }
  if (a === 'sh') { P.ref = d.pv === '0' ? today() : shifted(+d.pv); return render(); }
  if (a === 'mon') { P.per = 'mois'; P.ref = new Date(CD.y, +d.pv, 1); return render(); }
  if (a === 'yr') { P.ref = new Date(P.ref.getFullYear() + (+d.pv), 0, 1); return render(); }
  if (['ftab', 'ctab', 'cf', 'pf', 'dtab'].includes(a)) { P[a] = d.pv; return render(); }
  if (a === 'mv') return move(d.pi, d.pv);
  if (a === 'restore') return restore(d.pc, d.pi);
  if (a === 'purge') return purge(d.pc, d.pi);
  if (a === 'emptytrash') return emptyTrash();
  if (a === 'import') return importer();
  if (a === 'demo') return demoLoad();
  if (a === 'demodel') return demoDel();
  if (a === 'csv') return dl(`pilotage-${EXP[d.pc][0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\W+/g, '-')}-${stamp()}.csv`, csv(d.pc));
  if (a === 'xlsx') return dl(`pilotage-${EXP[d.pc][0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\W+/g, '-')}-${stamp()}.xlsx`, xlsx([{name: EXP[d.pc][0], rows: rowsOf(d.pc)}]));
  if (a === 'xlsxall') return dl(`pilotage-complet-${stamp()}.xlsx`, xlsx(Object.keys(EXP).map(c => ({name: EXP[c][0], rows: rowsOf(c)}))));
  if (a === 'backup') return backup();
  if (a === 'restorebtn') { $('#pxfile')?.click(); }
  if (a === 'backupall') return backupAll();
  if (a === 'restoreallbtn') { $('#pxfileall')?.click(); }
});
document.addEventListener('change', e => { if ((e.target.id === 'pxfile' || e.target.id === 'pxfileall') && e.target.files[0]) { const f = e.target.files[0], all = e.target.id === 'pxfileall'; e.target.value = ''; all ? restoreAll(f) : restoreFile(f); } });
function filt(inp) {
  const q = inp.value.trim().toLowerCase(); P.q[inp.dataset.k] = inp.value;
  let n = 0; document.querySelectorAll('#pxt [data-q]').forEach(r => { const h = q && !r.dataset.q.includes(q); r.hidden = h; if (!h) n++; });
}
document.addEventListener('input', e => { if (e.target.id === 'pxq') filt(e.target); });
/* glisser-déposer du pipeline */
document.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-drag]'); if (c) { e.dataTransfer.setData('text/plain', c.dataset.drag); e.dataTransfer.effectAllowed = 'move'; c.classList.add('drag'); } });
document.addEventListener('dragend', e => e.target.closest?.('[data-drag]')?.classList.remove('drag'));
document.addEventListener('dragover', e => { const z = e.target.closest?.('[data-drop]'); if (z) { e.preventDefault(); z.classList.add('over'); } });
document.addEventListener('dragleave', e => { const z = e.target.closest?.('[data-drop]'); if (z && !z.contains(e.relatedTarget)) z.classList.remove('over'); });
document.addEventListener('drop', e => { const z = e.target.closest?.('[data-drop]'); if (!z) return; e.preventDefault(); z.classList.remove('over'); const id = e.dataTransfer.getData('text/plain'); if (id) move(id, z.dataset.drop); });
/* info-bulles */
const showTip = (el, x, y) => { tip.textContent = el.dataset.tip; tip.classList.add('on'); const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; tip.style.top = Math.max(8, y - r.height - 12) + 'px'; };
document.addEventListener('pointermove', e => { const el = e.target.closest?.('.pxon [data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tip.classList.remove('on'); });
document.addEventListener('focusin', e => { const el = e.target.closest?.('.pxon [data-tip]'); if (el) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } else tip.classList.remove('on'); });
addEventListener('scroll', () => tip.classList.remove('on'), {passive: true});

/* ---------- après chaque rendu ---------- */
let lastView = '';
function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('.kv[data-n]').forEach(el => {
    const n = Number(el.dataset.n); if (!n) return; const t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / 650), e = 1 - Math.pow(1 - k, 3); el.textContent = eur(n * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function after(view) {
  const on = view.startsWith('pilotage'); document.body.classList.toggle('pxon', on); tip.classList.remove('on');
  ro.disconnect();
  if (!on) { lastView = view; HOOK.after?.(view); return; }
  const main = $('#main');
  if (view !== lastView) { main.classList.add('pxanim'); setTimeout(() => main.classList.remove('pxanim'), 900); countUp(); }
  lastView = view;
  main.querySelectorAll('.pxc').forEach(el => ro.observe(el));
  const q = $('#pxq'); if (q) { q.value = P.q[q.dataset.k] || ''; filt(q); }
  HOOK.after?.(view);
}
const API = {S, V, X, esc, eur, iso, pd, add, today, uid, MOIS, $, render, live, num, sum, inR, ds, pct, kE, attr, blobOk, MC, C1, C2, PIPE, LBL, RG, taux, cli, cliNom, prj, recs, encDate, ttc, CA, FACT, DEP, attente, retard, echeance, treso, months, put, log, ask, toast, form, FX, trash, purgeDoc, hd, nb, edb, tile, chips, backup, retard_: retard, search, expBtns, emptyBox, demoTag, demoBanner, statTag, offert, qOf, dl, xlsx, csv, EXP, COLS, DATA, barChart, lineChart, hbars, scale, axes, barPath, labelsX, kpi, CHARTS, fl, HOOK, P, ROUTES, DEMO, LIBX, dlg, filt};
(window.PilotageExt || []).forEach(f => { try { f(API); } catch (e) { console.error(e); } });
HOOK.ready?.();
const route = r => (ROUTES.find(([p]) => r.startsWith(p)) || [])[1];
return {after, route, COLS};
};
