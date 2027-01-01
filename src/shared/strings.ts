/**
 * Toutes les chaînes visibles par l'utilisateur — DESIGN.md §1.3 et §9.
 * Français, vouvoiement, casse de phrase, verbes en tête des boutons.
 * Aucun littéral de texte visible ailleurs dans l'application.
 *
 * SPEC? Pure shared data is re-exported by ui/strings.ts, keeping the public
 * UI entry point while honoring the core/layout import boundary. See
 * docs/spec-gaps.md §1. No React, DOM, or upper-layer imports are allowed here.
 */

export const APP_NAME = 'KronoFrise';
export const APP_TAGLINE = 'L’éditeur de frises chronologiques.';

/** Vocabulaire des dates — utilisé par core/dates.ts (formatage et analyse). */
export const DATES = {
  bcSuffix: 'av. J.-C.',
  circaPrefix: 'v.',
  century: 'siècle',
  /** Abréviations utilisées sur la règle (niveau mois). */
  monthsShort: [
    'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin',
    'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.',
  ],
  /** Noms pleins — puces, inspecteur, infobulle de glissement. */
  monthsLong: [
    'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
    'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre',
  ],
  /** Le 1er du mois s'écrit « 1er », les autres jours en chiffres. */
  firstDayOfMonth: '1er',
  /** Étendue d'un axe : une durée, pas une date. */
  years: 'ans',
  millionYears: 'million d’années',
  millionYearsPlural: 'millions d’années',
} as const;

export const DOC = {
  untitled: 'Frise sans titre',
  defaultLaneName: '',
  importedTitle: 'Frise importée',
} as const;

/** Libellés donnés à la création : la relecture signale ceux qui sont restés. */
export const NEW_ITEM_LABELS = { event: 'Nouvel événement', period: 'Nouvelle période' } as const;

/** Export en texte : liste chronologique. */
export const TEXT_EXPORT = {
  summary: (start: string, end: string, count: number): string =>
    `De ${start} à ${end}, ${count} élément${count > 1 ? 's' : ''}`,
  period: 'période', blank: '…………', colon: '\u00A0: ',
} as const;

/** En-tête du tableau exporté : les noms de colonnes que l'import reconnaît. */
export const CSV_HEADER = ['Date', 'Fin', 'Libellé', 'Description', 'Couleur', 'Bande'];

export const TOOLBAR = {
  undo: 'Annuler',
  redo: 'Rétablir',
  addEvent: 'Ajouter un événement',
  addPeriod: 'Ajouter une période',
  zoomOut: 'Dézoomer',
  zoomIn: 'Zoomer',
  zoomFit: 'Ajuster à la fenêtre',
  toolbar: 'Barre d’outils',
  tools: 'Outils de création',
  editing: 'Modifier',
  zoom: 'Zoom de la vue',
  modeEdit: 'Édition',
  modePresent: 'Présentation',
  modeWorksheet: 'Fiche élève',
  export: 'Exporter',
  share: 'Partager',
} as const;

export const CANVAS = {
  emptyTitle: 'Votre frise commence ici.',
  emptyHint: 'Ajoutez un premier événement ou une première période, ou partez d’une frise déjà faite.',
  placeEvent: 'Où placer cet événement ?',
  placeEventHint: 'Cliquez sur la feuille, à la bonne date. Vous écrirez son nom aussitôt.',
  placePeriod: 'De quand à quand ?',
  placePeriodHint: 'Faites glisser sur la feuille, du début à la fin de la période.',
  fromTemplate: 'Partir d’un modèle',
} as const;

export const START = {
  empty: 'Aucune frise pour l’instant. Créez votre première frise ou importez un fichier.',
  newDocument: 'Nouvelle frise',
} as const;

export const CONFIRM = {
  /** « Supprimer 3 éléments ? » */
  deleteItems: (count: number): string =>
    count === 1 ? 'Supprimer cet élément ?' : `Supprimer ${count} éléments ?`,
  delete: 'Supprimer',
  cancel: 'Annuler',
} as const;

/** Les erreurs nomment le correctif (DESIGN.md §9). */
export const ERRORS = {
  duplicateId: 'les identifiants des éléments et des bandes doivent être uniques',
  invalidColor: 'une couleur s’écrit #RRGGBB',
  invalidMasks: 'les masques doivent référencer des éléments existants sans doublons',
  notAKronoFile:
    'Ce fichier n’est pas une frise KronoFrise (.krono). Vérifiez le fichier ou importez un export MiCetF.',
  invalidDocument: (detail: string): string =>
    `Ce fichier .krono est incomplet ou abîmé (${detail}). Vérifiez le fichier ou repartez d’une nouvelle frise.`,
  unknownSchema: (schema: string): string =>
    `Cette frise a été créée avec une version plus récente de KronoFrise (${schema}). Mettez l’application à jour pour l’ouvrir.`,
  axisEndBeforeStart: 'la fin de l’axe doit être postérieure à son début',
  segmentsNotSorted: 'les segments de l’axe doivent être classés par date croissante',
  lastSegmentMismatch: 'le dernier segment doit se terminer à la fin de l’axe',
  segmentWeight: 'chaque segment doit avoir une largeur strictement positive',
  tooManySegments: 'l’axe ne peut pas dépasser 8 segments',
  noLane: 'une frise contient au moins une bande',
  unknownLane: (id: string): string => `l’élément renvoie à une bande inexistante (${id})`,
  periodEndBeforeStart: 'une période doit se terminer après son début',
  unparsableDate: (input: string): string =>
    `Date incomprise : « ${input} ». Essayez « 1515 », « -52 », « v. 800 » ou « 14/07/1789 ».`,
  imageTooLarge:
    'Cette image dépasse 300 Ko : la frise sera plus lente à ouvrir et à exporter.',
} as const;

/** Page de développement M0 — retirée quand l'éditeur (M1) la remplace. */
export const DEV = {
  title: 'Aperçu des fixtures',
  subtitle: 'M0 — modèle de document, échelle segmentée et règle adaptative.',
  zoom: 'Zoom',
  reset: 'Réinitialiser la vue',
  hint: 'Molette pour naviguer, ⌘/Ctrl + molette pour zoomer.',
} as const;

export const LOOK_NAMES = { pop: 'Pop art', neon: 'Néon', disco: 'Années 70', blueprint: 'Plan d’architecte', illumination: 'Enluminure', candy: 'Bonbon', sea: 'Grand large', riso: 'Deux encres', typewriter: 'Dossier', dusk: 'Crépuscule', manifesto: 'Manifeste', arcade: 'Arcade', deco: 'Art déco', woodblock: 'Estampe', azulejo: 'Faïence', terrazzo: 'Terrazzo', expedition: 'Expédition', street: 'Mur de rue', circus: 'Chapiteau', herbarium: 'Herbier' } as const;
export const THEME_NAMES = { manuel: 'Manuel scolaire', craie: 'Craie', parchemin: 'Parchemin', journal: 'Journal', officielle: 'Frise officielle', tableau: 'Tableau blanc', cahier: 'Cahier', nuit: 'Nuit étoilée', vase: 'Vase grec', kraft: 'Papier découpé', affiche: 'Affiche', atlas: 'Atlas' } as const;
export const GREAT_PERIOD_NAMES = ['Préhistoire', 'Antiquité', 'Moyen Âge', 'Époque moderne', 'Époque contemporaine'] as const;
export const PRESET_LANE_NAME = 'Grandes périodes';
/** Nom lu à la place d'un libellé masqué. */
export const BLANK_NAME = 'à compléter';
