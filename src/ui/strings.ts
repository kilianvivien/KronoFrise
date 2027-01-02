// SPEC? Shared pure data keeps core/layout independent of ui; see docs/spec-gaps.md §1.
import { keys } from './keys';
import { DATES, NEW_ITEM_LABELS } from "../shared/strings";
export * from "../shared/strings";

export const EDITOR = {
  open: 'Ouvrir…', save: 'Enregistrer', saveAs: 'Enregistrer sous…', fileType: 'Frise KronoFrise',
  savedTo: (name: string): string => `Enregistré dans « ${name} »`,
  importTypes: 'Frise, export MiCetF ou tableau',
  imported: (count: number, skipped: number): string =>
    skipped === 0
      ? `${count} élément${count > 1 ? 's' : ''} importé${count > 1 ? 's' : ''}.`
      : `${count} élément${count > 1 ? 's' : ''} importé${count > 1 ? 's' : ''}, ${skipped} ligne${skipped > 1 ? 's' : ''} ignorée${skipped > 1 ? 's' : ''}.`,
  pasted: (count: number, skipped: number): string =>
    skipped === 0
      ? `${count} élément${count > 1 ? 's' : ''} collé${count > 1 ? 's' : ''} dans la frise.`
      : `${count} élément${count > 1 ? 's' : ''} collé${count > 1 ? 's' : ''}, ${skipped} ligne${skipped > 1 ? 's' : ''} ignorée${skipped > 1 ? 's' : ''}.`, defaultFilename: 'frise',
  title: 'Titre de la frise', renameTitle: 'Renommer la frise', label: 'Libellé', event: NEW_ITEM_LABELS.event, period: NEW_ITEM_LABELS.period,
  canvas: 'Frise chronologique', sidebar: 'Structure', inspector: 'Inspecteur',
  sidebarHint: 'Les bandes et le plan de la frise seront disponibles ici.',
  inspectorHint: 'Double-cliquez sur un élément pour modifier son libellé. Faites glisser ses bords pour ajuster une période.',
  sidebarToggle: 'Afficher ou masquer la structure', inspectorToggle: 'Afficher ou masquer l’inspecteur',
  duplicate: 'Dupliquer', selectAll: 'Tout sélectionner',
  hint: keys('Glisser : naviguer · E : événement · P : période · ← → : décaler · Maj + glisser : sélectionner · ⌥ : sans aimantation'),
  touchHint: 'Glisser le fond : naviguer · Pincer : zoomer · Touchez un élément pour le sélectionner · Pencil : créer et déplacer',
  toolbarOverflow: 'Autres commandes',
  saved: 'Enregistré sur cet appareil', saving: 'Enregistrement…', loading: 'Ouverture de la frise…',
  fileSaved: 'Fichier .krono enregistré',
  storageError: 'L’enregistrement local a échoué. Enregistrez un fichier .krono pour conserver votre travail.',
  restoreError: 'La sauvegarde locale est illisible. Ouvrez votre fichier .krono pour récupérer votre frise.',
  fileTooLarge: 'Ce fichier dépasse 20 Mo. Réduisez les images avant de l’ouvrir ou de l’enregistrer.',
  fileError: 'Le fichier n’a pas pu être ouvert ou enregistré. Vérifiez les autorisations puis réessayez.',
  close: 'Fermer', examples: 'Ouvrir un exemple', chooseExample: 'Exemples…',
  selected: (count: number): string => `${count} élément${count > 1 ? 's' : ''} sélectionné${count > 1 ? 's' : ''}`,
  eventAccessible: (label: string, date: string): string => `Événement : ${label}, ${date}`,
  periodAccessible: (label: string, date: string): string => `Période : ${label}, ${date}`,
  axisStart: 'Modifier le début de la frise', axisEnd: 'Modifier la fin de la frise',
  invalidDate: 'Date incomprise. Essayez « 1515 », « -52 » ou « 14/07/1789 ».',
  resizeStart: 'Déplacer le début', resizeEnd: 'Déplacer la fin',
  zoomPercent: (zoom: number): string => `${Math.round(zoom * 100)} %`,
  range: (start: string, end: string): string => `${start} – ${end}`,
} as const;

/** Le titre de la fenêtre (l'onglet, sur le web). */
export const WINDOW = {
  title: (title: string, edited: boolean): string => `${edited ? '• ' : ''}${title} — KronoFrise`,
  saveTitle: (name: string): string => `Enregistrer les modifications apportées à « ${name} » ?`,
  saveText: 'Sans enregistrement, le fichier garde sa version précédente. La frise, elle, reste dans votre bibliothèque.',
  dontSave: 'Ne pas enregistrer',
  conflictTitle: (name: string): string => `« ${name} » a été modifié ailleurs`,
  conflictText: 'Un autre programme a changé ce fichier depuis que vous l’avez ouvert. Le remplacer effacera ces changements.',
  replace: 'Remplacer', saveElsewhere: 'Enregistrer sous…', cancel: 'Annuler',
  reveal: 'Afficher le fichier',
} as const;

/** Barre de menus de l'application de bureau ; les commandes y viennent du registre. */
export const MENU = {
  file: 'Fichier', edit: 'Édition', insert: 'Insertion', view: 'Affichage', window: 'Fenêtre', help: 'Aide',
  about: 'À propos de KronoFrise', services: 'Services', hide: 'Masquer KronoFrise', hideOthers: 'Masquer les autres',
  showAll: 'Tout afficher', quit: 'Quitter KronoFrise',
  recent: 'Ouvrir un élément récent', noRecent: 'Aucun élément récent', clearRecent: 'Effacer le menu',
  cut: 'Couper', copy: 'Copier', paste: 'Coller',
  closeWindow: 'Fermer la fenêtre', minimize: 'Placer dans le Dock', zoom: 'Réduire/agrandir', fullscreen: 'Plein écran',
} as const;

/** Commandes sans bouton dans la barre d'outils, nommées pour les menus à venir. */
export const COMMAND_LABELS = {
  deselect: 'Tout désélectionner',
  earlier: 'Décaler d’une graduation vers le passé',
  later: 'Décaler d’une graduation vers le futur',
  earlierFar: 'Décaler de dix graduations vers le passé',
  laterFar: 'Décaler de dix graduations vers le futur',
  laneUp: 'Passer dans la bande du dessus',
  laneDown: 'Passer dans la bande du dessous',
  palette: 'Palette de commandes', find: 'Rechercher un élément…',
  newDocument: 'Nouvelle frise', share: 'Partager par un lien…',
  wikidata: 'Insérer depuis Wikidata…', quiz: 'Quiz',
  review: 'Relire la frise', merge: 'Réunir des frises…', print: 'Imprimer…',
  updates: 'Rechercher les mises à jour…',
} as const;

/** Relecture — PLAN-v2.md §5.12. */
const points = (count: number): string => `${count} point${count > 1 ? 's' : ''} à vérifier`;
export const REVIEW = {
  title: 'Relecture', back: 'Structure',
  count: (findings: readonly { items: readonly unknown[] }[]): string =>
    points(findings.reduce((sum, { items }) => sum + Math.max(1, items.length), 0)),
  before: (count: number): string => `${points(count)} avant d’imprimer`, show: 'Relire',
  nothing: 'Rien à signaler',
  noLabel: 'Sans libellé', rename: 'Donner un titre', extend: 'Étendre l’axe pour les inclure',
  limits: 'La relecture contrôle la mise en forme : éléments hors cadre, oubliés ou répétés. Elle ne vérifie pas l’exactitude des dates.',
  kinds: {
    untitled: { title: 'Frise sans titre', help: 'Le titre par défaut sera aussi celui des fichiers exportés.' },
    outside: { title: 'Hors de l’axe', help: 'Au-delà des bornes de la frise : ils débordent ou disparaissent à l’impression.' },
    collapsed: { title: 'Dans une bande repliée', help: 'Absents de l’impression tant que la bande est repliée.' },
    unnamed: { title: 'Sans libellé propre', help: 'Le libellé est vide, ou celui donné à la création.' },
    duplicate: { title: 'En double', help: 'Même libellé et mêmes dates.' },
    conflict: { title: 'Même libellé, autres dates', help: 'Normal si le fait s’est répété ; sinon, une des dates est à corriger.' },
  },
} as const;

/** Frise collective — PLAN-v2.md §5.13. */
export const MERGE = {
  title: 'Réunir des frises',
  intro: 'Chaque frise devient une bande de la frise ouverte, sur un axe commun. Un nom par groupe suffit ; tout s’annule en une fois.',
  choose: 'Choisir des fichiers…', drop: 'ou déposez-les ici',
  links: 'Coller un ou plusieurs liens de partage', addLinks: 'Ajouter',
  noLink: 'Ce texte ne contient aucun lien de partage KronoFrise.',
  link: (index: number): string => `Lien ${index}`,
  groups: 'Frises à réunir',
  group: (index: number): string => `Groupe ${index}`,
  groupName: (index: number): string => `Nom du groupe ${index}`,
  items: (count: number): string => `${count} élément${count > 1 ? 's' : ''}`,
  remove: (name: string): string => `Retirer « ${name} »`,
  colors: 'Une couleur par groupe',
  failed: (name: string, reason: string): string => `${name} : ${reason}`,
  cancel: 'Annuler',
  action: (count: number): string => count < 2 ? 'Réunir' : `Réunir ${count} frises`,
  done: (groups: number, items: number): string => `${groups} frise${groups > 1 ? 's' : ''} réunie${groups > 1 ? 's' : ''}, ${items} élément${items > 1 ? 's' : ''}.`,
} as const;

/** Palette de commandes et recherche — PLAN-v2.md §5.8. */
export const PALETTE_UI = {
  label: 'Commandes et éléments de la frise',
  placeholder: 'Une commande, un élément, une date…',
  findPlaceholder: 'Un libellé, une date, une description…',
  actions: 'Commandes', items: 'Éléments de la frise',
  empty: 'Rien ne correspond à cette recherche.',
  emptyDocument: 'Cette frise ne contient encore aucun élément.',
} as const;

/** Lien de partage sans serveur — PLAN-v2.md §5.5. */
export const SHARE = {
  title: 'Partager par un lien',
  intro: 'Votre frise est contenue dans le lien lui-même, comme une copie glissée dans une enveloppe. Ceux qui l’ouvrent ne peuvent pas modifier la vôtre.',
  what: 'Partager', kindFrise: 'La frise', kindWorksheet: 'La fiche élève', kindQuiz: 'Le quiz',
  worksheetMasked: (count: number): string => count === 1
    ? 'Le libellé masqué est retiré du lien : personne ne peut l’y retrouver.'
    : `Les ${count} libellés masqués sont retirés du lien : personne ne peut les y retrouver.`,
  worksheetAll: 'Aucun masque n’est posé : tous les libellés sont retirés du lien. Pour choisir lesquels, passez en mode Fiche élève.',
  worksheetDates: 'Les dates masquées restent dans le lien, car elles placent les éléments. Un élève débrouillard pourrait les retrouver.',
  quizAnswers: 'Les réponses sont dans le lien, car le quiz en a besoin. Un élève débrouillard pourrait les retrouver : préférez la fiche élève pour une évaluation.',
  descriptions: (count: number): string => `Joindre les descriptions (${count})`,
  author: (name: string): string => `Joindre le nom de l’auteur (${name})`,
  reveal: 'Laisser voir aussi la frise complète', allowCopy: 'Proposer une copie modifiable',
  collapsed: 'Les bandes repliées sont aussi dans le lien, avec leur contenu.',
  before: 'Avant d’envoyer',
  privateTitle: 'KronoFrise ne garde rien.', private: 'Votre frise n’est pas mise en ligne. Elle ne voyage qu’avec le lien, par le moyen que vous choisissez : message, ENT, code projeté.',
  readersTitle: 'Qui a le lien peut lire la frise.', readers: 'Il peut aussi le transmettre, et photographier le code suffit. N’y mettez pas de noms d’élèves ni d’informations personnelles.',
  foreverTitle: 'Un lien envoyé ne se reprend pas.', forever: 'Vous ne pourrez ni le désactiver, ni le corriger. Si vous modifiez la frise, envoyez un nouveau lien : l’ancien montrera toujours l’ancienne version.',
  link: 'Lien de partage', copy: 'Copier le lien', copied: 'Lien copié',
  copyFailed: 'Le lien n’a pas pu être copié. Sélectionnez-le puis copiez-le.',
  working: 'Préparation du lien…',
  images: (count: number): string => count === 1
    ? 'L’image n’entre pas dans un lien : elle sera absente. Pour la garder, exportez une page web.'
    : `Les ${count} images n’entrent pas dans un lien : elles seront absentes. Pour les garder, exportez une page web.`,
  long: 'Ce lien est long : certaines messageries le couperont. Vérifiez qu’il s’ouvre avant de l’envoyer.',
  tooLong: 'Cette frise est trop grande pour un lien. Exportez une page web ou envoyez le fichier .krono.',
  qr: 'Code QR du lien', qrHint: 'Projetez ce code : les élèves ouvrent le lien sur leur tablette.',
  qrTooLong: 'Cette frise est trop grande pour un code QR lisible en classe. Utilisez le lien.',
  readOnly: 'Lecture seule', present: 'Présenter', quiz: 'Quiz', edit: 'Modifier une copie',
  worksheet: 'Fiche élève', fill: 'Compléter une copie',
  cardClose: 'Fermer la fiche',
  hint: keys('Glisser : naviguer · ⌘ + molette : zoomer · Cliquez sur un élément pour lire sa fiche'),
  touchHint: 'Glisser : naviguer · Pincer : zoomer · Touchez un élément pour lire sa fiche',
  broken: 'Ce lien est incomplet ou abîmé. Demandez à la personne qui l’a envoyé de vous le redonner.',
  tooRecent: 'Ce lien vient d’une version plus récente de KronoFrise. Rechargez la page pour mettre l’application à jour.',
  brokenTitle: 'Cette frise ne peut pas être ouverte',
  openApp: 'Ouvrir KronoFrise', loading: 'Ouverture de la frise partagée…',
} as const;

/** Mode quiz — PLAN-v2.md §5.4. */
export const QUIZ = {
  title: 'Quiz : replacez les étiquettes',
  controls: 'Commandes du quiz',
  tray: 'Étiquettes à replacer',
  hint: 'Faites glisser une étiquette sur la frise, ou touchez-la puis touchez son emplacement.',
  armed: (label: string): string => `« ${label} » : choisissez son emplacement sur la frise.`,
  correct: (label: string): string => `« ${label} » est à sa place.`,
  wrong: (label: string): string => `« ${label} » n’est pas à cet emplacement.`,
  revealed: (label: string): string => `« ${label} » : voici son emplacement.`,
  progress: (placed: number, total: number): string => `${placed} / ${total}`,
  score: (first: number, total: number): string => `Frise complète : ${first} sur ${total} du premier coup.`,
  dates: 'Montrer les dates', answer: 'Donner la réponse', restart: 'Recommencer',
  empty: 'Cette frise ne contient aucun libellé à replacer.',
} as const;

/** Insertion depuis Wikidata — PLAN-v2.md §5.1. */
export const WIKIDATA = {
  title: 'Insérer depuis Wikidata',
  search: 'Rechercher un personnage, un événement, un État…',
  privacy: 'Votre recherche est envoyée à Wikidata et à Wikimedia Commons. Rien d’autre ne quitte cet appareil.',
  results: 'Résultats', searching: 'Recherche…', reading: 'Lecture de la fiche…',
  none: 'Aucun résultat. Essayez un nom plus complet.',
  back: 'Revenir aux résultats',
  noDates: 'Wikidata ne donne aucune date pour cette fiche.',
  insert: 'Insérer', inserted: (label: string): string => `« ${label} » ajouté à la frise.`,
  portrait: 'Joindre l’image',
  portraitMissing: 'L’image n’a pas pu être téléchargée : l’élément a été ajouté sans elle.',
  verify: 'Vérifiez les dates avant le cours : Wikidata est modifiable par tous.',
  life: 'Vie', birth: 'Naissance', death: 'Mort', dates: 'Dates', existence: 'Existence', position: 'Fonction',
  unknownAuthor: 'auteur inconnu', unknownLicence: 'licence à vérifier',
  credit: (author: string, licence: string): string => `Image : ${author}, ${licence}, via Wikimedia Commons.`,
  source: (id: string): string => `Source : Wikidata (${id}).`,
  offline: 'Wikidata est injoignable. Vérifiez la connexion, puis relancez la recherche.',
  unavailable: 'Wikidata ne répond pas correctement. Réessayez dans quelques instants.',
} as const;

/** Représentations — DESIGN.md §22. */
export const FIGURES = {
  title: 'Représentation',
  gestures: 'Glisser : naviguer · E : événement · P : période · ← → : décaler · Double-clic : renommer',
  names: { bands: 'Frise à bandes', median: 'Axe central', column: 'Colonne', serpentine: 'Serpentin', dial: 'Cadran', spiral: 'Spirale', cards: 'Vignettes', river: 'Fleuve', table: 'Tableau' },
  hints: {
    bands: 'La frise classique : des bandes superposées au-dessus de l’axe. La plus précise à l’édition.',
    median: 'Les événements alternent au-dessus et au-dessous de l’axe. Claire quand les dates se serrent.',
    column: 'Le temps descend, avec les descriptions de part et d’autre. Pour une affiche ou une page en portrait.',
    serpentine: 'Un long axe replié en rangées. Pour une longue durée ou beaucoup d’événements.',
    dial: 'Le temps fait un tour. Pour une année, un cycle, un règne.',
    spiral: 'Du plus ancien, au cœur, au plus récent. Les numéros renvoient à la légende.',
    cards: 'Une carte par élément, avec image et description. L’échelle n’est pas respectée : un petit axe situe chaque carte.',
    river: 'Le temps coule d’une rive à l’autre de la feuille. Les périodes sont ses courants, les événements bordent ses rives.',
    table: 'Une ligne par bande, une colonne par tranche de temps. Pour comparer ce qui arrive au même moment.',
  },
} as const;

export const STYLE = {
  looks: 'Styles prêts à l’emploi', looksHint: 'Un clic change tout : papier, couleurs, lettres et formes. Chaque réglage reste modifiable ensuite.',
  allLooks: (count: number): string => `Voir les ${count} styles`, fewerLooks: 'Réduire',
  surprise: 'Surprends-moi', customize: 'Personnaliser', reset: 'Revenir au thème',
  themeHint: 'Choisir un thème repart de ses propres réglages.',
  colors: 'Couleurs', paper: 'Papier', ink: 'Encre', accent: 'Motif',
  palette: 'Nuancier', intensity: 'Remplissage', pattern: 'Fond', strongPattern: 'Motif appuyé',
  type: 'Lettres', face: 'Police', titleFace: 'Police du titre', titleSize: 'Taille du titre', titleOff: 'Le bloc de titre est masqué : affichez-le pour voir ces réglages.',
  shapes: 'Formes', corners: 'Angles', stroke: 'Traits', shadow: 'Ombre franche', marker: 'Repère des événements', largeMarker: 'Grands repères',
  lowContrast: 'Cette encre se lit mal sur ce papier.', autoInk: 'Choisir une encre lisible',
  monochrome: 'Le thème Journal n’emploie pas de couleurs : le nuancier et le remplissage n’y changent rien.',
  asTheme: 'Comme le thème', asFrise: 'Comme la frise',
  otherColor: 'Autre couleur', ownColor: (color: string): string => `Couleur ${color}`, hex: (label: string): string => `${label}, code hexadécimal`, clear: (label: string): string => `${label} : revenir au thème`,
  mine: 'Mes styles', mineHint: 'Gardez les réglages de cette frise pour les reprendre sur une autre.', name: 'Nom du style', save: 'Garder ce style', remove: (name: string): string => `Supprimer le style « ${name} »`,
  colorways: { vivid: 'Vif', pastel: 'Pastel', muted: 'Éteint', gray: 'Gris', pop: 'Pop', neon: 'Néon', retro: 'Rétro', candy: 'Bonbon', ocean: 'Océan', sunset: 'Couchant', jewel: 'Joyaux', press: 'Presse', duo: 'Deux encres' },
  intensities: { light: 'Teinte légère', medium: 'Teinte soutenue', full: 'Pleine couleur' },
  backdrops: { none: 'Uni', seyes: 'Cahier', stars: 'Étoiles', meander: 'Frise grecque', fibres: 'Fibres', blocks: 'Affiche', graticule: 'Carte', grid: 'Quadrillage', dots: 'Trame', waves: 'Vagues', rays: 'Rayons', confetti: 'Confettis', checker: 'Damier', dusk: 'Dégradé', stripes: 'Bandes', scales: 'Écailles', bricks: 'Briques', terrazzo: 'Terrazzo', contours: 'Relief', mosaic: 'Faïence' },
  faces: { ui: 'Sobre', garamond: 'Classique', craie: 'Manuscrite', affiche: 'Affiche', ronde: 'Ronde', machine: 'Machine', gothique: 'Gothique' },
  titleSizes: { large: 'Grand', poster: 'Géant', normal: 'Normal' },
  cornerNames: { square: 'Droits', soft: 'Adoucis', round: 'Ronds', pill: 'Pilule' },
  strokes: { none: 'Sans trait', fine: 'Fins', regular: 'Moyens', bold: 'Épais', heavy: 'Massifs' },
  markers: { dot: 'Pastille', ring: 'Anneau', diamond: 'Losange', square: 'Carré', triangle: 'Triangle', star: 'Étoile', cross: 'Croix', drop: 'Épingle' },
} as const;

export const IMAGES = {
  size: 'Taille', small: 'Petite', medium: 'Moyenne', large: 'Grande', position: 'Place', side: 'À côté', top: 'Au-dessus',
  shape: 'Forme', rounded: 'Arrondie', square: 'Carrée', circle: 'Ronde', fit: 'Cadrage', cover: 'Remplir', contain: 'Entière',
  focus: 'Garder', centre: 'Le centre', up: 'Le haut', down: 'Le bas', left: 'La gauche', right: 'La droite',
  arch: 'Arche', hexagon: 'Hexagone', stamp: 'Timbre',
  frame: 'Cadre', noFrame: 'Sans', line: 'Filet', photo: 'Tirage photo', tint: 'Teinte', original: 'D’origine', gray: 'Noir et blanc', sepia: 'Sépia', duo: 'Deux encres', credit: 'Crédit', creditHint: 'Auteur ou source. Écrit en vignettes et en présentation.',
  applyAll: 'Même présentation pour toutes', bracket: 'Une accolade n’affiche pas d’image dans les bandes ; une barre ou une flèche, oui.',
  period: 'L’image se place au début de la barre, si la période est assez longue.',
  background: 'Image de fond', backgroundHint: 'Une photo, une carte ou un tableau derrière toute la frise, pâli pour que le texte reste lisible.',
  strength: 'Présence', soft: 'Légère', strong: 'Forte',
} as const;

export const M2 = {
  navigate: 'Naviguer et sélectionner', navigation: 'Naviguer',
  document: 'Document', item: 'Élément', event: 'Événement', period: 'Période',
  appearance: 'Apparence', details: 'Détails', title: 'Titre', author: 'Auteur',
  label: 'Libellé', description: 'Description', date: 'Date', start: 'Début', end: 'Fin',
  circa: 'Approximative', fuzzyStart: 'Début flou', fuzzyEnd: 'Fin floue',
  shape: 'Forme', bar: 'Barre', bracket: 'Accolade', arrow: 'Flèche',
  lane: 'Bande', lanes: 'Bandes', addLane: 'Ajouter une bande', laneName: 'Nom de la bande',
  unnamedLane: 'Bande sans nom', newLane: 'Nouvelle bande', deleteLane: 'Supprimer la bande',
  collapse: 'Replier la bande', expand: 'Déplier la bande', moveUp: 'Monter la bande', moveDown: 'Descendre la bande',
  laneColor: 'Couleur de la bande', color: 'Couleur', defaultColor: 'Couleur par défaut',
  search: 'Rechercher dans la frise', noResults: 'Aucun élément trouvé.',
  emptyOutline: 'Les événements et périodes que vous créez apparaîtront ici.',
  theme: 'Thème', manuel: 'Manuel scolaire', craie: 'Craie', parchemin: 'Parchemin', journal: 'Journal',
  axis: 'Axe du temps', split: 'Scinder à cette date', splitAt: 'Date de coupure',
  segment: 'Segment', boundary: 'Modifier la coupure', removeBreak: 'Supprimer la coupure',
  addBreak: 'Ajouter une coupure', splitHint: 'Scinde l’axe à cette date : chaque segment reçoit ensuite sa propre largeur.', apply: 'Appliquer', weight: 'Largeur relative',
  maxSegments: 'Une frise peut contenir jusqu’à huit segments.', invalidAxis: 'La coupure doit se trouver entre les deux bornes du segment.',
  resizeBoundary: (index: number): string => `Déplacer la coupure ${index}`,
  segmentName: (index: number): string => `Segment ${index}`,
  preset: 'Grandes périodes', presetAction: 'Insérer les cinq périodes',
  titleBlock: 'Bloc de titre', showTitleBlock: 'Afficher le titre sur la frise',
  titleBlockHint: 'Place le titre au-dessus de la frise, dans l’image exportée comme à l’impression.',
  subtitle: 'Sous-titre', showAuthor: 'Auteur', showDate: 'Date',
  align: 'Position', alignLeft: 'À gauche', alignCenter: 'Centré',
  placement: 'Emplacement', backToDocument: 'Revenir au document', replaceImage: 'Remplacer…',
  selectionCount: (count: number): string => `${count} éléments`, presetHint: 'Ajoute les cinq périodes dans une nouvelle bande et ajuste l’axe, sans effacer vos éléments.',
  periodNames: ['Préhistoire', 'Antiquité', 'Moyen Âge', 'Époque moderne', 'Époque contemporaine'],
  presetLane: 'Grandes périodes',
  image: 'Image', addImage: 'Ajouter une image…', removeImage: 'Retirer l’image',
  imageHint: 'Déposez une image sur l’élément, collez-la, ou choisissez un fichier. Déposée dans le vide, elle crée un événement.',
  invalidImage: 'Cette image ne peut pas être lue. Choisissez un fichier PNG, JPEG, WebP, GIF, AVIF ou SVG.',
  imageTooLarge: 'L’image est trop volumineuse. Choisissez un fichier de moins de 20 Mo.',
  row: 'Rangée', automatic: 'Automatique', pinned: 'Fixer la rangée',
  minimap: 'Navigateur de la frise', viewPosition: 'Position de la vue',
  resizeSidebar: 'Redimensionner la structure',
  multiHint: 'La couleur et la bande s’appliquent à tous les éléments sélectionnés.',
  selectLane: 'Modifier cette bande',
} as const;

/**
 * Aide à la saisie d'une date — demande de Kilian (31 août 2026).
 *
 * Écrire « 52 av. J.-C. » suppose de connaître la convention ; les deux
 * boutons d'ère et les décalages de siècle/millénaire la rendent inutile.
 */
export const DATE_INPUT = {
  tools: 'Aide à la saisie de la date',
  era: 'Ère',
  bc: DATES.bcSuffix,
  ad: 'apr. J.-C.',
  bcLong: 'Avant Jésus-Christ',
  adLong: 'Après Jésus-Christ',
  shift: 'Décaler la date',
  century: '100 ans',
  millennium: '1000 ans',
  earlier: (years: number): string => `Reculer de ${years} ans`,
  later: (years: number): string => `Avancer de ${years} ans`,
  hint: 'Écrivez « 1515 », « 52 av. J.-C. », « v. 800 » ou « 14/07/1789 ».',
  showTools: 'Afficher l’aide à la saisie',
  hideTools: 'Masquer l’aide à la saisie',
} as const;

/**
 * Mise en route d'une frise vide — demande de Kilian (31 août 2026).
 * Deux bornes et un titre : le reste se règle dans l'inspecteur.
 */
export const SETUP = {
  title: 'Votre nouvelle frise',
  intro: 'Posez le titre et les deux bornes de l’axe. Tout reste modifiable ensuite dans l’inspecteur.',
  name: 'Titre',
  namePlaceholder: 'La Révolution française',
  start: 'Début',
  end: 'Fin',
  suggestions: 'Périodes courantes',
  suggestionsHint: 'Remplit les deux bornes ; aucun élément n’est ajouté.',
  summary: (range: string, span: string): string => `${range} · ${span}`,
  endBeforeStart: 'La fin doit être postérieure au début.',
  create: 'Créer la frise',
  skip: 'Passer',
} as const;

/** Mode fiche élève — PLAN.md §3.5, docs/format.md §5. */
export const WORKSHEET = {
  blank: 'à compléter',
  masking: 'Masques',
  maskLabels: 'Masquer tous les libellés',
  maskDates: 'Masquer toutes les dates',
  maskHalf: 'Masquer la moitié au hasard',
  showAll: 'Tout afficher',
  answerKey: 'Afficher le corrigé',
  answerKeyHint: 'Le corrigé montre la frise complète ; vos masques sont conservés.',
  hide: 'Masquer', selected: 'Élément sélectionné',
  hideNothing: 'Rien',
  hideLabel: 'Le libellé',
  hideDate: 'La date',
  hideBoth: 'Le libellé et la date',
  hint: 'Choisissez un élément de la frise pour masquer son libellé ou sa date.',
  counted: (masked: number, total: number): string =>
    masked === 0
      ? `Aucun élément masqué sur ${total}.`
      : `${masked} élément${masked > 1 ? 's' : ''} masqué${masked > 1 ? 's' : ''} sur ${total}.`,
  mode: 'Mode de la frise',
} as const;

/** Mode présentation — PLAN.md §3.5. */
export const PRESENT = {
  controls: 'Commandes de la présentation',
  previous: 'Élément précédent', next: 'Élément suivant',
  overview: 'Vue d’ensemble',
  position: (index: number, total: number): string => `${index} / ${total}`,
  reveal: 'Révéler',
  revealHint: 'Les éléments apparaissent un par un, au rythme de la leçon.',
  fullscreen: 'Plein écran',
  exit: 'Quitter',
  empty: 'Cette frise ne contient encore aucun élément à présenter.',
} as const;

/** Navigateur de frises — les documents conservés sur cet appareil. */
export const LIBRARY = {
  title: 'Mes frises',
  subtitle: 'Les frises enregistrées sur cet appareil.',
  templates: 'Modèles',
  templatesHint: 'Des frises prêtes à compléter, classées par niveau. En ouvrir une crée une copie : vos frises ne sont pas touchées.',
  levelFilter: 'Filtrer les modèles par niveau',
  allLevels: 'Tous',
  levels: { cm1: 'CM1', cm2: 'CM2', '6e': '6ᵉ', '5e': '5ᵉ', '4e': '4ᵉ', '3e': '3ᵉ' },
  useTemplate: 'Partir de ce modèle',
  open: 'Ouvrir le navigateur de frises',
  close: 'Fermer le navigateur',
  current: 'Ouverte',
  newDocument: 'Nouvelle frise',
  openDocument: 'Ouvrir cette frise',
  duplicate: 'Dupliquer',
  copySuffix: (title: string): string => `${title} (copie)`,
  delete: 'Supprimer',
  confirmDelete: (title: string): string => `Supprimer « ${title} » ?`,
  confirmHint: 'Cette frise sera effacée de cet appareil. Enregistrez un fichier .krono pour la conserver.',
  importFile: 'Importer un fichier .krono…',
  drop: 'Déposez un fichier .krono pour l’ouvrir.',
  loading: 'Lecture des frises enregistrées…',
  unreadable: 'Cette frise enregistrée est illisible. Ouvrez votre fichier .krono ou supprimez-la.',
  storageUnavailable: 'Les frises enregistrées ne sont pas accessibles sur cet appareil.',
  modified: (when: string): string => `Modifié ${when}`,
  justNow: 'à l’instant',
  counted: (items: number, lanes: number): string =>
    `${items} élément${items > 1 ? 's' : ''} · ${lanes} bande${lanes > 1 ? 's' : ''}`,
  noThumbnail: 'Aperçu en préparation',
} as const;

/** Export — PLAN.md §3.6, docs/format.md §9. */
export const EXPORT = {
  title: 'Exporter la frise',
  open: 'Exporter…',
  format: 'Format', pdf: 'PDF', svg: 'SVG', png: 'PNG',
  size: (width: number, height: number): string => `${width} × ${height} px`,
  pageSize: 'Format de page', a4: 'A4', a3: 'A3',
  orientation: 'Orientation', portrait: 'Portrait', landscape: 'Paysage',
  wall: 'Frise murale (plusieurs pages à assembler)',
  wallHint: 'La frise garde sa taille de lecture et se répartit sur des pages qui se recouvrent de 1 cm.',
  pages: (count: number): string => count === 1 ? '1 page' : `${count} pages`,
  figureHint: 'Cette représentation tient entière sur une feuille. Pour une frise murale, choisissez la frise à bandes ou l’axe central.',
  resolution: 'Résolution', transparent: 'Fond transparent',
  answerKey: 'Ajouter le corrigé à la suite',
  answerKeyPage: 'Corrigé',
  answerKeyHint: 'La fiche puis la même frise complète : un seul PDF, prêt en recto/verso.',
  content: 'Contenu', frise: 'La frise', exercise: 'À découper',
  cards: 'Cartes à réviser', cardsPerSheet: 'Cartes par page',
  cardsHint: 'L’élément au recto, sa date au verso. Imprimez en recto/verso, retournement sur le bord long, sur A4 en portrait et à 100 %.',
  cardsTitle: (title: string): string => `${title} (cartes)`,
  text: 'Texte', csv: 'Tableau',
  textHint: 'La liste chronologique, pour un lecteur d’écran, une plage braille ou un copier-coller dans un cours.',
  csvHint: 'Un fichier .csv pour Excel ou LibreOffice, que KronoFrise sait relire. Il garde dates, textes, couleurs et bandes ; pas les images ni la mise en forme.',
  csvComplete: 'Le tableau contient toutes les réponses : les masques de la fiche n’y sont pas appliqués.',
  copyText: 'Copier le texte', copied: 'Texte copié', copyFailed: 'Le texte n’a pas pu être copié. Exportez le fichier.',
  empty: 'La frise ne contient encore aucun élément.',
  exerciseHint: 'La frise sans les libellés, puis les étiquettes mélangées à découper et à replacer.',
  exerciseTitle: 'Découpez les étiquettes et placez-les au bon endroit sur la frise.',
  worksheetHint: 'La fiche élève est exportée telle qu’elle s’affiche, masques compris.',
  html: 'Page web interactive',
  htmlHint: 'Un fichier .html autonome : la frise s’y explore à la souris et au clavier, sans connexion.',
  gradientHint: 'Le PDF n’a pas de dégradé : les remplissages dégradés y sont rendus en seize bandes, à la même place. Le SVG et le PNG gardent le dégradé continu.',
  action: 'Exporter', cancel: 'Annuler', done: 'Fichier exporté',
  assembly: (index: number, total: number): string => `page ${index} / ${total}`,
  failed: 'L’export a échoué. Réessayez, ou enregistrez un fichier .krono pour ne rien perdre.',
  working: 'Export en cours…',
  quiz: 'Quiz autocorrigé',
  quizHint: 'L’élève replace les étiquettes sur la frise et voit aussitôt ses erreurs. Les réponses sont dans le fichier : c’est un exercice, pas une évaluation.',
} as const;

/** Espaces insécables de la typographie française : un guillemet ne reste jamais seul en bout de ligne. */
export function typeset(text: string): string {
  return text.replace(/« /g, '«\u00A0').replace(/ ([»:?;])/g, '\u00A0$1');
}

/** Guides — DESIGN.md §24. Trois ou quatre étapes au plus, verbes d'abord. */
export const GUIDES = {
  title: 'Guides', open: 'Guides et raccourcis', search: 'Rechercher un guide', contents: 'Sommaire', close: 'Fermer les guides',
  none: 'Aucun guide ne correspond. Essayez un mot plus simple, comme « date » ou « imprimer ».',
  shortcuts: 'Raccourcis clavier', gestures: 'Sur la frise', show: 'Montrer le réglage', advice: 'Conseils pendant l’édition',
  next: (title: string): string => `Ensuite : ${title}`,
  topics: { build: 'Construire', dress: 'Habiller', teach: 'En classe', share: 'Diffuser', fast: 'Aller plus vite' },
  groups: { tools: 'Outils', selection: 'Éléments sélectionnés', edit: 'Édition', view: 'Affichage', file: 'Fichier', mode: 'Modes', help: 'Aide' },
  gestureList: [
    ['Double-clic', 'Renommer un élément'], ['Glisser un élément', 'Changer sa date'], ['Glisser un bord', 'Allonger une période'],
    ['Glisser le fond', 'Se déplacer dans le temps'], [keys('⌘ + molette'), 'Zoomer autour du pointeur'], ['Maj + glisser', 'Sélectionner plusieurs éléments'], [keys('⌥ en glissant'), 'Suspendre l’aimantation'],
  ],
  articles: {
    place: { title: 'Placer un événement, une période', words: 'ajouter créer nouveau déplacer renommer',
      steps: ['Appuyez sur E, puis cliquez sur la frise à la date voulue. Pour une période, appuyez sur P et tirez du début à la fin.', 'Écrivez le libellé et validez avec Entrée. Un double-clic permet d’y revenir.', 'Faites glisser l’élément : la date suit. Les flèches ← et → la règlent d’un cran.'],
      tip: keys('L’élément s’aimante aux graduations et aux autres dates. Maintenez ⌥ pour le poser librement.') },
    dates: { title: 'Écrire une date, même incertaine', words: 'avant jésus-christ environ approximative floue siècle bc',
      steps: ['Sélectionnez l’élément, puis écrivez la date dans l’inspecteur, comme vous l’écririez au tableau.', 'Pour une date incertaine, ajoutez « v. » devant l’année ou cochez « Approximative ».', 'Pour une période aux bornes incertaines, cochez « Début flou » ou « Fin floue » : le bord s’estompe.'],
      tip: 'Une année seule suffit. Le jour et le mois n’apparaissent que si vous les donnez.' },
    elastic: { title: 'Étirer l’axe avec des coupures', words: 'échelle préhistoire serré dilater élastique segment',
      steps: ['Cliquez dans le vide, puis ouvrez le volet « Axe » de l’inspecteur. Ou faites un clic droit sur l’axe, à la date voulue.', 'Ajoutez une coupure à la date où l’échelle doit changer.', 'Donnez à chaque segment sa largeur, ou faites glisser la coupure sur la frise.'],
      tip: 'Le signe ⫽ rappelle aux élèves que l’échelle change à cet endroit.' },
    lanes: { title: 'Ranger en bandes', words: 'lignes thèmes couches catégories politique culture',
      steps: ['Dans la structure, à gauche, cliquez sur + à côté de « Bandes ».', 'Nommez la bande : « Politique », « Arts », « Ailleurs dans le monde ».', 'Sélectionnez des éléments et changez-les de bande avec ↑ et ↓, ou dans l’inspecteur.'],
      tip: 'Une bande repliée disparaît aussi de l’impression : pratique pour préparer deux versions.' },
    import: { title: 'Importer un tableau', words: 'csv excel libreoffice coller copier micetf wikidata',
      steps: ['Préparez deux colonnes dans votre tableur : la date et le libellé. Une colonne « Fin » fait une période.', keys('Copiez les cellules, puis collez-les ici avec ⌘V. Ou ouvrez le fichier .csv.'), 'Les lignes illisibles sont ignorées et comptées dans le message.'],
      tip: 'Un seul fait à ajouter ? « Insérer depuis Wikidata » cherche les dates et l’image pour vous.' },
    figures: { title: 'Choisir une représentation', words: 'spirale cercle cadran serpentin colonne vignettes fleuve rivière tableau grille verticale forme',
      steps: ['Cliquez dans le vide pour afficher l’inspecteur du document.', 'Sous « Représentation », choisissez un croquis : la même frise se redessine aussitôt.', 'Continuez à modifier : sélection, glissement et renommage fonctionnent sur chaque dessin.'],
      tip: 'Un règne ou une année se lit bien en cadran, une longue durée en spirale ou en fleuve. Le tableau compare plusieurs bandes au même moment.' },
    themes: { title: 'Changer de thème', words: 'couleur fond style police cahier nuit craie parchemin',
      steps: ['Cliquez dans le vide pour afficher l’inspecteur du document.', 'Dans le volet « Style », choisissez un style prêt à l’emploi ou un thème : police, fond et couleurs changent ensemble.', '« Personnaliser » règle ensuite chaque détail. Un style qui vous plaît se garde dans « Mes styles ».'],
      tip: '« Journal » s’imprime sans encre de couleur. « Craie » et « Nuit étoilée » se lisent bien au vidéoprojecteur.' },
    colors: { title: 'Donner un sens aux couleurs', words: 'colorier palette légende image motif',
      steps: ['Sélectionnez les éléments d’un même thème : Maj + glisser autour d’eux, ou Maj + clic.', 'Faites un clic droit sur l’un d’eux et choisissez une couleur : elle s’applique à toute la sélection.', 'Recommencez pour chaque thème. Trois ou quatre couleurs suffisent.'],
      tip: 'Déposez une image sur un événement pour l’illustrer. En noir et blanc, un motif distingue mieux qu’une couleur.' },
    title: { title: 'Titrer la frise', words: 'nom auteur sous-titre bloc',
      steps: ['Cliquez sur le titre, en haut à gauche, pour le changer. Il nomme aussi les fichiers exportés.', 'Dans l’inspecteur du document, cochez « Afficher le titre sur la frise ».', 'Ajoutez un sous-titre, l’auteur ou la date si l’affiche doit se suffire à elle-même.'],
      tip: 'Le bloc de titre fait partie du dessin : il est présent dans le PDF, l’image et le lien.' },
    present: { title: 'Présenter au tableau', words: 'projeter vidéoprojecteur plein écran révéler',
      steps: ['Passez en mode Présentation : la frise prend tout l’écran.', 'Avancez avec → ou la barre d’espace : la caméra va d’un élément au suivant.', 'Activez « Révéler » pour faire paraître les éléments un par un.'],
      tip: 'La description de chaque élément s’affiche en légende : vos notes de cours y ont leur place.' },
    worksheet: { title: 'Préparer une fiche élève', words: 'exercice trous masquer corrigé compléter',
      steps: ['Passez en mode Fiche élève.', 'Masquez les libellés ou les dates, tous ou la moitié au hasard. Ou choisissez élément par élément.', 'Exportez la fiche en PDF ; le corrigé peut suivre, au même format.'],
      tip: 'Vos masques restent enregistrés avec la frise, et n’effacent rien.' },
    quiz: { title: 'Lancer un quiz', words: 'jeu étiquettes replacer évaluation interactif',
      steps: ['Passez en mode Quiz : les libellés deviennent des étiquettes à replacer.', 'Faites glisser chaque étiquette. L’erreur se voit aussitôt, le premier essai compte.', 'Pour les tablettes, partagez un lien vers le quiz seul, ou exportez une page web.'],
      tip: 'Des étiquettes à découper existent aussi en PDF, dans la boîte d’export.' },
    review: { title: 'Relire avant d’imprimer', words: 'vérifier erreurs doublons contrôle',
      steps: ['Ouvrez la relecture : elle liste ce qui gênerait à l’impression.', 'Cliquez sur un point pour aller à l’élément concerné.', 'Corrigez : le point disparaît de la liste.'],
      tip: 'La relecture vérifie la forme. L’exactitude des dates reste votre affaire.' },
    export: { title: 'Imprimer ou exporter', words: 'pdf png svg image papier a4 a3 mural affiche',
      steps: [keys('Ouvrez l’export avec ⌘E.'), 'Choisissez le format : PDF à la taille de la feuille, frise murale en plusieurs pages, image, page web, texte.', 'Vérifiez le nombre de pages annoncé, puis enregistrez.'],
      tip: 'Les feuilles d’une frise murale se recouvrent d’un centimètre, avec des repères de coupe pour les assembler.' },
    film: { title: 'Faire un film de la frise', words: 'vidéo animation mp4 gif webm mouvement',
      steps: ['Ouvrez « Créer un film ». L’aperçu joue le film exact.', 'Choisissez la mise en scène : visite guidée, documentaire, projecteur, bande dessinée…', 'Réglez le rythme et la forme de l’image, puis créez le film. Il est fabriqué sur votre appareil.'],
      tip: 'Une image animée GIF se colle dans un document ou un diaporama et s’y joue toute seule.' },
    link: { title: 'Partager par un lien', words: 'qr code envoyer élèves tablette ent',
      steps: ['Ouvrez « Partager par un lien ».', 'Choisissez ce que vous partagez : la frise, la fiche élève ou le quiz.', 'Copiez le lien, ou projetez son code QR.'],
      tip: 'La frise est contenue dans le lien, sans les images. Elle n’est pas mise en ligne, mais un lien envoyé ne se reprend pas.' },
    save: { title: 'Garder et transporter vos frises', words: 'sauvegarder fichier krono ordinateur perdre',
      steps: ['Vos frises s’enregistrent seules, dans ce navigateur et sur cet appareil.', keys('Pour changer d’ordinateur, enregistrez un fichier .krono avec ⌘S.'), keys('Ouvrez-le ailleurs avec ⌘O, ou en le déposant dans « Mes frises ».')],
      tip: 'Effacer les données du navigateur efface aussi les frises : gardez un fichier .krono des plus importantes.' },
    fast: { title: 'Tout faire au clavier', words: 'palette commande raccourci rechercher',
      steps: [keys('Appuyez sur ⌘K et écrivez ce que vous voulez faire : « film », « quiz », « thème ».'), 'La même palette trouve aussi vos éléments, par leur nom ou leur date.', 'Validez avec Entrée.'],
      tip: 'Sur Windows et Linux, la touche Ctrl remplace ⌘.' },
  },
  /** textes des illustrations */
  art: {
    dates: [['1515', '1515'], ['-52', '52 av. J.-C.'], ['v. 800', 'v. 800'], ['14/07/1789', '14 juillet 1789'], ['07/1789', 'juillet 1789']],
    lanes: ['Politique', 'Arts', 'Sciences'],
    chips: ['Marignan', 'Villers-Cotterêts', 'Édit de Nantes', 'Cour à Versailles'],
    table: [['Date', 'Libellé'], ['1515', 'Marignan'], ['1539', 'Villers-Cotterêts'], ['1598', 'Édit de Nantes'], ['1682', 'Cour à Versailles']],
    review: ['Titre de la frise', 'Un élément hors de l’axe', 'Un libellé manquant', 'Deux éléments en double', 'Une bande repliée'],
    palette: ['film', 'Créer un film', 'Exporter', 'Passer en Présentation', 'Édit de Nantes, 1598'],
    save: ['Sur cet appareil', 'Où vous voulez'],
    colors: ['Politique', 'Arts', 'Sciences'], title: ['Le siècle de Louis XIV', 'Classe de 4ᵉ'],
  },
} as const;

/** Conseils contextuels — DESIGN.md §24. Un constat, puis ce que l'on peut faire. */
export const ADVICE = {
  label: 'Conseil', close: 'Fermer ce conseil', off: 'Ne plus me conseiller',
  cards: {
    title: { title: 'Cette frise n’a pas encore de titre', text: 'Il servira aussi à nommer vos fichiers et à la retrouver dans « Mes frises ».', action: 'Voir comment' },
    elastic: { title: 'Vos événements se serrent', text: 'Une coupure sur l’axe leur donnerait plus de place, sans fausser la lecture.', action: 'Ajouter une coupure' },
    colors: { title: 'Tout est de la même couleur', text: 'Une couleur par thème aide à lire la frise d’un coup d’œil.', action: 'Voir comment' },
    lanes: { title: 'La frise se remplit', text: 'Des bandes sépareraient les thèmes, par exemple « Politique » et « Arts ».', action: 'Montrer les bandes' },
    figure: { title: 'Et si elle changeait de forme ?', text: 'La même frise peut se dessiner en colonne, en spirale, en fleuve ou en tableau.', action: 'Voir les représentations' },
    quiz: { title: 'De quoi faire un quiz', text: 'Vos élèves peuvent replacer les étiquettes, au tableau ou sur tablette.', action: 'Essayer le quiz' },
    film: { title: 'Prête à être racontée', text: 'KronoFrise peut en faire un film : la caméra va d’un événement au suivant.', action: 'Créer un film' },
  },
} as const;

/** Film — DESIGN.md §23. */
const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
export const FILM = {
  title: 'Créer un film', settings: 'Réglages du film', preview: 'Aperçu du film',
  style: 'Mise en scène',
  styles: {
    tour: { name: 'Visite guidée', hint: 'La caméra va d’un élément au suivant.' },
    unveil: { name: 'Dévoilement', hint: 'Plan fixe : la frise se remplit peu à peu.' },
    travel: { name: 'Traversée', hint: 'La caméra suit l’axe, la date défile.' },
    documentary: { name: 'Documentaire', hint: 'Plans lents qui se fondent l’un dans l’autre.' },
    pullback: { name: 'Grand recul', hint: 'Du premier élément à la vue d’ensemble.' },
    rewind: { name: 'À rebours', hint: 'De la fin vers les origines.' },
    spotlight: { name: 'Projecteur', hint: 'Dans le noir, la lumière cherche chaque élément.' },
    newsreel: { name: 'Actualités d’époque', hint: 'Noir et blanc, pellicule usée, iris.' },
    comic: { name: 'Bande dessinée', hint: 'Case par case, les éléments surgissent.' },
  },
  pace: 'Rythme', paces: { slow: 'Lent', normal: 'Normal', fast: 'Rapide' },
  shape: 'Image', shapes: { wide: 'Paysage, 16:9', square: 'Carré', tall: 'Portrait, 9:16' }, shapeNames: { wide: '16:9', square: 'Carré', tall: '9:16' },
  format: 'Fichier', formats: { mp4: 'Vidéo MP4', webm: 'Vidéo WebM', gif: 'Image animée GIF' },
  formatHints: {
    mp4: 'Se lit partout : diaporama, ENT, téléphone, télévision de la classe.',
    webm: 'Se lit dans les navigateurs et VLC. Pour un diaporama, préférez le GIF ou créez le film dans un navigateur qui écrit le MP4.',
    gif: 'Se colle dans un document ou un diaporama et s’y joue seule. Plus lourde et moins nette qu’une vidéo.',
  },
  onlyGif: 'Ce navigateur ne sait pas écrire de vidéo : seul le GIF est proposé. Une version récente de Chrome, Edge ou Safari ajoute la vidéo.',
  quality: 'Définition', side: (pixels: number): string => `${pixels} pixels`,
  titleCard: 'Ouvrir sur le titre', captions: 'Légende en bas de l’image',
  facts: (seconds: number, width: number, height: number): string => `${clock(seconds)} · ${width} × ${height} px · sans son`,
  clock, position: 'Position dans le film', play: 'Lire', pause: 'Mettre en pause', preparing: 'Préparation du film…',
  empty: 'Ajoutez au moins un élément à la frise pour en faire un film.',
  create: 'Créer le film', recording: 'Création en cours…', progress: (percent: number): string => `${percent} %`, stop: 'Interrompre',
  ready: (size: string): string => `Votre film est prêt (${size} Mo).`, save: 'Enregistrer le film', again: 'Modifier les réglages', cancel: 'Annuler',
  saved: 'Film enregistré', failed: 'Le film n’a pas pu être créé. Réessayez avec une définition plus basse.',
  command: 'Créer un film…', exportHint: 'La frise racontée par la caméra, en vidéo ou en image animée.',
} as const;

/** Chaînes embarquées dans la page web exportée (elle vit sans l'application). */
export const VIEWER = {
  previous: 'Élément précédent',
  next: 'Élément suivant',
  overview: 'Vue d’ensemble',
  zoomIn: 'Zoomer',
  zoomOut: 'Dézoomer',
  fit: 'Ajuster à la fenêtre',
  fullscreen: 'Plein écran',
  help: 'Glissez pour naviguer · molette pour zoomer · ← → pour parcourir la frise',
  position: (index: number, total: number): string => `${index} / ${total}`,
  madeWith: 'Frise réalisée avec KronoFrise',
} as const;

export const APP_LINKS = {
  github: 'KronoFrise sur GitHub (nouvel onglet)',
  agentSkill: 'Créer une frise avec une IA',
} as const;

export const AGENT_SKILL = {
  title: 'Créer une frise avec une IA',
  intro: 'Un « skill » est un fichier d’instructions qui explique à votre assistant IA comment créer une frise compatible avec KronoFrise, entièrement modifiable.',
  steps: [
    'Téléchargez le fichier SKILL.md ci-dessous, puis joignez-le à une conversation avec votre assistant IA. Si les pièces jointes ne sont pas prises en charge, copiez-collez son contenu.',
    'Demandez à l’assistant de suivre ces instructions et de créer un fichier .krono, en précisant le sujet, les dates et les éléments souhaités.',
    'Récupérez le fichier .krono généré, puis ouvrez-le dans KronoFrise avec « Ouvrir… » ou « Mes frises → Importer un fichier… ». Vous pourrez ensuite tout modifier.',
  ],
  exampleTitle: 'Exemple de demande',
  example: '« En suivant le skill joint, crée un fichier .krono sur la Révolution française de 1789 à 1799, avec dix événements clés et leurs sources. »',
  note: 'Vérifiez les dates et les sources proposées par l’IA avant d’utiliser votre frise.',
  download: 'Télécharger SKILL.md',
} as const;

export const CONTEXT = {
  menu: 'Menu contextuel', color: 'Couleur', rename: 'Renommer', details: 'Nom, dates et description…', image: 'Image',
  imageSize: 'Taille', sizes: { small: 'Petite', medium: 'Moyenne', large: 'Grande' },
  imageTint: 'Teinte', tints: { none: 'Couleurs d’origine', gray: 'Noir et blanc', sepia: 'Sépia', duo: 'Deux encres' },
  imageMore: 'Forme, cadre et cadrage…', noImage: 'Aucune image dans la sélection',
  copyStyle: 'Copier l’apparence', pasteStyle: 'Coller l’apparence', moveTo: 'Déplacer vers la bande',
  toPeriod: 'Transformer en période', toEvent: 'Transformer en événement',
  mask: 'Sur la fiche élève', masks: { none: 'Tout montrer', label: 'Cacher le nom', date: 'Cacher la date', both: 'Cacher le nom et la date' }, clearMasks: 'Retirer les blancs de la fiche',
  select: 'Sélectionner', sameColor: 'De la même couleur', sameLane: 'De la même bande', sameKind: 'Du même type', before: 'Jusqu’ici', after: 'À partir d’ici', during: 'En même temps',
  focus: 'Zoomer dessus', fitAxis: 'Ajuster l’axe à la sélection', fitAxisAll: 'Ajuster l’axe aux éléments',
  laneSettings: 'Nom et réglages…', selectLaneItems: 'Sélectionner ses éléments', colorLaneItems: 'Donner sa couleur à ses éléments', laneAbove: 'Nouvelle bande au-dessus', laneBelow: 'Nouvelle bande en dessous',
  lane: (name: string): string => `Bande « ${name} »`,
  eventHere: (date: string): string => `Événement ici : ${date}`, periodHere: (date: string): string => `Période à partir de ${date}`, imagesHere: 'Images ici…',
  startHere: (date: string): string => `Commencer l’axe : ${date}`, endHere: (date: string): string => `Terminer l’axe : ${date}`,
  breakHere: (date: string): string => `Couper l’axe : ${date}`, removeBreak: (date: string): string => `Retirer la coupure : ${date}`,
  axisSettings: 'Réglages de l’axe…', styleSettings: 'Tous les réglages…',
} as const;
export const INSPECTOR = {
  documentTabs: 'Réglages de la frise', itemTabs: 'Réglages de l’élément',
  frise: 'Frise', look: 'Style', axis: 'Axe', content: 'Contenu', style: 'Style', image: 'Image',
} as const;

export const AGENTS = {
  tabs: 'Façon de travailler', live: 'En direct', file: 'Avec un fichier',
  badge: 'Expérimental',
  intro: 'Un agent comme Claude Code, Codex, Mistral Vibe ou Antigravity peut lire la frise ouverte et la modifier sous vos yeux. Chaque modification s’annule comme les vôtres.',
  switch: 'Autoriser les agents de cet ordinateur',
  off: 'Fermé. Aucun agent ne peut entrer.', busy: 'Un instant…', on: 'Ouvert jusqu’à ce que vous quittiez KronoFrise.',
  failed: 'L’accès n’a pas pu s’ouvrir. Réessayez, ou relancez KronoFrise.',
  setup: 'À faire une fois, dans votre agent', copy: 'Copier', copied: 'Copié',
  clients: {
    claude: { name: 'Claude Code', hint: 'Collez cette commande dans un terminal, puis lancez Claude Code.' },
    codex: { name: 'Codex', hint: 'Ajoutez ces lignes à ~/.codex/config.toml.' },
    vibe: { name: 'Mistral Vibe', hint: 'Ajoutez ces lignes à ~/.vibe/config.toml.' },
    antigravity: { name: 'Antigravity', hint: 'Dans Manage MCP Servers → View raw config, ajoutez ce bloc.' },
    other: { name: 'Autre', hint: 'Serveur MCP en HTTP : l’adresse, puis l’en-tête à envoyer.' },
  },
  ask: 'Demandez ensuite, par exemple : « Ajoute à ma frise cinq inventions de la Renaissance, avec leurs dates. »',
  secret: 'Ces réglages contiennent une clé secrète : ne les partagez pas.', renew: 'Changer de clé',
  renewHint: 'Les agents déjà configurés devront recevoir la nouvelle.',
  footer: 'Accès des agents ouvert', working: 'Un agent a modifié la frise', reading: 'Un agent lit la frise',
} as const;

export const PWA = {
  installTitle: 'Installer KronoFrise',
  installHint: 'Retrouvez vos frises dans une fenêtre dédiée, même hors connexion.',
  install: 'Installer', later: 'Plus tard', alreadyInstalled: 'Déjà installée',
  iosHint: 'Dans Safari, touchez Partager, puis « Sur l’écran d’accueil ».',
  safariHint: 'Dans Safari, choisissez Fichier → Ajouter au Dock…',
  manualDataHint: 'Avant de passer à l’application, enregistrez votre frise en fichier .krono pour pouvoir l’y ouvrir.',
  updateTitle: 'Une mise à jour est prête',
  updateHint: 'Votre frise sera enregistrée sur cet appareil, puis l’application redémarrera.',
  update: 'Mettre à jour', updating: 'Enregistrement et mise à jour…',
  saveError: 'La frise n’a pas pu être enregistrée. La mise à jour est suspendue pour préserver votre travail.',
  updateError: 'La mise à jour n’a pas abouti. Vous pouvez réessayer ou fermer puis rouvrir l’application après avoir enregistré votre frise.',
  installError: 'L’installation n’a pas abouti. Utilisez le menu de votre navigateur pour installer KronoFrise.',
} as const;

/** Mises à jour de l'application de bureau — docs/updates.md. */
export const UPDATES = {
  title: 'Mise à jour disponible', dialogTitle: 'Mises à jour',
  idle: 'KronoFrise peut chercher s’il existe une version plus récente.',
  checking: 'Recherche d’une version plus récente…', current: 'KronoFrise est à jour.',
  available: (version: string): string => `La version ${version} est disponible. Vous pouvez continuer à travailler pendant le téléchargement.`,
  downloading: 'Téléchargement en cours. Vous pouvez continuer à travailler.',
  ready: (version: string): string => `La version ${version} est prête. Votre frise sera enregistrée sur cet appareil, puis KronoFrise redémarrera.`,
  installing: 'Installation en cours…',
  download: 'Télécharger', restart: 'Redémarrer', later: 'Plus tard', hide: 'Masquer',
  automatic: 'Chercher automatiquement les mises à jour',
  privacy: 'KronoFrise interroge alors GitHub, où sont publiées les nouvelles versions. Vos frises ne sont pas envoyées.',
  checkFailed: 'La recherche n’a pas abouti. Vérifiez votre connexion, puis réessayez.',
  downloadFailed: 'Le téléchargement n’a pas abouti. Vérifiez votre connexion, puis réessayez.',
  installFailed: 'L’installation n’a pas abouti. Votre version actuelle fonctionne toujours. Vous pouvez réessayer, ou télécharger la nouvelle version depuis le site.',
  saveFailed: 'La frise n’a pas pu être enregistrée. La mise à jour attend, pour préserver votre travail.',
} as const;

export const APPEARANCE = {
  title: 'Apparence de l’interface', label: 'Interface',
  terracotta: 'Terre cuite', light: 'Clair', dark: 'Sombre', system: 'Système',
  hint: 'Le thème de votre frise reste inchangé.',
  terracottaHint: 'Une palette chaude qui suit le mode de votre appareil.',
  systemHint: 'Suit le réglage clair ou sombre de votre appareil.',
  storageWarning: 'Ce choix s’applique ici, mais votre navigateur ne permet pas de le mémoriser.',
} as const;

export const FILLS = {
  title: 'Remplissage', tint: 'Léger', solid: 'Plein', none: 'Sans fond',
  hatch: 'Hachures', crosshatch: 'Croisillons', dots: 'Points', lines: 'Lignes', grid: 'Quadrillage',
  gradient: 'Dégradé',
  bracketHint: 'Les accolades n’ont pas de surface à remplir. Choisissez une barre ou une flèche pour afficher le motif.',
  mixed: 'Plusieurs remplissages : choisissez un style pour l’appliquer à la sélection.',
} as const;

/** Tutoriel d'accueil — PLAN.md M4 (ajout 1). Vouvoiement, verbes d'abord. */
/** Accueil illustré — DESIGN.md §20. */
export const ONBOARDING = {
  title: 'Découvrir KronoFrise', progress: 'Chapitres',
  next: 'Suivant', previous: 'Précédent', skip: 'Fermer l’accueil', replay: 'Revoir',
  chapters: {
    welcome: { title: 'Bienvenue dans KronoFrise', text: 'Des événements, des périodes, un axe : une frise se construit en quelques gestes. Aucun compte, et vos frises restent sur cet appareil.' },
    place: { title: 'Cliquez, nommez, déplacez', text: 'Touche E, puis un clic : l’événement se pose à la date visée. Faites-le glisser, la date suit. Touche P pour une période.' },
    elastic: { title: 'Un axe qui s’étire', text: 'De la Préhistoire à nos jours, une échelle régulière écrase tout. Une coupure ⫽ rend à chaque époque la place qu’elle mérite.' },
    dress: { title: 'Une frise, plusieurs visages', text: 'Bandes, serpentin, cadran, spirale ou vignettes : la même frise se redessine d’un clic, sur le papier que vous choisissez.' },
    present: { title: 'Racontez au tableau', text: 'La Présentation passe en plein écran et va d’un élément au suivant avec les flèches. Avec « Révéler », la frise s’écrit au rythme du cours.' },
    practice: { title: 'Faites-les travailler', text: 'La Fiche élève masque les libellés ou les dates, corrigé compris. Le Quiz fait replacer les étiquettes, et montre aussitôt les erreurs.' },
    share: { title: 'Imprimez, partagez', text: 'Un PDF à la taille de la feuille ou du mur, un film, un lien à projeter en QR code, des cartes à réviser. Tout se fait sur votre appareil.' },
    start: { title: 'Par où commencer ?', text: 'Pour revoir cet accueil ou lire un guide : le point d’interrogation, en bas à droite.' },
  },
  choices: {
    practice: { title: 'Essayer pas à pas', text: 'Quatre gestes, sur votre frise.' },
    template: { title: 'Partir d’un modèle', text: 'Du CM1 à la 3ᵉ, prêts à compléter.' },
    blank: { title: 'Commencer librement', text: 'Une feuille blanche.' },
  },
  /** textes de l'illustration */
  stage: {
    marignan: 'Marignan', nantes: 'Édit de Nantes', bastille: 'Prise de la Bastille',
    renaissance: 'Renaissance', louis: 'Louis XIV', prehistory: 'Préhistoire',
    ancient: '3\u202F000\u202F000 av. J.-C.', fresh: NEW_ITEM_LABELS.event,
    squeezed: 'Cinq siècles tiennent dans un pixel', overview: 'Vue d’ensemble',
    sheet: 'PDF', link: 'Lien et QR code', cards: 'Cartes',
  },
} as const;

export const TUTORIAL = {
  title: 'Prise en main',
  step: (index: number, total: number): string => `Étape ${index} sur ${total}`,
  skip: 'Passer',
  finish: 'Terminer',
  restart: 'Découvrir KronoFrise',
  completed: 'Terminé',
  doneTitle: 'Vous savez construire une frise',
  done: keys('Il ne reste qu’à l’exporter : ⌘E propose le PDF, la page web, le SVG et le PNG.'),
  placeTitle: 'Placez un premier événement',
  placeBody: 'Choisissez l’outil Événement, puis cliquez sur la frise à la date voulue.',
  moveTitle: 'Déplacez-le dans le temps',
  moveBody: 'Faites-le glisser le long de l’axe, ou utilisez les flèches ← et →. La date s’affiche pendant le déplacement.',
  nameTitle: 'Donnez-lui un nom',
  nameBody: 'Double-cliquez sur l’événement pour le renommer, puis validez avec Entrée.',
  presentTitle: 'Projetez votre frise',
  presentBody: 'Le mode Présentation passe la frise en plein écran et la parcourt événement par événement.',
} as const;
