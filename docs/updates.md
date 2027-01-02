# Mises à jour automatiques de l'application de bureau

Tout est en place dans le code, mais **éteint** : il manque la clé de signature.
Tant que `plugins.updater.pubkey` est vide dans `src-tauri/tauri.conf.json`,
l'application ne cherche rien, n'affiche aucun article de menu, et les
publications se construisent comme avant.

## Ce qu'il reste à faire

1. **Créer la clé**, une seule fois, hors du dépôt. Choisissez un mot de passe.

   ```bash
   pnpm tauri signer generate -w ~/.tauri/kronofrise.key
   ```

2. **Garder une copie** de `kronofrise.key` et du mot de passe dans un
   gestionnaire de mots de passe. Perdue, la clé ne se refait pas : les
   applications déjà installées refuseraient toute mise à jour, et il faudrait
   les réinstaller à la main. Volée, elle permettrait de signer une fausse version.
3. **La moitié publique** : coller le contenu de `~/.tauri/kronofrise.key.pub`
   dans `plugins.updater.pubkey` de `src-tauri/tauri.conf.json`. Elle n'est pas secrète.
4. **La moitié privée** : dans GitHub, *Settings → Secrets and variables →
   Actions*, créer `TAURI_SIGNING_PRIVATE_KEY` (le contenu de `kronofrise.key`)
   et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.
5. **Publier une version** : augmenter `version` dans `tauri.conf.json` et
   `Cargo.toml`, pousser l'étiquette `vX.Y.Z`, essayer le brouillon, le publier.

Une seule des deux moitiés configurée arrête la publication avec une explication.

La version 0.1.0 ne sait pas se mettre à jour. Ses utilisateurs installeront à la
main la première version signée ; les suivantes arriveront seules.

Cette clé n'est **pas** le certificat d'éditeur d'Apple ou de Microsoft : les
avertissements du premier lancement restent jusqu'à la phase 4 de PLAN-v2.md.

## Comment cela marche

- `release.yml` signe chaque installeur, et `scripts/updater-manifest.ts` écrit
  `latest.json`, joint à la publication : la version, l'adresse et la signature
  de chaque fichier.
- L'application lit `releases/latest/download/latest.json`. Un **brouillon** ou une
  **préversion** n'y paraît pas : publier est ce qui distribue. Retirer une
  publication arrête la distribution, sans revenir en arrière chez ceux qui l'ont.
- Elle cherche dix secondes après le lancement, puis toutes les douze heures, sauf
  si l'on décoche « Chercher automatiquement les mises à jour » dans l'article de
  menu « Rechercher les mises à jour… » (menu KronoFrise sous macOS, Aide ailleurs).
- Télécharger et redémarrer se demandent, l'un puis l'autre. La frise est
  enregistrée avant ; si elle ne peut pas l'être, rien ne s'installe.
- La signature est vérifiée avant l'installation, et porte le numéro de version
  (`requireSignedVersion`) : un `latest.json` falsifié ne peut pas faire passer
  une vieille version pour une neuve.

| Morceau | Fichier |
|---|---|
| Chercher, télécharger, installer | `src-tauri/src/updates.rs` |
| Quand le faire, et dans quel ordre | `src/store/updates.ts` |
| Invite et boîte de dialogue | `src/ui/Updates.tsx` |
| Options de construction signée | `src-tauri/updater.conf.json` |
