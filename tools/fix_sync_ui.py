p = 'web/app.js'
s = open(p, encoding='utf-8').read()
old = '''        if (p.id === "github") {
          const ghClientId = prompt("GitHub OAuth Client ID দিন (github.com/settings/developers -> New OAuth App):");
          if (!ghClientId) return;
          sync.setClientId("github", ghClientId.trim());
        }
        btn.disabled = true;
        btn.textContent = "কানেক্ট হচ্ছে…";
        try {
          if (p.id === "github") {
            const result = await sync.connectGitHub(sync.getClientId("github"), (code, uri) => {
              alert("GitHub-এ যাও: " + uri + "\\nএবং এই কোড দাও: " + code);
            });
            setStatus("✅ GitHub-এ কানেক্ট: " + result.user);
          } else if (p.id === "google") {'''
new = '''        if (p.id === "github") {
          const pat = prompt("GitHub Personal Access Token দিন (github.com/settings/tokens -> Generate new token (classic) -> 'gist' scope):");
          if (!pat) { btn.disabled = false; btn.textContent = "কানেক্ট"; return; }
          sync.setClientId("github", "");
          btn.disabled = true;
          btn.textContent = "কানেক্ট হচ্ছে…";
          try {
            const result = await sync.connectGitHub(pat.trim());
            setStatus("✅ GitHub-এ কানেক্ট: " + result.user);
          } catch (e) {
            btn.disabled = false;
            btn.textContent = "কানেক্ট";
            alert("❌ " + e.message);
            return;
          }
        } else {
          const clientId = prompt(p.name + " OAuth Client ID দিন:");
          if (!clientId) { btn.disabled = false; btn.textContent = "কানেক্ট"; return; }
          sync.setClientId(p.id, clientId.trim());
          btn.disabled = true;
          btn.textContent = "কানেক্ট হচ্ছে…";
          try {
            if (p.id === "google") {
              await sync.connectGoogle(sync.getClientId("google"));
            } else {
              await sync.connectMicrosoft(sync.getClientId("microsoft"));
            }
            setStatus("✅ " + p.name + "-এ কানেক্ট হয়েছে");
          } catch (e) {
            btn.disabled = false;
            btn.textContent = "কানেক্ট";
            alert("❌ " + e.message);
            return;
          }
        }
        btn.disabled = false;
        btn.textContent = p.id === "github" ? "ডিসকানেক্ট" : "কানেক্ট";
        try {
          renderSync();
        } catch (e) { /* ignore */ }
        return;'''
assert old in s, "old not found"
s = s.replace(old, new, 1)
# Remove the now-duplicated try/catch/else block below
open(p, 'w', encoding='utf-8', newline='\n').write(s)
print("done")
PY