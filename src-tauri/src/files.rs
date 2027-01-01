//! Lire et écrire — PLAN-v2.md §3.4.
//!
//! L'interface n'a aucun accès général au disque. Elle ne touche que des
//! fichiers que l'utilisateur a désignés : par un sélecteur, un double-clic,
//! un dépôt sur la fenêtre, ou le menu « Ouvrir récent ». `Files` retient ces
//! autorisations ; tout autre chemin est refusé, même demandé par la page.

use std::collections::HashMap;
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::sync::{Mutex, MutexGuard};
use std::time::SystemTime;

use serde::Serialize;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, State, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, FilePath};
use tauri_plugin_opener::OpenerExt;

/// Même plafond que `MAX_FILE_BYTES` (store/fileIO.ts), vérifié avant de lire.
const MAX_FILE_BYTES: u64 = 20 * 1024 * 1024;
const MAX_RECENTS: usize = 10;
const DOCUMENT: &str = "krono";
/// Ce que « Ouvrir… » accepte : la frise, et les imports de docs/format.md §8.
const READABLE: [&str; 5] = [DOCUMENT, "json", "csv", "tsv", "txt"];

/// Codes que `platform/tauri.ts` traduit ; tout le reste est un message du système.
const TOO_LARGE: &str = "too-large";
const DENIED: &str = "denied";

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct RawFile {
    name: String,
    text: String,
    /// None quand il ne faut pas y réécrire : un import garde son original.
    path: Option<PathBuf>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct FileRef {
    name: String,
    path: PathBuf,
}

#[derive(Serialize)]
#[serde(tag = "status", rename_all = "lowercase")]
pub enum Saved {
    Cancelled,
    /// Le fichier a changé sur le disque depuis qu'on l'a lu.
    Conflict,
    #[serde(rename = "saved")]
    Written {
        file: FileRef,
    },
}

#[derive(Default)]
struct Inner {
    /// Documents où l'on peut réécrire, avec leur date au dernier passage.
    granted: HashMap<PathBuf, Option<SystemTime>>,
    recents: Vec<PathBuf>,
    opened: Vec<PathBuf>,
    dropped: Vec<PathBuf>,
    export: Option<PathBuf>,
    exported: Option<PathBuf>,
}

pub struct Files {
    inner: Mutex<Inner>,
    store: PathBuf,
}

impl Files {
    pub fn load(store: PathBuf) -> Self {
        let recents = fs::read(&store)
            .ok()
            .and_then(|bytes| serde_json::from_slice(&bytes).ok())
            .unwrap_or_default();
        Files {
            inner: Mutex::new(Inner {
                recents,
                ..Inner::default()
            }),
            store,
        }
    }

    fn lock(&self) -> MutexGuard<'_, Inner> {
        // Un verrou empoisonné ne protège ici aucun invariant fragile.
        self.inner
            .lock()
            .unwrap_or_else(|poisoned| poisoned.into_inner())
    }

    pub fn set_opened(&self, paths: Vec<PathBuf>) {
        self.lock()
            .opened
            .extend(paths.into_iter().filter(|path| is_readable(path)));
    }

    pub fn set_dropped(&self, paths: &[PathBuf]) {
        self.lock().dropped = paths.to_vec();
    }

    /// Lit un fichier que l'utilisateur a désigné, et retient un `.krono`.
    fn read(&self, path: &Path) -> Result<RawFile, String> {
        let bytes = read_capped(path)?;
        let document = has_extension(path, DOCUMENT);
        if document {
            self.remember(path);
        }
        Ok(RawFile {
            name: name_of(path),
            text: decode(&bytes),
            path: document.then(|| path.to_path_buf()),
        })
    }

    /// Autorise la réécriture et place le fichier en tête des récents.
    fn remember(&self, path: &Path) {
        let mut inner = self.lock();
        inner.granted.insert(path.to_path_buf(), modified(path));
        inner.recents.retain(|recent| recent != path);
        inner.recents.insert(0, path.to_path_buf());
        inner.recents.truncate(MAX_RECENTS);
        self.persist(&inner.recents);
    }

    /// Une liste perdue n'empêche pas de travailler : l'échec est sans suite.
    fn persist(&self, recents: &[PathBuf]) {
        if let Some(parent) = self.store.parent() {
            let _ = fs::create_dir_all(parent);
        }
        if let Ok(json) = serde_json::to_vec(recents) {
            let _ = fs::write(&self.store, json);
        }
    }

    fn write(&self, path: &Path, text: &str) -> Result<FileRef, String> {
        write_atomic(path, text.as_bytes()).map_err(message)?;
        self.remember(path);
        Ok(FileRef {
            name: name_of(path),
            path: path.to_path_buf(),
        })
    }
}

/* ---- ouvrir ---- */

#[tauri::command]
pub async fn open_documents(
    app: AppHandle,
    window: WebviewWindow,
    label: String,
    multiple: bool,
) -> Result<Vec<RawFile>, String> {
    let dialog = app
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter(label, &READABLE);
    let picked = if multiple {
        dialog.blocking_pick_files().unwrap_or_default()
    } else {
        dialog.blocking_pick_file().into_iter().collect()
    };
    let files = app.state::<Files>();
    if multiple {
        // « Réunir » ne fait que lire : ces fichiers ne sont pas des documents ouverts.
        return local(picked)
            .iter()
            .map(|path| {
                Ok(RawFile {
                    name: name_of(path),
                    text: decode(&read_capped(path)?),
                    path: None,
                })
            })
            .collect();
    }
    local(picked).iter().map(|path| files.read(path)).collect()
}

/// Relève, une seule fois, les fichiers ouverts depuis l'extérieur.
#[tauri::command]
pub async fn take_opened(files: State<'_, Files>) -> Result<Vec<RawFile>, String> {
    let paths = std::mem::take(&mut files.lock().opened);
    paths.iter().map(|path| files.read(path)).collect()
}

#[tauri::command]
pub async fn open_recent(files: State<'_, Files>, path: PathBuf) -> Result<RawFile, String> {
    if !files.lock().recents.contains(&path) {
        return Err(DENIED.into());
    }
    files.read(&path)
}

/// Le dernier document ouvert ou enregistré : au lancement, l'interface s'en
/// sert pour relier à son fichier la frise qu'elle restaure.
#[tauri::command]
pub async fn last_document(files: State<'_, Files>) -> Result<Option<RawFile>, String> {
    let last = files.lock().recents.first().cloned();
    Ok(last.and_then(|path| files.read(&path).ok()))
}

#[tauri::command]
pub async fn recent_documents(files: State<'_, Files>) -> Result<Vec<FileRef>, String> {
    let recents = files.lock().recents.clone();
    Ok(recents
        .into_iter()
        .filter(|path| path.exists())
        .map(|path| FileRef {
            name: name_of(&path),
            path,
        })
        .collect())
}

#[tauri::command]
pub async fn clear_recents(app: AppHandle, files: State<'_, Files>) -> Result<(), String> {
    {
        let mut inner = files.lock();
        inner.recents.clear();
        files.persist(&inner.recents);
    }
    crate::window::clear_system_recents(&app);
    Ok(())
}

/* ---- enregistrer ---- */

#[tauri::command]
pub async fn save_document(
    app: AppHandle,
    window: WebviewWindow,
    text: String,
    label: String,
    suggested: String,
    path: Option<PathBuf>,
    overwrite: bool,
) -> Result<Saved, String> {
    let files = app.state::<Files>();
    let target = match path {
        Some(path) => {
            let seen = match files.lock().granted.get(&path) {
                Some(seen) => *seen,
                None => return Err(DENIED.into()),
            };
            let now = modified(&path);
            if !overwrite && now.is_some() && now != seen {
                return Ok(Saved::Conflict);
            }
            path
        }
        None => {
            let picked = app
                .dialog()
                .file()
                .set_parent(&window)
                .add_filter(label, &[DOCUMENT])
                .set_file_name(suggested)
                .blocking_save_file();
            match picked.and_then(|path| path.into_path().ok()) {
                Some(path) => with_extension(path, DOCUMENT),
                None => return Ok(Saved::Cancelled),
            }
        }
    };
    let file = files.write(&target, &text)?;
    crate::window::note_recent(&app, &target);
    Ok(Saved::Written { file })
}

/* ---- exporter ---- */

/// Choisit l'emplacement ; les octets suivent par `write_export`, en binaire.
#[tauri::command]
pub async fn choose_export(
    app: AppHandle,
    window: WebviewWindow,
    suggested: String,
    label: String,
    extension: String,
) -> Result<bool, String> {
    let picked = app
        .dialog()
        .file()
        .set_parent(&window)
        .add_filter(label, &[extension.as_str()])
        .set_file_name(suggested)
        .blocking_save_file()
        .and_then(|path| path.into_path().ok())
        .map(|path| with_extension(path, &extension));
    let chosen = picked.is_some();
    app.state::<Files>().lock().export = picked;
    Ok(chosen)
}

#[tauri::command]
pub async fn write_export(files: State<'_, Files>, request: Request<'_>) -> Result<(), String> {
    // L'emplacement ne sert qu'une fois.
    let path = files.lock().export.take().ok_or(DENIED)?;
    write_atomic(&path, raw_body(&request)?).map_err(message)?;
    files.lock().exported = Some(path);
    Ok(())
}

#[tauri::command]
pub async fn reveal_export(app: AppHandle, files: State<'_, Files>) -> Result<(), String> {
    let path = files.lock().exported.clone().ok_or(DENIED)?;
    app.opener().reveal_item_in_dir(path).map_err(message)
}

/* ---- déposer ---- */

#[tauri::command]
pub async fn dropped_files(files: State<'_, Files>) -> Result<Vec<String>, String> {
    Ok(files
        .lock()
        .dropped
        .iter()
        .map(|path| name_of(path))
        .collect())
}

fn dropped(files: &Files, index: usize) -> Result<PathBuf, String> {
    files
        .lock()
        .dropped
        .get(index)
        .cloned()
        .ok_or_else(|| DENIED.into())
}

/// Le fichier déposé devient le document ouvert.
#[tauri::command]
pub async fn dropped_document(files: State<'_, Files>, index: usize) -> Result<RawFile, String> {
    files.read(&dropped(&files, index)?)
}

/// Le contenu brut : une image sur un événement, un fichier dans un dialogue.
#[tauri::command]
pub async fn dropped_bytes(files: State<'_, Files>, index: usize) -> Result<Response, String> {
    Ok(Response::new(read_capped(&dropped(&files, index)?)?))
}

/* ---- outils ---- */

pub fn raw_body<'a>(request: &'a Request<'_>) -> Result<&'a [u8], String> {
    match request.body() {
        InvokeBody::Raw(bytes) => Ok(bytes),
        InvokeBody::Json(_) => Err("corps binaire attendu".into()),
    }
}

pub fn message(error: impl std::fmt::Display) -> String {
    error.to_string()
}

fn local(picked: Vec<FilePath>) -> Vec<PathBuf> {
    picked
        .into_iter()
        .filter_map(|path| path.into_path().ok())
        .collect()
}

fn name_of(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default()
}

fn has_extension(path: &Path, extension: &str) -> bool {
    path.extension()
        .is_some_and(|found| found.eq_ignore_ascii_case(extension))
}

fn is_readable(path: &Path) -> bool {
    READABLE
        .iter()
        .any(|extension| has_extension(path, extension))
}

/// « Ma frise v1.2 » devient « Ma frise v1.2.krono », jamais « Ma frise v1.krono ».
fn with_extension(path: PathBuf, extension: &str) -> PathBuf {
    let extension = extension.trim_start_matches('.');
    if has_extension(&path, extension) {
        return path;
    }
    let mut name = path.into_os_string();
    name.push(".");
    name.push(extension);
    name.into()
}

fn modified(path: &Path) -> Option<SystemTime> {
    fs::metadata(path)
        .and_then(|metadata| metadata.modified())
        .ok()
}

fn read_capped(path: &Path) -> Result<Vec<u8>, String> {
    if fs::metadata(path).map_err(message)?.len() > MAX_FILE_BYTES {
        return Err(TOO_LARGE.into());
    }
    fs::read(path).map_err(message)
}

/// Comme `File.text()` dans un navigateur : UTF-8, sans marque d'ordre.
fn decode(bytes: &[u8]) -> String {
    let bytes = bytes.strip_prefix(b"\xEF\xBB\xBF").unwrap_or(bytes);
    String::from_utf8_lossy(bytes).into_owned()
}

/// Écrit à côté, puis remplace : une coupure de courant laisse l'ancien
/// fichier ou le nouveau, jamais une moitié.
fn write_atomic(path: &Path, bytes: &[u8]) -> io::Result<()> {
    // À travers un lien symbolique, c'est le vrai fichier qu'on remplace.
    let target = fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    let folder = target.parent().ok_or(io::ErrorKind::InvalidInput)?;
    let temporary = folder.join(format!(".{}.{}.tmp", name_of(&target), std::process::id()));
    let written = fs::File::create(&temporary)
        .and_then(|mut file| {
            file.write_all(bytes)?;
            file.sync_all()
        })
        .and_then(|()| replace(&target, &temporary));
    if written.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    written
}

/// Le Finder attache au fichier des étiquettes, des commentaires, une date de
/// création : ce remplacement-ci les garde, un simple renommage les perdrait.
#[cfg(target_os = "macos")]
fn replace(target: &Path, temporary: &Path) -> io::Result<()> {
    use objc2_foundation::{NSFileManager, NSFileManagerItemReplacementOptions, NSString, NSURL};
    if target.exists() {
        let url =
            |path: &Path| NSURL::fileURLWithPath(&NSString::from_str(&path.to_string_lossy()));
        let replaced = NSFileManager::defaultManager()
            .replaceItemAtURL_withItemAtURL_backupItemName_options_resultingItemURL_error(
                &url(target),
                &url(temporary),
                None,
                NSFileManagerItemReplacementOptions::empty(),
                None,
            );
        if replaced.is_ok() {
            return Ok(());
        }
    }
    // Certains volumes réseau ne savent pas échanger deux fichiers.
    fs::rename(temporary, target)
}

#[cfg(not(target_os = "macos"))]
fn replace(target: &Path, temporary: &Path) -> io::Result<()> {
    fs::rename(temporary, target)
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Folder(PathBuf);
    impl Folder {
        fn new(name: &str) -> Self {
            let path =
                std::env::temp_dir().join(format!("kronofrise-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&path);
            fs::create_dir_all(&path).unwrap();
            Folder(path)
        }
        fn file(&self, name: &str, text: &str) -> PathBuf {
            let path = self.0.join(name);
            fs::write(&path, text).unwrap();
            path
        }
    }
    impl Drop for Folder {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn un_krono_se_reecrit_un_import_non() {
        let folder = Folder::new("import");
        let files = Files::load(folder.0.join("recents.json"));
        let krono = folder.file("cours.krono", "{}");
        let csv = folder.file("liste.csv", "\u{feff}a;b");
        assert_eq!(files.read(&krono).unwrap().path, Some(krono.clone()));
        let import = files.read(&csv).unwrap();
        assert_eq!((import.path, import.text.as_str()), (None, "a;b"));
        assert_eq!(files.lock().recents, vec![krono.clone()]);
        assert!(!files.lock().granted.contains_key(&csv));
    }

    #[test]
    fn les_recents_survivent_au_redemarrage_sans_doublon() {
        let folder = Folder::new("recents");
        let store = folder.0.join("profil/recents.json");
        let files = Files::load(store.clone());
        let (a, b) = (folder.file("a.krono", "1"), folder.file("b.krono", "2"));
        for path in [&a, &b, &a] {
            files.read(path).unwrap();
        }
        assert_eq!(Files::load(store).lock().recents, vec![a, b]);
    }

    #[test]
    fn l_ecriture_remplace_sans_laisser_de_trace() {
        let folder = Folder::new("atomique");
        let path = folder.file("cours.krono", "ancien");
        write_atomic(&path, b"nouveau").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "nouveau");
        assert_eq!(fs::read_dir(&folder.0).unwrap().count(), 1);
        assert!(write_atomic(&folder.0.join("absent/cours.krono"), b"x").is_err());
    }

    #[test]
    fn une_modification_venue_d_ailleurs_se_voit() {
        let folder = Folder::new("conflit");
        let files = Files::load(folder.0.join("recents.json"));
        let path = folder.file("cours.krono", "1");
        files.read(&path).unwrap();
        let seen = files.lock().granted[&path];
        assert_eq!(modified(&path), seen);
        let later = SystemTime::now() + std::time::Duration::from_secs(5);
        fs::File::options()
            .write(true)
            .open(&path)
            .unwrap()
            .set_modified(later)
            .unwrap();
        assert_ne!(modified(&path), seen);
    }

    #[test]
    fn un_fichier_trop_gros_n_est_pas_lu() {
        let folder = Folder::new("gros");
        let path = folder.0.join("gros.krono");
        fs::File::create(&path)
            .unwrap()
            .set_len(MAX_FILE_BYTES + 1)
            .unwrap();
        assert_eq!(read_capped(&path).unwrap_err(), TOO_LARGE);
    }

    #[test]
    fn l_extension_s_ajoute_sans_ronger_le_nom() {
        assert_eq!(
            with_extension("v1.2".into(), DOCUMENT),
            PathBuf::from("v1.2.krono")
        );
        assert_eq!(
            with_extension("a.KRONO".into(), DOCUMENT),
            PathBuf::from("a.KRONO")
        );
        assert_eq!(with_extension("a".into(), ".pdf"), PathBuf::from("a.pdf"));
    }
}
