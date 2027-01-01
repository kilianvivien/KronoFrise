//! La fenêtre, les questions posées par le système, l'impression.

use std::path::{Path, PathBuf};

use tauri::ipc::Request;
#[cfg(not(target_os = "macos"))]
use tauri::Manager;
use tauri::{AppHandle, WebviewWindow};
use tauri_plugin_clipboard_manager::ClipboardExt;
use tauri_plugin_dialog::{
    DialogExt, MessageDialogButtons, MessageDialogKind, MessageDialogResult,
};
use tauri_plugin_opener::OpenerExt;

use crate::files::{message, raw_body};

/// Titre, point « modifié » dans le bouton rouge, et fichier représenté.
#[tauri::command]
pub async fn set_document(
    window: WebviewWindow,
    title: String,
    edited: bool,
    path: Option<PathBuf>,
) -> Result<(), String> {
    window.set_title(&title).map_err(message)?;
    #[cfg(target_os = "macos")]
    mac::with_window(&window, move |window| {
        window.setDocumentEdited(edited);
        window.setRepresentedURL(path.as_deref().map(mac::url).as_deref());
    })?;
    #[cfg(not(target_os = "macos"))]
    let _ = (edited, path);
    Ok(())
}

/// Une question à trois issues. Les textes viennent de `ui/strings.ts` ; la
/// réponse est le rang du bouton : 0 oui, 1 non, 2 annuler.
#[tauri::command]
pub async fn ask(
    app: AppHandle,
    window: WebviewWindow,
    title: String,
    text: String,
    buttons: [String; 3],
) -> Result<u8, String> {
    let [yes, no, cancel] = buttons;
    let answer = app
        .dialog()
        .message(text)
        .title(title)
        .kind(MessageDialogKind::Warning)
        .parent(&window)
        .buttons(MessageDialogButtons::YesNoCancelCustom(
            yes.clone(),
            no.clone(),
            cancel,
        ))
        .blocking_show_with_result();
    Ok(match answer {
        MessageDialogResult::Yes | MessageDialogResult::Ok => 0,
        MessageDialogResult::No => 1,
        MessageDialogResult::Custom(label) if label == yes => 0,
        MessageDialogResult::Custom(label) if label == no => 1,
        _ => 2,
    })
}

#[tauri::command]
pub async fn copy_text(app: AppHandle, text: String) -> Result<(), String> {
    app.clipboard().write_text(text).map_err(message)
}

/// Un lien s'ouvre dans le navigateur, jamais dans la fenêtre de l'application.
#[tauri::command]
pub async fn open_external(app: AppHandle, url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("adresse refusée".into());
    }
    app.opener().open_url(url, None::<&str>).map_err(message)
}

/// Imprime le PDF de l'export, pas la page : ce qui sort est ce qui s'exporte.
#[tauri::command]
pub async fn print_pdf(window: WebviewWindow, request: Request<'_>) -> Result<(), String> {
    let bytes = raw_body(&request)?;
    #[cfg(target_os = "macos")]
    {
        mac::print(&window, bytes.to_vec())
    }
    #[cfg(not(target_os = "macos"))]
    {
        // Ici, le lecteur PDF du système imprime mieux que nous : on lui confie
        // le fichier, toujours au même endroit pour ne pas en semer partout.
        let folder = window.path().app_cache_dir().map_err(message)?;
        std::fs::create_dir_all(&folder).map_err(message)?;
        let path = folder.join("impression.pdf");
        std::fs::write(&path, bytes).map_err(message)?;
        window
            .opener()
            .open_path(path.to_string_lossy(), None::<&str>)
            .map_err(message)
    }
}

/// Les récents du système : le menu de l'icône dans le Dock.
pub fn note_recent(app: &AppHandle, path: &Path) {
    #[cfg(target_os = "macos")]
    {
        let path = path.to_path_buf();
        let _ = app.run_on_main_thread(move || mac::note_recent(&path));
    }
    #[cfg(not(target_os = "macos"))]
    let _ = (app, path);
}

pub fn clear_system_recents(app: &AppHandle) {
    #[cfg(target_os = "macos")]
    let _ = app.run_on_main_thread(mac::clear_recents);
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}

#[cfg(target_os = "macos")]
mod mac {
    use std::path::Path;
    use std::sync::mpsc;

    use objc2::rc::Retained;
    use objc2::{AnyThread, MainThreadMarker};
    use objc2_app_kit::{NSDocumentController, NSPrintInfo, NSWindow};
    use objc2_foundation::{NSData, NSString, NSURL};
    use objc2_pdf_kit::{PDFDocument, PDFPrintScalingMode};
    use tauri::WebviewWindow;

    use crate::files::message;

    pub fn url(path: &Path) -> Retained<NSURL> {
        NSURL::fileURLWithPath(&NSString::from_str(&path.to_string_lossy()))
    }

    /// AppKit ne se touche que depuis le fil principal. On attend le résultat :
    /// une erreur doit revenir à l'interface, pas se perdre.
    pub fn with_window<T: Send + 'static>(
        window: &WebviewWindow,
        task: impl FnOnce(&NSWindow) -> T + Send + 'static,
    ) -> Result<T, String> {
        let (send, receive) = mpsc::channel();
        let target = window.clone();
        window
            .run_on_main_thread(move || {
                let result = target.ns_window().map_err(message).and_then(|pointer| {
                    // SAFETY: Tauri rend le NSWindow de cette fenêtre, que
                    // `target` garde en vie, et nous sommes sur le fil principal.
                    let window = unsafe { pointer.cast::<NSWindow>().as_ref() };
                    window
                        .map(task)
                        .ok_or_else(|| "fenêtre absente".to_string())
                });
                let _ = send.send(result);
            })
            .map_err(message)?;
        receive.recv().map_err(message)?
    }

    pub fn print(window: &WebviewWindow, bytes: Vec<u8>) -> Result<(), String> {
        with_window(window, move |window| {
            let main = MainThreadMarker::new().ok_or("fil principal attendu")?;
            let data = NSData::with_bytes(&bytes);
            // SAFETY: `data` est un NSData valide ; un PDF illisible donne None.
            let document = unsafe { PDFDocument::initWithData(PDFDocument::alloc(), &data) }
                .ok_or("PDF illisible")?;
            let info = NSPrintInfo::sharedPrintInfo();
            // SAFETY: appels AppKit ordinaires, sur le fil principal. La feuille
            // de dialogue n'a ni délégué ni contexte à rappeler.
            unsafe {
                let operation = document
                    .printOperationForPrintInfo_scalingMode_autoRotate(
                        Some(&info),
                        PDFPrintScalingMode::PageScaleDownToFit,
                        true,
                        main,
                    )
                    .ok_or("impression impossible")?;
                operation.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
                    window,
                    None,
                    None,
                    std::ptr::null_mut(),
                );
            }
            Ok::<(), &str>(())
        })?
        .map_err(message)
    }

    pub fn note_recent(path: &Path) {
        if let Some(main) = MainThreadMarker::new() {
            NSDocumentController::sharedDocumentController(main)
                .noteNewRecentDocumentURL(&url(path));
        }
    }

    pub fn clear_recents() {
        if let Some(main) = MainThreadMarker::new() {
            // SAFETY: l'expéditeur est facultatif.
            unsafe {
                NSDocumentController::sharedDocumentController(main).clearRecentDocuments(None)
            };
        }
    }
}
