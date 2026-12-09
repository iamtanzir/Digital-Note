#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use eframe::egui;
use serde::{Deserialize, Serialize};
use std::sync::Arc;

mod calc;

const STORAGE_KEY: &str = "offline_notes_v1";

// ---------------------------------------------------------------------------
// Fonts
//
// egui's built-in fonts cover Latin only. Without a Bengali font every Bengali
// label was drawn as an empty box ("tofu"), which is what the deployed PWA
// showed. The Bengali and emoji fonts below are bundled into the binary at
// compile time, so the app looks the same on every platform and still works
// completely offline (nothing is fetched at runtime).
//
// Noto Sans Bengali — SIL Open Font License 1.1 (see assets/fonts/OFL.txt)
// Noto Emoji        — SIL Open Font License 1.1 (subset: only the glyphs the
//                     UI uses, so it stays ~16 KB instead of ~2 MB)
// ---------------------------------------------------------------------------

const FONT_BENGALI: &[u8] = include_bytes!("../assets/fonts/NotoSansBengali-Regular.ttf");
const FONT_EMOJI: &[u8] = include_bytes!("../assets/fonts/NotoEmoji-Regular.ttf");

fn install_fonts(ctx: &egui::Context) {
    let mut fonts = egui::FontDefinitions::default();

    fonts.font_data.insert(
        "noto-bengali".to_owned(),
        Arc::new(egui::FontData::from_static(FONT_BENGALI)),
    );
    fonts.font_data.insert(
        "noto-emoji".to_owned(),
        Arc::new(egui::FontData::from_static(FONT_EMOJI)),
    );

    // Appended, not prepended: Latin keeps egui's default look and only the
    // glyphs the defaults are missing (Bengali, emoji) come from these fonts.
    for family in [egui::FontFamily::Proportional, egui::FontFamily::Monospace] {
        let fallbacks = fonts.families.entry(family).or_default();
        fallbacks.push("noto-bengali".to_owned());
        fallbacks.push("noto-emoji".to_owned());
    }

    ctx.set_fonts(fonts);
}

// ---------------------------------------------------------------------------
// Persistence
//
// eframe hands the app a `Storage` only on native builds, so on the web the
// notes were never written anywhere and vanished on every reload — the app
// claimed to be "offline-first" but stored nothing. The web build writes to
// `localStorage` itself.
// ---------------------------------------------------------------------------

#[cfg(target_arch = "wasm32")]
mod web_storage {
    fn store() -> Option<web_sys::Storage> {
        web_sys::window()?.local_storage().ok()?
    }

    pub fn get(key: &str) -> Option<String> {
        store()?.get_item(key).ok()?
    }

    pub fn set(key: &str, value: &str) {
        if let Some(storage) = store() {
            let _ = storage.set_item(key, value);
        }
    }
}

// ---------------------------------------------------------------------------
// Data models
// ---------------------------------------------------------------------------

#[derive(Serialize, Deserialize, Clone, Debug)]
struct Note {
    id: u64,
    text: String,
    done: bool,
    synced: bool,
    created: String,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct SkillEntry {
    id: String,
    title: String,
    category: String,
    syntax: String,
    description: String,
    example: String,
    tags: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
struct SkillPack {
    name: String,
    icon: String,
    entries: Vec<SkillEntry>,
}

/// Knowledge packs are embedded into the binary at compile time,
/// so search works instantly and completely offline on every platform.
fn load_packs() -> Vec<SkillPack> {
    const RAW: [&str; 20] = [
        include_str!("../data/excel_formulas.json"),
        include_str!("../data/math.json"),
        include_str!("../data/chemistry.json"),
        include_str!("../data/physics.json"),
        include_str!("../data/electrical.json"),
        include_str!("../data/textile.json"),
        include_str!("../data/civil.json"),
        include_str!("../data/mechanical.json"),
        include_str!("../data/electronics.json"),
        include_str!("../data/chemical.json"),
        include_str!("../data/industrial.json"),
        include_str!("../data/aerospace.json"),
        include_str!("../data/environmental.json"),
        include_str!("../data/mining.json"),
        include_str!("../data/petroleum.json"),
        include_str!("../data/agricultural.json"),
        include_str!("../data/marine.json"),
        include_str!("../data/nuclear.json"),
        include_str!("../data/biomedical.json"),
        include_str!("../data/computer.json"),
    ];
    RAW.iter()
        .filter_map(|json| serde_json::from_str::<SkillPack>(json).ok())
        .collect()
}

fn platform_name() -> &'static str {
    #[cfg(target_arch = "wasm32")]
    {
        return "Web (WASM)";
    }
    #[cfg(all(not(target_arch = "wasm32"), target_os = "windows"))]
    {
        return "Windows";
    }
    #[cfg(all(not(target_arch = "wasm32"), target_os = "macos"))]
    {
        return "macOS";
    }
    #[cfg(all(not(target_arch = "wasm32"), target_os = "linux"))]
    {
        return "Linux";
    }
    #[cfg(all(not(target_arch = "wasm32"), target_os = "android"))]
    {
        return "Android";
    }
    #[cfg(all(not(target_arch = "wasm32"), target_os = "ios"))]
    {
        return "iOS";
    }
    #[allow(unreachable_code)]
    "Unknown"
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Tab {
    Notes,
    Skills,
    Calculator,
    Download,
}

// ---------------------------------------------------------------------------
// App state
// ---------------------------------------------------------------------------

struct NotesApp {
    notes: Vec<Note>,
    draft: String,
    status: String,

    tab: Tab,
    packs: Vec<SkillPack>,
    pack_idx: usize,
    search: String,
    category: Option<String>,
    selected: Option<String>,
    needs_save: bool,

    calc_expr: String,
    calc_result: Option<String>,
    calc_error: Option<String>,
    calc_mode: calc::AngleMode,
    calc_memory: f64,
    calc_last: Option<f64>,
    calc_history: Vec<(String, String)>,
    calc_just_evaluated: bool,
}

impl NotesApp {
    fn new(cc: &eframe::CreationContext<'_>) -> Self {
        install_fonts(&cc.egui_ctx);

        #[allow(unused_mut)]
        let mut stored = cc.storage.and_then(|s| s.get_string(STORAGE_KEY));
        #[cfg(target_arch = "wasm32")]
        {
            stored = stored.or_else(|| web_storage::get(STORAGE_KEY));
        }

        let notes = stored
            .and_then(|json| serde_json::from_str::<Vec<Note>>(&json).ok())
            .unwrap_or_default();

        Self {
            notes,
            draft: String::new(),
            status: "অফলাইন-রেডি · সব ডেটা এই ডিভাইসে সংরক্ষিত".to_owned(),
            tab: Tab::Notes,
            packs: load_packs(),
            pack_idx: 0,
            search: String::new(),
            category: None,
            selected: None,
            needs_save: false,

            calc_expr: String::new(),
            calc_result: None,
            calc_error: None,
            calc_mode: calc::AngleMode::Deg,
            calc_memory: 0.0,
            calc_last: None,
            calc_history: Vec::new(),
            calc_just_evaluated: false,
        }
    }

    fn add_note(&mut self) {
        let text = self.draft.trim().to_owned();
        if text.is_empty() {
            return;
        }
        let note = Note {
            id: std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .map(|d| d.as_micros() as u64)
                .unwrap_or(0),
            text,
            done: false,
            synced: false,
            created: date_stamp(),
        };
        self.notes.insert(0, note);
        self.draft.clear();
        self.status = "নোট যোগ হয়েছে · অফলাইনে সেভ".to_owned();
        self.needs_save = true;
    }

    /// Writes the notes to whichever store this platform has: eframe's storage
    /// file on native, `localStorage` on the web.
    fn persist(&self, storage: Option<&mut (dyn eframe::Storage + '_)>) {
        let Ok(json) = serde_json::to_string(&self.notes) else {
            return;
        };

        if let Some(storage) = storage {
            storage.set_string(STORAGE_KEY, json.clone());
        }

        #[cfg(target_arch = "wasm32")]
        web_storage::set(STORAGE_KEY, &json);
    }

    fn simulated_sync(&mut self) {
        let unsynced = self.notes.iter().filter(|n| !n.synced).count();
        for note in &mut self.notes {
            note.synced = true;
        }
        self.status = format!("✅ {unsynced}টি নোট সিঙ্ক হয়েছে (simulated)");
        self.needs_save = true;
    }

    // -----------------------------------------------------------------------
    // Notes UI
    // -----------------------------------------------------------------------

    fn notes_ui(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            let response = ui.add(
                egui::TextEdit::singleline(&mut self.draft)
                    .hint_text("নতুন নোট লেখো…")
                    .desired_width(f32::INFINITY),
            );
            if ui.button("➕ যোগ করো").clicked()
                || (response.lost_focus() && ui.input(|i| i.key_pressed(egui::Key::Enter)))
            {
                self.add_note();
            }
        });

        ui.add_space(8.0);
        ui.horizontal(|ui| {
            ui.label(format!("আমার নোট ({})", self.notes.len()));
            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                if ui.button("☁️ সিঙ্ক").clicked() {
                    self.simulated_sync();
                }
                if ui.button("সম্পন্ন মুছো").clicked() {
                    self.notes.retain(|n| !n.done);
                    self.status = "সম্পন্ন নোট মুছে ফেলা হয়েছে".to_owned();
                    self.needs_save = true;
                }
            });
        });
        ui.separator();

        egui::ScrollArea::vertical().show(ui, |ui| {
            if self.notes.is_empty() {
                ui.vertical_centered(|ui| {
                    ui.add_space(40.0);
                    ui.label("এখনো কিছু নেই\nউপরে লিখে প্রথম নোট বানাও");
                });
                return;
            }

            let mut to_delete = None;
            let mut toggled = false;
            for note in &mut self.notes {
                ui.horizontal(|ui| {
                    if ui.checkbox(&mut note.done, "").changed() {
                        toggled = true;
                    }
                    let label = if note.done {
                        egui::RichText::new(note.text.as_str())
                            .strikethrough()
                            .color(egui::Color32::GRAY)
                    } else {
                        egui::RichText::new(note.text.as_str())
                    };
                    ui.label(label);
                    ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                        ui.small(if note.synced { "☁️" } else { "📱" });
                        if ui.button("🗑").clicked() {
                            to_delete = Some(note.id);
                        }
                    });
                });
                ui.small(format!(
                    "   {} · {}",
                    note.created,
                    if note.synced { "সিঙ্ক" } else { "শুধু ডিভাইসে" }
                ));
                ui.separator();
            }
            if let Some(id) = to_delete {
                self.notes.retain(|n| n.id != id);
                self.status = "নোট মুছে ফেলা হয়েছে".to_owned();
                self.needs_save = true;
            }
            // Ticking a checkbox used to change the UI only — the new state was
            // never written, so it came back unticked after a restart.
            if toggled {
                self.needs_save = true;
            }
        });
    }

    // -----------------------------------------------------------------------
    // Skills UI
    // -----------------------------------------------------------------------

    fn skills_ui(&mut self, ui: &mut egui::Ui) {
        ui.horizontal_wrapped(|ui| {
            let packs = self.packs.clone();
            for (i, pack) in packs.iter().enumerate() {
                let label = format!("{} {}", pack.icon, pack.name);
                if ui.selectable_value(&mut self.pack_idx, i, label).clicked() {
                    self.search.clear();
                    self.category = None;
                    self.selected = None;
                }
            }
        });
        ui.separator();

        ui.horizontal(|ui| {
            ui.label("🔍");
            ui.add(
                egui::TextEdit::singleline(&mut self.search)
                    .hint_text("ফরমুলা / ধারণা / কীওয়ার্ড খুঁজো…")
                    .desired_width(f32::INFINITY),
            );
        });

        let Some(pack) = self.packs.get(self.pack_idx) else {
            ui.label("কোনো নলেজ প্যাক লোড হয়নি।");
            return;
        };

        let mut categories: Vec<String> =
            pack.entries.iter().map(|e| e.category.clone()).collect();
        categories.sort();
        categories.dedup();

        ui.horizontal_wrapped(|ui| {
            if ui.selectable_label(self.category.is_none(), "সব").clicked() {
                self.category = None;
            }
            for cat in &categories {
                let active = self.category.as_deref() == Some(cat.as_str());
                if ui.selectable_label(active, cat).clicked() {
                    self.category = Some(cat.clone());
                }
            }
        });
        ui.separator();

        let query = self.search.trim().to_lowercase();
        let filtered: Vec<SkillEntry> = pack
            .entries
            .iter()
            .filter(|e| {
                let category_ok = self
                    .category
                    .as_ref()
                    .map_or(true, |c| c == &e.category);
                let search_ok = query.is_empty()
                    || e.title.to_lowercase().contains(&query)
                    || e.syntax.to_lowercase().contains(&query)
                    || e.description.to_lowercase().contains(&query)
                    || e.tags.iter().any(|t| t.to_lowercase().contains(&query));
                category_ok && search_ok
            })
            .cloned()
            .collect();

        if self
            .selected
            .as_ref()
            .map_or(true, |id| !filtered.iter().any(|e| &e.id == id))
        {
            self.selected = filtered.first().map(|e| e.id.clone());
        }

        ui.label(format!("{} টি এন্ট্রি পাওয়া গেছে", filtered.len()));
        ui.add_space(4.0);

        let width = ui.available_width();
        let wide = width > 640.0;
        let list_width = if wide { width * 0.34 } else { width - 8.0 };

        ui.horizontal_top(|ui| {
            egui::ScrollArea::vertical()
                .min_scrolled_width(list_width)
                .max_height(if wide { 460.0 } else { 240.0 })
                .show(ui, |ui| {
                    ui.set_width(list_width - 8.0);
                    for entry in &filtered {
                        let selected = self.selected.as_deref() == Some(entry.id.as_str());
                        if ui.selectable_label(selected, entry.title.as_str()).clicked() {
                            self.selected = Some(entry.id.clone());
                        }
                        ui.small(format!("   {}", entry.category));
                    }
                });

            if wide {
                ui.separator();
                egui::ScrollArea::vertical().max_height(460.0).show(ui, |ui| {
                    ui.set_width(width - list_width - 20.0);
                    self.detail_ui(ui, &filtered);
                });
            }
        });

        if !wide {
            ui.separator();
            egui::ScrollArea::vertical().show(ui, |ui| self.detail_ui(ui, &filtered));
        }
    }

    // -----------------------------------------------------------------------
    // Calculator UI
    // -----------------------------------------------------------------------

    fn calculator_ui(&mut self, ui: &mut egui::Ui) {
        ui.horizontal(|ui| {
            ui.heading("বৈজ্ঞানিক ক্যালকুলেটর");
            ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                if ui
                    .selectable_label(self.calc_mode == calc::AngleMode::Rad, "RAD")
                    .clicked()
                {
                    self.calc_mode = calc::AngleMode::Rad;
                    self.calc_result = None;
                    self.calc_error = None;
                }
                if ui
                    .selectable_label(self.calc_mode == calc::AngleMode::Deg, "DEG")
                    .clicked()
                {
                    self.calc_mode = calc::AngleMode::Deg;
                    self.calc_result = None;
                    self.calc_error = None;
                }
            });
        });
        ui.small("শারীরিক ক্যালকুলেটরের মতো — সম্পূর্ণ অফলাইন, কোনো ডেটা বাইরে যায় না।");
        ui.add_space(6.0);

        egui::Frame::group(ui.style()).show(ui, |ui| {
            let response = ui.add(
                egui::TextEdit::singleline(&mut self.calc_expr)
                    .font(egui::TextStyle::Monospace)
                    .desired_width(f32::INFINITY)
                    .hint_text("0"),
            );
            if response.changed() {
                self.calc_result = None;
                self.calc_error = None;
                self.calc_just_evaluated = false;
            }

            let preview = if self.calc_expr.trim().is_empty() {
                None
            } else {
                calc::calculate(&self.calc_expr, self.calc_mode).ok()
            };

            if let Some(error) = &self.calc_error {
                ui.colored_label(egui::Color32::from_rgb(255, 80, 100), error.as_str());
            } else if let Some(result) = &self.calc_result {
                ui.colored_label(
                    egui::Color32::from_rgb(0, 220, 170),
                    format!("= {result}"),
                );
            } else if let Some(value) = preview {
                ui.weak(format!("= {value}"));
            }

            ui.horizontal_wrapped(|ui| {
                ui.small(self.calc_mode.label());
                ui.small(format!("M = {}", calc::format_number(self.calc_memory)));
                if let Some(last) = self.calc_last {
                    ui.small(format!("Ans = {}", calc::format_number(last)));
                }
            });
        });

        ui.add_space(6.0);

        let width = ((ui.available_width() - 24.0) / 5.0).max(44.0);
        let mut pressed: Option<&'static str> = None;
        egui::Grid::new("calc_pad")
            .spacing([6.0, 6.0])
            .show(ui, |ui| {
                for row in CALC_KEYS {
                    for key in *row {
                        let button_width = if *key == "=" { width * 2.0 + 6.0 } else { width };
                        let button = egui::Button::new(egui::RichText::new(*key).size(16.0));
                        if ui.add_sized([button_width, 36.0], button).clicked() {
                            pressed = Some(*key);
                        }
                    }
                    ui.end_row();
                }
            });
        if let Some(key) = pressed {
            self.calc_press(key);
        }

        ui.add_space(4.0);
        ui.horizontal(|ui| {
            ui.small("ইতিহাস");
            if ui.small_button("মুছো").clicked() {
                self.calc_history.clear();
            }
        });

        let history = self.calc_history.clone();
        egui::ScrollArea::vertical()
            .max_height(150.0)
            .show(ui, |ui| {
                if history.is_empty() {
                    ui.small("হিসাব করলে এখানে ইতিহাস দেখা যাবে।");
                }
                for (expression, result) in history {
                    let label = format!("{expression} = {result}");
                    if ui
                        .add(egui::Button::new(
                            egui::RichText::new(label).monospace().size(13.0),
                        ).frame(false))
                        .clicked()
                    {
                        self.calc_expr = expression;
                        self.calc_result = None;
                        self.calc_error = None;
                        self.calc_just_evaluated = false;
                    }
                }
            });
    }

    fn calc_current(&self) -> f64 {
        if self.calc_expr.trim().is_empty() {
            0.0
        } else {
            calc::evaluate(&self.calc_expr, self.calc_mode).unwrap_or(0.0)
        }
    }

    fn calc_evaluate(&mut self) {
        let expression = self.calc_expr.trim().to_owned();
        match calc::evaluate(&expression, self.calc_mode) {
            Ok(value) => {
                let text = calc::format_number(value);
                self.calc_result = Some(text.clone());
                self.calc_error = None;
                self.calc_last = Some(value);
                self.calc_just_evaluated = true;
                let duplicate = self
                    .calc_history
                    .first()
                    .map(|(expr, result)| expr == &expression && result == &text)
                    .unwrap_or(false);
                if !expression.is_empty() && !duplicate {
                    self.calc_history.insert(0, (expression, text));
                    self.calc_history.truncate(20);
                }
            }
            Err(error) => {
                self.calc_error = Some(error);
                self.calc_result = None;
            }
        }
    }

    fn calc_press(&mut self, key: &str) {
        match key {
            "C" => {
                self.calc_expr.clear();
                self.calc_result = None;
                self.calc_error = None;
                self.calc_just_evaluated = false;
                return;
            }
            "=" => {
                self.calc_evaluate();
                return;
            }
            "⌫" => {
                self.calc_just_evaluated = false;
                self.calc_result = None;
                self.calc_error = None;
                let mut removed = false;
                for name in [
                    "asin", "acos", "atan", "sinh", "cosh", "tanh", "sqrt", "sin", "cos",
                    "tan", "log", "ln", "exp", "abs",
                ] {
                    let pattern = format!("{name}(");
                    if self.calc_expr.ends_with(&pattern) {
                        let length = self.calc_expr.len() - pattern.len();
                        self.calc_expr.truncate(length);
                        removed = true;
                        break;
                    }
                }
                if !removed {
                    self.calc_expr.pop();
                }
                return;
            }
            _ => {}
        }

        if self.calc_just_evaluated {
            let starts_fresh = key
                .chars()
                .next()
                .map(|c| c.is_ascii_digit() || c == '.' || c == '(' || c == 'π' || c == '√')
                .unwrap_or(false)
                || matches!(
                    key,
                    "sin" | "cos" | "tan" | "asin" | "acos" | "atan" | "ln" | "log"
                );
            if starts_fresh {
                self.calc_expr.clear();
            } else if let Some(last) = self.calc_last {
                self.calc_expr = calc::format_number(last);
            }
            self.calc_result = None;
            self.calc_error = None;
            self.calc_just_evaluated = false;
        }

        self.calc_result = None;
        self.calc_error = None;

        match key {
            "±" => {
                let text = self.calc_expr.clone();
                if text.is_empty() {
                    self.calc_expr = "-".to_owned();
                    return;
                }
                let mut split = text.len();
                for (index, ch) in text.char_indices().rev() {
                    if ch.is_ascii_digit() || ch == '.' {
                        split = index;
                    } else {
                        break;
                    }
                }
                let before = &text[..split];
                let value = &text[split..];
                if value.is_empty() {
                    self.calc_expr = format!("-({text})");
                } else if before.ends_with("(-") {
                    self.calc_expr = format!("{}{}", &before[..before.len() - 2], value);
                } else {
                    self.calc_expr = format!("{before}(-{value})");
                }
            }
            "1/x" => {
                let value = self.calc_current();
                if value == 0.0 {
                    self.calc_error = Some("শূন্যের রেসিপ্রোকাল নেই".to_owned());
                } else {
                    self.calc_expr = format!("1/({})", calc::format_number(value));
                }
            }
            "x²" => self.calc_expr.push_str("^2"),
            "xʸ" => self.calc_expr.push('^'),
            "√" => self.calc_expr.push_str("√("),
            "n!" => self.calc_expr.push('!'),
            "EXP" => self.calc_expr.push_str("×10^"),
            "Ans" => self
                .calc_expr
                .push_str(&calc::format_number(self.calc_last.unwrap_or(0.0))),
            "MC" => self.calc_memory = 0.0,
            "MR" => self
                .calc_expr
                .push_str(&calc::format_number(self.calc_memory)),
            "MS" => self.calc_memory = self.calc_current(),
            "M+" => self.calc_memory += self.calc_current(),
            "M−" => self.calc_memory -= self.calc_current(),
            "sin" | "cos" | "tan" | "asin" | "acos" | "atan" | "ln" | "log" => {
                self.calc_expr.push_str(&format!("{key}("));
            }
            other => self.calc_expr.push_str(other),
        }
    }

    fn detail_ui(&self, ui: &mut egui::Ui, entries: &[SkillEntry]) {
        let Some(id) = self.selected.as_deref() else {
            ui.label("বামে থেকে একটি এন্ট্রি বাছো।");
            return;
        };
        let Some(entry) = entries.iter().find(|e| e.id == id) else {
            ui.label("এন্ট্রি পাওয়া যায়নি।");
            return;
        };

        ui.heading(entry.title.as_str());
        ui.label(egui::RichText::new(entry.category.as_str()).weak());
        ui.add_space(6.0);

        ui.label(egui::RichText::new("সিনট্যাক্স / ফরম্যাট").strong());
        ui.code(entry.syntax.as_str());
        ui.add_space(6.0);

        ui.label(egui::RichText::new("কীভাবে কাজ করে").strong());
        ui.label(entry.description.as_str());
        ui.add_space(6.0);

        ui.label(egui::RichText::new("উদাহরণ").strong());
        ui.code(entry.example.as_str());
        ui.add_space(6.0);

        ui.horizontal_wrapped(|ui| {
            for tag in &entry.tags {
                ui.small(format!("#{}", tag));
            }
        });
    }
}

// ---------------------------------------------------------------------------
// Download tab — the same links the README and the web build use.
// ---------------------------------------------------------------------------

const RELEASES: &str = "https://github.com/iamtanzir/Digital-Note/releases/latest/download/";

const CALC_KEYS: &[&[&str]] = &[
    &["MC", "MR", "M+", "M−", "MS"],
    &["sin", "cos", "tan", "ln", "log"],
    &["asin", "acos", "atan", "√", "x²"],
    &["(", ")", "π", "e", "xʸ"],
    &["7", "8", "9", "÷", "C"],
    &["4", "5", "6", "×", "⌫"],
    &["1", "2", "3", "−", "%"],
    &["0", ".", "EXP", "+", "±"],
    &["1/x", "n!", "Ans", "="],
];

fn download_ui(ui: &mut egui::Ui) {
    ui.heading("তোমার ডিভাইসের জন্য");
    ui.label("নিচের ফাইলটা নামিয়ে সোজা চালাও — কোনো অ্যাকাউন্ট বা সার্ভার লাগবে না।");
    ui.add_space(6.0);

    let items = [
        (
            "🌐 যেকোনো OS / iPhone / iPad",
            "https://iamtanzir.github.io/Digital-Note/",
            "ব্রাউজারে খোলো → Install / Add to Home Screen → অফলাইনে অ্যাপের মতো চলে।",
        ),
        (
            "🪟 Windows 10/11 (64-bit)",
            "DigitalNote-Windows-x64.exe",
            "ডাবল-ক্লিক করো। SmartScreen সতর্কতা দেখালে More info → Run anyway।",
        ),
        (
            "🪟 Windows ডেস্কটপ অ্যাপ (Tauri ইনস্টলার)",
            "DigitalNote-Setup.exe",
            "আসল installer (WebView2 লাগে)। Portable চাইলে DigitalNote-Portable.exe নাও।",
        ),
        (
            "🐧 Linux (64-bit)",
            "DigitalNote-Linux-x64",
            "chmod +x DigitalNote-Linux-x64 && ./DigitalNote-Linux-x64",
        ),
        (
            "🐧 Linux ডেস্কটপ অ্যাপ (Tauri AppImage)",
            "DigitalNote-Linux-x86_64.AppImage",
            "chmod +x DigitalNote-Linux-x86_64.AppImage && ./DigitalNote-Linux-x86_64.AppImage — অথবা .deb নাও।",
        ),
        (
            "🍎 macOS (Intel + Apple Silicon)",
            "DigitalNote-macOS-universal",
            "প্রথমবার right-click → Open; অথবা chmod +x করে চালাও।",
        ),
        (
            "🍎 macOS ডেস্কটপ অ্যাপ (Tauri) — Apple Silicon",
            "DigitalNote-macOS-arm64.dmg",
            "DMG খুলে Digital Note অ্যাপটি Applications-এ টানো।",
        ),
        (
            "🍎 macOS ডেস্কটপ অ্যাপ (Tauri) — Intel",
            "DigitalNote-macOS-x64.dmg",
            "DMG খুলে Digital Note অ্যাপটি Applications-এ টানো।",
        ),
        (
            "🤖 Android (APK)",
            "DigitalNote-Android.apk",
            "অজানা সোর্স থেকে ইনস্টলের অনুমতি দিয়ে ইনস্টল করো।",
        ),
        (
            "📱 iOS (unsigned IPA)",
            "DigitalNote-iOS-unsigned.ipa",
            "নিজের Apple অ্যাকাউন্ট দিয়ে সাইন করতে হবে — সহজ পথ হলো উপরের ওয়েব অ্যাপ।",
        ),
    ];

    egui::ScrollArea::vertical().show(ui, |ui| {
        for (label, target, hint) in items {
            ui.horizontal_wrapped(|ui| {
                ui.label(label);
                let url = if target.starts_with("https://") {
                    target.to_owned()
                } else {
                    format!("{RELEASES}{target}")
                };
                ui.hyperlink_to("⬇️ ডাউনলোড", url);
            });
            ui.small(hint);
            ui.separator();
        }

        ui.hyperlink_to(
            "সব ফাইলের চেকসাম (SHA256SUMS.txt)",
            format!("{RELEASES}SHA256SUMS.txt"),
        );
    });
}

impl eframe::App for NotesApp {
    fn save(&mut self, storage: &mut dyn eframe::Storage) {
        self.persist(Some(storage));
    }

    fn update(&mut self, ctx: &egui::Context, frame: &mut eframe::Frame) {
        egui::CentralPanel::default().show(ctx, |ui| {
            ui.horizontal(|ui| {
                ui.heading("Digital Note — অফলাইন নোট ও স্কিলস");
                ui.with_layout(egui::Layout::right_to_left(egui::Align::Center), |ui| {
                    ui.label(format!("🖥️ {}", platform_name()));
                });
            });

            ui.horizontal(|ui| {
                if ui
                    .selectable_value(&mut self.tab, Tab::Notes, "📝 নোট")
                    .clicked()
                {
                    self.status = "নোট মোড · সব ডেটা অফলাইনে সংরক্ষিত".to_owned();
                }
                if ui
                    .selectable_value(&mut self.tab, Tab::Skills, "📚 স্কিলস")
                    .clicked()
                {
                    self.status = "স্কিলস মোড · ২০টি প্যাক · ৬০৪ ফরমুলা".to_owned();
                }
                if ui
                    .selectable_value(&mut self.tab, Tab::Calculator, "🧮 ক্যালকুলেটর")
                    .clicked()
                {
                    self.status = "ক্যালকুলেটর · DEG/RAD · ১০০% অফলাইন".to_owned();
                }
                if ui
                    .selectable_value(&mut self.tab, Tab::Download, "⬇️ ডাউনলোড")
                    .clicked()
                {
                    self.status = "ডাউনলোড · অন্য ডিভাইসের জন্য ফাইল".to_owned();
                }
            });

            ui.add_space(2.0);
            ui.colored_label(egui::Color32::from_rgb(80, 170, 120), self.status.as_str());
            ui.separator();

            match self.tab {
                Tab::Notes => self.notes_ui(ui),
                Tab::Skills => self.skills_ui(ui),
                Tab::Calculator => self.calculator_ui(ui),
                Tab::Download => download_ui(ui),
            }

            ui.separator();
            ui.horizontal_wrapped(|ui| {
                ui.small("Developer: Tanzir Ahmed");
                ui.small("·");
                ui.hyperlink_to("iamtanzir.github.io", "https://iamtanzir.github.io/");
                ui.small("·");
                ui.hyperlink_to("Support Developer", "https://www.supportkori.com/tanzirahmed");
                ui.small("·");
                ui.hyperlink_to(
                    "GPL-3.0",
                    "https://github.com/iamtanzir/Digital-Note/blob/main/LICENSE",
                );
            });
        });

        // Single save point — avoids borrowing `frame` mutably inside UI closures.
        if self.needs_save {
            self.persist(frame.storage_mut());
            self.needs_save = false;
        }
    }
}

/// Today as `DD/MM/YYYY`.
///
/// The previous version approximated a year as 365 days and a month as 30 days,
/// so every date it produced was wrong (Nov 2026 came out as 09/01/2026).
/// This is the standard civil-from-days conversion and is exact for any date.
fn date_stamp() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let (year, month, day) = civil_from_days((secs / 86_400) as i64);
    format!("{day:02}/{month:02}/{year}")
}

/// Howard Hinnant's `civil_from_days`: days since 1970-01-01 → (year, month, day).
fn civil_from_days(days: i64) -> (i64, u32, u32) {
    let z = days + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = (z - era * 146_097) as u64; // [0, 146096]
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365; // [0, 399]
    let y = yoe as i64 + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100); // [0, 365]
    let mp = (5 * doy + 2) / 153; // [0, 11]
    let d = (doy - (153 * mp + 2) / 5 + 1) as u32; // [1, 31]
    let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32; // [1, 12]
    (if m <= 2 { y + 1 } else { y }, m, d)
}

#[cfg(test)]
mod tests {
    use super::{civil_from_days, load_packs};

    #[test]
    fn known_dates() {
        assert_eq!(civil_from_days(0), (1970, 1, 1));
        assert_eq!(civil_from_days(11_016), (2000, 2, 29));
        assert_eq!(civil_from_days(20_777), (2026, 11, 20));
        assert_eq!(civil_from_days(19_723), (2024, 1, 1));
    }

    #[test]
    fn every_embedded_pack_parses() {
        let packs = load_packs();
        // Keep this in sync when adding a new data/*.json pack. A mismatch
        // means one embedded file failed to deserialize and was silently
        // dropped from the desktop app.
        assert_eq!(packs.len(), 20, "an embedded skill pack failed to parse");
        for pack in &packs {
            assert!(!pack.name.is_empty(), "pack has no name");
            assert!(!pack.entries.is_empty(), "pack {} is empty", pack.name);
            let mut ids: Vec<&str> = pack.entries.iter().map(|e| e.id.as_str()).collect();
            ids.sort_unstable();
            ids.dedup();
            assert_eq!(
                ids.len(),
                pack.entries.len(),
                "duplicate entry id in pack {}",
                pack.name
            );
        }
    }
}

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

#[cfg(not(target_arch = "wasm32"))]
fn main() -> eframe::Result<()> {
    let options = eframe::NativeOptions {
        viewport: egui::ViewportBuilder::default()
            .with_inner_size([760.0, 820.0])
            .with_min_inner_size([360.0, 520.0])
            .with_title("Digital Note"),
        ..Default::default()
    };

    eframe::run_native(
        "digital-note",
        options,
        Box::new(|cc| Ok(Box::new(NotesApp::new(cc)))),
    )
}

#[cfg(target_arch = "wasm32")]
fn main() {}

#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen(start)]
pub fn wasm_main() {
    use wasm_bindgen::JsCast;

    console_error_panic_hook::set_once();

    let canvas = web_sys::window()
        .and_then(|w| w.document())
        .and_then(|d| d.get_element_by_id("the_canvas_id"))
        .and_then(|e| e.dyn_into::<web_sys::HtmlCanvasElement>().ok())
        .expect("canvas #the_canvas_id not found");

    let web_options = eframe::WebOptions::default();
    wasm_bindgen_futures::spawn_local(async move {
        eframe::WebRunner::new()
            .start(
                canvas,
                web_options,
                Box::new(|cc| Ok(Box::new(NotesApp::new(cc)))),
            )
            .await
            .expect("Failed to start eframe web app");
    });
}
