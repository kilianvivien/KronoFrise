//! Les mises à jour, prises dans les publications GitHub — docs/updates.md.
//!
//! Trois temps, que l'interface enchaîne : chercher, télécharger, installer.
//! Rien ne redémarre sans elle : elle seule sait si la frise est enregistrée.
//! Sans clé publique dans `tauri.conf.json`, tout ceci reste éteint.

use std::sync::{Mutex, MutexGuard, PoisonError};

use tauri::{AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::files::message;

#[derive(Default)]
pub struct Updates {
    found: Mutex<Option<Update>>,
    /// téléchargée, et sa signature vérifiée
    ready: Mutex<Option<(Update, Vec<u8>)>>,
}

fn lock<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(PoisonError::into_inner)
}

/// Une clé publique est-elle configurée ?
#[tauri::command]
pub fn updates_enabled(app: AppHandle) -> bool {
    app.config()
        .plugins
        .0
        .get("updater")
        .and_then(|updater| updater.get("pubkey"))
        .and_then(|key| key.as_str())
        .is_some_and(|key| !key.trim().is_empty())
}

/// Le numéro d'une version plus récente, s'il y en a une.
#[tauri::command]
pub async fn updates_check(
    app: AppHandle,
    updates: State<'_, Updates>,
) -> Result<Option<String>, String> {
    let found = app
        .updater()
        .map_err(message)?
        .check()
        .await
        .map_err(message)?;
    let version = found.as_ref().map(|update| update.version.clone());
    *lock(&updates.found) = found;
    Ok(version)
}

/// Télécharge la version trouvée. Une signature qui ne concorde pas est une erreur.
#[tauri::command]
pub async fn updates_download(updates: State<'_, Updates>) -> Result<(), String> {
    let update = lock(&updates.found)
        .clone()
        .ok_or("aucune mise à jour trouvée")?;
    let bytes = update.download(|_, _| {}, || {}).await.map_err(message)?;
    *lock(&updates.ready) = Some((update, bytes));
    Ok(())
}

/// Installe puis relance. Sous Windows, l'installeur ferme et relance lui-même.
#[tauri::command]
pub async fn updates_install(app: AppHandle, updates: State<'_, Updates>) -> Result<(), String> {
    {
        let ready = lock(&updates.ready);
        let (update, bytes) = ready.as_ref().ok_or("aucune mise à jour prête")?;
        update.install(bytes).map_err(message)?;
    }
    app.restart()
}
