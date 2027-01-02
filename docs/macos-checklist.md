# À vérifier sur un Mac

Le code de bureau a été écrit et essayé sous Linux. Ces points ne se voient que
sur macOS. Prérequis : Xcode (outils en ligne de commande), Rust, Node 24, pnpm.

```bash
pnpm install
```

```bash
pnpm desktop:dev
```

- **Menus** : chaque raccourci agit une seule fois (⌘Z, ⌘S, ⌘D, ⌘K) ; Annuler s’applique au texte dans un champ.
- **Fenêtre** : boutons rouge, orange et vert bien placés dans la barre, qui déplace la fenêtre ; double-clic pour agrandir ; taille retrouvée au lancement.
- **Finder** : double-clic sur un `.krono`, application fermée puis ouverte ; dépôt sur l’icône du Dock ; documents récents.
- **Enregistrer** : ⌘S réécrit le fichier, le point « modifié » apparaît puis disparaît, la question se pose à la fermeture. Quitter depuis le Dock ou à la fermeture de session ne la pose pas : vérifier que l’enregistrement automatique rend tout.
- **Dépôts** : image sur un élément, image dans le vide, `.krono` et CSV sur la fenêtre.
- **Clic droit** : Ctrl + clic et clic à deux doigts ouvrent le menu de KronoFrise, jamais « Recharger ».
- **Impression**, présentation en plein écran, film exporté et relu dans QuickTime.
- **Agents** : Claude Code modifie la frise alors que la fenêtre est cachée ou en arrière-plan.
- **Mises à jour**, une fois la clé configurée (docs/updates.md) : l’invite paraît, « Redémarrer » rend la frise telle qu’elle était, dans la nouvelle version.
- **Animations** : changement de style (ouverture en cercle), dans le WebKit de la plus ancienne version de macOS visée.

Puis la distribution : `pnpm desktop:build --target universal-apple-darwin`,
signature avec un compte développeur Apple, notarisation, essai sur un autre Mac.
