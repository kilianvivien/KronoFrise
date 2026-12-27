# Vérification — fonctions v2 et refonte de l'interface

27 décembre 2026. Ce qui a été vérifié, comment, et ce qui ne l'a pas été.

## Vérifié

| Quoi | Comment |
|---|---|
| Palette ⌘K et recherche ⌘F | Tests unitaires et Playwright |
| Lien de partage : aller-retour, lien abîmé, copie modifiable | Tests unitaires et Playwright |
| QR code | 28 codes de tailles variées relus par ZXing |
| Quiz à la souris et au clavier, score | Playwright |
| Quiz HTML exporté, hors connexion | Playwright, sur le fichier produit |
| Wikidata | Tests unitaires et Playwright, **réponses simulées** |
| Rangées, chiffres tabulaires | Tests unitaires |
| Relecture, réunion de frises, texte, tableau, cartes | Tests unitaires et Playwright ; pages des cartes relues en image |
| Aller-retour du tableau | Trois frises de référence exportées puis réimportées |
| Interface | Captures avant / après : clair, sombre, neutre ; 1 400, 1 160, 820 et 390 px |

## Non vérifié

- **Wikidata en vrai.** Le réseau de l'environnement de travail bloque
  `www.wikidata.org` et Wikimedia Commons. Le critère de sortie (« Jules
  César », les acteurs de la Révolution en moins de deux minutes) reste à
  passer sur une vraie connexion.
- **Le QR code avec un vrai téléphone**, projeté au fond d'une classe. Une frise
  de vingt éléments donne un code dense : c'est le point le plus fragile.
- **Les cartes sur une vraie imprimante recto/verso** : le miroir est vérifié par
  le calcul, pas sur papier.
- **Le tableau dans Excel ou LibreOffice** : relu par KronoFrise seulement.
- **Safari et iPad réels.** Tout a été vu dans Chromium, écran tactile émulé.
- **L'impression** après le resserrement des rangées : le PDF passe par la même
  scène, mais aucune feuille n'a été imprimée.

## Taille

Quiz, partage, Wikidata et réunion de frises se chargent à leur première ouverture. Le fichier
principal pèse 573 ko (183 ko compressé).
