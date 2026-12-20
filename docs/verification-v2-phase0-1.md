# Vérification v2, phases 0 et 1 — 20 décembre 2026

PLAN-v2.md, phase 0 (fondations de maintenance) et phase 1 (couche plateforme,
web seulement). Rien de Tauri n'est encore écrit : c'est la phase 2.

## Automatisé

- `pnpm typecheck` : propre (TypeScript 6.0, strict, aucun `any`).
- `pnpm lint --max-warnings 0` : propre. Les règles React Compiler de
  react-hooks 7 (`refs`, `set-state-in-effect`,
  `preserve-manual-memoization`) sont en `error`.
- `pnpm test` : **515 tests** dans 45 fichiers, tous réussis (497 avant).
  Nouveaux tests :
  - registre des commandes : raccourcis historiques, Ctrl pour ⌘, aucune
    touche attribuée deux fois, libellés des infobulles inchangés ;
  - plateforme web : sélecteur puis réécriture en place, import jamais
    réécrit, renoncement, repli par téléchargement et par `<input>`, refus au-delà
    de 20 Mo, titre de l'onglet ;
  - lien document↔fichier sur une plateforme en mémoire : ⌘S en place,
    « Enregistrer sous… », marque « modifié », lien rompu par une autre frise,
    fichier illisible sans effet.
- `pnpm e2e` (nouveau, Playwright, Chromium) : **7 tests**, tous réussis.
  - créer un événement au clavier et à la souris ;
  - le déplacer, annuler, rétablir ;
  - enregistrer par téléchargement, effacer, rouvrir par le sélecteur ;
  - exporter un PDF (en-tête `%PDF-` vérifié) ;
  - présenter pas à pas puis quitter par Échap ;
  - ⌘S réécrit le même fichier (faux sélecteur File System Access), ⇧⌘S en
    demande un nouveau, et le titre de l'onglet porte « • » tant que le
    fichier n'est pas à jour ;
  - infobulles et menu étroit tirés du registre.

  Les cinq premiers ont été écrits **avant** la refonte de la phase 1 et
  passent après sans modification.
- `.github/workflows/ci.yml` (nouveau) enchaîne tout cela, vérifie que `dist/`
  ne contient pas de code Tauri, et a été rejoué localement. **Il n'a pas
  encore tourné sur GitHub** : rien n'est poussé.

## Taille du paquet

Mesurée sur le JavaScript chargé au démarrage, en suivant les imports
statiques depuis `index.html` :

- **Démarrage :** 523,2 Kio (164,1 Kio gzip), à l'identique d'une
  construction de référence faite avec les mêmes dépendances. Le morceau
  `index` paraît grossir de 491 à 536 ko, mais seulement parce que Vite 8.4
  y fusionne `strings`, `react` et le runtime, qui étaient déjà chargés au
  démarrage en morceaux séparés.
- **Export PDF** (thème Manuel) : 1,27 Mo contre 1,67 Mo. Il charge
  désormais `pdf` (429 ko), `fontkit` (709 ko) et la seule fonte Inter
  (132 ko).
- **Export SVG/PNG** des thèmes sans fonte propre : la fonte n'est plus
  chargée du tout, contre 523 ko avant.

`fontkit` reste au-dessus du seuil d'avertissement de 500 ko de Vite : il est
d'un seul tenant.

## Changements visibles

- **Corrigé — Échap ne quittait pas la Présentation** quand un élément était
  sélectionné. Le gestionnaire de l'éditeur vidait la sélection, ce qui
  rendait la présentation de façon synchrone. Elle se réabonnait à chaque
  rendu, donc son écouteur était retiré avant de recevoir la touche.
  `Presentation` et `Editor` s'abonnent maintenant une seule fois
  (`useEffectEvent`). Le défaut existait avant ce travail : le test échouait
  aussi sur le code d'origine.
- **⌘S réécrit en place** dans Chromium, une fois le fichier choisi ou ouvert.
  Seul un vrai `.krono` est réécrit. Un import MiCetF ou CSV s'enregistre
  sous un nouveau nom. Safari et Firefox téléchargent comme avant.
- **⇧⌘S** « Enregistrer sous… » : au clavier et dans le menu étroit.
- **Titre de l'onglet** : « Titre — KronoFrise », précédé de « • » quand le
  fichier lié a des modifications non enregistrées.
- **Notification** après un enregistrement lié : « Enregistré dans
  « cours.krono » ».
- **E et P basculent l'outil**, comme leurs boutons. Avant, la touche armait
  l'outil sans jamais le désarmer.
- **L'infobulle de la barre latérale** annonce ⌘1, qui existait sans être dit.
- **Le tutoriel** se referme en marquant `tutorialDone`, que l'éditeur
  observe. Il n'y a plus d'état local en double.

## Limites

- Le registre ne couvre pas encore les gestes du canevas ni le collage d'un
  tableau : ce ne sont pas des commandes nommées. Les menus de la phase 2
  n'en ont pas besoin.
- Le lien document↔fichier ne survit pas à un rechargement de la page.
  Chromium permettrait de garder le descripteur dans IndexedDB, mais il
  faudrait redemander l'autorisation d'écrire à chaque session. C'est remis
  à plus tard.
- La réécriture en place n'est éprouvée qu'avec un faux sélecteur. Chromium
  demande l'autorisation d'écrire au premier ⌘S sur un fichier **ouvert**, et
  ce dialogue n'a pas été vu en vrai.
