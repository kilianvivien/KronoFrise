// Pas de console derrière la fenêtre sous Windows, si un jour on y va.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    kronofrise_lib::run()
}
