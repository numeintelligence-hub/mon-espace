/* Pilotage Création Perlyx : parcours client (02/01/2027).
   Chargé après pilotage-delais.js et avant pilotage.js.
   Dans la fiche de chaque client, la responsable coche ce qui le concerne (création ou refonte, nom de domaine,
   hébergement, e-mails, formulaire, maintenance…) : la liste complète des étapes s'affiche, avec pour chacune
   ce qu'il faut faire, les documents à préparer, ce qu'il faut demander au client, les relances et l'échéance.
   Les dates d'échéance se calculent à partir des étapes cochées (délais des CGV v0.7, modèle non validé,
   et de la procédure commerciale) ; elles vont dans les alertes et dans l'agenda pro.
   Données : champ « parcours » de la fiche client (p_clients) : o = options, f = étapes faites (date),
   e = échéances saisies à la main. Rien n'est envoyé ailleurs. */
(window.PilotageExt = window.PilotageExt || []).push(function (A) {
'use strict';
const {S, V, esc, iso, pd, add, today, live, num, ds, put, toast, HOOK, P, cli, hd, RG} = A;
const G = HOOK.gx;

/* ---------- ce que la responsable coche pour chaque client ---------- */
const OPTS = [
  {k: 'projet', t: 'Type de projet', r: [['creation', 'Création d’un nouveau site'], ['refonte', 'Refonte d’un site existant']]},
  {k: 'montant', t: 'Montant du projet (pour l’échéancier des CGV)', r: [['moins', 'Moins de 1 000 € (50 % / 50 %)'], ['plus', '1 000 € ou plus (30 % / 40 % / 30 %)'], ['offert', 'Site offert, famille ou proche (aucun paiement)']]},
  {k: 'dom', t: 'Nom de domaine', r: [['nouveau', 'À créer au nom du client'], ['client', 'Existe déjà, sur le compte du client'], ['ancien', 'Existe déjà, géré par l’ancien prestataire']]},
  {k: 'heb', t: 'Hébergement', r: [['perlyx', 'Hébergé par Création Perlyx (OVHcloud)'], ['client', 'Le client garde son hébergement']]},
  {k: 'x', t: 'Éléments du projet', c: [
    ['mails', 'Le client a déjà des adresses e-mail sur son domaine'],
    ['form', 'Formulaire de contact ou autre collecte de données personnelles'],
    ['trac', 'Mesure d’audience, vidéos ou cartes intégrées (traceurs possibles)'],
    ['textes', 'Création Perlyx rédige les textes'],
    ['google', 'Fiche d’établissement Google à créer ou à améliorer'],
    ['maint', 'Abonnement hébergement et maintenance (Perlyx Hosting / Business)'],
    ['edit', 'Le client veut pouvoir modifier son site seul'],
    ['reprise', 'Refonte : textes ou photos de l’ancien site à reprendre'],
    ['donnees', 'Refonte : l’ancien site contient des données personnelles (formulaires, comptes, newsletter)']]}];
const on = (o, k) => !!(o.x || {})[k];

/* ---------- les étapes ----------
   id, ph (phase), t (titre), d (quoi faire), doc (documents), dem (à demander au client), rel (relances), ech (échéance),
   w (condition), due [étape de départ, jours, 'o' = jours ouvrés] ou 'manuel', cat (famille d'alerte), blq (point bloquant) */
const PH = [
  ['A', 'Premier contact et devis'], ['B', 'Signature et acompte'], ['C', 'Ouverture du dossier et éléments du client'],
  ['D', 'Nom de domaine'], ['E', 'Hébergement et e-mails'], ['F', 'Refonte : reprise de l’ancien site'],
  ['G', 'Cahier des charges (V2)'], ['H', 'Maquette et design (V3)'], ['I', 'Réalisation, référencement et audit (V4 à V6)'],
  ['J', 'Solde, mise en ligne et réception (V7)'], ['K', 'Après la livraison']];
const pct = o => o.montant === 'plus' ? '30 %' : o.montant === 'moins' ? '50 %' : '50 % (moins de 1 000 €) ou 30 % (1 000 € ou plus)';
const solde = o => o.montant === 'plus' ? '30 %' : o.montant === 'moins' ? '50 %' : '50 % ou 30 % selon le montant';
const DL = () => { const t = RG().delai; return t === '' || t == null ? 30 : num(t); };
const RELP = 'Si elle n’est pas payée à l’échéance : relance amiable par écrit le jour même, puis à 7 jours. Ensuite, mise en demeure par écrit (modèle dans les documents juridiques) : après 15 jours sans effet, tu peux suspendre les travaux. Les pénalités (taux BCE + 10 points) et l’indemnité forfaitaire de 40 € sont dues de plein droit entre professionnels.';

const STEPS = [
  /* A. premier contact et devis */
  {id: 'a1', ph: 'A', t: 'Premier échange avec le client', d: 'Comprendre l’activité, le besoin, le public visé, le délai souhaité et le budget. Vérifier que c’est bien un professionnel (Création Perlyx ne travaille qu’avec des professionnels pour l’instant). Noter tout dans la fiche (bouton « Modifier la fiche », puis Notes internes).',
    dem: 'Nom de l’entreprise, SIREN ou SIRET, nom de l’interlocuteur, e-mail, adresse, site actuel s’il existe, réseaux sociaux, 2 ou 3 sites qu’il aime, date souhaitée de mise en ligne.', doc: 'Aucun document à envoyer à ce stade.'},
  {id: 'a2', ph: 'A', t: 'Vérifier que tes documents juridiques sont utilisables', d: 'Avant tout devis, les CGV, le contrat de création et, si tu héberges, le contrat d’hébergement et de maintenance doivent être validés par toi en version 1.0 ou plus (voir legal\\README.md). Tant qu’ils sont en v0.x, ils portent « modèle non validé » et ne s’envoient pas à un client.',
    blq: 'Bloquant tant que les documents sont en version 0.x.', doc: 'CGV, contrat de création, contrat d’hébergement et de maintenance (si hébergé), accord de sous-traitance RGPD (si formulaire ou hébergement).'},
  {id: 'a3', w: o => o.montant !== 'offert', ph: 'A', t: 'Préparer et envoyer le devis', d: 'Dans Facturation, « + Devis » : l’offre du catalogue, les options (nom de domaine au prix coûtant + 10 € par an, heures à 60 €), le délai en semaines. Numéro D-AAAA-NNN. Envoi par e-mail uniquement : la commande se signe toujours à distance (jamais chez le client ni sur un salon). Passe le devis en « Émis » et le contact en « Devis envoyé ».',
    doc: 'Devis PDF, CGV jointes, contrat de création, contrat d’hébergement si hébergé par toi.', ech: 'Le devis est valable 30 jours à partir de sa date.', cat: 'Devis'},
  {id: 'a4', w: o => o.montant !== 'offert', skip: ['b1'], ph: 'A', t: 'Relance 1 du devis (7 jours après l’envoi)', d: 'Petit message simple : as-tu bien reçu le devis, as-tu des questions ? Note la relance dans la fiche (prochaine action).', rel: 'Relance 1 sur 3 (délais de ta procédure commerciale : 7, 15, 25 jours).', due: ['a3', 7], cat: 'Devis', devis: 1},
  {id: 'a5', w: o => o.montant !== 'offert', skip: ['b1'], ph: 'A', t: 'Relance 2 du devis (15 jours après l’envoi)', d: 'Proposer un court appel pour lever les doutes, ou ajuster le devis (en faire un nouveau, ne pas modifier l’ancien).', rel: 'Relance 2 sur 3.', due: ['a3', 15], cat: 'Devis', devis: 1},
  {id: 'a6', w: o => o.montant !== 'offert', skip: ['b1'], ph: 'A', t: 'Relance 3 du devis (25 jours après l’envoi)', d: 'Dernière relance : rappeler que le devis expire 30 jours après sa date. Sans réponse, passer le contact en « Client perdu » (tu pourras le rouvrir).', rel: 'Dernière relance.', due: ['a3', 25], cat: 'Devis', devis: 1},
  /* B. signature et acompte */
  {id: 'b1', w: o => o.montant !== 'offert', ph: 'B', t: 'Devis signé reçu', d: 'Vérifier la signature, la date et la mention « bon pour accord ». Passer le devis en « Accepté » et le contact en « Client gagné ». Ranger le devis signé et le contrat signé dans Documents (catégorie « Contrat signé »).',
    doc: 'Devis signé, contrat de création signé, contrat d’hébergement signé si besoin, accord de sous-traitance RGPD signé si besoin.', dem: 'Les documents signés, s’ils ne sont pas tous revenus.'},
  {id: 'b2', w: o => o.montant !== 'offert', ph: 'B', t: 'Émettre la facture d’acompte', d: o => `Dans Facturation, facture d’acompte de ${pct(o)} du prix, liée au devis (numéro F-AAAA-NNN), avec la mention « TVA non applicable, art. 293 B du CGI ». Les travaux ne commencent qu’à son encaissement.`,
    doc: 'Facture d’acompte PDF, envoyée par e-mail.', ech: () => `Échéance de paiement : celle indiquée sur la facture (réglage actuel : ${DL()} jours).`, rel: RELP, cat: 'Paiements'},
  {id: 'b3', w: o => o.montant !== 'offert', skip: ['b4'], ph: 'B', t: 'Relancer l’acompte s’il n’est pas payé', d: 'Si l’acompte n’est pas arrivé à l’échéance, relance écrite amiable. Tant qu’il n’est pas payé, rien ne démarre (CGV).', rel: RELP, due: ['b2', 'delai'], cat: 'Paiements'},
  {id: 'b4o', w: o => o.montant === 'offert', ph: 'B', t: 'Projet créé et marqué « Site offert »', d: 'Pas d’acompte ni de facture. Crée le projet (« + Projet »), choisis « Site offert (famille, proche) : Oui » et note sa valeur normale. C’est un cadeau : aucune contrepartie n’est demandée. Passe-le « En cours » avec sa date de début. Ni devis, ni facture : il n’y a rien à vendre ni à encaisser.',
    doc: 'Aucun document de vente.'},
  {id: 'b4', w: o => o.montant !== 'offert', ph: 'B', t: 'Acompte encaissé', d: 'Noter le paiement sur la facture (recette « Encaissée », avec la date). Créer le projet du client (« + Projet ») et le passer « En cours » avec sa date de début. Les délais de réalisation courent à partir de l’acompte ET des éléments complets.',
    doc: 'Rien à envoyer ; tu peux confirmer la bonne réception au client.'},
  /* C. ouverture du dossier */
  {id: 'c1', ph: 'C', t: 'Ouvrir le dossier du client avec Claude (V1)', d: 'Demander à Claude d’ouvrir le client (Skill « nouveau-client ») : fiche client, dossiers et suivi. Relire la fiche et donner ton accord (validation V1). Claude prépare aussi les brouillons du dossier administratif.', doc: 'fiche-client.md, suivi.md, brouillons administratifs.'},
  {id: 'c2', ph: 'C', t: 'Accord de sous-traitance des données (RGPD)', w: o => on(o, 'form') || o.heb === 'perlyx', d: 'Le client est responsable de ses données ; toi, tu es son sous-traitant (hébergement, formulaire). L’accord de sous-traitance (article 28 du RGPD) doit être signé avec le contrat.', doc: 'Accord de sous-traitance RGPD signé, rangé dans Documents.'},
  {id: 'c3', ph: 'C', t: 'Demander les éléments au client', d: 'Envoyer la liste complète de ce qu’il doit fournir, avec une date limite. Rappeler que les délais ne courent qu’à réception complète (CGV).',
    dem: o => 'Logo (fichier d’origine), couleurs s’il en a, photos (avec leur origine et le droit de les utiliser), ' + (on(o, 'textes') ? 'informations pour rédiger les textes (services, histoire, atouts), ' : 'textes de chaque page, ') + 'horaires, adresse, liens des réseaux, informations des mentions légales (forme juridique, SIRET, RCS ou RM, capital, responsable de la publication, TVA intracommunautaire s’il en a une)' + (o.heb === 'client' ? ', nom et adresse de son hébergeur' : '') + '.',
    doc: 'E-mail avec la liste des éléments et la date limite.', rel: 'Relance si rien n’est arrivé à 7 jours, puis à 14 jours. Note chaque relance.', ech: 'Date limite que tu fixes dans ton e-mail (réglable dans Délais des projets).'},
  {id: 'c4', skip: ['c6'], ph: 'C', t: 'Relance des éléments (7 jours après la demande)', d: 'Rappeler la liste de ce qui manque. Proposer un appel si le client bloque sur les textes.', rel: 'Relance 1.', due: ['c3', 7]},
  {id: 'c5', skip: ['c6'], ph: 'C', t: 'Relance des éléments (14 jours après la demande)', d: 'Relance écrite : rappeler que le projet et ses délais sont en attente tant que les éléments ne sont pas complets.', rel: 'Relance 2, par écrit (garde la preuve).', due: ['c3', 14]},
  {id: 'c6', ph: 'C', t: 'Éléments complets reçus', d: 'Vérifier que tout y est et que les droits des photos sont clairs. Noter la date dans le projet (« Éléments du client reçus le ») : c’est le départ des délais.'},
  /* D. nom de domaine */
  {id: 'd1', ph: 'D', t: 'Mandat écrit pour commander le domaine au nom du client', w: o => o.dom === 'nouveau', d: 'Le client doit être titulaire de son nom de domaine (jamais toi). Tu le commandes pour lui avec son accord écrit (mandat). L’annexe « Mandat » n’existe pas encore dans tes contrats v0.7 : l’agent juridique l’a proposée pour la v0.8.',
    doc: 'Mandat signé (ou accord écrit clair par e-mail), rangé dans Documents.', dem: 'Nom exact de l’entreprise, SIREN, adresse, e-mail du titulaire (celui du client).'},
  {id: 'd2', ph: 'D', t: 'Commander le nom de domaine chez OVHcloud', w: o => o.dom === 'nouveau', d: 'Vérifier la disponibilité, puis commander avec le client comme titulaire (titulaire distinct de ton compte). Activer la protection contre le transfert et le renouvellement automatique. Refacturer au prix coûtant + 10 € par an (CGV).',
    doc: 'Facture OVHcloud à ranger dans tes dépenses.', ech: 'Noter la date d’échéance du domaine à l’étape « Renouvellement du nom de domaine ».'},
  {id: 'd3', ph: 'D', t: 'Le client valide l’e-mail du titulaire (sous 15 jours)', w: o => o.dom === 'nouveau', d: 'Le client reçoit un e-mail de vérification. S’il ne le valide pas sous 15 jours, le domaine est suspendu.', dem: 'Cliquer sur le lien de l’e-mail de vérification (vérifier ses courriers indésirables).',
    rel: 'Relance à 7 jours si ce n’est pas fait.', due: ['d2', 15]},
  {id: 'd4', ph: 'D', t: 'Vérifier le domaine existant du client', w: o => o.dom === 'client', d: 'Recherche Whois gratuite (site de l’Afnic pour un .fr) : registraire, titulaire, date d’expiration. Si l’expiration est proche, le client renouvelle d’abord. Les changements (DNS) se font par le client lui-même, ou par toi avec son mandat écrit.',
    dem: 'Accès à son compte chez le registraire, ou qu’il fasse lui-même les changements que tu lui indiques ; ou un mandat écrit.', doc: 'Capture du Whois, rangée dans le dossier.'},
  {id: 'd5', ph: 'D', t: 'Identifier qui gère le domaine (ancien prestataire)', w: o => o.dom === 'ancien', d: 'Whois : registraire, date d’expiration. Pour un .fr, les coordonnées d’un particulier ne sont pas publiées, celles d’une entreprise le sont. Vérifier avec le client qui est le titulaire.', doc: 'Capture du Whois.'},
  {id: 'd6', ph: 'D', t: 'Le client demande le code de transfert à l’ancien prestataire', w: o => o.dom === 'ancien', d: 'C’est le client qui écrit (modèle de message dans le guide hébergement et refontes). Pour un .fr, le code est gratuit et remis au titulaire seul. Tu peux échanger avec l’ancien prestataire seulement si le client te l’a demandé par écrit, en le mettant en copie.',
    dem: 'Envoyer le message à l’ancien prestataire et te transmettre le code de transfert.', rel: 'Relance de l’ancien prestataire par le client à 7 jours, puis à 15 jours.', due: ['d5', 7]},
  {id: 'd7', ph: 'D', t: 'Transférer le domaine chez OVHcloud', w: o => o.dom === 'ancien', d: 'Pour un .fr : le transfert d’abord, le changement de titulaire ensuite. Utiliser le code rapidement (chez certains registraires, il expire 7 jours après le déblocage). Compter 8 jours pour un .fr, 22 jours si l’ancien registraire s’y oppose.', ech: 'Fin de transfert prévue 8 jours après le lancement.', due: ['d6', 8]},
  {id: 'd8', ph: 'D', t: 'Changement de titulaire au nom du client', w: o => o.dom === 'ancien', d: 'Si le titulaire est l’ancien créateur : changement de titulaire chez OVHcloud, confirmé par e-mail des deux côtés sous 14 jours. Attention : OVHcloud bloque ensuite tout transfert pendant 60 jours.', due: ['d7', 14]},
  {id: 'd9', opt: 1, ph: 'D', t: 'En cas de blocage par l’ancien prestataire', w: o => o.dom === 'ancien', d: 'C’est le client qui agit, jamais toi à sa place : médiation gratuite de l’Afnic, procédures SYRELI ou PARL EXPERT (seulement dans les cas prévus par la loi), ou juge. Fais d’abord analyser le cas par l’agent juridique. Tu peux continuer le site en attendant. Coche l’étape si tout s’est bien passé.'},
  /* E. hébergement et e-mails */
  {id: 'e1', ph: 'E', t: 'Assurance responsabilité civile en cours', w: o => o.heb === 'perlyx', d: 'OVHcloud exige une assurance RC pour héberger les sites de tes clients sur ton compte (conditions générales, article 10.6).', blq: 'Bloquant : pas d’hébergement client sans assurance RC.', doc: 'Attestation d’assurance, rangée dans Documents.'},
  {id: 'e2', ph: 'E', t: 'Faire accepter les conditions d’OVHcloud au client', w: o => o.heb === 'perlyx', d: 'Tu dois transmettre les conditions d’OVHcloud à ton client et les lui faire accepter (clause à ajouter dans le contrat d’hébergement v0.8). Tu réponds envers OVHcloud de ce qu’il fait.', doc: 'Contrat d’hébergement signé incluant les conditions OVHcloud.'},
  {id: 'e3', ph: 'E', t: 'Préparer l’hébergement du site', w: o => o.heb === 'perlyx', d: 'Dans l’espace client OVHcloud : Mes sites › Ajouter un site (ajouter aussi la version www), certificat SSL Let’s Encrypt, dossier dédié au client. Noter l’offre et l’échéance dans la fiche.'},
  {id: 'e4', ph: 'E', t: 'Obtenir les accès de l’hébergement du client', w: o => o.heb === 'client', d: 'Accès SFTP ou FTP donnés par le client lui-même, par écrit. Vérifier l’espace disponible, la version de PHP, le certificat SSL et les sauvegardes. Les mentions légales indiqueront son hébergeur.', dem: 'Accès SFTP (hôte, identifiant ; mot de passe transmis par un moyen sûr, jamais en clair dans un e-mail), nom et adresse de l’hébergeur.'},
  {id: 'e5', ph: 'E', t: 'Inventaire des adresses e-mail existantes', w: o => on(o, 'mails'), d: 'Lister les boîtes, les redirections et l’endroit où elles sont hébergées. Ne jamais changer les serveurs de messagerie (MX) sans plan. En cas de déménagement : copier les messages avec Mail Migrator (en IMAP, jamais en POP), puis changer les MX, et prévenir le client du moment exact.',
    dem: 'Liste des adresses utilisées, leurs mots de passe transmis par un moyen sûr au moment de la migration seulement.'},
  /* F. refonte */
  {id: 'f1', ph: 'F', t: 'Inventaire de l’ancien site', w: o => o.projet === 'refonte', d: 'Lister les pages, les fonctions, les formulaires, les comptes, les statistiques et les pages les plus visitées. Repérer ce qui doit être gardé.', doc: 'Inventaire dans le dossier du projet.'},
  {id: 'f2', ph: 'F', t: 'Copie de l’ancien site (avec l’accord du client)', w: o => o.projet === 'refonte', d: 'Captures d’écran et, si possible, fichiers, pour un usage interne : c’est ta preuve de départ.', dem: 'Son accord pour faire cette copie.'},
  {id: 'f3', ph: 'F', t: 'Vérifier les droits des contenus repris', w: o => o.projet === 'refonte' && on(o, 'reprise'), d: 'Ne reprendre un texte ou une photo que si le client a les droits pour le nouveau site : œuvre à lui, cession écrite ou licence à son nom. Les textes écrits par l’ancien créateur lui appartiennent sans cession écrite. Ne jamais copier le graphisme ni le code de l’ancien site.',
    doc: 'Liste des contenus repris avec leur source et leur droit.', dem: 'Les originaux, et la preuve des droits pour les photos achetées.'},
  {id: 'f4', ph: 'F', t: 'Données personnelles de l’ancien site', w: o => o.projet === 'refonte' && on(o, 'donnees'), d: 'Le client demande à l’ancien prestataire de lui restituer ou de supprimer les données personnelles qu’il détient (RGPD, article 28).', dem: 'Écrire à l’ancien prestataire pour la restitution ou la suppression des données.'},
  {id: 'f5', ph: 'F', t: 'Plan de redirections des anciennes adresses', w: o => o.projet === 'refonte', d: 'Faire correspondre chaque ancienne adresse de page à la nouvelle (redirections 301), pour garder le référencement et éviter les pages introuvables.', doc: 'Tableau ancienne adresse → nouvelle adresse.'},
  /* G. cahier des charges */
  {id: 'g1', ph: 'G', t: 'Rédiger le cahier des charges et l’envoyer', d: 'Avec Claude (Skill « cahier-des-charges »), à partir de la fiche, des éléments et de vos échanges. L’envoyer au client pour accord.', doc: 'cahier-des-charges.md (version lisible à envoyer au client).'},
  {id: 'g2', ph: 'G', t: 'Accord du client sur le cahier des charges (V2)', d: 'Accord écrit du client (un e-mail suffit). Le confirmer à Claude pour qu’il le note dans le suivi.', rel: 'Relance à 7 jours sans réponse.', due: ['g1', 7]},
  /* H. maquette */
  {id: 'h1', ph: 'H', t: 'Réaliser la maquette', d: 'Avec Claude (Skill « design-web ») : l’accueil d’abord, puis les autres pages, au niveau des démos premium.'},
  {id: 'h2', ph: 'H', t: 'Présenter la maquette au client', d: 'Présentation (lien ou rendez-vous à distance). Noter la date dans le projet (« Dernière présentation »). Rappeler par écrit : retours groupés en un seul envoi sous 10 jours ; 2 séries de corrections incluses.', doc: 'E-mail de présentation avec le lien et les règles des retours.'},
  {id: 'h3', skip: ['h5', 'h7'], ph: 'H', t: 'Retours du client attendus (10 jours)', d: 'Le client envoie toutes ses demandes en une seule fois (série 1).', ech: '10 jours après la présentation (CGV).', due: ['h2', 10]},
  {id: 'h4', skip: ['h5', 'h7'], ph: 'H', t: 'Relance écrite pour la validation', d: 'Sans retour au bout de 10 jours : relance écrite. Sans réponse 5 jours ouvrés après cette relance, la maquette est réputée validée (CGV). Garde la preuve de la relance et note sa date dans le projet.', rel: 'Relance écrite obligatoire (preuve à garder).', due: ['h2', 10]},
  {id: 'h5', ph: 'H', t: 'Corrections : série 1', d: 'Appliquer la première série de corrections et représenter la maquette.'},
  {id: 'h6', skip: ['h7'], ph: 'H', t: 'Corrections : série 2 (dernière incluse)', d: 'Deuxième série, à recevoir sous 10 jours. Au-delà, chaque modification fait l’objet d’un devis complémentaire (60 € par heure, minimum 30 minutes).', due: ['h5', 10]},
  {id: 'h7', ph: 'H', t: 'Validation écrite de la maquette (V3)', d: 'Accord écrit du client, ou validation réputée acquise 5 jours ouvrés après ta relance écrite. Le confirmer à Claude pour le suivi.', due: ['h4', 5, 'o']},
  {id: 'h8', ph: 'H', t: 'Facture intermédiaire de 40 %', w: o => o.montant === 'plus', d: 'Projet de 1 000 € ou plus : facture de 40 % à la validation de la maquette (CGV).', doc: 'Facture PDF, envoyée par e-mail.', rel: RELP, cat: 'Paiements'},
  {id: 'h9', ph: 'H', t: 'Relancer la facture intermédiaire si elle n’est pas payée', w: o => o.montant === 'plus', d: 'Relance amiable à l’échéance, puis mise en demeure si besoin.', rel: RELP, due: ['h8', 'delai'], cat: 'Paiements'},
  /* I. réalisation */
  {id: 'i1', ph: 'I', t: 'Réaliser le site', d: o => 'Avec Claude (Skill « creer-site »), d’après le cahier des charges et la maquette validés. Version mobile d’abord, contrôle à 375, 768 et 1280 px.' + (on(o, 'form') ? ' Le formulaire affiche un message de confirmation, puis invite à suivre le client sur ses réseaux.' : '')},
  {id: 'i2', ph: 'I', t: 'Pages légales du site', d: o => 'Mentions légales (identité, SIRET, responsable de la publication, hébergeur)' + (on(o, 'form') ? ', politique de confidentialité' : '') + (on(o, 'trac') ? ', bandeau et page de gestion des cookies (consentement avant tout traceur)' : '') + '. Ces textes doivent être relus par une personne compétente.', dem: 'Les informations légales manquantes.'},
  {id: 'i3', ph: 'I', t: 'Espace d’édition pour le client', w: o => on(o, 'edit'), d: 'Option non prévue au catalogue : fonctionnalité spécifique sur devis. Prévoir la formation du client et ce que tu ne garantis plus quand il modifie lui-même (clause proposée pour les contrats v0.8).', doc: 'Devis complémentaire, guide d’utilisation pour le client.'},
  {id: 'i4', ph: 'I', t: 'Relecture du site par toi (V4)', d: 'Parcourir chaque page et chaque parcours sur téléphone, tablette et ordinateur. Donner ton accord à Claude.'},
  {id: 'i5', ph: 'I', t: 'Référencement local (V5)', d: o => 'Avec Claude (Skill « seo-local ») : titres, descriptions, contenus locaux, données structurées.' + (on(o, 'google') ? ' Fiche d’établissement Google : le client la crée ou te donne un accès de gestionnaire (jamais son mot de passe).' : ''), dem: o => on(o, 'google') ? 'Accès gestionnaire à sa fiche Google, ou la créer avec ton aide.' : ''},
  {id: 'i6', ph: 'I', t: 'Audit avant livraison (V6)', d: 'Avec Claude (Skill « audit-site ») et le contrôleur indépendant. Aucun point bloquant ne doit rester ouvert, aucun [À COMPLÉTER] dans le site.', doc: 'Rapport d’audit daté dans le dossier.'},
  {id: 'i7', ph: 'I', t: 'Présenter le site terminé au client', d: 'Lien de la version privée (protégée par mot de passe). Recueillir les dernières remarques et les corriger si elles sont dans le périmètre.'},
  /* J. solde et mise en ligne */
  {id: 'j1', w: o => o.montant !== 'offert', ph: 'J', t: 'Émettre la facture de solde', d: o => `Facture de solde (${solde(o)}), liée au devis. La mise en ligne a lieu après son paiement (CGV).`, doc: 'Facture de solde PDF, envoyée par e-mail.', rel: RELP, cat: 'Paiements'},
  {id: 'j2', w: o => o.montant !== 'offert', skip: ['j3'], ph: 'J', t: 'Relancer le solde s’il n’est pas payé', d: 'Relance amiable à l’échéance. Le site n’est pas mis en ligne tant que le solde n’est pas payé.', rel: RELP, due: ['j1', 'delai'], cat: 'Paiements'},
  {id: 'j3o', w: o => o.montant === 'offert', ph: 'J', t: 'Feu vert pour livrer (V7)', d: 'Site offert : pas de solde à encaisser. Donner ton feu vert à Claude pour la livraison (validation V7).'},
  {id: 'j3', w: o => o.montant !== 'offert', ph: 'J', t: 'Solde encaissé : feu vert pour livrer (V7)', d: 'Noter l’encaissement. Donner ton feu vert à Claude pour la livraison (validation V7).'},
  {id: 'j4', ph: 'J', t: 'Mettre le site en ligne', d: o => 'Déposer les fichiers en SFTP, vérifier le certificat SSL, la version avec et sans www, le formulaire en réel' + (o.projet === 'refonte' ? ', les redirections des anciennes adresses' : '') + (o.dom && o.dom !== 'nouveau' ? ', le changement de DNS (fait par le client ou avec son mandat)' : '') + '.'},
  {id: 'j5', ph: 'J', t: 'Procès-verbal de réception signé', d: 'Faire signer le procès-verbal de réception (modèle dans les documents juridiques). La réception sans réserve rend le solde exigible. Le ranger dans Documents.', doc: 'Procès-verbal de réception signé.'},
  {id: 'j6', ph: 'J', t: 'Remettre le dossier de livraison au client', d: 'Accès utiles, guide simple, dates d’échéance du domaine et de l’hébergement, contacts. Identifiants transmis par un moyen sûr, jamais en clair par e-mail. Le code de transfert du domaine est disponible sur simple demande.', doc: 'Dossier de livraison préparé avec Claude (Skill « livraison-client »).'},
  {id: 'j7', ph: 'J', t: 'Contrôle une semaine après la mise en ligne', d: 'Formulaire, affichage, indexation (Search Console), e-mails du client.', due: ['j4', 7]},
  {id: 'j8', ph: 'J', t: 'Résiliation de l’ancien hébergement par le client', w: o => o.projet === 'refonte', d: 'Une fois tout vérifié (site, e-mails, redirections), le client peut résilier son ancien hébergement. C’est lui qui le fait.', dem: 'Résilier l’ancien hébergement après ton feu vert.', due: ['j4', 30]},
  /* K. après la livraison */
  {id: 'k1', ph: 'K', t: 'Démarrer l’abonnement de maintenance', w: o => on(o, 'maint'), d: 'Contrat d’hébergement et de maintenance signé. Créer les factures récurrentes et leurs échéances. Noter les demandes de modification et le temps passé (30 minutes par mois dans Business).', doc: 'Contrat signé, première facture d’abonnement.', cat: 'Paiements'},
  {id: 'k2', ph: 'K', t: 'Renouvellement du nom de domaine', w: o => !!o.dom, d: o => o.dom === 'client' ? 'Le domaine est chez le client : lui rappeler la date d’expiration 30 jours avant.' : 'Vérifier le renouvellement automatique et refacturer au client (prix coûtant + 10 € par an). Saisis la date d’échéance : l’alerte viendra 30 jours avant.', ech: 'Date à saisir (échéance du domaine).', due: 'manuel'},
  {id: 'k3', ph: 'K', t: 'Renouvellement de l’hébergement', w: o => o.heb === 'perlyx', d: 'Vérifier l’échéance de ton hébergement OVHcloud et celle du contrat du client. Saisis la date : l’alerte viendra 30 jours avant.', ech: 'Date à saisir.', due: 'manuel'},
  {id: 'k4', ph: 'K', t: 'Sauvegarder le site et le dossier du client', d: 'Une copie complète des fichiers livrés et du dossier, rangée chez toi.'},
  {id: 'k5', ph: 'K', t: 'Demander un avis et l’accord pour ton portfolio', d: o => 'Accord écrit avant de montrer son site dans ton portfolio ou sur Instagram. Un avis ne se publie qu’avec son accord et tel qu’il l’a écrit.' + (o.montant === 'offert' ? ' Site offert : ne lui demande pas d’avis Google, car Google interdit les avis obtenus contre un avantage. Tu peux montrer le site dans ton portfolio avec son accord, en précisant qu’il a été offert.' : ''), dem: 'Son accord écrit, et un avis s’il le souhaite.'},
  {id: 'k6', ph: 'K', t: 'Si le client part un jour', d: 'Lui remettre ses fichiers, ses données et le code de transfert du domaine ; supprimer toi-même ses fichiers et ses données dans les 30 jours. Attention : OVHcloud peut garder les données jusqu’à 45 jours après l’échéance. Coche seulement si c’est arrivé.', opt: 1}];

/* ---------- calculs ---------- */
const PQ = c => { const p = c.parcours || {}; return {o: p.o || {}, f: p.f || {}, e: p.e || {}}; };
function optsOf(c) {
  const q = PQ(c), o = {...q.o, x: {...(q.o.x || {})}};
  if (!o.montant) { const dv = G.docs().find(d => d.clientId === c.id && d.type === 'devis' && d.statut === 'Accepté'); if (dv) o.montant = G.total(dv) <= 0.005 ? 'offert' : G.total(dv) >= 1000 ? 'plus' : 'moins'; o.auto = !!dv; }
  return o;
}
const txt = (v, o) => typeof v === 'function' ? v(o) : v || '';
const ouvres = (d, n) => { const x = new Date(d); let k = 0; while (k < n) { x.setDate(x.getDate() + 1); if (x.getDay() % 6) k++; } return x; };
const devisEmis = c => G.docs().some(d => d.clientId === c.id && d.type === 'devis' && d.statut === 'Émis');
function steps(c) {
  const o = optsOf(c), q = PQ(c);
  return STEPS.filter(s => !s.w || s.w(o)).map(s => {
    let due = q.e[s.id] || '', auto = false;
    if (!due && Array.isArray(s.due) && q.f[s.due[0]]) {
      const b = pd(q.f[s.due[0]]), n = s.due[1] === 'delai' ? DL() : s.due[1];
      due = iso(s.due[2] === 'o' ? ouvres(b, n) : add(b, n)); auto = true;
    }
    const so = !q.f[s.id] && s.skip && s.skip.map(k => q.f[k]).find(Boolean);
    return {...s, o, fait: q.f[s.id] || so || '', so: !!so, due, auto};
  });
}
const tj = () => iso(today());
const next = l => l.find(s => !s.fait && !s.opt);

/* ---------- affichage ---------- */
P.pqOpen = P.pqOpen || {}; P.pqDet = P.pqDet || {}; P.pqHide = P.pqHide ?? false;
const badge = s => {
  if (s.so) return '<span class="st">Sans objet : l’étape suivante est faite</span>';
  if (s.fait) return `<span class="st ok">Fait le ${esc(ds(s.fait))}</span>`;
  if (!s.due) return '';
  const late = s.due < tj(), soon = !late && s.due <= iso(add(today(), 7));
  return `<span class="st ${late ? 'bad' : soon ? 'wait' : ''}">${late ? 'En retard · ' : ''}${s.due === tj() ? 'aujourd’hui' : 'pour le ' + esc(ds(s.due))}${s.auto ? '' : ' (date saisie)'}</span>`;
};
const blocs = s => [['Quoi faire', txt(s.d, s.o)], ['À demander au client', txt(s.dem, s.o)], ['Documents', txt(s.doc, s.o)], ['Relances', txt(s.rel, s.o)], ['Échéance', txt(s.ech, s.o)], ['Point bloquant', txt(s.blq, s.o)]].filter(x => x[1]);
function stepLi(c, s) {
  const k = c.id + '|' + s.id, open = !!P.pqDet[k];
  return `<li class="pqs${s.fait ? ' done' : ''}${s.blq && !s.fait ? ' blq' : ''}">
    <label class="pqchk"><input type="checkbox" data-pq="fait" data-pc="${esc(c.id)}" data-ps="${esc(s.id)}" ${s.fait ? 'checked' : ''}><span><b>${esc(s.t)}</b>${s.opt ? ' <span class="small mute">(si besoin)</span>' : ''}</span></label>
    <div class="pqmeta">${badge(s)}<button type="button" class="lnk" data-pq="det" data-pc="${esc(c.id)}" data-ps="${esc(s.id)}" aria-expanded="${open}">${open ? 'Masquer le détail' : 'Voir le détail'}</button></div>
    ${open ? `<div class="pqdet"><dl>${blocs(s).map(([l, v]) => `<dt>${esc(l)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      <label class="pqdate">Échéance ${s.auto ? '(calculée, tu peux la remplacer)' : ''}<input type="date" value="${esc(PQ(c).e[s.id] || (s.auto ? s.due : ''))}" data-pq="ech" data-pc="${esc(c.id)}" data-ps="${esc(s.id)}"></label>
      ${s.fait && !s.so ? `<label class="pqdate">Fait le<input type="date" value="${esc(s.fait)}" data-pq="faitle" data-pc="${esc(c.id)}" data-ps="${esc(s.id)}"></label>` : ''}</div>` : ''}
  </li>`;
}
function optsHtml(c) {
  const o = optsOf(c), q = PQ(c).o;
  return OPTS.map(g => `<fieldset class="pqopt"><legend>${esc(g.t)}${g.k === 'montant' && !q.montant && o.auto ? ' <span class="small mute">(déduit du devis accepté)</span>' : ''}</legend><div class="pqchips">${
    g.r ? g.r.map(([v, l]) => `<label class="chip pqchip"><input type="radio" name="pq-${esc(c.id)}-${g.k}" data-pq="opt" data-pc="${esc(c.id)}" data-pk="${g.k}" value="${v}" ${o[g.k] === v ? 'checked' : ''}> ${esc(l)}</label>`).join('')
      : g.c.map(([v, l]) => `<label class="chip pqchip"><input type="checkbox" data-pq="optx" data-pc="${esc(c.id)}" data-pk="${v}" ${on(o, v) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div></fieldset>`).join('');
}
function parcoursCard(c) {
  const l = steps(c), faits = l.filter(s => s.fait && !s.opt).length, tot = l.filter(s => !s.opt).length, nx = next(l);
  const late = l.filter(s => !s.fait && s.due && s.due < tj()).length, o = optsOf(c);
  const manque = [!o.projet && 'le type de projet', !o.montant && 'le montant', !o.dom && 'le nom de domaine', !o.heb && 'l’hébergement'].filter(Boolean);
  const phs = PH.map(([p, t]) => { const ls = l.filter(s => s.ph === p); if (!ls.length) return ''; const d = ls.filter(s => s.fait).length, k = c.id + '|' + p;
    const shown = P.pqHide ? ls.filter(s => !s.fait) : ls; const op = P.pqOpen[k] ?? (d < ls.length && ls.some(s => s === nx || (!s.fait && s.due && s.due <= iso(add(today(), 7)))));
    return `<details class="pqph" data-pqph="${esc(k)}" ${op ? 'open' : ''}><summary><b>${esc(t)}</b> <span class="small mute">${d} / ${ls.length}</span>${ls.some(s => !s.fait && s.due && s.due < tj()) ? ' <span class="st bad">Retard</span>' : ''}</summary>${shown.length ? `<ul class="pql">${shown.map(s => stepLi(c, s)).join('')}</ul>` : '<p class="small mute">Tout est fait dans cette partie.</p>'}</details>`; }).join('');
  return `<section class="card pqcard" id="parcours" style="margin-top:16px">
    <div class="row" style="justify-content:space-between;align-items:flex-start"><div><h2>Parcours client</h2><p class="small mute">Coche ce qui concerne ce client : les étapes à suivre s’ajustent. Coche chaque étape quand elle est faite ; les échéances se calculent seules et vont dans tes alertes et ton agenda pro.</p></div>
    <label class="chip pqchip"><input type="checkbox" data-pq="hide" ${P.pqHide ? 'checked' : ''}> Masquer les étapes faites</label></div>
    <div class="pqbar" role="progressbar" aria-label="Avancement du parcours" aria-valuemin="0" aria-valuemax="${tot}" aria-valuenow="${faits}"><span style="width:${tot ? Math.round(faits / tot * 100) : 0}%"></span></div>
    <p class="small"><b>${faits} étape${faits > 1 ? 's' : ''} faite${faits > 1 ? 's' : ''} sur ${tot}</b>${late ? ` · <span class="neg">${late} en retard</span>` : ''}${nx ? ` · Prochaine étape : <b>${esc(nx.t)}</b>${nx.due ? ' (pour le ' + esc(ds(nx.due)) + ')' : ''}` : ' · Parcours terminé'}</p>
    <details class="pqsetup" ${manque.length ? 'open' : ''}><summary><b>Ce qui concerne ce client</b>${manque.length ? ` <span class="st wait">À choisir : ${esc(manque.join(', '))}</span>` : ''}</summary>${optsHtml(c)}</details>
    ${phs}
    <p class="small mute">Délais repris de tes CGV v0.7 (modèle non validé) et de ta procédure commerciale. Ce parcours aide à ne rien oublier ; il ne remplace ni tes contrats, ni l’avis d’une personne compétente.</p>
  </section>`;
}

/* dans la fiche client */
const prevFiche = HOOK.fiche;
HOOK.fiche = c => (prevFiche ? prevFiche(c) : '') + parcoursCard(c);

/* page d'ensemble */
V['pilotage-parcours'] = () => {
  const l = live('p_clients').filter(c => !c.demo && (c.etape === 'Client gagné' || c.parcours)).map(c => { const st = steps(c), nx = next(st);
    return {c, st, nx, faits: st.filter(s => s.fait && !s.opt).length, tot: st.filter(s => !s.opt).length, late: st.filter(s => !s.fait && s.due && s.due < tj()).length,
      prochaine: st.filter(s => !s.fait && s.due).sort((a, b) => a.due.localeCompare(b.due))[0]}; })
    .sort((a, b) => b.late - a.late || String(a.prochaine?.due || '9').localeCompare(String(b.prochaine?.due || '9')));
  return hd('Parcours clients', 'Où en est chaque client, sa prochaine étape et ses échéances. Ouvre un client pour cocher ses étapes.')
    + (l.length ? `<div class="card flat"><table class="pxtab stack"><thead><tr><th>Client</th><th>Avancement</th><th>Prochaine étape</th><th>Prochaine échéance</th><th>Retards</th></tr></thead><tbody>${l.map(x => `<tr><td><a href="#pilotage-client-${esc(x.c.id)}"><b>${esc(x.c.nom)}</b></a><div class="small mute">${esc(x.c.etape || '')}</div></td><td><div class="pqbar sm"><span style="width:${x.tot ? Math.round(x.faits / x.tot * 100) : 0}%"></span></div><span class="small">${x.faits} / ${x.tot}</span></td><td>${esc(x.nx ? x.nx.t : 'Terminé')}</td><td>${x.prochaine ? esc(x.prochaine.t) + '<div class="small ' + (x.prochaine.due < tj() ? 'neg' : 'mute') + '">' + esc(ds(x.prochaine.due)) + '</div>' : '<span class="mute">–</span>'}</td><td>${x.late ? `<span class="st bad">${x.late}</span>` : '<span class="mute">0</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : `<div class="card"><h2>Aucun parcours pour l’instant</h2><p>Ouvre la fiche d’un client (Clients et pipeline) : la partie « Parcours client » est en bas de sa fiche. Les clients gagnés apparaissent ici automatiquement.</p><p><a class="btn main" href="#pilotage-clients">Aller aux clients</a></p></div>`);
};

/* ---------- alertes et agenda ---------- */
const echeances = () => live('p_clients').filter(c => !c.demo && c.parcours).flatMap(c => steps(c).filter(s => !s.fait && s.due && !(s.devis && devisEmis(c))).map(s => ({c, s})));
(HOOK.alertes = HOOK.alertes || []).push(({add_, c: cfg, t}) => {
  const lim = iso(add(t, cfg.jProj)), lim30 = iso(add(t, 30)), now = iso(t);
  echeances().forEach(({c, s}) => {
    const avance = s.id === 'k2' || s.id === 'k3' ? lim30 : lim;
    if (s.due > avance) return;
    add_({id: 'pq-' + c.id + '-' + s.id, sig: 'pq-' + c.id + '-' + s.id + '|' + s.due, niv: s.due < now ? 'urgent' : 'attention', cat: s.cat || 'Projets', date: s.due,
      t: (s.due < now ? 'En retard : ' : '') + s.t, d: (c.nom || 'Client') + ' · parcours client', act: `href="#pilotage-client-${esc(c.id)}"`});
  });
});
(HOOK.agendaPlus = HOOK.agendaPlus || []).push(L => echeances().forEach(({c, s}) => L.push(['pq-' + c.id + '-' + s.id, s.t + ' · ' + (c.nom || ''), s.due, 'Parcours client de ' + (c.nom || '') + '. ' + txt(s.d, s.o).slice(0, 300)])));

/* ---------- enregistrement ---------- */
async function save(id, fn, msg) {
  const c = cli(id); if (!c) return;
  const q = PQ(c), p = {o: {...q.o, x: {...(q.o.x || {})}}, f: {...q.f}, e: {...q.e}};
  fn(p);
  const r = await put('p_clients', {...c, parcours: p}, 'Parcours', true);
  if (r && msg) toast(msg);
  A.render();
}
document.addEventListener('change', e => {
  const el = e.target.closest?.('[data-pq]'); if (!el) return;
  const a = el.dataset.pq, id = el.dataset.pc, s = el.dataset.ps, k = el.dataset.pk;
  if (a === 'hide') { P.pqHide = el.checked; return A.render(); }
  if (a === 'fait') return save(id, p => { if (el.checked) p.f[s] = tj(); else delete p.f[s]; }, el.checked ? 'Étape cochée.' : 'Étape décochée.');
  if (a === 'faitle' && el.value) return save(id, p => { p.f[s] = el.value; });
  if (a === 'ech') return save(id, p => { if (el.value) p.e[s] = el.value; else delete p.e[s]; }, el.value ? 'Échéance enregistrée.' : 'Échéance retirée.');
  if (a === 'opt') return save(id, p => { p.o[k] = el.value; }, 'Parcours mis à jour.');
  if (a === 'optx') return save(id, p => { p.o.x[k] = el.checked; }, 'Parcours mis à jour.');
});
document.addEventListener('click', e => {
  const b = e.target.closest?.('button[data-pq="det"]'); if (!b) return;
  const k = b.dataset.pc + '|' + b.dataset.ps; P.pqDet[k] = !P.pqDet[k]; A.render();
});
document.addEventListener('toggle', e => { const d = e.target; if (d.matches?.('[data-pqph]')) P.pqOpen[d.dataset.pqph] = d.open; }, true);
});
