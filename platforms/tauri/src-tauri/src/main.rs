// Digital Note desktop shell (Tauri 2).
//
// The window just hosts the existing offline web build (web/dist). All app
// logic stays in web/app.js; this shell only adds the two native bridges the
// webview cannot do itself:
//   - opener: open developer/support/download links in the system browser
//     instead of navigating the app window away (capabilities/default.json
//     allowlists the exact hosts);
//   - clipboard-manager: write generated text to the system clipboard.
//
// No custom commands and no network calls happen in Rust: the app is
// offline-first, so the webview has nothing privileged to ask for.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .run(tauri::generate_context!())
        .expect("Unable to start Digital Note");
}
