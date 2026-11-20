// Embeds Windows version info (publisher name, product name, copyright) so the
// .exe shows a proper publisher instead of an empty one in Task Manager / the
// file's Properties dialog. No-op on non-Windows targets.
#[cfg(windows)]
fn main() {
    let mut res = winres::WindowsResource::new();
    res.set("FileDescription", "Digital Note — offline notes + skills");
    res.set("ProductName", "Digital Note");
    res.set("CompanyName", "A.K.M. Tanzir Ahmed");
    res.set("LegalCopyright", "Copyright (C) 2026 A.K.M. Tanzir Ahmed");
    res.set("ProductVersion", "1.0.0");
    res.set("FileVersion", "1.0.0");
    if let Err(e) = res.compile() {
        eprintln!("winres: {e}");
    }
}

#[cfg(not(windows))]
fn main() {}

// assets/icon.ico is optional; if absent, winres skips the icon silently.
