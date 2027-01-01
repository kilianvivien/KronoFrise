//! La porte des agents — DESIGN.md §27. Expérimental, fermée à chaque lancement.
//!
//! Un agent externe (Claude Code, Codex…) parle MCP à une adresse locale. Rust
//! ne fait que garder la porte : il vérifie qui entre, passe le message à
//! l'interface, et rend sa réponse. Le protocole et les outils sont en
//! TypeScript (src/agent/mcp.ts), avec les commandes annulables de l'éditeur.
//!
//! Ce qui protège : l'adresse n'est joignable que depuis cet ordinateur, une
//! clé secrète est exigée, et une page web ne passe pas (aucun `Origin`, et un
//! `Host` local, ce qui écarte aussi les détournements de nom de domaine).

use std::collections::HashMap;
use std::fs;
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::mpsc::{sync_channel, SyncSender};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tiny_http::{Header, Method, Request, Response, Server};

use crate::files::message;

const EVENT_AGENT: &str = "krono://agent";
/// Assez pour une image jointe ; au-delà, c'est une erreur ou un abus.
const MAX_BODY: u64 = 10 * 1024 * 1024;
const ANSWER_TIMEOUT: Duration = Duration::from_secs(30);
const FIRST_PORT: u16 = 47_615;
const WORKERS: usize = 4;

/// Gardé d'un lancement à l'autre, pour que la configuration des agents reste valable.
#[derive(Serialize, Deserialize, Clone)]
struct Key {
    port: u16,
    token: String,
}

#[derive(Serialize, Clone)]
pub struct Access {
    url: String,
    token: String,
}

#[derive(Serialize, Clone)]
struct Call {
    id: u64,
    body: String,
}

type Pending = Arc<Mutex<HashMap<u64, SyncSender<Option<String>>>>>;

pub struct Agents {
    store: PathBuf,
    /// Le drapeau d'arrêt du serveur en cours, et son port.
    running: Mutex<Option<(Arc<AtomicBool>, u16)>>,
    pending: Pending,
}

impl Agents {
    pub fn new(store: PathBuf) -> Self {
        Agents {
            store,
            running: Mutex::new(None),
            pending: Pending::default(),
        }
    }

    fn key(&self) -> Result<Key, String> {
        let saved = fs::read(&self.store)
            .ok()
            .and_then(|bytes| serde_json::from_slice::<Key>(&bytes).ok());
        match saved {
            Some(key) if key.token.len() == 64 => Ok(key),
            _ => self.renew(FIRST_PORT),
        }
    }

    fn renew(&self, port: u16) -> Result<Key, String> {
        let key = Key {
            port,
            token: secret()?,
        };
        write_private(&self.store, &serde_json::to_vec(&key).map_err(message)?).map_err(message)?;
        Ok(key)
    }

    fn start(&self, app: &AppHandle) -> Result<Access, String> {
        let mut running = locked(&self.running);
        let key = self.key()?;
        if let Some((_, port)) = *running {
            return Ok(access(port, key.token));
        }
        // Le port habituel, pour que les agents déjà configurés retrouvent
        // l'application ; un autre s'il est pris.
        let server = Server::http(("127.0.0.1", key.port))
            .or_else(|_| Server::http(("127.0.0.1", 0)))
            .map_err(message)?;
        let port = server
            .server_addr()
            .to_ip()
            .map(|address| address.port())
            .ok_or("no-port")?;
        let (server, stop) = (Arc::new(server), Arc::new(AtomicBool::new(false)));
        for _ in 0..WORKERS {
            let (server, stop, app) = (server.clone(), stop.clone(), app.clone());
            let (token, pending) = (key.token.clone(), self.pending.clone());
            std::thread::spawn(move || {
                while !stop.load(Ordering::Relaxed) {
                    if let Ok(Some(request)) = server.recv_timeout(Duration::from_millis(300)) {
                        // Arrêtée entre-temps, la porte ne laisse plus rien passer.
                        if stop.load(Ordering::Relaxed) {
                            let _ = request.respond(Response::empty(503));
                            break;
                        }
                        serve(request, &app, port, &token, &pending);
                    }
                }
            });
        }
        *running = Some((stop, port));
        Ok(access(port, key.token))
    }

    fn stop(&self) {
        if let Some((stop, _)) = locked(&self.running).take() {
            stop.store(true, Ordering::Relaxed);
        }
        // Un appel en attente n'aura plus de réponse : ses canaux se ferment.
        locked(&self.pending).clear();
    }
}

fn locked<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

fn access(port: u16, token: String) -> Access {
    Access {
        url: format!("http://127.0.0.1:{port}/mcp"),
        token,
    }
}

fn secret() -> Result<String, String> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(message)?;
    Ok(bytes.iter().map(|byte| format!("{byte:02x}")).collect())
}

/// La clé n'est lisible que par l'utilisateur de la session.
fn write_private(path: &Path, bytes: &[u8]) -> io::Result<()> {
    if let Some(folder) = path.parent() {
        fs::create_dir_all(folder)?;
    }
    // Un fichier existant garderait ses droits d'origine : on repart de zéro.
    let _ = fs::remove_file(path);
    let mut options = fs::OpenOptions::new();
    options.write(true).create_new(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    options.open(path)?.write_all(bytes)
}

/// Compare sans révéler, par la durée, combien de signes sont justes.
fn same(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0, |gap, (x, y)| gap | (x ^ y)) == 0
}

/// Qui peut entrer ; sinon, le code HTTP du refus.
fn admit(
    method: &Method,
    url: &str,
    header: impl Fn(&str) -> Option<String>,
    port: u16,
    token: &str,
) -> Result<(), u16> {
    let host = header("Host").unwrap_or_default();
    if header("Origin").is_some()
        || (host != format!("127.0.0.1:{port}") && host != format!("localhost:{port}"))
    {
        return Err(403);
    }
    if url.split('?').next() != Some("/mcp") {
        return Err(404);
    }
    let given = header("Authorization").unwrap_or_default();
    let given = given
        .split_once(' ')
        .filter(|(scheme, _)| scheme.eq_ignore_ascii_case("bearer"))
        .map_or("", |(_, key)| key.trim());
    if !same(given.as_bytes(), token.as_bytes()) {
        return Err(401);
    }
    // Pas de flux d'événements : un serveur MCP a le droit de répondre 405 à GET.
    if *method == Method::Post {
        Ok(())
    } else {
        Err(405)
    }
}

fn serve(mut request: Request, app: &AppHandle, port: u16, token: &str, pending: &Pending) {
    let header = |name: &str| {
        request
            .headers()
            .iter()
            .find(|header| header.field.as_str().as_str().eq_ignore_ascii_case(name))
            .map(|header| header.value.to_string())
    };
    if let Err(code) = admit(request.method(), request.url(), header, port, token) {
        let _ = request.respond(Response::empty(code));
        return;
    }
    let mut body = String::new();
    match request
        .as_reader()
        .take(MAX_BODY + 1)
        .read_to_string(&mut body)
    {
        Ok(size) if size as u64 <= MAX_BODY => {}
        Ok(_) => return drop(request.respond(Response::empty(413))),
        Err(_) => return drop(request.respond(Response::empty(400))),
    }

    static NEXT: AtomicU64 = AtomicU64::new(1);
    let id = NEXT.fetch_add(1, Ordering::Relaxed);
    let (sender, receiver) = sync_channel(1);
    locked(pending).insert(id, sender);
    let sent = app.emit_to("main", EVENT_AGENT, Call { id, body });
    let answer = sent
        .ok()
        .and_then(|()| receiver.recv_timeout(ANSWER_TIMEOUT).ok());
    locked(pending).remove(&id);
    let _ = match answer {
        Some(Some(text)) => {
            let json =
                Header::from_bytes("Content-Type", "application/json").expect("en-tête fixe");
            request.respond(Response::from_string(text).with_header(json))
        }
        // Une notification n'attend pas de réponse.
        Some(None) => request.respond(Response::empty(202)),
        None => request.respond(Response::empty(503)),
    };
}

#[tauri::command(async)]
pub fn agents_start(app: AppHandle) -> Result<Access, String> {
    app.state::<Agents>().start(&app)
}

#[tauri::command]
pub fn agents_stop(agents: State<'_, Agents>) {
    agents.stop();
}

/// Une nouvelle clé : les agents configurés avec l'ancienne n'entrent plus.
#[tauri::command(async)]
pub fn agents_renew(app: AppHandle) -> Result<Access, String> {
    let agents = app.state::<Agents>();
    let port = agents.key()?.port;
    agents.stop();
    agents.renew(port)?;
    // Les fils de l'ancien serveur rendent le port en moins d'un tiers de seconde.
    std::thread::sleep(Duration::from_millis(700));
    agents.start(&app)
}

#[tauri::command]
pub fn agent_reply(agents: State<'_, Agents>, id: u64, body: Option<String>) {
    if let Some(sender) = locked(&agents.pending).remove(&id) {
        let _ = sender.try_send(body);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const TOKEN: &str = "abc123";

    fn ask(method: Method, url: &str, headers: &[(&str, &str)]) -> Result<(), u16> {
        let find = |name: &str| {
            headers
                .iter()
                .find(|(key, _)| *key == name)
                .map(|(_, value)| value.to_string())
        };
        admit(&method, url, find, 4000, TOKEN)
    }

    #[test]
    fn la_cle_ouvre() {
        for host in ["127.0.0.1:4000", "localhost:4000"] {
            assert_eq!(
                ask(
                    Method::Post,
                    "/mcp",
                    &[("Host", host), ("Authorization", "Bearer abc123")]
                ),
                Ok(())
            );
        }
    }

    #[test]
    fn sans_la_bonne_cle_on_n_entre_pas() {
        for key in [
            "",
            "Bearer ",
            "Bearer abc124",
            "Bearer abc1234",
            "Basic abc123",
            "abc123",
        ] {
            assert_eq!(
                ask(
                    Method::Post,
                    "/mcp",
                    &[("Host", "127.0.0.1:4000"), ("Authorization", key)]
                ),
                Err(401),
                "{key}"
            );
        }
        assert_eq!(
            ask(Method::Post, "/mcp", &[("Host", "127.0.0.1:4000")]),
            Err(401)
        );
    }

    #[test]
    fn une_page_web_ne_passe_pas_meme_avec_la_cle() {
        let key = ("Authorization", "Bearer abc123");
        assert_eq!(
            ask(
                Method::Post,
                "/mcp",
                &[
                    ("Host", "127.0.0.1:4000"),
                    ("Origin", "https://exemple.fr"),
                    key
                ]
            ),
            Err(403)
        );
        assert_eq!(
            ask(Method::Post, "/mcp", &[("Host", "exemple.fr:4000"), key]),
            Err(403)
        );
        assert_eq!(ask(Method::Post, "/mcp", &[key]), Err(403));
    }

    #[test]
    fn seuls_les_messages_passent() {
        let headers = [
            ("Host", "127.0.0.1:4000"),
            ("Authorization", "Bearer abc123"),
        ];
        assert_eq!(ask(Method::Get, "/mcp", &headers), Err(405));
        assert_eq!(ask(Method::Post, "/autre", &headers), Err(404));
    }

    #[test]
    fn la_cle_dure_et_se_renouvelle() {
        let folder = std::env::temp_dir().join(format!("krono-agents-{}", std::process::id()));
        let agents = Agents::new(folder.join("agents.json"));
        let first = agents.key().unwrap();
        assert_eq!(first.token.len(), 64);
        assert_eq!(agents.key().unwrap().token, first.token);
        assert_ne!(agents.renew(first.port).unwrap().token, first.token);
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            assert_eq!(
                fs::metadata(&agents.store).unwrap().permissions().mode() & 0o777,
                0o600
            );
        }
        fs::remove_dir_all(folder).unwrap();
    }
}
