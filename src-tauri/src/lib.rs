//! L'enveloppe de bureau — PLAN-v2.md §3.3.
//!
//! Rust reste volontairement mince : fichiers, fenêtre, impression, événements
//! du système. Le document, sa validation, les menus et tous les textes vivent
//! en TypeScript, où ils sont testés une fois pour toutes les plateformes.

mod agents;
mod files;
mod updates;
mod window;

use files::Files;
use std::path::PathBuf;
use tauri::{AppHandle, DragDropEvent, Emitter, Manager, WindowEvent};
use tauri_plugin_window_state::StateFlags;

/// Des fichiers attendent : ouverts depuis le Finder, le Dock ou le menu.
pub const EVENT_OPENED: &str = "krono://opened";

/// Confie des fichiers à l'interface. Au démarrage à froid personne n'écoute
/// encore : elle relève la file elle-même dès qu'elle est prête.
fn deliver(app: &AppHandle, paths: Vec<PathBuf>) {
    if paths.is_empty() {
        return;
    }
    app.state::<Files>().set_opened(paths);
    let _ = app.emit(EVENT_OPENED, ());
}

/// Les chemins d'une ligne de commande, relatifs au dossier d'où elle part.
#[cfg(not(target_os = "macos"))]
fn arguments(args: impl Iterator<Item = String>, folder: &std::path::Path) -> Vec<PathBuf> {
    args.filter(|arg| !arg.starts_with('-'))
        .map(|arg| folder.join(arg))
        .collect()
}

pub fn run() {
    let builder = tauri::Builder::default();
    // Sous Windows et Linux, double-cliquer un second fichier relance le
    // programme : il passe son fichier à la fenêtre déjà ouverte, et s'arrête.
    #[cfg(not(target_os = "macos"))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, folder| {
        deliver(
            app,
            arguments(args.into_iter().skip(1), std::path::Path::new(&folder)),
        );
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.set_focus();
        }
    }));
    builder
        // Le menu français est construit par l'interface à partir du registre
        // des commandes ; celui par défaut, en anglais, ne doit pas clignoter.
        .enable_macos_default_menu(false)
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .build(),
        )
        .setup(|app| {
            let data = app.path().app_data_dir()?;
            app.manage(Files::load(data.join("recents.json")));
            app.manage(agents::Agents::new(data.join("agents.json")));
            app.manage(updates::Updates::default());
            #[cfg(not(target_os = "macos"))]
            deliver(
                app.handle(),
                arguments(
                    std::env::args().skip(1),
                    &std::env::current_dir().unwrap_or_default(),
                ),
            );
            Ok(())
        })
        .on_window_event(|window, event| {
            // Un dépôt vaut autorisation de lire, comme un choix dans un
            // sélecteur : on le retient avant que l'interface le demande.
            if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event {
                window.state::<Files>().set_dropped(paths);
            }
        })
        .invoke_handler(tauri::generate_handler![
            files::open_documents,
            files::take_opened,
            files::open_recent,
            files::last_document,
            files::recent_documents,
            files::clear_recents,
            files::save_document,
            files::choose_export,
            files::write_export,
            files::reveal_export,
            files::dropped_files,
            files::dropped_document,
            files::dropped_bytes,
            agents::agents_start,
            agents::agents_stop,
            agents::agents_renew,
            agents::agent_reply,
            updates::updates_enabled,
            updates::updates_check,
            updates::updates_download,
            updates::updates_install,
            window::set_document,
            window::ask,
            window::copy_text,
            window::open_external,
            window::print_pdf,
        ])
        .build(tauri::generate_context!())
        .expect("KronoFrise n'a pas pu démarrer")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                deliver(
                    _app,
                    urls.iter()
                        .filter_map(|url| url.to_file_path().ok())
                        .collect(),
                );
            }
        });
}
