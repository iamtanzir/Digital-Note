p = 'web/sync.js'
s = open(p, encoding='utf-8').read()

old_gh_start = s.index('  // ---------- GitHub (device flow) ----------')
old_gh_end = s.index('  // ---------- Google (PKCE -> Drive appDataFolder) ----------')
old_gh = s[old_gh_start:old_gh_end]

new_gh = '''  // ---------- GitHub (Personal Access Token -> private Gist) ----------
  // GitHub's device-code endpoint has no CORS headers, so we cannot run the
  // OAuth device flow from a browser. Instead the user creates a classic PAT
  // with the "gist" scope and pastes it here. The token is stored only on
  // this device and used against api.github.com (which DOES send CORS).
  const GH = {
    name: "GitHub",
    icon: "\\u{1F419}",
    async validateToken(token) {
      const u = await getJson("https://api.github.com/user", token);
      return u.login || u.name || "GitHub user";
    },
    async findGist(token) {
      const list = await getJson("https://api.github.com/gists?per_page=100", token);
      for (const g of list) {
        if (g.files && g.files["digital-note-sync.json"]) return g.id;
      }
      return null;
    },
    async push(token, data) {
      const content = JSON.stringify(data, null, 2);
      const id = await GH.findGist(token);
      if (id) {
        const res = await fetch("https://api.github.com/gists/" + id, {
          method: "PATCH",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ files: { "digital-note-sync.json": { content } } }),
        });
        if (!res.ok) throw new Error("Gist update failed: " + res.status);
        return id;
      } else {
        const res = await fetch("https://api.github.com/gists", {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ description: "Digital Note sync", public: false, files: { "digital-note-sync.json": { content } } }),
        });
        const d = await res.json();
        if (!res.ok) throw new Error(d.message || "Gist create failed");
        return d.id;
      }
    },
    async pull(token) {
      const id = await GH.findGist(token);
      if (!id) return null;
      const g = await getJson("https://api.github.com/gists/" + id, token);
      const f = g.files && g.files["digital-note-sync.json"];
      if (!f) return null;
      let content = f.content;
      if (!content && f.raw_url) {
        const r = await fetch(f.raw_url, { headers: { Authorization: "Bearer " + token } });
        content = await r.text();
      }
      if (!content) return null;
      return JSON.parse(content);
    },
  };

'''

s = s.replace(old_gh, new_gh, 1)

old_connect = '''    async connectGitHub(clientId, onCode) {
      const dev = await GH.startDeviceFlow(clientId);
      if (onCode) onCode(dev.user_code, dev.verification_uri);
      const token = await GH.pollToken(clientId, dev.device_code, dev.interval);
      const user = await GH.getUser(token);
      setConnected("github", token, clientId, user);
      return { user };
    },'''
new_connect = '''    async connectGitHub(pat) {
      if (!pat) throw new Error("GitHub Personal Access Token দিন");
      const user = await GH.validateToken(pat);
      setConnected("github", pat, "", user);
      return { user };
    },'''
assert old_connect in s, "connect block not found"
s = s.replace(old_connect, new_connect, 1)

open(p, 'w', encoding='utf-8', newline='\n').write(s)
print("done")
PY