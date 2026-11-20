use eframe::egui;
use serde::{Deserialize, Serialize};

const STORAGE_KEY: &str = "offline_notes_v1";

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
    const RAW: [&str; 3] = [
        include_str!("../data/excel_formulas.json"),
        include_str!("../data/math.json"),
        include_str!("../data/chemistry.json"),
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
}

impl NotesApp {
    fn new(cc: &eframe::CreationContext<'_>) -> Self {
        let notes = cc
            .storage
            .and_then(|s| s.get_string(STORAGE_KEY))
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
                    ui.label("এখনো কিছু নেই ✨\nউপরে লিখে প্রথম নোট বানাও");
                });
                return;
            }

            let mut to_delete = None;
            for note in &mut self.notes {
                ui.horizontal(|ui| {
                    ui.checkbox(&mut note.done, "");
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

impl eframe::App for NotesApp {
    fn save(&mut self, storage: &mut dyn eframe::Storage) {
        if let Ok(json) = serde_json::to_string(&self.notes) {
            storage.set_string(STORAGE_KEY, json);
        }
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
                    self.status = "স্কিলস মোড · Excel / গণিত / রসায়ন".to_owned();
                }
            });

            ui.add_space(2.0);
            ui.colored_label(egui::Color32::from_rgb(80, 170, 120), self.status.as_str());
            ui.separator();

            match self.tab {
                Tab::Notes => self.notes_ui(ui),
                Tab::Skills => self.skills_ui(ui),
            }
        });

        // Single save point — avoids borrowing `frame` mutably inside UI closures.
        if self.needs_save {
            if let Some(storage) = frame.storage_mut() {
                if let Ok(json) = serde_json::to_string(&self.notes) {
                    storage.set_string(STORAGE_KEY, json);
                }
            }
            self.needs_save = false;
        }
    }
}

fn date_stamp() -> String {
    let secs = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let days = secs / 86_400;
    let year = 1970 + days / 365;
    let month = (days % 365) / 30 + 1;
    let day = (days % 30) + 1;
    format!("{day:02}/{month:02}/{year}")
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
