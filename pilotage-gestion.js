/* Pilotage Création Perlyx, lot 2 : facturation (devis, factures, acomptes, soldes, avoirs, PDF),
   comptabilité et fiscalité (livre des recettes, registre des achats, cotisations, échéances, TVA,
   provisions, déclarations) et objectifs.
   Chargé avant pilotage.js, qui l'appelle avec ses outils (objet A). Rien n'est envoyé, déclaré ni payé. */
(window.PilotageExt = window.PilotageExt || []).push(function (A) {
'use strict';
const {S, V, esc, eur, iso, pd, add, today, uid, MOIS, $, render, live, num, sum, inR, ds, pct, kE, attr, MC, C1, C2,
  put, log, ask, toast, form, FX, hd, nb, edb, tile, chips, search, expBtns, emptyBox, demoTag, demoBanner, qOf, dl,
  EXP, COLS, DATA, hbars, CHARTS, HOOK, P, ROUTES, DEMO, LIBX, dlg, cli, cliNom, prj, CA, DEP, taux, RG, months, LBL, trash, treso} = A;

/* ---------- collections ---------- */
['p_documents', 'p_declarations', 'p_echeances', 'p_objectifs'].forEach(c => { if (!COLS.includes(c)) COLS.push(c); if (!DATA.includes(c)) DATA.push(c); S[c] = S[c] || []; });
Object.assign(LBL, {p_documents: 'Document', p_declarations: 'Déclaration', p_echeances: 'Échéance', p_objectifs: 'Objectifs'});
ROUTES.push(['pilotage-doc-', 'pilotage-facturation']);
Object.assign(P, {btab: 'tous', ktab: 'livre', ky: today().getFullYear(), oy: today().getFullYear()});

/* ---------- outils ---------- */
const r2 = v => Math.round(v * 100) / 100;
const nf = v => num(v).toLocaleString('fr-FR', {maximumFractionDigits: 2});
const pn = v => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); return s === '' ? '' : Number(s); };
const delai = () => { const t = RG().delai; return t === '' || t == null ? 30 : num(t); };
const ENT = () => S.p_reglages.find(x => x.id === 'entreprise') || {};
const FISC = () => S.p_reglages.find(x => x.id === 'fiscal') || {};
const dft = (v, d) => v === '' || v == null ? d : num(v);
const TY = {
  devis: {l: 'Devis', s: 'D', t: 'DEVIS'},
  facture: {l: 'Facture', s: 'F', t: 'FACTURE'},
  acompte: {l: 'Facture d’acompte', s: 'F', t: 'FACTURE D’ACOMPTE'},
  solde: {l: 'Facture de solde', s: 'F', t: 'FACTURE DE SOLDE'},
  avoir: {l: 'Avoir', s: 'AV', t: 'AVOIR'}
};
const isFact = d => ['facture', 'acompte', 'solde'].includes(d.type);
const docs = () => live('p_documents');
const doc = id => S.p_documents.find(x => x.id === id);
const tot = d => r2(sum(d.lignes || [], l => num(l.q) * num(l.pu)));
const total = d => d.statut !== 'Brouillon' && d.total != null ? num(d.total) : tot(d);
const avoirsDe = id => docs().filter(a => a.type === 'avoir' && a.factureId === id && a.statut === 'Émis');
const avoirTot = id => sum(avoirsDe(id), total);
const paye = id => sum(live('p_recettes').filter(r => r.docId === id && r.statut === 'Encaissée' && num(r.montant) > 0), r => r.montant);
const reste = d => Math.max(0, r2(total(d) - avoirTot(d.id) - paye(d.id)));
const expire = d => d.type === 'devis' && d.statut === 'Émis' && !!pd(d.validite) && pd(d.validite) < today();
function etat(d) {
  if (d.statut === 'Brouillon') return ['Brouillon', ''];
  if (d.type === 'devis') return d.statut === 'Accepté' ? ['Accepté', 'ok'] : d.statut === 'Refusé' ? ['Refusé', ''] : expire(d) ? ['Expiré', 'bad'] : ['En attente de réponse', 'wait'];
  if (d.type === 'avoir') return num(d.aRembourser) > 0 && !d.rembourse ? ['Remboursement à faire', 'bad'] : ['Émis', 'ok'];
  if (avoirTot(d.id) >= total(d) - 0.005) return ['Annulée par avoir', ''];
  if (reste(d) <= 0.005) return ['Payée', 'ok'];
  if (pd(d.echeance) && pd(d.echeance) < today()) return ['En retard', 'bad'];
  return paye(d.id) > 0 ? ['Partiellement payée', 'wait'] : ['En attente de paiement', 'wait'];
}
const tag = d => { const [l, c] = etat(d); return `<span class="st ${c}">${esc(l)}</span>`; };
const titre = d => TY[d.type].l + ' ' + (d.numero || '(brouillon)');
LIBX.p_documents = o => [TY[o.type]?.l || 'Document', o.numero || 'brouillon', cliNom(o.clientId)].filter(Boolean).join(' · ');
LIBX.p_declarations = o => [o.type, o.periode].filter(Boolean).join(' · ');
LIBX.p_echeances = o => o.libelle || 'Échéance';
LIBX.p_objectifs = o => 'Objectifs ' + String(o.id || '').replace('obj-', '');
const snapC = id => { const c = cli(id) || {}; return {nom: c.nom || '', contact: c.contact || '', adresse: c.adresse || '', cp: c.cp || '', ville: c.ville || '', siret: c.siret || '', type: c.type || ''}; };
const snapE = () => { const e = ENT(); return {identite: e.identite || '', adresse: e.adresse || '', cp: e.cp || '', ville: e.ville || '', siren: e.siren || '', email: e.email || '', tel: e.tel || '', paiement: e.paiement || '', mentionsFacture: e.mentionsFacture || MENT_F, mentionsDevis: e.mentionsDevis ?? MENT_D}; };
const MENT_F = 'Retard de paiement : pénalités au taux appliqué par la Banque centrale européenne à son opération de refinancement la plus récente, majoré de 10 points de pourcentage, et indemnité forfaitaire pour frais de recouvrement de 40 € (articles L. 441-10 et D. 441-5 du Code de commerce). Pas d’escompte pour paiement anticipé.';
const MENT_D = 'Nom de domaine : enregistré au nom du Client, facturé à part au prix coûtant majoré de 10 € par an. Inclus : deux séries de corrections, regroupées et transmises dans les 10 jours. Documents joints : conditions générales de vente, contrat de création, accord de sous-traitance des données personnelles s’il y a lieu.';
const entOk = () => { const e = ENT(); return !!(e.identite && e.adresse && e.ville && e.siren); };
function sched(t) {
  const s = dft(ENT().seuil, 1000);
  if (t < s) { const a = r2(t / 2); return `50 % à la commande (${eur(a)}), 50 % avant la mise en ligne (${eur(r2(t - a))})`; }
  const a = r2(t * 0.3), b = r2(t * 0.4); return `30 % à la commande (${eur(a)}), 40 % à la validation de la maquette (${eur(b)}), 30 % avant la mise en ligne (${eur(r2(t - a - b))})`;
}
const hist = (d, a) => [...(d.hist || []), {t: new Date().toISOString(), a}];

/* ---------- numérotation chronologique, sans trou ---------- */
const emisAll = s => S.p_documents.filter(d => d.statut !== 'Brouillon' && !d.demo && d.numero && TY[d.type]?.s === s);
function nextNum(s, date) {
  const y = date.slice(0, 4), pre = `${s}-${y}-`;
  const n = Math.max(0, ...emisAll(s).filter(d => String(d.numero).startsWith(pre)).map(d => parseInt(String(d.numero).slice(pre.length), 10) || 0));
  return pre + String(n + 1).padStart(3, '0');
}
const lastDate = s => emisAll(s).map(d => d.date).sort().pop() || '';

/* ---------- réglages : informations des documents, fiscalité, objectifs ---------- */
FX.x_entreprise = {col: 'p_reglages', t: 'informations des documents', help: 'Elles s’impriment sur tes devis et factures. Un document émis garde les informations du jour de son émission.', f: [
  ['identite', 'Prénom et NOM de l’entrepreneur', 'text', null, {req: 1}], ['siren', 'SIREN (après l’immatriculation)'],
  ['adresse', 'Adresse professionnelle'], ['cp', 'Code postal'], ['ville', 'Ville'],
  ['email', 'Adresse électronique', 'email'], ['tel', 'Téléphone', 'tel'],
  ['validite', 'Validité d’un devis (jours)', 'number', null, {min: 1, max: 365}], ['seuil', 'Seuil entre paiement en 2 et en 3 fois (€)', 'number', null, {min: 0}],
  ['paiement', 'Modalités de paiement imprimées (ex. : virement, coordonnées jointes)', 'textarea'],
  ['mentionsFacture', 'Mentions de retard de paiement et d’escompte', 'textarea'], ['mentionsDevis', 'Conditions imprimées sur les devis', 'textarea']]};
FX.x_fiscal = {col: 'p_reglages', t: 'réglages fiscaux', help: 'Valeurs reprises de ton classeur finance. Les seuils sont ceux de 2026 : à vérifier pour 2027. Tout ce qui en découle est une estimation.', f: [
  ['debut', 'Date de début d’activité', 'date'], ['periodicite', 'Déclaration URSSAF', 'select', ['Trimestrielle', 'Mensuelle']],
  ['acre', 'ACRE accordée', 'select', ['Non', 'Oui']], ['partAcre', 'Part des cotisations payée avec l’ACRE (%)', 'number', null, {min: 0, max: 100}], ['acreFin', 'Fin de l’ACRE', 'date'],
  ['tauxImpot', 'Ton taux d’impôt estimé (%), lisible sur ton avis d’impôt', 'number', null, {min: 0, max: 60}],
  ['seuilTva', 'Franchise de TVA : seuil de base (€)', 'number', null, {min: 0}], ['seuilTvaMaj', 'Franchise de TVA : seuil majoré (€)', 'number', null, {min: 0}],
  ['plafond', 'Plafond de chiffre d’affaires de la micro-entreprise (€)', 'number', null, {min: 0}]],
  check: (o, errs) => { if (num(o.seuilTvaMaj) && num(o.seuilTva) && num(o.seuilTvaMaj) < num(o.seuilTva)) errs.push([$('#px_seuilTvaMaj'), 'Le seuil majoré doit être au moins égal au seuil de base.']); }};
const FDEF = {id: 'fiscal', periodicite: 'Trimestrielle', acre: 'Non', partAcre: 75, seuilTva: 37500, seuilTvaMaj: 41250, plafond: 83600};
FX.x_obj = {col: 'p_objectifs', t: 'objectifs', help: 'Tes objectifs servent de repère. Les jauges comparent avec ce que tu as réellement enregistré.', f: [
  ['caAn', 'Chiffre d’affaires annuel visé (€)', 'number', null, {min: 0}], ['caMois', 'Chiffre d’affaires mensuel visé (€), vide = annuel ÷ 12', 'number', null, {min: 0}],
  ['clients', 'Nouveaux clients visés', 'number', null, {min: 0}], ['ventes', 'Devis acceptés visés', 'number', null, {min: 0}],
  ['marge', 'Rentabilité visée (% du chiffre d’affaires)', 'number', null, {min: 0, max: 100}]]};
FX.p_declarations = {t: 'déclaration', help: 'Note ce que tu as réellement déclaré sur le site officiel : cette page ne déclare rien et ne paie rien. Un paiement de cotisations noté ici crée aussi le mouvement « Cotisations URSSAF payées » des finances : ne le saisis pas une deuxième fois.', f: [
  ['type', 'Type', 'select', ['Cotisations URSSAF', 'Déclaration de revenus', 'CFE', 'TVA', 'Autre']], ['periode', 'Période concernée', 'text', null, {req: 1}],
  ['dateDeclaration', 'Déclarée le', 'date', null, {req: 1}], ['caDeclare', 'Chiffre d’affaires déclaré (€)', 'number', null, {min: 0}],
  ['montant', 'Montant dû ou payé (€)', 'number', null, {min: 0}], ['paye', 'Payé le', 'date'], ['reference', 'Référence ou numéro de récépissé'], ['note', 'Note', 'textarea']],
  after: async o => {
    const mid = 'mvd-' + o.id, m = S.p_mouvements.find(x => x.id === mid);
    if (o.type === 'Cotisations URSSAF' && o.paye && num(o.montant) > 0) await put('p_mouvements', {id: mid, date: o.paye, type: 'Cotisations URSSAF payées', montant: num(o.montant), note: 'Déclaration ' + o.periode, declId: o.id, ...(o.demo ? {demo: true} : {})}, m ? 'Modification' : 'Ajout', true);
    else if (m && !m.corbeille) await put('p_mouvements', {...m, corbeille: new Date().toISOString()}, 'Mise à la corbeille', true);
  }};
FX.p_echeances = {t: 'échéance', help: 'Aide-mémoire : reprends les dates exactes sur tes comptes officiels.', f: [
  ['libelle', 'Échéance', 'text', null, {req: 1}], ['organisme', 'Organisme'], ['date', 'Date limite', 'date'], ['montant', 'Montant estimé (€)', 'number', null, {min: 0}],
  ['statut', 'État', 'select', ['À faire', 'Fait']], ['fait', 'Fait le', 'date'], ['note', 'Précision', 'textarea']],
  check: o => { if (o.statut === 'Fait' && !o.fait) o.fait = iso(new Date()); if (o.statut !== 'Fait') o.fait = ''; }};
FX.p_recettes.check = (o, errs) => {
  const prev = S.p_recettes.find(x => x.id === o.id);
  if (prev?.docId && Math.abs(num(prev.montant) - num(o.montant)) > 0.001) errs.push([$('#px_montant'), 'Ce montant vient d’une facture : pour le changer, passe par la facture (paiement ou avoir).']);
};
const SEED = [{"libelle": "Choisir déclaration mensuelle ou trimestrielle", "organisme": "URSSAF", "note": "À choisir à la création. Le rythme se change ensuite sous conditions."}, {"libelle": "Demander l’ACRE", "organisme": "URSSAF", "note": "Aide sous conditions, jamais automatique. Délai : 60 jours après l’ouverture de l’activité."}, {"libelle": "Déclaration de revenus", "organisme": "impots.gouv.fr", "note": "Le chiffre d’affaires de l’activité se reporte sur la déclaration. Dates publiées chaque printemps."}, {"libelle": "CFE, cotisation foncière des entreprises", "organisme": "impots.gouv.fr", "note": "Exonérée l’année de création. Ensuite due même à domicile, sauf exonération, dont celle liée à 5 000 € de chiffre d’affaires au plus. Paiement au 15 décembre."}, {"libelle": "Déclaration initiale de CFE (1447-C)", "organisme": "impots.gouv.fr", "note": "Date limite à vérifier auprès du service des impôts des entreprises."}, {"libelle": "Facturation électronique : savoir recevoir", "organisme": "impots.gouv.fr", "note": "En place depuis le 1er septembre 2026 pour les entreprises assujetties. Confirme ta situation en franchise de TVA."}, {"libelle": "Facturation électronique : savoir émettre", "organisme": "impots.gouv.fr", "note": "Annoncée pour les micro-entreprises au 1er septembre 2027. La franchise de TVA n’en dispense pas (note juridique du 29/12/2026)."}, {"libelle": "Ouvrir un compte bancaire dédié", "organisme": "Banque", "note": "Obligatoire au-delà de 10 000 € de chiffre d’affaires deux années de suite. Recommandé dès le départ."}, {"libelle": "Assurance professionnelle", "organisme": "Assureur", "note": "Responsabilité civile professionnelle : garanties et prix à demander. Décision reportée à plus tard par la responsable (réponse du 2026-12-26) : rien n'est compté dans les prévisions tant qu'aucun devis n'est saisi. [À COMPLÉTER : date de décision et prix sur devis]"}, {"libelle": "Renouveler l’hébergement OVHcloud", "organisme": "OVHcloud", "note": "Le prix passe de 28,66 € à 143,86 € TTC la deuxième année, selon le relevé du 18/12/2026."}, {"libelle": "Renouveler les noms de domaine", "organisme": "Bureau d’enregistrement", "note": "Voir la feuille Noms de domaine."}, {"libelle": "Renouveler les abonnements logiciels", "organisme": "Éditeurs", "note": "Supprimer ceux qui ne servent plus. Abonnement Claude en cours, seule dépense déjà faite pour Création Perlyx selon la responsable (réponse du 2026-12-26) : [À COMPLÉTER : montant et date de l'abonnement Claude]. Outil de facturation : choix reporté, selon l'activité."}];

/* ---------- PDF (A4, polices standard, logo officiel) ---------- */
const WA = {0x20AC: 0x80, 0x201A: 0x82, 0x201E: 0x84, 0x2026: 0x85, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x0178: 0x9F, 0x202F: 0x20, 0x00A0: 0x20, 0x2009: 0x20, 0x2007: 0x20, 0x2011: 0x2D};
const wa = s => { let o = ''; for (const ch of String(s ?? '')) { const c = ch.codePointAt(0); o += String.fromCharCode(WA[c] ?? (c < 0x20 ? 0x20 : c < 0x80 || (c >= 0xA0 && c <= 0xFF) ? c : 0x3F)); } return o; };
const pstr = s => '(' + wa(s).replace(/[\\()]/g, m => '\\' + m) + ')';
const mctx = document.createElement('canvas').getContext('2d');
const tw = (s, z, b) => { mctx.font = (b ? 'bold ' : '') + '100px Helvetica, Arial, sans-serif'; return mctx.measureText(String(s ?? '').replace(/[\u202f\u00a0]/g, ' ')).width / 100 * z; };
function wrap(s, z, w, b) {
  const out = [];
  String(s ?? '').split(/\r?\n/).forEach(par => {
    let line = '';
    par.split(/\s+/).filter(Boolean).forEach(word => {
      const t = line ? line + ' ' + word : word;
      if (tw(t, z, b) <= w || !line) line = t; else { out.push(line); line = word; }
      while (tw(line, z, b) > w && line.length > 1) { let k = line.length - 1; while (k > 1 && tw(line.slice(0, k), z, b) > w) k--; out.push(line.slice(0, k)); line = line.slice(k); }
    });
    out.push(line);
  });
  return out;
}
const K = {ink: '0.043 0.122 0.231', pet: '0.059 0.420 0.478', gold: '0.831 0.659 0.416', mute: '0.330 0.350 0.390', line: '0.870 0.850 0.800', ivory: '0.973 0.961 0.933', wm: '0.900 0.900 0.900'};
const f2 = v => (Math.round(v * 100) / 100).toString();
let LOGO;
async function logo() {
  if (LOGO !== undefined) return LOGO;
  LOGO = null;
  try {
    const im = new Image(); im.src = 'assets/perlyx/logo-horizontal.png'; await im.decode();
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0);
    const bin = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    LOGO = {u, w: c.width, h: c.height};
  } catch (e) { /* logo indisponible : nom écrit à la place */ }
  return LOGO;
}
function pdfBytes(pages, img, title) {
  const enc = s => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
  const parts = [], offs = []; let pos = 0;
  const push = u => { parts.push(u); pos += u.length; };
  const obj = (n, body, bin) => { offs[n] = pos; push(enc(`${n} 0 obj\n`)); push(enc(body)); if (bin) { push(bin); push(enc('\nendstream')); } push(enc('\nendobj\n')); };
  push(enc('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'));
  const np = pages.length, base = 6, pageNums = pages.map((_, i) => base + i * 2);
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pageNums.map(n => n + ' 0 R').join(' ')}] /Count ${np} >>`);
  obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  if (img) obj(5, `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.u.length} >>\nstream\n`, img.u);
  else obj(5, '<< >>');
  pages.forEach((p, i) => {
    const content = p.join('\n');
    obj(pageNums[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${img ? ' /XObject << /Im1 5 0 R >>' : ''} >> /Contents ${pageNums[i] + 1} 0 R >>`);
    obj(pageNums[i] + 1, `<< /Length ${content.length} >>\nstream\n`, enc(content));
  });
  const info = base + np * 2, d = new Date(), p2 = n => String(n).padStart(2, '0');
  obj(info, `<< /Title ${pstr(title)} /Producer (Pilotage Cr\xE9ation Perlyx) /CreationDate (D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}) >>`);
  const xo = pos, n = info + 1;
  let x = `xref\n0 ${n}\n0000000000 65535 f \n`;
  for (let i = 1; i < n; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(enc(x + `trailer\n<< /Size ${n} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xo}\n%%EOF\n`));
  return new Blob(parts, {type: 'application/pdf'});
}
async function pdfOf(d) {
  const draft = d.statut === 'Brouillon', E = draft ? snapE() : {...snapE(), ...(d.emetteur || {})}, C = draft ? snapC(d.clientId) : (d.client || snapC(d.clientId));
  const T = TY[d.type], L = await logo(), pages = [], M = 48, R = 547, BOT = 842 - 74;
  let pg, y;
  const tx = (x, yy, s, o = {}) => { const z = o.s || 9.5; let xx = x; if (o.a === 'r') xx = x - tw(s, z, o.b); pg.push(`BT ${K[o.c || 'ink']} rg /${o.b ? 'F2' : 'F1'} ${z} Tf 1 0 0 1 ${f2(xx)} ${f2(842 - yy)} Tm ${pstr(s)} Tj ET`); };
  const ln = (x1, y1, x2, c = 'line', w = 0.6) => pg.push(`${K[c]} RG ${w} w ${f2(x1)} ${f2(842 - y1)} m ${f2(x2)} ${f2(842 - y1)} l S`);
  const box = (x, yy, w, h, fill, stroke) => pg.push(`${fill ? K[fill] + ' rg ' : ''}${stroke ? K[stroke] + ' RG 0.8 w ' : ''}${f2(x)} ${f2(842 - yy - h)} ${f2(w)} ${f2(h)} re ${fill && stroke ? 'B' : fill ? 'f' : 'S'}`);
  const para = (s, o = {}) => { const z = o.s || 9, lh = z * 1.38; wrap(s, z, o.w || R - M, o.b).forEach(l => { need(lh); tx(o.x || M, y, l, {s: z, b: o.b, c: o.c}); y += lh; }); };
  const COLX = {d: M + 8, q: 380, pu: 466, t: R - 8};
  const thead = () => { box(M, y, R - M, 20, 'ivory'); [['Désignation', COLX.d], ['Qté', COLX.q, 'r'], ['Prix unitaire HT', COLX.pu, 'r'], ['Total HT', COLX.t, 'r']].forEach(([l, x, a]) => tx(x, y + 13.5, l, {s: 8.5, b: 1, a})); y += 34; };
  let inTable = false;
  const newPage = () => { pg = []; pages.push(pg); y = 60; if (pages.length > 1) { tx(M, 44, `${T.l} ${d.numero || '(brouillon)'} · suite`, {s: 8.5, c: 'mute'}); ln(M, 52, R, 'gold', 0.8); y = 72; if (inTable) thead(); } };
  const need = h => { if (y + h > BOT) newPage(); };
  newPage();
  /* en-tête */
  if (L) { const h = 46, w = h * L.w / L.h; pg.push(`q ${f2(w)} 0 0 ${h} ${M} ${f2(842 - 34 - h)} cm /Im1 Do Q`); }
  else tx(M, 66, 'Création Perlyx', {s: 18, b: 1});
  tx(R, 58, T.t, {s: 17, b: 1, a: 'r'});
  tx(R, 76, draft ? 'Brouillon, non numéroté' : 'N° ' + d.numero, {s: 10, b: 1, a: 'r', c: draft ? 'mute' : 'ink'});
  tx(R, 90, 'Date : ' + ds(d.date), {s: 9.5, a: 'r'});
  if (d.type === 'devis' && d.validite) tx(R, 103, 'Valable jusqu’au : ' + ds(d.validite), {s: 9.5, a: 'r'});
  if (isFact(d) && d.echeance) tx(R, 103, 'Échéance : ' + ds(d.echeance), {s: 9.5, a: 'r'});
  ln(M, 120, R, 'gold', 1);
  /* parties */
  const blk = (x, lab, lines) => { let yy = 140; tx(x, yy, lab, {s: 8, b: 1, c: 'pet'}); yy += 14; lines.filter(l => l && l[0]).forEach(([s, b]) => wrap(s, 9.5, 225, b).forEach(l => { tx(x, yy, l, {s: 9.5, b}); yy += 13; })); return yy; };
  const yE = blk(M, 'ÉMETTEUR', [[(E.identite || '[Prénom NOM]') + ', entrepreneur individuel (EI)', 1], ['Nom commercial : Création Perlyx'], [E.adresse], [[E.cp, E.ville].filter(Boolean).join(' ')], [E.siren ? 'SIREN ' + E.siren : '[SIREN à compléter]'], [E.email], [E.tel]]);
  const yC = blk(316, 'CLIENT', [[C.nom || '[Client à choisir]', 1], [C.contact ? 'À l’attention de ' + C.contact : ''], [C.adresse], [[C.cp, C.ville].filter(Boolean).join(' ')], [C.siret ? 'SIREN ou SIRET ' + C.siret : '']]);
  y = Math.max(yE, yC) + 12;
  if (d.objet) para('Objet : ' + d.objet, {s: 10.5, b: 1});
  const src = d.devisId && doc(d.devisId), fac = d.factureId && doc(d.factureId);
  if (d.type === 'acompte' && src) para(`Acompte sur le devis n° ${src.numero || '(brouillon)'} du ${ds(src.date)}.`, {c: 'mute'});
  if (d.type === 'solde' && src) para(`Solde du devis n° ${src.numero || '(brouillon)'} du ${ds(src.date)}, acomptes déjà facturés déduits.`, {c: 'mute'});
  if (d.type === 'avoir' && fac) para(`Avoir sur la facture n° ${fac.numero} du ${ds(fac.date)}.`, {s: 10, b: 1});
  if (d.type === 'devis') para('Signature : à distance. Devis envoyé par e-mail, renvoyé signé par e-mail ou signé par signature électronique.', {c: 'mute'});
  if (d.type === 'devis') { para('Qualité du client : professionnel. Le Client déclare agir pour les besoins de son activité professionnelle.', {c: 'mute'}); need(14); tx(M, y, 'Effectif :', {c: 'mute'}); box(M + 50, y - 8, 8, 8, null, 'mute'); tx(M + 62, y, '5 salariés au plus', {c: 'mute'}); box(M + 160, y - 8, 8, 8, null, 'mute'); tx(M + 172, y, 'plus de 5 salariés', {c: 'mute'}); y += 13; }
  y += 8;
  /* lignes */
  inTable = true; need(60); thead();
  (d.lignes || []).forEach(l => {
    const ls = wrap(l.d || '', 9.5, COLX.q - 40 - COLX.d), h = ls.length * 12.5 + 8; need(h);
    ls.forEach((s, i) => tx(COLX.d, y + i * 12.5, s));
    tx(COLX.q, y, nf(l.q), {a: 'r'}); tx(COLX.pu, y, eur(l.pu), {a: 'r'}); tx(COLX.t, y, eur(r2(num(l.q) * num(l.pu))), {a: 'r'});
    y += h - 8; ln(M, y, R); y += 12;
  });
  inTable = false;
  /* totaux */
  const t = tot(d); need(70); y += 4;
  const trow = (l, v, b) => { tx(COLX.pu, y, l, {a: 'r', b, s: b ? 10.5 : 9.5}); tx(COLX.t, y, v, {a: 'r', b, s: b ? 10.5 : 9.5}); y += 16; };
  trow('Total HT', eur(t)); trow('TVA', 'non applicable');
  box(330, y - 11, R - 330, 21, 'ivory'); y += 3;
  trow(d.type === 'avoir' ? 'Montant de l’avoir' : d.type === 'devis' ? 'Total à payer' : 'Net à payer', eur(t), 1);
  y += 6; para('TVA non applicable, article 293 B du CGI.', {s: 9.5, b: 1}); y += 8;
  /* conditions */
  need(30); tx(M, y, 'CONDITIONS', {s: 8, b: 1, c: 'pet'}); y += 14;
  if (d.type === 'devis') {
    if (t === 0) para('Site offert : aucune somme ne sera demandée pour les prestations décrites ci-dessus. Toute demande en dehors de ce devis fera l’objet d’un nouveau devis.', {b: 1});
    else para('Échéancier : ' + (d.echeancier || sched(t)) + '.');
    if (d.delai) para(`Délai indicatif de mise en ligne, fixé pour ce projet : ${nf(d.delai)} semaine${num(d.delai) > 1 ? 's' : ''} après la réception ${t > 0 ? 'de l’acompte et ' : ''}de tous les contenus, sauf mention « date ferme ».`);
    if (E.mentionsDevis) para(E.mentionsDevis);
  }
  if (isFact(d)) { if (d.presta) para((d.type === 'acompte' ? 'Date du versement de l’acompte : ' : 'Date de la prestation : ') + ds(d.presta) + '.'); if (d.echeance) para('Date d’échéance : ' + ds(d.echeance) + '.'); if (d.bc) para('Référence de commande du client : ' + d.bc + '.'); para('Opération : prestation de services.'); }
  if (d.type === 'avoir' && fac) para(`Cet avoir réduit ou annule la facture n° ${fac.numero}. Le montant est déduit de ce qui reste dû ou remboursé.`);
  if (d.type !== 'avoir' && E.paiement) para('Modalités de paiement : ' + E.paiement);
  if (d.type !== 'avoir' && E.mentionsFacture) para(E.mentionsFacture);
  if (d.cond) { y += 4; para(d.cond); }
  if (d.type === 'devis') {
    need(118); y += 10; const y0 = y; box(M, y0, R - M, 104, null, 'line'); y = y0 + 18;
    tx(M + 12, y, 'Bon pour accord', {s: 10.5, b: 1}); y += 16;
    para('Je reconnais avoir reçu et accepté les conditions générales de vente, je déclare agir pour les besoins de mon activité professionnelle et je signe ce devis à distance (renvoi par e-mail ou signature électronique).', {x: M + 12, w: R - M - 24});
    y += 10; tx(M + 12, y, 'Date :', {s: 9.5}); tx(300, y, 'Signature du Client :', {s: 9.5}); y = y0 + 112;
  }
  /* pied de page et filigrane */
  const foot = ['Création Perlyx', (E.identite ? E.identite + ' EI' : ''), E.siren ? 'SIREN ' + E.siren : '', E.email].filter(Boolean).join(' · ');
  const wm = d.demo ? 'DÉMONSTRATION' : draft ? 'BROUILLON' : '';
  pages.forEach((p, i) => {
    pg = p; ln(M, 800, R, 'line', 0.6);
    tx(M, 814, foot, {s: 7.5, c: 'mute'}); tx(R, 814, `Page ${i + 1}/${pages.length}`, {s: 7.5, c: 'mute', a: 'r'});
    if (wm) p.unshift(`q BT ${K.wm} rg /F2 ${wm.length > 10 ? 58 : 78} Tf 0.819 0.574 -0.574 0.819 ${wm.length > 10 ? 110 : 140} 250 Tm ${pstr(wm)} Tj ET Q`);
  });
  return pdfBytes(pages, L, `${T.l} ${d.numero || 'brouillon'}`);
}
const slug = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
async function pdfDl(d) {
  toast('Préparation du PDF…');
  try { const b = await pdfOf(d); await dl(`${slug(TY[d.type].l)}-${d.numero || 'brouillon'}${d.clientId ? '-' + slug(cliNom(d.clientId)) : ''}.pdf`, b); }
  catch (e) { console.error(e); toast('Le PDF n’a pas pu être préparé.'); }
}

/* ---------- éditeur de document ---------- */
function editor(src) {
  const d = dlg(), it = JSON.parse(JSON.stringify(src)), isNew = !S.p_documents.some(x => x.id === it.id);
  it.lignes = it.lignes?.length ? it.lignes : [{d: '', q: 1, pu: ''}];
  const isD = it.type === 'devis', isAv = it.type === 'avoir';
  const opt = (v, l, sel) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(l)}</option>`;
  const cat = (S.u_catalogue || []).filter(c => typeof c.prix === 'number' && c.nom);
  d.innerHTML = `<form id="gxf" class="pxform gxf" novalidate><h2>${isNew ? 'Nouveau' : 'Modifier'} : ${esc(TY[it.type].l.toLowerCase())}</h2>
  ${it.demo ? '<p><span class="tag">Démo</span> Donnée de démonstration</p>' : ''}
  <p class="small mute">Brouillon : rien n’est numéroté ni envoyé. Le numéro est attribué quand tu émets le document.</p>
  <div class="two">
    <label><span>Client <span aria-hidden="true">*</span></span><select id="gx_client"${isAv ? ' disabled' : ''}>${opt('', '— Choisir —', it.clientId)}${live('p_clients').sort((a, b) => String(a.nom).localeCompare(String(b.nom))).map(c => opt(c.id, c.nom, it.clientId)).join('')}</select></label>
    <label><span>Projet lié</span><select id="gx_projet">${opt('', '— Aucun —', it.projetId)}${live('p_projets').map(p => opt(p.id, p.nom, it.projetId)).join('')}</select></label>
    <label><span>Date du document</span><input type="date" id="gx_date" value="${esc(it.date || iso(today()))}"></label>
    ${isD ? `<label><span>Valable jusqu’au</span><input type="date" id="gx_validite" value="${esc(it.validite || '')}"></label><label><span>Délai de mise en ligne (semaines)</span><input id="gx_delai" inputmode="decimal" value="${esc(it.delai ?? '')}"></label>` : isAv ? '' : `<label><span>Date d’échéance <span aria-hidden="true">*</span></span><input type="date" id="gx_echeance" value="${esc(it.echeance || '')}"></label><label><span>${it.type === 'acompte' ? 'Date du versement de l’acompte' : 'Date de la prestation (fin d’exécution)'} <span aria-hidden="true">*</span></span><input type="date" id="gx_presta" value="${esc(it.presta || '')}"></label><label><span>Référence de commande du client (si elle existe)</span><input id="gx_bc" value="${esc(it.bc || '')}" maxlength="60"></label>`}
    <label class="full"><span>Objet</span><input id="gx_objet" value="${esc(it.objet || '')}" maxlength="160"></label>
  </div>
  <h3 class="h4">Lignes</h3><div id="gx_rows" class="gxlines"></div>
  <div class="row"><button type="button" class="btn sm" id="gx_add">+ Ligne</button>${cat.length ? `<label class="gxcat"><span class="sr">Ajouter une offre du catalogue</span><select id="gx_cat">${opt('', '+ Offre du catalogue', '')}${cat.map((c, i) => opt(i, `${c.nom} · ${eur(c.prix)}${c.unite && c.unite !== 'projet' ? ' / ' + c.unite : ''}`, '')).join('')}</select></label>` : ''}</div>
  <p class="gxtot">Total : <b id="gx_tot"></b> <span class="small mute">TVA non applicable, article 293 B du CGI</span></p>
  ${isD ? `<label class="full"><span>Échéancier de paiement</span><textarea id="gx_ech" rows="2">${esc(it.echeancier || '')}</textarea><span class="small mute">Rempli selon tes règles (2 fois sous ${esc(eur(dft(ENT().seuil, 1000)))}, 3 fois au-delà). Tu peux le modifier.</span></label>` : ''}
  <label class="full"><span>Conditions particulières (imprimées)</span><textarea id="gx_cond">${esc(it.cond || '')}</textarea></label>
  <label class="full"><span>Note interne (jamais imprimée)</span><textarea id="gx_note">${esc(it.note || '')}</textarea></label>
  <p id="gxerr" class="pxerr" role="alert"></p>
  <div class="row"><button class="btn main" type="submit">Enregistrer le brouillon</button><button class="btn" type="button" id="gx_cancel">Annuler</button></div></form>`;
  let echAuto = !it.echeancier;
  const rows = () => {
    $('#gx_rows').innerHTML = it.lignes.map((l, i) => `<div class="gxline"><label class="gxd"><span>Désignation, ligne ${i + 1}</span><textarea rows="2" data-k="d" data-i="${i}">${esc(l.d || '')}</textarea></label>
      <label><span>Qté</span><input data-k="q" data-i="${i}" inputmode="decimal" value="${esc(l.q === '' || l.q == null ? '' : String(l.q).replace('.', ','))}"></label>
      <label><span>Prix unitaire (€)</span><input data-k="pu" data-i="${i}" inputmode="decimal" value="${esc(l.pu === '' || l.pu == null ? '' : String(l.pu).replace('.', ','))}"></label>
      <div class="gxlt"><span>Total</span><b data-lt="${i}">${esc(eur(num(pn(l.q)) * num(pn(l.pu))))}</b></div>
      <button type="button" class="btn sm" data-del="${i}" aria-label="Retirer la ligne ${i + 1}"${it.lignes.length < 2 ? ' disabled' : ''}>Retirer</button></div>`).join('');
    upd();
  };
  const upd = () => {
    const t = r2(sum(it.lignes, l => num(pn(l.q)) * num(pn(l.pu))));
    $('#gx_tot').textContent = eur(t);
    it.lignes.forEach((l, i) => { const e = d.querySelector(`[data-lt="${i}"]`); if (e) e.textContent = eur(num(pn(l.q)) * num(pn(l.pu))); });
    if (isD && echAuto && $('#gx_ech')) $('#gx_ech').value = t > 0 ? sched(t) : '';
  };
  d.showModal(); rows();
  if (isD && !it.validite) $('#gx_validite').value = iso(add(pd($('#gx_date').value) || today(), dft(ENT().validite, 30)));
  if (isFact(it) && !it.echeance) $('#gx_echeance').value = iso(add(pd($('#gx_date').value) || today(), it.type === 'acompte' ? 0 : delai()));
  $('#gx_rows').addEventListener('input', e => { const k = e.target.dataset.k, i = +e.target.dataset.i; if (k) { it.lignes[i][k] = e.target.value; upd(); } });
  $('#gx_rows').addEventListener('click', e => { const b = e.target.closest('[data-del]'); if (b && it.lignes.length > 1) { it.lignes.splice(+b.dataset.del, 1); rows(); } });
  $('#gx_add').onclick = () => { it.lignes.push({d: '', q: 1, pu: ''}); rows(); d.querySelector(`[data-k="d"][data-i="${it.lignes.length - 1}"]`)?.focus(); };
  if ($('#gx_cat')) $('#gx_cat').onchange = e => { const c = cat[+e.target.value]; if (c) { const empty = it.lignes.length === 1 && !it.lignes[0].d && !it.lignes[0].pu; if (empty) it.lignes = []; it.lignes.push({d: c.nom + (c.description ? ' : ' + c.description : ''), q: 1, pu: c.prix}); if (!$('#gx_objet').value) $('#gx_objet').value = c.nom; rows(); } e.target.value = ''; };
  if ($('#gx_ech')) $('#gx_ech').oninput = () => { echAuto = !$('#gx_ech').value; };
  $('#gx_date').onchange = () => { const dt = pd($('#gx_date').value); if (!dt) return; if (isD && !src.validite) $('#gx_validite').value = iso(add(dt, dft(ENT().validite, 30))); if (isFact(it) && !src.echeance) $('#gx_echeance').value = iso(add(dt, it.type === 'acompte' ? 0 : delai())); };
  $('#gx_cancel').onclick = () => d.close();
  $('#gxf').onsubmit = async e => {
    e.preventDefault();
    const errs = [], o = {...it};
    o.clientId = isAv ? it.clientId : $('#gx_client').value; o.projetId = $('#gx_projet').value; o.date = $('#gx_date').value; o.objet = $('#gx_objet').value.trim();
    o.cond = $('#gx_cond').value.trim(); o.note = $('#gx_note').value.trim();
    if (isD) { o.validite = $('#gx_validite').value; o.delai = pn($('#gx_delai').value); o.echeancier = echAuto ? '' : $('#gx_ech').value.trim(); if (o.delai !== '' && !(o.delai >= 0)) errs.push('Le délai doit être un nombre de semaines.'); }
    if (isFact(o)) { o.echeance = $('#gx_echeance').value; o.presta = $('#gx_presta').value; o.bc = $('#gx_bc').value.trim(); }
    if (!pd(o.date)) errs.push('Indique une date valide.');
    if (isFact(o) && o.echeance && pd(o.echeance) && pd(o.date) && pd(o.echeance) < pd(o.date)) errs.push('L’échéance est avant la date de la facture.');
    o.lignes = it.lignes.filter(l => String(l.d || '').trim() || String(l.pu ?? '').trim()).map((l, i) => {
      const q = pn(l.q), pu = pn(l.pu);
      if (!String(l.d || '').trim()) errs.push(`Ligne ${i + 1} : ajoute une désignation.`);
      if (q === '' || !isFinite(q) || q <= 0) errs.push(`Ligne ${i + 1} : la quantité doit être un nombre positif.`);
      if (pu === '' || !isFinite(pu)) errs.push(`Ligne ${i + 1} : le prix unitaire doit être un nombre.`);
      return {d: String(l.d || '').trim().slice(0, 600), q: isFinite(q) ? q : 0, pu: isFinite(pu) ? pu : 0};
    });
    if (!o.lignes.length) errs.push('Ajoute au moins une ligne.');
    if (errs.length) { $('#gxerr').textContent = errs.slice(0, 4).join(' '); return; }
    if (isNew) o.hist = hist(o, 'Brouillon créé');
    o.statut = 'Brouillon';
    d.close();
    const id = await put('p_documents', o, isNew ? 'Ajout' : 'Modification');
    if (id) location.hash = '#pilotage-doc-' + id;
  };
}
const blank = (type, pre = {}) => ({id: uid(), type, statut: 'Brouillon', date: iso(today()), lignes: [], ...pre});

/* ---------- émission, paiements, avoirs, réponses aux devis ---------- */
async function emit(d) {
  const T = TY[d.type], t = tot(d), errs = [], warn = [];
  if (!entOk()) {
    if (await ask('Informations à compléter', '<p>Avant d’émettre un document, complète tes informations : nom et prénom, adresse et SIREN. Elles sont obligatoires sur un devis et une facture.</p>', 'Compléter maintenant')) entForm();
    return;
  }
  const c = cli(d.clientId);
  if (!c) errs.push('Choisis un client.');
  else { if (!c.adresse || !c.ville) errs.push(`Ajoute l’adresse de « ${c.nom} » dans sa fiche client.`); if (!c.siret) warn.push(`Le SIREN de « ${c.nom} » manque dans sa fiche : il sera obligatoire sur tes factures à partir du 1er septembre 2027.`); }
  const gratuit = d.type === 'devis' && A.offert(A.prj(d.projetId));
  if (!(d.lignes || []).length || t < 0 || (t === 0 && !gratuit)) errs.push(d.type === 'devis' && t === 0 ? 'Le total doit être supérieur à 0 €. Pour un site offert à un proche, lie d’abord ce devis à un projet marqué « Site offert ».' : 'Le total doit être supérieur à 0 €.');
  if (pd(d.date) > today()) errs.push('La date du document ne peut pas être dans le futur.');
  if (isFact(d) && !pd(d.echeance)) errs.push('Indique la date d’échéance : elle est obligatoire sur une facture.');
  if (isFact(d) && !pd(d.presta)) errs.push(d.type === 'acompte' ? 'Indique la date du versement de l’acompte (ou la date prévue).' : 'Indique la date de la prestation (fin d’exécution) : elle est obligatoire sur une facture.');
  if (isFact(d) && c && !c.siret && today() >= new Date(2027, 8, 1)) errs.push(`Ajoute le SIREN de « ${c.nom} » : il est obligatoire sur les factures depuis le 1er septembre 2027.`);
  const ld = lastDate(T.s);
  if (ld && d.date < ld) errs.push(`La date doit être au moins celle du dernier document émis de la même série (${ds(ld)}) : la numérotation suit l’ordre chronologique.`);
  let f;
  if (d.type === 'avoir') { f = doc(d.factureId); if (!f || f.statut === 'Brouillon') errs.push('La facture d’origine doit être émise.'); else if (t > r2(total(f) - avoirTot(f.id)) + 0.005) errs.push(`L’avoir dépasse ce qui reste de la facture (${eur(r2(total(f) - avoirTot(f.id)))}).`); }
  if (errs.length) { await ask('Émission impossible', `<ul>${errs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, 'Compris'); return; }
  const num_ = d.demo ? 'DEMO-' + T.s + '-' + String(Date.now()).slice(-4) : nextNum(T.s, d.date);
  const pendF = f ? live('p_recettes').filter(r => r.docId === f.id && r.statut === 'En attente' && num(r.montant) > 0) : [];
  const refund = f ? Math.max(0, r2(t - sum(pendF, r => r.montant))) : 0;
  const stageAsk = d.type === 'devis' && c && A.PIPE.indexOf(c.etape || A.PIPE[0]) < 3;
  const html = `<p><b>${esc(T.l)} n° ${esc(num_)}</b> · ${esc(c.nom)} · ${esc(eur(t))}</p>
    <p>Le numéro est attribué définitivement. ${d.type === 'devis' ? 'Le devis ne pourra plus être modifié : tu pourras le dupliquer.' : 'Le document ne pourra plus être modifié ni supprimé : une correction passe par un avoir.'}</p>
    ${isFact(d) ? `<p>Une recette de ${esc(eur(t))} « en attente » sera ajoutée à tes finances, avec l’échéance du ${esc(ds(d.echeance))}.</p>` : ''}
    ${f ? `<p>${refund < t ? `${esc(eur(r2(t - refund)))} seront retirés de ce qui reste à payer sur la facture ${esc(f.numero)}.` : ''} ${refund > 0 ? `<b>${esc(eur(refund))} sont à rembourser au client</b>, car il a déjà payé.` : ''}</p>${refund > 0 ? `<label><span>Remboursé le (laisse vide si ce n’est pas encore fait)</span><input type="date" id="gx_remb"></label>` : ''}` : ''}
    ${stageAsk ? `<label class="chk"><input type="checkbox" id="gx_stage" checked> Passer « ${esc(c.nom)} » à l’étape « Devis envoyé » du pipeline</label>` : ''}
    ${warn.map(w => `<p class="small warn">${esc(w)}</p>`).join('')}
    <p class="small mute">Rien n’est envoyé au client : tu télécharges le PDF et tu l’envoies toi-même.</p>`;
  let rembDate = '', stage = false;
  const okP = ask('Émettre ce document ?', html, 'Émettre');
  const dlgEl = dlg();
  dlgEl.addEventListener('submit', () => { rembDate = $('#gx_remb')?.value || ''; stage = !!$('#gx_stage')?.checked; }, {once: true, capture: true});
  if (!await okP) return;
  const o = {...d, numero: num_, statut: 'Émis', total: t, emisLe: new Date().toISOString(), emetteur: snapE(), client: snapC(d.clientId), hist: hist(d, `Émis sous le n° ${num_}`)};
  if (d.type === 'devis' && !o.echeancier) o.echeancier = t > 0 ? sched(t) : 'aucun paiement, site offert';
  if (f) { o.aRembourser = refund; o.rembourse = refund > 0 && pd(rembDate) ? rembDate : ''; }
  if (!await put('p_documents', o, 'Émission')) return;
  if (isFact(d)) await put('p_recettes', {date: d.date, clientId: d.clientId, projetId: d.projetId || '', numero: num_, description: T.l + (d.objet ? ' · ' + d.objet : ''), montant: t, statut: 'En attente', encaisse: '', echeance: d.echeance || iso(add(pd(d.date), delai())), mode: '', docId: d.id, ...(d.demo ? {demo: true} : {})}, 'Ajout', true);
  if (f) {
    let rest = t;
    for (const r of pendF) {
      if (rest <= 0.005) break;
      const m = Math.min(rest, num(r.montant));
      await put('p_recettes', m >= num(r.montant) - 0.005 ? {...r, statut: 'Annulée', note: [r.note, `Annulée par l’avoir ${num_}`].filter(Boolean).join(' · ')} : {...r, montant: r2(num(r.montant) - m), note: [r.note, `Réduite par l’avoir ${num_}`].filter(Boolean).join(' · ')}, 'Modification', true);
      rest = r2(rest - m);
    }
    await put('p_documents', {...f, hist: hist(f, `Avoir ${num_} de ${eur(t)}`)}, 'Modification', true);
    if (o.rembourse) await refundRec(o);
  }
  if (stage) await put('p_clients', {...c, etape: 'Devis envoyé', etapeDate: iso(today())}, 'Modification', true);
}
async function refundRec(av) {
  await put('p_recettes', {id: 'remb-' + av.id, date: av.date, clientId: av.clientId, numero: av.numero, description: 'Remboursement · avoir ' + av.numero, montant: -num(av.aRembourser), statut: 'Encaissée', encaisse: av.rembourse, mode: 'Virement', docId: av.id, ...(av.demo ? {demo: true} : {})}, 'Ajout', true);
}
async function markRefund(av) {
  const okP = ask('Remboursement effectué ?', `<p>${esc(eur(av.aRembourser))} remboursés au client pour l’avoir ${esc(av.numero)}. Cette somme sera retirée de ton chiffre d’affaires encaissé à la date indiquée.</p><label><span>Remboursé le</span><input type="date" id="gx_rd" value="${iso(today())}"></label>`, 'Enregistrer');
  let dt = ''; dlg().addEventListener('submit', () => { dt = $('#gx_rd')?.value || ''; }, {once: true, capture: true});
  if (!await okP) return;
  if (!pd(dt)) { toast('Date non valide : rien n’a été enregistré.'); return; }
  const o = {...av, rembourse: dt, hist: hist(av, `Remboursement de ${eur(av.aRembourser)} le ${ds(dt)}`)};
  await put('p_documents', o, 'Remboursement'); await refundRec(o);
}
function payForm(d) {
  const dl_ = dlg(), rs = reste(d);
  dl_.innerHTML = `<form id="gxp" class="pxform" novalidate><h2>Enregistrer un paiement</h2><p>${esc(titre(d))} · reste à payer <b>${esc(eur(rs))}</b></p>
  <div class="two"><label><span>Reçu le</span><input type="date" id="gp_date" value="${iso(today())}"></label><label><span>Montant (€)</span><input id="gp_m" inputmode="decimal" value="${String(rs).replace('.', ',')}"></label>
  <label><span>Mode de paiement</span><select id="gp_mode">${['Virement', 'Carte bancaire', 'Chèque', 'Espèces', 'PayPal', 'Autre'].map(m => `<option>${m}</option>`).join('')}</select></label></div>
  <p class="small mute">Le paiement passe en « encaissé » dans tes finances, à cette date : c’est ce qui compte pour ton chiffre d’affaires et ta déclaration URSSAF.</p>
  <p id="gperr" class="pxerr" role="alert"></p><div class="row"><button class="btn main" type="submit">Enregistrer</button><button class="btn" type="button" id="gp_c">Annuler</button></div></form>`;
  dl_.showModal(); $('#gp_c').onclick = () => dl_.close();
  $('#gxp').onsubmit = async e => {
    e.preventDefault();
    const dt = $('#gp_date').value, m = pn($('#gp_m').value), mode = $('#gp_mode').value;
    if (!pd(dt) || pd(dt) > today()) { $('#gperr').textContent = 'Indique une date valide, pas dans le futur.'; return; }
    if (!(m > 0)) { $('#gperr').textContent = 'Le montant doit être supérieur à 0.'; return; }
    if (m > rs + 0.005) { $('#gperr').textContent = `Le montant dépasse le reste à payer (${eur(rs)}).`; return; }
    dl_.close();
    let rest = r2(m);
    for (const r of live('p_recettes').filter(x => x.docId === d.id && x.statut === 'En attente' && num(x.montant) > 0)) {
      if (rest <= 0.005) break;
      if (rest >= num(r.montant) - 0.005) { await put('p_recettes', {...r, statut: 'Encaissée', encaisse: dt, mode}, 'Modification', true); rest = r2(rest - num(r.montant)); }
      else { await put('p_recettes', {...r, montant: r2(num(r.montant) - rest)}, 'Modification', true); await put('p_recettes', {...r, id: uid(), montant: rest, statut: 'Encaissée', encaisse: dt, mode, cree: ''}, 'Ajout', true); rest = 0; }
    }
    if (rest > 0.005) await put('p_recettes', {date: d.date, clientId: d.clientId, projetId: d.projetId || '', numero: d.numero, description: TY[d.type].l + ' · paiement', montant: rest, statut: 'Encaissée', encaisse: dt, mode, docId: d.id, ...(d.demo ? {demo: true} : {})}, 'Ajout', true);
    await put('p_documents', {...d, hist: hist(d, `Paiement de ${eur(m)} reçu le ${ds(dt)} (${mode})`)}, 'Paiement');
  };
}
async function answer(d, ok) {
  const c = cli(d.clientId), st = ok ? 'Client gagné' : 'Client perdu';
  const okP = ask(ok ? 'Devis accepté ?' : 'Devis refusé ?', `<p>${esc(titre(d))} · ${esc(cliNom(d.clientId))} · ${esc(eur(total(d)))}</p><label><span>Réponse reçue le</span><input type="date" id="ga_d" value="${iso(today())}"></label>${c && c.etape !== st ? `<label class="chk"><input type="checkbox" id="ga_s"${ok ? ' checked' : ''}> Passer « ${esc(c.nom)} » à l’étape « ${st} »</label>` : ''}`, ok ? 'Marquer accepté' : 'Marquer refusé', !ok);
  let dt = '', mv = false; dlg().addEventListener('submit', () => { dt = $('#ga_d')?.value || ''; mv = !!$('#ga_s')?.checked; }, {once: true, capture: true});
  if (!await okP) return;
  const when = pd(dt) ? dt : iso(today());
  await put('p_documents', {...d, statut: ok ? 'Accepté' : 'Refusé', reponse: when, hist: hist(d, (ok ? 'Accepté' : 'Refusé') + ' le ' + ds(when))}, ok ? 'Devis accepté' : 'Devis refusé');
  if (mv && c) await put('p_clients', {...c, etape: st, etapeDate: when}, 'Modification', true);
}
const acomptesDe = id => docs().filter(x => x.type === 'acompte' && x.devisId === id && x.statut !== 'Brouillon' && avoirTot(x.id) < total(x) - 0.005);
async function fromDevis(dv, kind) {
  const t = total(dv);
  if (kind === 'acompte') {
    const def = t < dft(ENT().seuil, 1000) ? 50 : 30;
    const okP = ask('Facture d’acompte', `<p>Sur le devis ${esc(dv.numero)} (${esc(eur(t))}).</p><label><span>Pourcentage de l’acompte</span><input id="gq_p" inputmode="decimal" value="${def}"></label><p class="small mute">Échéancier prévu : ${esc(dv.echeancier || sched(t))}.</p>`, 'Préparer le brouillon');
    let p = def; dlg().addEventListener('submit', () => { p = pn($('#gq_p')?.value); }, {once: true, capture: true});
    if (!await okP) return;
    if (!(p > 0 && p <= 100)) { toast('Pourcentage non valide.'); return; }
    const o = blank('acompte', {devisId: dv.id, clientId: dv.clientId, projetId: dv.projetId || '', objet: `Acompte de ${nf(p)} % · ${dv.objet || 'devis ' + dv.numero}`, lignes: [{d: `Acompte de ${nf(p)} % sur le devis n° ${dv.numero} du ${ds(dv.date)}${dv.objet ? ' : ' + dv.objet : ''}`, q: 1, pu: r2(t * p / 100)}], echeance: iso(today()), presta: iso(today()), hist: [{t: new Date().toISOString(), a: 'Brouillon créé depuis le devis ' + dv.numero}], ...(dv.demo ? {demo: true} : {})});
    const id = await put('p_documents', o, 'Ajout'); if (id) location.hash = '#pilotage-doc-' + id; return;
  }
  const ac = acomptesDe(dv.id);
  const o = blank(ac.length ? 'solde' : 'facture', {devisId: dv.id, clientId: dv.clientId, projetId: dv.projetId || '', objet: dv.objet || '', echeance: iso(add(today(), delai())),
    lignes: [...(dv.lignes || []).map(l => ({...l})), ...ac.map(a => ({d: `Acompte déjà facturé : n° ${a.numero} du ${ds(a.date)}`, q: 1, pu: -r2(total(a) - avoirTot(a.id))}))],
    hist: [{t: new Date().toISOString(), a: 'Brouillon créé depuis le devis ' + dv.numero}], ...(dv.demo ? {demo: true} : {})});
  const id = await put('p_documents', o, 'Ajout'); if (id) location.hash = '#pilotage-doc-' + id;
}
async function newAvoir(f) {
  const max = r2(total(f) - avoirTot(f.id)); if (max <= 0) { toast('Cette facture est déjà entièrement annulée.'); return; }
  const o = blank('avoir', {factureId: f.id, clientId: f.clientId, projetId: f.projetId || '', objet: `Avoir sur la facture n° ${f.numero}`, lignes: [{d: `Annulation de la facture n° ${f.numero} du ${ds(f.date)}`, q: 1, pu: max}], hist: [{t: new Date().toISOString(), a: 'Brouillon créé depuis la facture ' + f.numero}], ...(f.demo ? {demo: true} : {})});
  editor(o);
}
async function dup(d) {
  const o = blank(d.type === 'avoir' ? 'facture' : d.type, {clientId: d.clientId, projetId: d.projetId, objet: d.objet, lignes: (d.lignes || []).map(l => ({...l})), cond: d.cond, delai: d.delai, hist: [{t: new Date().toISOString(), a: 'Copie de ' + titre(d)}]});
  const id = await put('p_documents', o, 'Ajout'); if (id) location.hash = '#pilotage-doc-' + id;
}
const entForm = () => form('x_entreprise', ENT().id ? {mentionsFacture: MENT_F, mentionsDevis: MENT_D, ...ENT()} : {id: 'entreprise', email: 'creation-perlyx@gmx.fr', validite: 30, seuil: 1000, mentionsFacture: MENT_F, mentionsDevis: MENT_D});
const fiscForm = () => form('x_fiscal', {...FDEF, ...FISC()});
const objForm = y => { FX.x_obj.t = 'objectifs ' + y; form('x_obj', S.p_objectifs.find(x => x.id === 'obj-' + y) || {id: 'obj-' + y}); };

/* ---------- vue : facturation ---------- */
function paper(d) {
  const draft = d.statut === 'Brouillon', E = draft ? snapE() : {...snapE(), ...(d.emetteur || {})}, C = draft ? snapC(d.clientId) : (d.client || snapC(d.clientId)), t = tot(d);
  return `<article class="gxpaper" aria-label="Aperçu du document">${draft || d.demo ? `<span class="gxwm" aria-hidden="true">${d.demo ? 'DÉMO' : 'BROUILLON'}</span>` : ''}
    <header><img src="assets/perlyx/logo-horizontal.png" alt="Création Perlyx" width="166" height="50"><div><b class="gxt">${esc(TY[d.type].t)}</b><span>${draft ? 'Brouillon, non numéroté' : 'N° ' + esc(d.numero)}</span><span>Date : ${esc(ds(d.date))}</span>${d.type === 'devis' && d.validite ? `<span>Valable jusqu’au : ${esc(ds(d.validite))}</span>` : ''}${isFact(d) && d.echeance ? `<span>Échéance : ${esc(ds(d.echeance))}</span>` : ''}</div></header>
    <div class="gxparties"><div><small>ÉMETTEUR</small><b>${esc(E.identite || '[Prénom NOM]')}, entrepreneur individuel (EI)</b><span>Nom commercial : Création Perlyx</span><span>${esc(E.adresse)}</span><span>${esc([E.cp, E.ville].filter(Boolean).join(' '))}</span><span>${E.siren ? 'SIREN ' + esc(E.siren) : '<i>[SIREN à compléter]</i>'}</span><span>${esc(E.email)}</span></div>
    <div><small>CLIENT</small><b>${esc(C.nom || '[Client à choisir]')}</b><span>${esc(C.adresse)}</span><span>${esc([C.cp, C.ville].filter(Boolean).join(' '))}</span>${C.siret ? `<span>SIREN ou SIRET ${esc(C.siret)}</span>` : ''}</div></div>
    ${d.objet ? `<p class="gxobj">Objet : ${esc(d.objet)}</p>` : ''}
    <table><thead><tr><th>Désignation</th><th>Qté</th><th>Prix unitaire HT</th><th>Total HT</th></tr></thead><tbody>${(d.lignes || []).map(l => `<tr><td>${esc(l.d)}</td><td>${esc(nf(l.q))}</td><td>${esc(eur(l.pu))}</td><td>${esc(eur(num(l.q) * num(l.pu)))}</td></tr>`).join('')}</tbody></table>
    <dl class="gxsum"><dt>Total HT</dt><dd>${esc(eur(t))}</dd><dt>TVA</dt><dd>non applicable</dd><dt class="b">${d.type === 'avoir' ? 'Montant de l’avoir' : d.type === 'devis' ? 'Total à payer' : 'Net à payer'}</dt><dd class="b">${esc(eur(t))}</dd></dl>
    <p class="gxm">TVA non applicable, article 293 B du CGI.</p>
    ${d.type === 'devis' ? (t > 0 ? `<p>Échéancier : ${esc(d.echeancier || sched(t))}.</p>` : '<p><span class="tag off">Offert</span> Site offert : aucune somme demandée, pas d’acompte ni de facture.</p>') : ''}${d.cond ? `<p>${esc(d.cond)}</p>` : ''}
    <p class="gxsmall">Le PDF reprend aussi les conditions de paiement, les pénalités de retard${d.type === 'devis' ? ' et le bloc « Bon pour accord »' : ''}.</p></article>`;
}
function docView(id) {
  const d = doc(id);
  if (!d || d.corbeille) return hd('Document introuvable', 'Il a peut-être été mis à la corbeille.', '<a class="btn" href="#pilotage-facturation">Retour à la facturation</a>');
  const draft = d.statut === 'Brouillon', f = isFact(d), b = (a, l, cls = 'btn') => `<button class="${cls}" data-ga="${a}" data-gi="${esc(d.id)}">${l}</button>`;
  const acts = [
    draft ? b('emit', 'Émettre', 'btn main') : '', draft ? b('ed', 'Modifier') : '',
    b('pdf', 'Télécharger le PDF', draft ? 'btn' : 'btn main'),
    d.type === 'devis' && d.statut === 'Émis' ? b('acc', 'Accepté') + b('ref', 'Refusé') : '',
    d.type === 'devis' && d.statut === 'Accepté' && total(d) > 0.005 ? b('acompte', 'Facture d’acompte') + b('solde', acomptesDe(d.id).length ? 'Facture de solde' : 'Facture') : '',
    f && !draft && reste(d) > 0.005 ? b('pay', 'Enregistrer un paiement', 'btn main') : '',
    f && !draft && avoirTot(d.id) < total(d) - 0.005 ? b('avoir', 'Créer un avoir') : '',
    d.type === 'avoir' && num(d.aRembourser) > 0 && !d.rembourse ? b('remb', 'Remboursement effectué', 'btn main') : '',
    b('dup', 'Dupliquer'), draft ? b('trash', 'Mettre à la corbeille', 'btn danger') : ''].join('');
  const recL = live('p_recettes').filter(r => r.docId === d.id).sort((p, q) => String(p.encaisse || p.date).localeCompare(String(q.encaisse || q.date)));
  const linked = [d.devisId && doc(d.devisId), d.factureId && doc(d.factureId), ...docs().filter(x => x.devisId === d.id || x.factureId === d.id)].filter(Boolean).filter(x => !x.corbeille);
  return `<p><a href="#pilotage-facturation" class="lnk">‹ Facturation</a></p>` + hd(esc(titre(d)) + demoTag(d), `${esc(cliNom(d.clientId) || 'Client non choisi')} · ${esc(eur(total(d)))} · ${tag(d)}`, '')
    + `<div class="row gxacts">${acts}</div>`
    + (draft ? `<p class="pxdef">Brouillon : modifie-le librement. Quand il est prêt, <b>Émettre</b> lui attribue son numéro définitif. Le PDF d’un brouillon porte la mention « BROUILLON ».</p>` : '')
    + (!draft && !d.demo && !entOk() ? '' : '')
    + `<div class="gxdoc">${paper(d)}<aside class="gxside">
      ${f && !draft ? `<section class="card"><h2 class="h3">Paiements</h2><dl class="pjn"><dt>Total</dt><dd>${esc(eur(total(d)))}</dd><dt>Avoirs</dt><dd>${esc(eur(avoirTot(d.id)))}</dd><dt>Encaissé</dt><dd>${esc(eur(paye(d.id)))}</dd><dt>Reste à payer</dt><dd>${esc(eur(reste(d)))}</dd></dl>
        ${recL.length ? `<ul class="list">${recL.map(r => `<li><div style="flex:1"><b>${esc(eur(r.montant))}</b><div class="small mute">${r.statut === 'Encaissée' ? 'Encaissé le ' + esc(ds(r.encaisse)) + (r.mode ? ' · ' + esc(r.mode) : '') : esc(r.statut)}</div></div>${r.statut === 'Encaissée' ? '<span class="st ok">Reçu</span>' : r.statut === 'Annulée' ? '<span class="st">Annulé</span>' : '<span class="st wait">Attendu</span>'}</li>`).join('')}</ul>` : ''}</section>` : ''}
      ${linked.length ? `<section class="card"><h2 class="h3">Documents liés</h2><ul class="list">${linked.map(x => `<li><a href="#pilotage-doc-${esc(x.id)}">${esc(titre(x))}</a>${tag(x)}</li>`).join('')}</ul></section>` : ''}
      <section class="card"><h2 class="h3">Historique du document</h2><ol class="gxhist">${[...(d.hist || [])].reverse().map(h => `<li><time>${esc(new Date(h.t).toLocaleString('fr-FR', {dateStyle: 'short', timeStyle: 'short'}))}</time> ${esc(h.a)}</li>`).join('') || '<li class="mute">Aucun événement.</li>'}</ol>${d.note ? `<p class="small"><b>Note interne :</b> ${esc(d.note)}</p>` : ''}</section>
    </aside></div>`;
}
V['pilotage-facturation'] = r => {
  if (r && r.startsWith('pilotage-doc-')) return docView(r.slice(13));
  const y = today().getFullYear(), ya = new Date(y, 0, 1), yb = new Date(y, 11, 31), all = docs();
  const fe = all.filter(d => isFact(d) && d.statut !== 'Brouillon'), av = all.filter(d => d.type === 'avoir' && d.statut === 'Émis');
  const factY = r2(sum(fe.filter(d => inR(d.date, ya, yb)), total) - sum(av.filter(d => inR(d.date, ya, yb)), total));
  const open = fe.filter(d => reste(d) > 0.005 && avoirTot(d.id) < total(d) - 0.005), late = open.filter(d => etat(d)[0] === 'En retard');
  const dv = all.filter(d => d.type === 'devis' && d.statut === 'Émis' && !expire(d)), acc = all.filter(d => d.type === 'devis' && d.statut === 'Accepté').length, refu = all.filter(d => d.type === 'devis' && d.statut === 'Refusé').length;
  const remb = av.filter(d => num(d.aRembourser) > 0 && !d.rembourse);
  const T = {tous: all, devis: all.filter(d => d.type === 'devis'), factures: all.filter(isFact), avoirs: all.filter(d => d.type === 'avoir'), ouvert: [...open, ...remb]}[P.btab] || all;
  const rows = [...T].sort((p, q) => String(q.date).localeCompare(String(p.date)) || String(q.numero || 'zz').localeCompare(String(p.numero || 'zz')));
  const tabs = [['tous', 'Tout'], ['devis', 'Devis'], ['factures', 'Factures'], ['avoirs', 'Avoirs'], ['ouvert', 'À encaisser']];
  return hd('Facturation', 'Devis, factures, acomptes, soldes et avoirs, avec leur PDF. Rien n’est envoyé : tu télécharges le PDF et tu l’envoies toi-même.', `<button class="btn main" data-ga="new" data-gv="devis">+ Devis</button><button class="btn" data-ga="new" data-gv="facture">+ Facture</button>`)
    + demoBanner()
    + (entOk() ? '' : `<section class="card pxstart"><h2>Avant ton premier document</h2><p>Complète tes informations d’entreprise : nom et prénom, adresse, SIREN. Tu peux préparer des brouillons dès maintenant ; l’émission attend ces informations.</p><button class="btn main" data-ga="ent">Compléter mes informations</button></section>`)
    + `<section class="tiles2" aria-label="Situation de la facturation">${tile('Facturé en ' + y, eur(factY), 'Factures émises, avoirs déduits')}${tile('Reste à encaisser', eur(sum(open, reste)), open.length + ' facture' + (open.length > 1 ? 's' : ''))}${tile('En retard', late.length, late.length ? `<span class="warn">${esc(eur(sum(late, reste)))}</span>` : 'Aucune')}${tile('Devis en attente', dv.length, esc(eur(sum(dv, total))))}${tile('Devis acceptés', acc + refu ? pct(acc / (acc + refu)) : '–', `${acc} accepté${acc > 1 ? 's' : ''} sur ${acc + refu} réponse${acc + refu > 1 ? 's' : ''}`)}${remb.length ? tile('Remboursements à faire', remb.length, `<span class="warn">${esc(eur(sum(remb, x => x.aRembourser)))}</span>`) : ''}</section>`
    + `<div class="pxtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-ga="btab" data-gv="${k}" aria-selected="${P.btab === k}">${l}</button>`).join('')}</div>`
    + `<div class="pxtools">${search('docs', 'Rechercher un numéro, un client, un objet')}<div class="row">${expBtns('p_documents')}<button class="btn sm" data-ga="ent">Informations des documents</button></div></div>`
    + (rows.length ? `<div class="scroll" id="pxt"><table class="pxtab stack"><thead><tr><th>N°</th><th>Document</th><th>Client</th><th>Date</th><th class="r">Montant</th><th class="r">Reste</th><th>État</th><th><span class="sr">Ouvrir</span></th></tr></thead><tbody>${rows.map(d => `<tr data-q="${qOf(d.numero, TY[d.type].l, cliNom(d.clientId), d.objet, etat(d)[0])}"><td data-l="N°">${esc(d.numero || '—')}</td><td data-l="Document">${esc(TY[d.type].l)}${demoTag(d)}${d.objet ? `<div class="small mute">${esc(d.objet)}</div>` : ''}</td><td data-l="Client">${esc(cliNom(d.clientId) || '—')}</td><td data-l="Date">${esc(ds(d.date))}</td><td class="r" data-l="Montant">${esc(eur(total(d)))}</td><td class="r" data-l="Reste">${isFact(d) && d.statut !== 'Brouillon' ? esc(eur(reste(d))) : '—'}</td><td data-l="État">${tag(d)}</td><td><a class="btn sm" href="#pilotage-doc-${esc(d.id)}">Ouvrir</a></td></tr>`).join('')}</tbody></table></div>`
      : emptyBox(P.btab === 'tous' ? 'Aucun document pour l’instant' : 'Rien dans cette liste', '<p>Commence par un devis : une fois accepté, il se transforme en facture d’acompte puis en facture de solde.</p>', '<button class="btn main" data-ga="new" data-gv="devis">+ Devis</button>'))
    + `<div class="pxgrid gxnotes"><section class="card"><h2 class="h3">Mentions et modèles</h2><p class="small">Les mentions reprennent ton <b>modèle de devis v0.7</b>, qui reste un projet non validé juridiquement. Fais relire tes modèles par une personne compétente avant ton premier client.</p><p class="small">Numérotation : une série par type (D pour les devis, F pour les factures, y compris les acomptes et les soldes, AV pour les avoirs), par année, sans trou et dans l’ordre des dates. Un document émis ne se modifie plus et ne se supprime pas : une erreur se corrige par un avoir. La numérotation s’appuie sur les données de cette page : fais une sauvegarde (Données et historique) après chaque facture, et conserve tes factures au moins 10 ans.</p></section>
      <section class="card"><h2 class="h3">Facturation électronique</h2><p class="small">Tu dois déjà pouvoir <b>recevoir</b> des factures électroniques par une plateforme agréée, dès ton début d’activité. Tu devras aussi les <b>émettre</b> par cette plateforme à partir du 1er septembre 2027 (date annoncée pour les micro-entreprises). Le PDF produit ici sert jusque-là, et comme copie de travail ensuite. Le choix de la plateforme t’appartient.</p></section></div>`;
};
EXP.p_documents = ['Documents', [['N°', d => d.numero || ''], ['Type', d => TY[d.type]?.l], ['Statut', d => etat(d)[0]], ['Date', d => d.date], ['Client', d => cliNom(d.clientId)], ['Objet', d => d.objet], ['Total HT (€)', d => total(d)], ['Encaissé (€)', d => isFact(d) ? paye(d.id) : ''], ['Reste à payer (€)', d => isFact(d) && d.statut !== 'Brouillon' ? reste(d) : ''], ['Échéance', d => d.echeance || d.validite || ''], ['Démo', d => d.demo ? 'Oui' : '']]];

/* ---------- vue : comptabilité et fiscalité ---------- */
function periods(y) {
  const m = FISC().periodicite === 'Mensuelle', out = [];
  for (let i = 0; i < (m ? 12 : 4); i++) {
    const a = new Date(y, m ? i : i * 3, 1), b = new Date(y, m ? i + 1 : i * 3 + 3, 0), lim = new Date(b.getFullYear(), b.getMonth() + 2, 0);
    out.push({k: `${y}-${m ? 'M' + String(i + 1).padStart(2, '0') : 'T' + (i + 1)}`, l: m ? MOIS[i].replace(/^./, c => c.toUpperCase()) + ' ' + y : (i ? i + 1 + 'e' : '1er') + ' trimestre ' + y, a, b, lim});
  }
  return out;
}
const declOf = k => live('p_declarations').find(x => x.periodeKey === k);
function urssafRows(y) {
  const deb = pd(FISC().debut), t = today(), first = deb ? add(deb, 90) : null;
  const firstLim = first ? (periods(first.getFullYear()).find(p => first >= p.a && first <= p.b) || {}).lim : null;
  return periods(y).filter(p => p.a <= t && (!deb || p.b >= deb)).map(p => {
    const ca = CA(p.a, p.b), d = declOf(p.k);
    if (!deb && !d && ca <= 0) return null;
    const grp = firstLim && p.lim < firstLim; if (grp) p = {...p, lim: firstLim, grp: 1};
    const st = d ? ['Déclarée le ' + ds(d.dateDeclaration), 'ok'] : p.b >= t ? ['Période en cours', ''] : p.lim < t ? ['Date habituelle dépassée', 'bad'] : ['À déclarer avant le ' + ds(iso(p.lim)), 'wait'];
    return {...p, ca, cot: r2(ca * taux(p.b) / 100), d, st};
  }).filter(Boolean);
}
const prorata = (v, y) => { const deb = pd(FISC().debut); if (!deb || deb.getFullYear() !== y) return v; const days = (new Date(y, 11, 31) - deb) / 864e5 + 1, all = (new Date(y, 11, 31) - new Date(y, 0, 1)) / 864e5 + 1; return r2(v * days / all); };
V['pilotage-compta'] = () => {
  const y = P.ky, ya = new Date(y, 0, 1), yb = new Date(y, 11, 31), F = {...FDEF, ...FISC()}, t = today();
  const yrs = [...new Set([t.getFullYear() - 1, t.getFullYear(), y])].sort();
  const tabs = [['livre', 'Livre des recettes'], ['achats', 'Registre des achats'], ['cotis', 'Cotisations'], ['echeances', 'Échéances'], ['tva', 'TVA et seuils'], ['provisions', 'Provisions'], ['decl', 'Déclarations']];
  let body = '';
  if (P.ktab === 'livre') {
    const l = livre(y);
    body = `<p class="pxdef">Le livre des recettes est obligatoire en micro-entreprise. Il liste, dans l’ordre, les sommes <b>encaissées</b> : date, client, référence de la facture, montant et mode de règlement. Conserve-le 10 ans.</p>
      <div class="pxtools">${search('livre', 'Rechercher')}<div class="row">${expBtns('x_livre')}</div></div>`
      + (l.length ? `<div class="scroll" id="pxt"><table class="pxtab stack"><thead><tr><th>Encaissé le</th><th>Client</th><th>Référence</th><th>Nature</th><th>Mode</th><th class="r">Montant</th></tr></thead><tbody>${l.map(r => `<tr data-q="${qOf(cliNom(r.clientId), r.numero, r.description, r.mode)}"><td data-l="Encaissé le">${esc(ds(r.encaisse || r.date))}</td><td data-l="Client">${esc(cliNom(r.clientId) || '—')}</td><td data-l="Référence">${esc(r.numero || '—')}</td><td data-l="Nature">${esc(r.description)}${demoTag(r)}</td><td data-l="Mode">${esc(r.mode || '—')}</td><td class="r" data-l="Montant">${esc(eur(r.montant))}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="5">Total ${y}</th><th class="r">${esc(eur(sum(l, r => r.montant)))}</th></tr></tfoot></table></div>` : emptyBox('Aucun encaissement en ' + y, '<p>Les recettes encaissées et les paiements des factures s’ajoutent ici tout seuls.</p>'));
  }
  if (P.ktab === 'achats') {
    const l = achats(y);
    body = `<p class="pxdef">Le registre des achats n’est obligatoire que pour la vente de marchandises. Pour tes prestations de services, il reste utile : il garde la trace de chaque dépense et de son justificatif.</p>
      <div class="pxtools">${search('achats', 'Rechercher')}<div class="row">${expBtns('x_achats')}</div></div>`
      + (l.length ? `<div class="scroll" id="pxt"><table class="pxtab stack"><thead><tr><th>Date</th><th>Fournisseur</th><th>Catégorie</th><th>Description</th><th>Justificatif</th><th class="r">TTC</th></tr></thead><tbody>${l.map(x => `<tr data-q="${qOf(x.fournisseur, x.categorie, x.description)}"><td data-l="Date">${esc(ds(x.date))}</td><td data-l="Fournisseur">${esc(x.fournisseur)}${demoTag(x)}</td><td data-l="Catégorie">${esc(x.categorie || '—')}</td><td data-l="Description">${esc(x.description || '')}</td><td data-l="Justificatif">${A.blobOk(x.justif) ? `<a href="${esc(x.justif)}" target="_blank" rel="noopener">${esc(x.justifNom || 'Ouvrir')}</a>` : x.justifRef ? esc(x.justifRef) : '<span class="warn">Manquant</span>'}</td><td class="r" data-l="TTC">${esc(eur(A.ttc(x)))}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="5">Total ${y}</th><th class="r">${esc(eur(sum(l, A.ttc)))}</th></tr></tfoot></table></div>` : emptyBox('Aucune dépense en ' + y, '<p>Les dépenses saisies dans Finances apparaissent ici.</p>'));
  }
  if (P.ktab === 'cotis') {
    const rows = urssafRows(y);
    body = `<p class="pxdef">Estimation : chiffre d’affaires <b>encaissé</b> de la période × ${esc(String(taux()).replace('.', ','))} %${F.acre === 'Oui' ? ' (ACRE comprise)' : ''}. Déclaration ${esc(F.periodicite.toLowerCase())}. Les dates sont les dates habituelles (fin du mois qui suit la période) : vérifie-les sur ton compte URSSAF. Première déclaration : au plus tôt 90 jours après le début d’activité. Cette page ne déclare rien.</p>${F.acre === 'Oui' && !F.acreFin ? '<p class="small warn">ACRE sans date de fin : indique-la dans les réglages fiscaux, sinon le taux réduit s’applique sans limite.</p>' : ''}${pd(F.debut) ? '' : '<p class="small warn">Ta date de début d’activité n’est pas indiquée : seules les périodes avec des encaissements s’affichent. <button class="lnk" data-ga="fisc">L’indiquer</button></p>'}`
      + (rows.length ? `<div class="scroll"><table class="pxtab stack"><thead><tr><th>Période</th><th class="r">CA encaissé</th><th class="r">Cotisations estimées</th><th>Date limite habituelle</th><th>État</th><th><span class="sr">Action</span></th></tr></thead><tbody>${rows.map(p => `<tr><td data-l="Période">${esc(p.l)}</td><td class="r" data-l="CA encaissé">${esc(eur(p.ca))}</td><td class="r" data-l="Cotisations estimées">${esc(eur(p.cot))}</td><td data-l="Date limite">${esc(ds(iso(p.lim)))}${p.grp ? '<div class="small mute">Avec la première déclaration</div>' : ''}</td><td data-l="État"><span class="st ${p.st[1]}">${esc(p.st[0])}</span>${p.d && Math.abs(num(p.d.montant) - p.cot) > 1 ? `<div class="small mute">Déclaré : ${esc(eur(p.d.caDeclare))} · ${esc(eur(p.d.montant))}</div>` : ''}</td><td>${p.d ? edb('p_declarations', p.d.id, 'Voir') : p.b < t ? `<button class="btn sm" data-ga="decl" data-gv="${p.k}">Noter ma déclaration</button>` : ''}</td></tr>`).join('')}</tbody><tfoot><tr><th>Total ${y}</th><th class="r">${esc(eur(sum(rows, p => p.ca)))}</th><th class="r">${esc(eur(sum(rows, p => p.cot)))}</th><th colspan="3"></th></tr></tfoot></table></div>` : emptyBox('Aucune période à afficher', `<p>${pd(F.debut) ? 'L’activité commence après cette année.' : 'Indique ta date de début d’activité dans les réglages fiscaux.'}</p>`, '<button class="btn" data-ga="fisc">Réglages fiscaux</button>'));
  }
  if (P.ktab === 'echeances') {
    const auto = [today().getFullYear() - 1, today().getFullYear()].flatMap(urssafRows).filter(p => !p.d && p.b < t).map(p => ({auto: 1, libelle: 'Déclarer et payer les cotisations : ' + p.l, organisme: 'URSSAF', date: iso(p.lim), montant: p.cot, statut: 'À faire', k: p.k}));
    const man = live('p_echeances'), l = [...auto, ...man].sort((p, q) => (p.statut === 'Fait') - (q.statut === 'Fait') || String(p.date || '9999').localeCompare(String(q.date || '9999')));
    const missing = SEED.filter(s => !man.some(m => m.libelle === s.libelle)).length;
    body = `<div class="pxtools"><p class="mute small" style="margin:0">Aide-mémoire : reprends les dates exactes sur tes comptes officiels. Les cotisations URSSAF s’ajoutent seules.</p><div class="row">${missing ? `<button class="btn sm" data-ga="seed">Ajouter les ${missing} échéances de ton aide-mémoire</button>` : ''}${nb('p_echeances', 'Échéance', {statut: 'À faire'}, 'btn sm main')}${expBtns('p_echeances')}</div></div>`
      + (l.length ? `<div class="scroll"><table class="pxtab stack"><thead><tr><th>Date limite</th><th>Échéance</th><th>Organisme</th><th class="r">Montant estimé</th><th>État</th><th><span class="sr">Action</span></th></tr></thead><tbody>${l.map(e => { const late = e.statut !== 'Fait' && pd(e.date) && pd(e.date) < t; return `<tr><td data-l="Date limite">${e.date ? esc(ds(e.date)) : '<span class="warn">Date à compléter</span>'}</td><td data-l="Échéance">${esc(e.libelle)}${demoTag(e)}${e.note ? `<div class="small mute">${esc(e.note)}</div>` : ''}</td><td data-l="Organisme">${esc(e.organisme || '—')}</td><td class="r" data-l="Montant">${e.montant === '' || e.montant == null ? '—' : esc(eur(e.montant))}</td><td data-l="État">${e.statut === 'Fait' ? `<span class="st ok">Fait le ${esc(ds(e.fait))}</span>` : late ? '<span class="st bad">Dépassée</span>' : '<span class="st wait">À faire</span>'}</td><td>${e.auto ? `<button class="btn sm" data-ga="decl" data-gv="${e.k}">Noter</button>` : `${e.statut !== 'Fait' ? `<button class="btn sm" data-ga="done" data-gi="${esc(e.id)}">Fait</button>` : ''}${edb('p_echeances', e.id)}`}</td></tr>`; }).join('')}</tbody></table></div>` : emptyBox('Aucune échéance', '<p>Ajoute celles de ton aide-mémoire finance en un clic.</p>'));
  }
  if (P.ktab === 'tva') {
    const ca = CA(ya, yb), sb = prorata(num(F.seuilTva), y), sm = prorata(num(F.seuilTvaMaj), y), pl = prorata(num(F.plafond), y), mx = Math.max(sm * 1.1, ca, 1);
    const bar = (v, marks) => `<div class="gxbar" role="img" aria-label="${esc(eur(v))} sur ${esc(eur(marks[marks.length - 1][0]))}"><i style="width:${Math.min(100, v / mx * 100)}%"></i>${marks.map(([m, l]) => `<span class="mk" style="left:${Math.min(100, m / mx * 100)}%"><em>${esc(l)}</em></span>`).join('')}</div>`;
    const msg = ca > sm ? ['bad', 'Seuil majoré dépassé : en principe, la TVA est due dès le jour du dépassement. Vérifie ta situation sans attendre avec le service des impôts ou un expert-comptable.'] : ca > sb ? ['wait', 'Seuil de base dépassé : vérifie ta situation pour la franchise en base de TVA avec le service des impôts ou un expert-comptable.'] : ca > sb * 0.8 ? ['wait', 'Tu approches du seuil de base : surveille-le de près.'] : ['ok', 'Sous le seuil de base : en principe, franchise en base de TVA, mention « TVA non applicable, article 293 B du CGI ».'];
    body = `<section class="card"><h2 class="h3">Franchise en base de TVA, ${y}</h2><p class="small mute">Chiffre d’affaires encaissé de l’année : ${esc(eur(ca))}. Seuils de tes réglages fiscaux (repris de ton classeur finance : valeurs 2026, à vérifier pour 2027)${prorata(1, y) !== 1 ? ', ramenés à la durée de ta première année' : ''}.</p>${bar(ca, [[sb, 'Base ' + kE(sb)], [sm, 'Majoré ' + kE(sm)]])}<p><span class="st ${msg[0]}">${msg[0] === 'ok' ? 'Franchise' : 'À vérifier'}</span> ${esc(msg[1])}</p></section>
      <section class="card"><h2 class="h3">Plafond de la micro-entreprise</h2><p class="small mute">${esc(eur(ca))} encaissés sur ${esc(eur(pl))}.</p><div class="gxbar"><i style="width:${Math.min(100, ca / Math.max(1, pl) * 100)}%"></i></div><p class="small">${ca > pl ? '<span class="warn">Plafond dépassé : vérifie les conséquences avec un expert-comptable.</span>' : `Il reste ${esc(eur(pl - ca))} avant le plafond.`}</p></section>
      <p class="small mute">Estimation à partir de tes encaissements enregistrés ici. Ce n’est pas une déclaration. <button class="lnk" data-ga="fisc">Modifier les seuils</button></p>`;
  }
  if (P.ktab === 'provisions') {
    const ca = CA(ya, yb), est = r2(sum(periods(y), p => CA(p.a, p.b) * taux(p.b) / 100)), keys = periods(y).map(p => p.k);
    const paid = r2(sum(live('p_declarations').filter(x => x.type === 'Cotisations URSSAF' && x.paye && keys.includes(x.periodeKey)), x => x.montant) + sum(live('p_mouvements').filter(x => x.type === 'Cotisations URSSAF payées' && !x.declId && inR(x.date, ya, yb)), x => x.montant));
    const resteC = Math.max(0, r2(est - paid)), ti = F.tauxImpot === '' || F.tauxImpot == null ? null : num(F.tauxImpot), imp = ti == null ? null : r2(ca * 0.66 * ti / 100);
    const cfe = sum(live('p_echeances').filter(e => /CFE/i.test(e.libelle) && !/1447|initiale/i.test(e.libelle) && e.statut !== 'Fait' && e.montant !== '' && e.montant != null), e => e.montant);
    const totP = r2(resteC + (imp || 0) + cfe), tr = treso();
    body = `<p class="pxdef">Ce qu’il vaut mieux garder de côté sur ton compte pour payer ce qui sera dû. <b>Estimation</b>, sans versement libératoire : ce n’est ni une déclaration ni un avis d’imposition.</p>
      <div class="kpis"><div class="kpi"><span class="kl">À mettre de côté</span><b class="kv">${esc(eur(totP))}</b><span class="ks">Total des provisions ci-dessous</span></div><div class="kpi"><span class="kl">Trésorerie après provisions</span><b class="kv">${tr == null ? '–' : esc(eur(tr - totP))}</b><span class="ks">${tr == null ? 'Saisis le solde de départ dans Données' : 'Trésorerie disponible ' + esc(eur(tr)) + '. Ce n’est pas un revenu personnel : garde aussi une réserve pour les factures à venir.'}</span></div></div>
      <div class="scroll"><table class="pxtab stack"><thead><tr><th>Poste</th><th>Calcul</th><th class="r">Montant</th></tr></thead><tbody>
      <tr><td data-l="Poste">Cotisations sociales ${y}</td><td data-l="Calcul">${esc(eur(ca))} encaissés × le taux de chaque période = ${esc(eur(est))}, moins ${esc(eur(paid))} déjà payés pour les périodes de ${y} (le dernier trimestre se paie en janvier suivant)</td><td class="r" data-l="Montant">${esc(eur(resteC))}</td></tr>
      <tr><td data-l="Poste">Impôt sur le revenu (part de l’activité)</td><td data-l="Calcul">${imp == null ? '<span class="warn">[À COMPLÉTER : ton taux d’impôt estimé]</span> dans les réglages fiscaux' : `${esc(eur(ca))} × (1 − 34 % d’abattement) × ${esc(String(ti).replace('.', ','))} %`}</td><td class="r" data-l="Montant">${imp == null ? '–' : esc(eur(imp))}</td></tr>
      <tr><td data-l="Poste">CFE</td><td data-l="Calcul">${cfe ? 'Montants notés dans tes échéances' : 'Exonérée l’année de création ; montant à noter dans tes échéances ensuite'}</td><td class="r" data-l="Montant">${esc(eur(cfe))}</td></tr>
      </tbody></table></div><p class="small mute">Abattement BNC de 34 % : valeur de ton classeur finance, vérifiée le 13/05/2026. <button class="lnk" data-ga="fisc">Réglages fiscaux</button></p>`;
  }
  if (P.ktab === 'decl') {
    const l = live('p_declarations').sort((p, q) => String(q.dateDeclaration).localeCompare(String(p.dateDeclaration)));
    body = `<div class="pxtools"><p class="mute small" style="margin:0">Historique de ce que tu as déclaré sur les sites officiels.</p><div class="row">${nb('p_declarations', 'Déclaration', {type: 'Cotisations URSSAF', dateDeclaration: iso(t)}, 'btn sm main')}${expBtns('p_declarations')}</div></div>`
      + (l.length ? `<div class="scroll"><table class="pxtab stack"><thead><tr><th>Déclarée le</th><th>Type</th><th>Période</th><th class="r">CA déclaré</th><th class="r">Montant</th><th>Payé le</th><th>Référence</th><th><span class="sr">Modifier</span></th></tr></thead><tbody>${l.map(x => `<tr><td data-l="Déclarée le">${esc(ds(x.dateDeclaration))}</td><td data-l="Type">${esc(x.type)}${demoTag(x)}</td><td data-l="Période">${esc(x.periode)}</td><td class="r" data-l="CA déclaré">${x.caDeclare === '' || x.caDeclare == null ? '—' : esc(eur(x.caDeclare))}</td><td class="r" data-l="Montant">${x.montant === '' || x.montant == null ? '—' : esc(eur(x.montant))}</td><td data-l="Payé le">${esc(ds(x.paye) || '—')}</td><td data-l="Référence">${esc(x.reference || '—')}</td><td>${edb('p_declarations', x.id)}</td></tr>`).join('')}</tbody></table></div>` : emptyBox('Aucune déclaration notée', '<p>Après chaque déclaration sur le site de l’URSSAF ou des impôts, note-la ici.</p>'));
  }
  return hd('Comptabilité et fiscalité', 'Registres, cotisations, échéances et seuils, calculés à partir de tes encaissements et dépenses. Tout est estimé : rien n’est déclaré ni payé d’ici.', '<button class="btn" data-ga="fisc">Réglages fiscaux</button>')
    + demoBanner()
    + `<div class="pxbar">${chips('ky', yrs.map(v => [String(v), String(v)]), String(y)).replace(/data-pa="ky"/g, 'data-ga="ky"').replace(/data-pv=/g, 'data-gv=')}<span class="small mute">Taux de cotisations : ${esc(String(taux()).replace('.', ','))} % · déclaration ${esc(F.periodicite.toLowerCase())}</span></div>`
    + `<div class="pxtabs" role="tablist">${tabs.map(([k, l]) => `<button role="tab" data-ga="ktab" data-gv="${k}" aria-selected="${P.ktab === k}">${l}</button>`).join('')}</div>` + body;
};
const livre = y => live('p_recettes').filter(r => r.statut === 'Encaissée' && inR(r.encaisse || r.date, new Date(y, 0, 1), new Date(y, 11, 31))).sort((p, q) => String(p.encaisse || p.date).localeCompare(String(q.encaisse || q.date)));
const achats = y => live('p_depenses').filter(d => inR(d.date, new Date(y, 0, 1), new Date(y, 11, 31))).sort((p, q) => String(p.date).localeCompare(String(q.date)));
EXP.x_livre = ['Livre des recettes', [['Encaissé le', r => r.encaisse || r.date], ['Client', r => cliNom(r.clientId)], ['Référence', r => r.numero], ['Nature', r => r.description], ['Mode de règlement', r => r.mode], ['Montant (€)', r => num(r.montant)], ['Démo', r => r.demo ? 'Oui' : '']], () => livre(P.ky)];
EXP.x_achats = ['Registre des achats', [['Date', d => d.date], ['Fournisseur', d => d.fournisseur], ['Catégorie', d => d.categorie], ['Description', d => d.description], ['HT (€)', d => num(d.ht)], ['TVA (€)', d => num(d.tva)], ['TTC (€)', d => A.ttc(d)], ['Justificatif', d => d.justifNom || d.justifRef || ''], ['Démo', d => d.demo ? 'Oui' : '']], () => achats(P.ky)];
EXP.p_declarations = ['Déclarations', [['Déclarée le', x => x.dateDeclaration], ['Type', x => x.type], ['Période', x => x.periode], ['CA déclaré (€)', x => x.caDeclare === '' ? '' : num(x.caDeclare)], ['Montant (€)', x => x.montant === '' ? '' : num(x.montant)], ['Payé le', x => x.paye], ['Référence', x => x.reference], ['Note', x => x.note], ['Démo', x => x.demo ? 'Oui' : '']]];
EXP.p_echeances = ['Échéances', [['Date limite', e => e.date], ['Échéance', e => e.libelle], ['Organisme', e => e.organisme], ['Montant estimé (€)', e => e.montant === '' || e.montant == null ? '' : num(e.montant)], ['État', e => e.statut], ['Fait le', e => e.fait], ['Précision', e => e.note], ['Démo', e => e.demo ? 'Oui' : '']]];

/* ---------- vue : objectifs ---------- */
function gauge(label, v, goal, fmt = eur, sub = '', center) {
  if (!(goal > 0)) return `<div class="card gxg"><h3 class="h4">${esc(label)}</h3><p class="gxgv">${esc(fmt(v))}</p><p class="small mute">Objectif à définir</p></div>`;
  const k = Math.max(0, Math.min(1, v / goal)), R = 70, cx = 90, cy = 84, a = Math.PI * (1 - k), x = cx + R * Math.cos(a), y = cy - R * Math.sin(a);
  return `<div class="card gxg"><h3 class="h4">${esc(label)}</h3><svg viewBox="0 0 180 96" width="180" height="96" role="img" aria-label="${esc(label)} : ${esc(fmt(v))} sur ${esc(fmt(goal))}"><path d="M20 84A70 70 0 0 1 160 84" class="gtr"/>${k > 0.004 ? `<path d="M20 84A70 70 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}" class="gval"/>` : ''}<text x="90" y="78" text-anchor="middle" class="gpc">${esc(center ? fmt(v) : pct(v / goal))}</text></svg><p class="gxgv">${esc(fmt(v))} <span class="mute">sur ${esc(fmt(goal))}</span></p>${sub ? `<p class="small mute">${sub}</p>` : ''}</div>`;
}
let OD = null;
CHARTS.objm = el => {
  if (!OD) return;
  const W = Math.max(280, el.clientWidth), H = 230, pl = 62, pr = 8, pt = 14, pb = 28, n = 12, v = OD.m.map(x => x.ca), g = OD.goal;
  const [lo, hi, step] = A.scale(Math.min(0, ...v), Math.max(0, ...v, g || 0));
  const Y = x => pt + (hi - x) / (hi - lo) * (H - pt - pb), band = (W - pl - pr) / n, bw = Math.max(4, Math.min(26, band * 0.6)), Xc = i => pl + i * band + band / 2;
  let s = A.axes(W, H, pl, pr, pt, pb, lo, hi, step, Y);
  v.forEach((x, i) => { s += `<path class="bar" d="${A.barPath(Xc(i) - bw / 2, Y(0), Y(x), bw)}" style="fill:${C1}"/>`; const t = `${MOIS[i].replace(/^./, c => c.toUpperCase())} ${OD.y} : ${eur(x)}${g ? ' · objectif ' + eur(g) : ''}`; s += `<rect class="hit" x="${pl + i * band}" y="${pt}" width="${band}" height="${H - pt - pb}" data-tip="${esc(t)}" tabindex="0" role="img" aria-label="${esc(t)}"/>`; });
  if (g) s += `<line class="goal" x1="${pl}" x2="${W - pr}" y1="${Y(g)}" y2="${Y(g)}"/>`;
  s += A.labelsX(W, n, Xc, MC, H, pb);
  el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="pxsvg">${s}</svg>`;
};
V['pilotage-objectifs'] = () => {
  const y = P.oy, t = today(), ya = new Date(y, 0, 1), yb = new Date(y, 11, 31), o = S.p_objectifs.find(x => x.id === 'obj-' + y && !x.corbeille);
  const ca = CA(ya, yb), dep = DEP(ya, yb), res = ca - dep - ca * taux() / 100, marge = ca ? res / ca : NaN;
  const cur = t.getFullYear() === y, mo = cur ? t.getMonth() : 11, caM = CA(new Date(y, mo, 1), new Date(y, mo + 1, 0));
  const newC = live('p_clients').filter(c => c.etape === 'Client gagné' && inR(c.etapeDate || String(c.cree || '').slice(0, 10), ya, yb)).length;
  const ventes = docs().filter(d => d.type === 'devis' && d.statut === 'Accepté' && inR(d.reponse || d.date, ya, yb)).length;
  const deb = pd(FISC().debut), st0 = deb && deb.getFullYear() === y ? deb : ya, nbM = 12 - st0.getMonth();
  const gA = num(o?.caAn), gM = o?.caMois === '' || o?.caMois == null ? (gA ? r2(gA / nbM) : 0) : num(o.caMois);
  OD = {y, m: months(y), goal: gM};
  const el = cur ? Math.max(0, (t - st0) / (yb - st0 + 864e5)) : y < t.getFullYear() ? 1 : 0;
  const proj = cur && el > 0.03 ? r2(ca / el) : null, left = cur ? 11 - t.getMonth() + 1 : 0, need = gA && cur && left ? Math.max(0, r2((gA - ca) / left)) : null;
  const att = sum(A.attente(), r => r.montant);
  const yrs = [t.getFullYear() - 1, t.getFullYear(), t.getFullYear() + 1];
  return hd('Objectifs et prévisions', 'Tes objectifs, comparés à ce que tu as réellement encaissé et signé.', `<button class="btn main" data-ga="obj">${o ? 'Modifier les objectifs' : 'Fixer mes objectifs'} ${y}</button>`)
    + demoBanner()
    + `<div class="pxbar">${yrs.map(v => `<button class="chip" data-ga="oy" data-gv="${v}" aria-pressed="${v === y}">${v}</button>`).join('')}</div>`
    + (o ? '' : `<section class="card pxstart"><h2>Fixe tes objectifs ${y}</h2><p>Chiffre d’affaires, nouveaux clients, devis acceptés, rentabilité : les jauges se rempliront avec tes vrais chiffres.</p><button class="btn main" data-ga="obj">Fixer mes objectifs</button></section>`)
    + `<section class="gxgrid" aria-label="Jauges">${gauge('Chiffre d’affaires ' + y, ca, gA, eur, 'Encaissé depuis le 1er janvier')}${gauge(cur ? 'Ce mois-ci (' + MOIS[mo] + ')' : 'Décembre ' + y, caM, gM)}${gauge('Nouveaux clients', newC, num(o?.clients), v => String(v))}${gauge('Devis acceptés', ventes, num(o?.ventes), v => String(v))}${gauge('Rentabilité', isFinite(marge) ? marge * 100 : 0, num(o?.marge), v => (Math.round(v * 10) / 10).toLocaleString('fr-FR') + ' %', isFinite(marge) ? (marge < 0 ? '<span class="warn">Résultat estimé négatif : perte sur l’année</span>' : 'Résultat estimé après cotisations et avant impôt, sur le chiffre d’affaires') : 'Pas encore de chiffre d’affaires', true)}</section>`
    + `<div class="pxgrid"><section class="card"><h2>Prévision</h2>${cur ? `<dl class="pjn"><dt>Encaissé à ce jour</dt><dd>${esc(eur(ca))}</dd><dt>Au rythme actuel, fin décembre</dt><dd>${proj == null ? 'Trop tôt pour estimer' : esc(eur(proj))}</dd><dt>Factures en attente</dt><dd>${esc(eur(att))}</dd><dt>Pour atteindre l’objectif</dt><dd>${need == null ? '–' : esc(eur(need)) + ' <small>par mois sur ' + left + ' mois</small>'}</dd></dl><p class="small mute">Projection simple : ce que tu as encaissé, prolongé au même rythme jusqu’à la fin de l’année. Ce n’est pas une promesse.</p>` : `<p>${y < t.getFullYear() ? 'Année terminée : ' + esc(eur(ca)) + ' encaissés.' : 'Année à venir : la prévision commencera en janvier.'}</p>`}</section>
      <figure class="card pxfig"><figcaption><h2>Mois par mois</h2><p class="small mute"><span class="lg" style="--c:${C1}"></span>Encaissé${gM ? ' <span class="lg gl"></span>Objectif mensuel ' + esc(eur(gM)) : ''}</p></figcaption><div class="pxc" data-chart="objm"></div>
      <details><summary>Voir les chiffres</summary><div class="scroll"><table class="pxtab"><thead><tr><th>Mois</th><th>Objectif</th><th>Encaissé</th><th>Écart</th></tr></thead><tbody>${OD.m.map(x => `<tr><td>${esc(MC[x.i])}</td><td>${gM ? esc(eur(gM)) : '–'}</td><td>${esc(eur(x.ca))}</td><td>${gM ? esc(eur(x.ca - gM)) : '–'}</td></tr>`).join('')}</tbody></table></div></details></figure></div>`;
};

HOOK.gx = {docs, doc, total, reste, etat, expire, isFact, titre, tag, TY, ENT, FISC, FDEF, entOk, urssafRows, prorata, avoirTot, paye, pdfDl};
/* ---------- tableau de bord : devis en attente ---------- */
HOOK.devisAtt = () => docs().some(d => d.type === 'devis') ? docs().filter(d => d.type === 'devis' && d.statut === 'Émis' && !expire(d)) : live('p_clients').filter(c => ['Devis envoyé', 'Négociation'].includes(c.etape));
HOOK.devisSub = () => docs().some(d => d.type === 'devis') ? eur(sum(HOOK.devisAtt(), total)) + ' · devis émis sans réponse' : 'Prospects au stade devis ou négociation';

/* ---------- démonstration ---------- */
DEMO.push(({D, M}) => {
  const t = today(), y = t.getFullYear(), qk = (s => { const d = pd(s); return `${d.getFullYear()}-T${Math.floor(d.getMonth() / 3) + 1}`; })(M(-3, 27));
  const E = {identite: 'Prénom NOM (démo)', adresse: 'Adresse fictive', cp: '00000', ville: 'Ville fictive', siren: '000 000 000', email: 'creation-perlyx@gmx.fr', mentionsFacture: MENT_F, mentionsDevis: MENT_D};
  const C2_ = {nom: 'Studio Lumière Yoga (démo)', adresse: 'Adresse fictive', cp: '00000', ville: 'Ville fictive', siret: ''};
  const L1 = [{d: 'Perlyx One Page : page unique avec réservation (démo)', q: 1, pu: 890}];
  return [
    ['p_documents', {id: 'demo-q1', type: 'devis', statut: 'Accepté', numero: 'DEMO-D-001', date: M(-2, 8), validite: M(-1, 8), reponse: M(-2, 11), clientId: 'demo-c2', projetId: 'demo-p2', objet: 'Site one page avec réservation', lignes: L1, total: 890, echeancier: '30 % à la commande, 70 % à la livraison (démo)', emetteur: E, client: C2_, hist: [{t: M(-2, 8) + 'T10:00:00', a: 'Émis sous le n° DEMO-D-001'}, {t: M(-2, 11) + 'T10:00:00', a: 'Accepté'}]}],
    ['p_documents', {id: 'demo-f1', type: 'acompte', statut: 'Émis', numero: 'DEMO-F-003', date: M(-2, 12), echeance: M(-2, 12), devisId: 'demo-q1', clientId: 'demo-c2', projetId: 'demo-p2', objet: 'Acompte de 30 %', lignes: [{d: 'Acompte de 30 % sur le devis n° DEMO-D-001', q: 1, pu: 267}], total: 267, emetteur: E, client: C2_, hist: [{t: M(-2, 12) + 'T10:00:00', a: 'Émis sous le n° DEMO-F-003'}]}],
    ['p_documents', {id: 'demo-f2', type: 'solde', statut: 'Émis', numero: 'DEMO-F-006', date: D(-1), echeance: D(29), devisId: 'demo-q1', clientId: 'demo-c2', projetId: 'demo-p2', objet: 'Site one page avec réservation', lignes: [...L1, {d: 'Acompte déjà facturé : n° DEMO-F-003', q: 1, pu: -267}], total: 623, emetteur: E, client: C2_, hist: [{t: D(-1) + 'T10:00:00', a: 'Émis sous le n° DEMO-F-006'}]}],
    ['p_documents', {id: 'demo-f3', type: 'facture', statut: 'Émis', numero: 'DEMO-F-005', date: M(0, 1) > iso(t) ? M(-1, 28) : M(0, 1), echeance: D(-2), clientId: 'demo-c1', objet: 'Maintenance mensuelle', lignes: [{d: 'Maintenance mensuelle du site (démo)', q: 1, pu: 49}], total: 49, emetteur: E, client: {nom: 'Boulangerie du Port (démo)', adresse: 'Adresse fictive', cp: '00000', ville: 'Ville fictive'}, hist: [{t: D(-20) + 'T10:00:00', a: 'Émis sous le n° DEMO-F-005'}]}],
    ['p_documents', {id: 'demo-q2', type: 'devis', statut: 'Émis', numero: 'DEMO-D-002', date: D(-6), validite: D(24), clientId: 'demo-c3', projetId: 'demo-p3', objet: 'Refonte du site vitrine', lignes: [{d: 'Perlyx Vitrine : site de 5 pages (démo)', q: 1, pu: 1290}, {d: 'Option : rédaction des textes (démo)', q: 1, pu: 200}], total: 1490, emetteur: E, client: {nom: 'Cabinet Horizon Conseil (démo)', adresse: 'Adresse fictive', cp: '00000', ville: 'Ville fictive'}, hist: [{t: D(-6) + 'T10:00:00', a: 'Émis sous le n° DEMO-D-002'}]}],
    ['p_documents', {id: 'demo-q3', type: 'devis', statut: 'Brouillon', date: D(0), clientId: 'demo-c5', objet: 'Site vitrine du garage', lignes: [{d: 'Perlyx Vitrine (démo)', q: 1, pu: 1200}], hist: [{t: D(0) + 'T10:00:00', a: 'Brouillon créé'}]}],
    ['p_recettes', {id: 'demo-r3', date: M(-2, 12), clientId: 'demo-c2', projetId: 'demo-p2', numero: 'DEMO-F-003', description: 'Acompte one page', montant: 267, mode: 'Carte bancaire', statut: 'Encaissée', encaisse: M(-2, 12), docId: 'demo-f1'}],
    ['p_recettes', {id: 'demo-r5', date: M(0, 1) > iso(t) ? M(-1, 28) : M(0, 1), clientId: 'demo-c1', numero: 'DEMO-F-005', description: 'Maintenance mensuelle', montant: 49, mode: 'Virement', statut: 'En attente', echeance: D(-2), docId: 'demo-f3'}],
    ['p_recettes', {id: 'demo-r6', date: D(-1), clientId: 'demo-c2', projetId: 'demo-p2', numero: 'DEMO-F-006', description: 'Solde one page', montant: 623, mode: 'Virement', statut: 'En attente', echeance: D(29), docId: 'demo-f2'}],
    ['p_objectifs', {id: 'obj-' + y, caAn: 18000, caMois: '', clients: 10, ventes: 12, marge: 45}],
    ['p_declarations', {id: 'demo-decl1', type: 'Cotisations URSSAF', periode: 'Trimestre précédent (démo)', periodeKey: qk, dateDeclaration: M(-1, 10), caDeclare: 1290, montant: 330, paye: M(-1, 10), reference: 'Démo'}],
    ['p_echeances', {id: 'demo-e1', libelle: 'CFE (démo)', organisme: 'impots.gouv.fr', date: D(40), montant: '', statut: 'À faire', note: 'Exemple fictif'}]];
});

/* ---------- événements ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-ga]'); if (!b) return;
  const a = b.dataset.ga, v = b.dataset.gv, d = b.dataset.gi ? doc(b.dataset.gi) : null;
  if (a === 'btab' || a === 'ktab') { P[a] = v; return render(); }
  if (a === 'ky' || a === 'oy') { P[a] = +v; return render(); }
  if (a === 'new') return editor(blank(v, b.dataset.gc ? {clientId: b.dataset.gc} : {}));
  if (a === 'ent') return entForm();
  if (a === 'fisc') return fiscForm();
  if (a === 'obj') return objForm(P.oy);
  if (a === 'seed') {
    const man = live('p_echeances'), l = SEED.filter(s => !man.some(m => m.libelle === s.libelle)); if (!l.length) return;
    if (!await ask('Ajouter ces échéances ?', `<p>${l.length} échéances de ton aide-mémoire finance, sans date : tu reprendras chaque date sur ton compte officiel.</p><ul class="small">${l.map(s => `<li>${esc(s.libelle)}</li>`).join('')}</ul>`, 'Ajouter')) return;
    for (const s of l) await put('p_echeances', {...s, date: '', montant: '', statut: 'À faire', fait: '', source: 'Aide-mémoire finance'}, 'Ajout', true);
    await log('Échéances ajoutées', 'p_echeances', '', l.length + ' échéance(s) de l’aide-mémoire'); toast(l.length + ' échéances ajoutées.'); return;
  }
  if (a === 'done') { const it = S.p_echeances.find(x => x.id === b.dataset.gi); if (it) await put('p_echeances', {...it, statut: 'Fait', fait: iso(today())}, 'Échéance faite'); return; }
  if (a === 'decl') {
    const y = +v.slice(0, 4), p = periods(y).find(x => x.k === v) || {l: v}, ca = p.a ? CA(p.a, p.b) : '';
    return form('p_declarations', {}, {type: 'Cotisations URSSAF', periode: p.l, periodeKey: v, dateDeclaration: iso(today()), caDeclare: ca === '' ? '' : r2(ca), montant: ca === '' ? '' : r2(ca * taux(p.b) / 100)});
  }
  if (!d) return;
  if (a === 'ed' && d.statut === 'Brouillon') return editor(d);
  if (a === 'emit' && d.statut === 'Brouillon') return emit(d);
  if (a === 'pdf') return pdfDl(d);
  if (a === 'pay') return payForm(d);
  if (a === 'acc') return answer(d, true);
  if (a === 'ref') return answer(d, false);
  if (a === 'acompte') return fromDevis(d, 'acompte');
  if (a === 'solde') return fromDevis(d, 'solde');
  if (a === 'avoir') return newAvoir(d);
  if (a === 'remb') return markRefund(d);
  if (a === 'dup') return dup(d);
  if (a === 'trash' && d.statut === 'Brouillon') { await trash('p_documents', d.id); if (doc(d.id)?.corbeille) location.hash = '#pilotage-facturation'; }
});
});
