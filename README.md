<p align="center">
  <img src="assets/branding/kronofrise-1024.png" width="120" alt="Logo KronoFrise" />
</p>

<h1 align="center">KronoFrise</h1>

<p align="center">
  <strong>L'éditeur de frises chronologiques qui donne envie d'enseigner l'Histoire.</strong><br/>
  Pensé pour les professeurs, aimé pour sa simplicité — du tableau à l'impression en quelques clics.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white" alt="Tauri 2" />
  <img src="https://img.shields.io/badge/License-Apache_2.0-B24E33" alt="License Apache 2.0" />
  <img src="https://img.shields.io/badge/PRs-welcome-7C8143" alt="PRs welcome" />
</p>

<p align="center">
  <a href="https://kronofrise.vercel.app"><strong>Ouvrir KronoFrise dans le navigateur</strong></a> •
  <a href="https://github.com/kilianvivien/KronoFrise/releases/latest"><strong>Télécharger pour macOS, Windows ou Linux</strong></a>
</p>

<p align="center">
  <a href="#-en-bref">En bref</a> •
  <a href="#%EF%B8%8F-ce-que-vous-pouvez-faire">Fonctionnalités</a> •
  <a href="#-démarrer-en-30-secondes">Démarrer</a> •
  <a href="#-comment-ça-marche--les-4-concepts-à-comprendre">Comment ça marche</a> •
  <a href="#%EF%B8%8F-architecture-technique">Architecture</a>
</p>

<p align="center">
  <img src="assets/readme/editeur.webp" width="900" alt="L'éditeur de KronoFrise : la frise de la Renaissance dessinée en fleuve, la liste des bandes à gauche et l'inspecteur à droite" />
</p>

---

## ✨ En bref

> **KronoFrise remplace la feuille Word bricolée et le générateur de frises en formulaire.**
> Ici, la frise *est* l'éditeur : vous cliquez pour poser un événement, vous faites glisser pour tracer une période, vous zoomez de la Préhistoire à aujourd'hui. Tout ce que vous voyez à l'écran est exactement ce qui s'imprimera.

| Avant | Avec KronoFrise |
|---|---|
| Saisir des dates dans un formulaire et croiser les doigts pour la mise en page | Cliquer-glisser directement sur l'axe, les étiquettes s'empilent toutes seules |
| Une échelle linéaire illisible de -3 000 000 à 2026 | Un **axe élastique** : la Préhistoire compressée, le XXᵉ siècle dilaté, avec une coupure élégante ⫽ |
| Refaire la frise à la main pour une fiche élève | Un clic : masquer les dates, les libellés, ou la moitié au hasard — le corrigé reste intact |
| Exporter un PNG flou | Exporter un **PDF vectoriel** paginé, une page web interactive, un SVG ou un PNG net en 1×/2×/3× |

---

## 🎯 Pour qui ?

*   **Professeurs d'histoire-géographie** (cycle 3 → lycée) qui veulent une frise propre à projeter, à afficher au mur ou à distribuer en fiche.
*   **Élèves** — via le mode *Fiche élève* et les fiches à découper générées automatiquement.
*   **Toute personne** qui a déjà souffert pour aligner des dates dans un traitement de texte.

Aucun compte à créer. Tout est local, tout est à vous.

---

## 🖥️ Ce que vous pouvez faire

### 1. Éditer — comme dans Figma, mais pour le temps

*   **Création directe** : `E` puis un clic pose un événement, `P` puis un glissement trace une période. Double-clic pour renommer.
*   **Manipulation naturelle** : déplacer un événement change sa date (infobulle en direct + aimantation sur les années rondes, `⌥` pour désactiver). Tirer le bord d'une période change sa durée. Glisser verticalement change de bande.
*   **Clic droit partout** : sur un élément, une sélection, une bande, l'axe ou le vide, un menu propose ce qui convient : couleur, remplissage, image, conversion événement ↔ période, sélection de tout ce qui suit, coupure de l'axe à cet endroit…
*   **Organisation** : bandes (*lanes*) nommées et colorées (ex. *Politique*, *Arts*, *Sciences*), réordonnables, repliables. Plan (*outline*) et recherche intégrés.
*   **Mise en page automatique** : les étiquettes s'empilent sans se chevaucher, et un libellé trop long passe à la ligne dans son cartouche. Besoin de forcer une position ? Épinglez la rangée.
*   **Précision historique** : dates approximatives (`v. 800`), bords flous, trois formes de période (barre, accolade, flèche).
*   **Modèles** : des frises prêtes à adapter, du CM1 à la 3ᵉ.

### 2. Habiller — neuf dessins, vingt styles, et le vôtre

<p align="center">
  <img src="assets/readme/representations.webp" width="900" alt="La même frise en axe central, colonne, serpentin, cadran, spirale, vignettes, fleuve et tableau" />
</p>

*   **Neuf représentations** de la même frise : bandes, axe central, colonne, serpentin, cadran, spirale, vignettes, **fleuve** (les périodes sont ses courants) et **tableau** (bandes × tranches de temps, pour comparer). Toutes se modifient, se projettent et s'impriment.
*   **Vingt styles prêts à l'emploi** : Pop art, Néon, Enluminure, Plan d'architecte, Art déco, Faïence… Un clic change tout. « Surprends-moi » tire un mélange toujours lisible.
*   **Votre style** : papier, encre, motif, fontes, palette, angles, contours, ombre, repères. Gardez-le, réutilisez-le sur une autre frise.
*   **Images** : sur un élément (taille, forme, cadre photo, teinte sépia ou deux encres, crédit) ou en fond de toute la frise. Déposez-les, collez-les, ou laissez-les créer l'événement.

### 3. Projeter — le mode Présentation

Passez en plein écran, sans chrome. Parcourez la frise au clavier (`←` / `→`), une fiche par élément avec zoom fluide. Activez **Révéler** : la frise démarre vide et les éléments apparaissent un par un, au rythme de votre cours — comme si vous la dessiniez au tableau.

### 4. Raconter — le film

La frise devient une vidéo (MP4, WebM) ou un GIF, fabriqué sur votre appareil. **Neuf mises en scène**, chacune avec sa caméra : visite guidée, dévoilement, traversée, documentaire, grand recul, à rebours, projecteur, actualités d'époque, bande dessinée.

### 5. Faire travailler — le mode Fiche élève

C'est le super-pouvoir pédagogique hérité (et décuplé) de [micetf.fr/frise](https://micetf.fr/frise/) :

*   Masquer **le libellé**, **la date**, ou **les deux** — par élément ou en un clic pour toute la frise.
*   **Masquer la moitié au hasard** pour une évaluation différenciée en une seconde.
*   **Afficher le corrigé** : la frise complète, sans toucher à vos masques.
*   À l'export, tout est conservé : la fiche + le corrigé dans le même PDF (prêt pour un recto/verso), ou une **fiche à découper** (frise vide + étiquettes mélangées à replacer).

> **Principe cardinal** : masquer ne modifie jamais le document. Un bouton suffit pour tout restaurer.

### 6. Interroger — le mode Quiz

Les étiquettes quittent la frise ; les élèves les remettent en place, au tableau ou au clavier. Le même quiz s'exporte en page web autocorrigée, pour la maison.

### 7. Partager — un lien, un QR code

La frise entière tient dans le lien : aucun serveur ne la reçoit. Projetez le QR code, les élèves l'ouvrent sur leur tablette, en lecture seule. Vous choisissez ce qui part : la frise, la fiche élève (libellés masqués effacés du lien) ou le quiz seul. Un lien envoyé ne peut plus être retiré.

### 8. Chercher — Wikidata

« Louis XIV », et la période s'insère avec ses dates, son portrait et sa licence. Seul le texte de votre recherche part vers Wikidata, jamais votre frise.

### 9. Relire — avant d'imprimer

Éléments hors de l'axe, doublons, libellés oubliés : la **relecture** les liste, un clic y mène. Elle ne juge pas les dates, seulement la mise en forme.

### 10. Réunir — la frise de la classe

Chaque groupe rend son fichier ou son lien ; déposez-les tous ensemble. Une bande par groupe, un axe commun, et les dates sur lesquelles deux groupes ne s'accordent pas ressortent.

### 11. Travailler avec un agent — application de bureau, expérimental

Claude Code, Codex, Mistral Vibe ou un autre agent MCP modifie la frise ouverte, sous vos yeux : ajouter des événements, changer le style, relire. Le bouton ✦ en bas de la fenêtre donne la commande à copier. L'accès est coupé au départ, limité à votre ordinateur et protégé par une clé ; chaque action s'annule d'un `⌘Z`.

Sans l'application de bureau, un assistant IA peut aussi écrire un fichier `.krono` à partir de la notice `SKILL.md`, à télécharger au même endroit.

### 12. Importer / Exporter — sans friction

| Entrée | Sortie |
|---|---|
| **Fichier `.krono`** (format natif) | **PDF vectoriel** — A4/A3, portrait/paysage, frise murale paginée (recouvrement 1 cm + repères de coupe) |
| **Export MiCetF** (migration en un dépôt de fichier, couleurs converties) | **Page web interactive** autonome (`.html` unique, offline, navigable) |
| **CSV / TSV** ou **collage direct** depuis Excel/Sheets (`date; libellé; description`) | **SVG** et **PNG** 1×/2×/3× (fond transparent optionnel) |
| | **Texte** (lecteur d'écran, braille, copier-coller) et **tableau `.csv`** que KronoFrise sait relire |
| | **Cartes à réviser** recto/verso, 8 ou 10 par page A4 |
| *Dates intelligentes* : `1515`, `-52`, `14/07/1789`, `v. 800`, `XVIᵉ siècle` | *Fidélité garantie* : tous les exports passent par la même scène que l'écran |

Les lignes illisibles à l'import sont signalées sans bloquer le reste, et tout import est annulable (`⌘Z`).

---

## 🧭 Comment ça marche — les 4 concepts à comprendre

```
  Bande « Politique »  ───────────────────────────────────────────
  │  ┌───────────────┐         ● Sacre de Napoléon
  │  │  Consulat     │         │ 1804
  │  └───────────────┘         │
 ═╪════╪════╪════╪════╪════╪═══╪══╪════╪════╪════╪═══════════════  ← l'axe
  1795      1800           1805    1810
         ⫽  coupure (axe élastique)
```

| Concept | Rôle | Exemple |
|---|---|---|
| **Événement** | Un point dans le temps | *14 juillet 1789 — Prise de la Bastille* |
| **Période** | Une durée (barre, accolade ou flèche) | *1804 – 1814 : Premier Empire* |
| **Bande** | Une ligne horizontale qui regroupe | *Politique*, *Arts*, *Sciences* |
| **Axe élastique** | L'échelle du temps, découpée en segments de densités différentes | 4 segments pour *grandes-periodes.krono* : -3 000 000 → 2026, Préhistoire tassée, époque contemporaine dilatée |

**L'axe élastique** est la signature de KronoFrise : une frise de la Préhistoire à nos jours est impossible en linéaire. Découpez l'axe en jusqu'à 8 segments, chacun avec sa propre largeur relative. Entre deux segments, une coupure ⫽ apparaît — faites-la glisser pour redistribuer l'espace, double-cliquez pour la modifier ou la supprimer.

---

## 🚀 Démarrer en 30 secondes

### Dans le navigateur

Ouvrez **[kronofrise.vercel.app](https://kronofrise.vercel.app)**. Rien à installer ; l'application s'installe aussi depuis le navigateur et fonctionne hors ligne.

### Application de bureau

La première version, **0.1.0**, est disponible pour **macOS**, **Windows** et **Linux** : barre de menus, fichiers `.krono` ouverts d'un double-clic, enregistrement en place, documents récents, dépôt de fichiers, et l'accès des agents (expérimental).

**[Télécharger la dernière version](https://github.com/kilianvivien/KronoFrise/releases/latest)**

| Système | Fichier | Au premier lancement |
|---|---|---|
| **macOS** 13 ou plus récent (Apple Silicon et Intel) | `.dmg` | Essayez d'ouvrir l'application, puis *Réglages Système → Confidentialité et sécurité → Ouvrir quand même* |
| **Windows** (64 bits) | `-setup.exe` | Si SmartScreen s'affiche : *Informations complémentaires → Exécuter quand même* |
| **Linux** (64 bits) | `.AppImage`, `.deb` ou `.rpm` | AppImage : `chmod +x` sur le fichier |

Ces avertissements viennent de ce que l'application n'a pas encore de certificat d'éditeur. La mise à jour automatique est prête mais [pas encore activée](docs/updates.md) : d'ici là, les nouvelles versions se téléchargent au même endroit.

Pour la construire soi-même, avec [Rust](https://rustup.rs) et les [prérequis de Tauri](https://v2.tauri.app/start/prerequisites/) :

```bash
pnpm install
```

```bash
pnpm desktop:build
```

Ce qui reste à vérifier sur un Mac : [`docs/macos-checklist.md`](docs/macos-checklist.md).

### Depuis les sources

```bash
pnpm install
pnpm dev
```

Ouvrez http://localhost:5173 — `/` est l'éditeur, `/?fixtures` affiche la galerie de contrôle.

> **Raccourcis qui changent tout** : `E` armer un événement · `P` armer une période · `⌘Z` / `⇧⌘Z` annuler/refaire · `⌘D` dupliquer · flèches pour décaler d'un cran (`⇧` ×10) · `Espace` + glisser pour naviguer · `⌘K` toutes les commandes · `⌘F` trouver un élément · `⌘1` / `⌘2` basculer plan/inspecteur.

À la première ouverture, un accueil animé présente l'essentiel en sept étapes. Le bouton « ? », en bas à droite, le rouvre.

### Commandes disponibles

| Commande | Effet |
|---|---|
| `pnpm dev` | Serveur de développement Vite |
| `pnpm test` | Suite Vitest (noyau, échelle, mise en page, rendu, export PDF) |
| `pnpm e2e` | Tests de fumée Playwright dans Chromium (`pnpm exec playwright install chromium` la première fois) |
| `pnpm lint` | ESLint avec règles de frontière `core`/`layout` et `platform` (Tauri) |
| `pnpm build` | Vérification TypeScript + build de production |
| `pnpm desktop:dev` | Application de bureau (Tauri), en développement. Demande [Rust](https://rustup.rs) |
| `pnpm desktop:build` | Application de bureau installable, non signée |
| `pnpm fixtures:emit` | Régénère les `.krono` depuis les fixtures TypeScript |
| `pnpm samples` | Exporte les fixtures en PDF, SVG et page web (contrôle visuel) |

### Prérequis

Node.js ≥ 20, [pnpm](https://pnpm.io/) ≥ 9.

---

## 🎨 Thèmes & palette

Douze thèmes, dont :

*   **Manuel scolaire** — clair, sobre, prêt à imprimer (défaut)
*   **Craie** et **Nuit étoilée** — fonds sombres, pour la projection
*   **Parchemin**, **Papier découpé**, **Atlas** — des papiers dessinés
*   **Journal** — noir & blanc ultra-contrasté, **résiste à la photocopieuse**

Les vingt styles prêts à l'emploi et vos réglages s'ajoutent par-dessus.

La palette d'éléments compte 12 couleurs (*Brique, Ocre, Blé, Olive, Forêt, Canard, Ardoise, Encre, Prune, Lie-de-vin, Terre, Pierre*) + 5 teintes figées pour les grandes périodes officielles. Chaque couleur dérive de façon déterministe son fond (`tint`) et son encre (`ink`) — lisibilité 4.5:1 garantie. Une couleur libre (`#RRGGBB`) est possible ; son encre est calculée de la même façon.

---

## 📦 Le format `.krono`

Un fichier `.krono` est un JSON versionné (`krono/1`), lisible et durable :

*   Dates en **année astronomique** (`1` = an 1, `0` = 1 av. J.-C.) avec précision optionnelle mois/jour + drapeau `circa`.
*   Axe à segments pondérés, bandes, événements/périodes, pédagogie (masques), et, s'il y a lieu, représentation, style et image de fond.
*   Images embarquées en data-URL (max 512 px, ≤ 20 Mo par document).

> Toute la doc du format, les invariants et les contrats `core/` sont dans [`docs/format.md`](docs/format.md).

---

## 🏗️ Architecture technique

```
src/
├── core/       modèle de document, dates, schéma zod, commandes, historique,
│               pédagogie, importateurs (MiCetF, CSV), fixtures
├── layout/     échelle segmentée (temps ⇄ pixels), graduations, moteur de mise en page
├── renderer/   SceneGraph → SVG (écran et export headless)
├── figures/    les huit autres représentations, en listes de marques
├── film/       mises en scène, caméra et encodage vidéo
├── export/     PDF vectoriel, page web interactive, SVG, PNG, pagination
├── themes/     thèmes, styles prêts à l'emploi et motifs, en données pures
├── platform/   ce qui change entre le web et le bureau (fichiers, menus, agents)
├── agent/      outils MCP offerts aux agents, et notice SKILL.md
├── shared/     chaînes et palette pures, sans dépendance à l'interface
├── ui/         éditeur, interactions, jetons, entrées chaînes/palette
└── store/      store zustand, commandes, autosauvegarde IndexedDB, fichiers
src-tauri/      coquille de bureau en Rust : fenêtre, menus, fichiers, serveur MCP local
```

**La frontière sacrée** — appliquée par ESLint — : `core/` et `layout/` n'importent jamais React, le DOM ou les couches supérieures.

```
render(layout(document))            // à l'écran
renderToSvgString(layout(document)) // à l'export — même scène, même fidélité
```

*   Autosauvegarde continue dans IndexedDB (document + pile d'annulation, vignette 400 px).
*   Ouvrir/Enregistrer via File System Access API (fallback téléchargement/upload).
*   Pile d'annulation de 200 commandes, chaque geste = une entrée.

---

## 🗺️ État & feuille de route

| Étape | Contenu | État |
|---|---|---|
| **Éditeur** | Canevas, bandes, axe élastique, thèmes, annulation, autosauvegarde | ✅ |
| **Classe** | Fiche élève, présentation, quiz, liens et QR codes, relecture, frise collective | ✅ |
| **Apparence** | Neuf représentations, vingt styles, styles personnels, images, film | ✅ |
| **Accès** | Clavier complet, lecteur d'écran, hors ligne (PWA) | ✅ |
| **Bureau** | Application Tauri pour macOS, Windows et Linux | ✅ 0.1.0, première version ; vérifications sur Mac en cours |
| **Agents** | Modification en direct par un agent (MCP) | 🧪 expérimental, bureau seulement |
| **Distribution** | Signature, notarisation, mises à jour automatiques | 🔜 |
| **Plus tard** | Plusieurs fenêtres, Coup d'œil (Quick Look), export PPTX | 💡 |

---

## 📚 Documentation

| Document | Pour qui | Ce qu'il tranche |
|---|---|---|
| [`PLAN.md`](PLAN.md) | Vision produit & jalons | Quoi, quand, et avec quelles règles |
| [`DESIGN.md`](DESIGN.md) | Toute décision visuelle | Jetons, métriques, états, microcopie |
| [`docs/format.md`](docs/format.md) | Contrat `core/` | Format `.krono`, commandes, importateurs, fixtures |
| [`PLAN-v2.md`](PLAN-v2.md) | Application de bureau et fonctions v2 | Architecture, étapes, risques |
| [`docs/macos-checklist.md`](docs/macos-checklist.md) | Application de bureau | Ce qui reste à vérifier sur un Mac |
| [`docs/verification-v2-features.md`](docs/verification-v2-features.md) | Fonctions v2 | Ce qui a été vérifié, et ce qui ne l'a pas été |
| [`docs/spec-gaps.md`](docs/spec-gaps.md) | Points laissés ouverts | Comment chaque ambiguïté a été résolue |

---

## 🤝 Contribuer

Les contributions sont bienvenues — lisez d'abord `PLAN.md §8` (règles pour l'agent implémenteur, valables aussi pour un humain) :

1.  Pas de Tailwind / librairie UI — CSS Modules + jetons de `DESIGN.md`.
2.  Pas de hex en dehors de `tokens.css` / `palette.ts`, pas de chaîne en dehors de `strings.ts`.
3.  Dépendances en liste fermée (voir `PLAN.md §8.4`) — proposer avant d'ajouter.
4.  `core/` et `layout/` restent purs (jamais de React/DOM).
5.  Un commit = une feature ou un fix, tests à l'appui.

```bash
pnpm lint && pnpm test && pnpm build && pnpm e2e  # doit passer avant toute PR
```

---

## 📄 Licence

Apache 2.0 — voir [`LICENSE`](LICENSE). KronoFrise appartient à ses utilisateurs : vos frises sont vos fichiers.

---

<p align="center">
  <em>Fait avec terre cuite, rigueur typographique et amour de l'Histoire.</em><br/>
  <strong>KronoFrise</strong> — <em>Figma-level editing comfort, purpose-built for chronology.</em>
</p>
