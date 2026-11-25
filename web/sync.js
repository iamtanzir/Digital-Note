/* Digital Note — cloud sync (GitHub / Google / Microsoft)
 * ---------------------------------------------------------------
 * Everything runs in the browser. There is no backend, so each user
 * brings their own OAuth client id (registered against their own app).
 * Tokens and data live only in the user's own account and on this device.
 *
 *  - GitHub  : device flow (no redirect, no client secret) -> private Gist
 *  - Google  : PKCE (redirect) -> Drive appDataFolder
 *  - Microsoft: PKCE (redirect) -> OneDrive app folder
 */
(() => {
  "use strict";

  const STORAGE_KEY = "dn_sync_v1";
  const state = loadState();

  function loadState() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); }
    catch (e) { return {}; }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  // ---------- helpers ----------
  function b64url(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)))
      .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  async function sha256(str) {
    const buf = new TextEncoder().encode(str);
    return crypto.subtle.digest("SHA-256", buf);
  }
  function randomString(len) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~";
    const out = [];
    const buf = new Uint8Array(len);
    crypto.getRandomValues(buf);
    for (let i = 0; i < len; i++) out.push(chars[buf[i] % chars.length]);
    return out.join("");
  }
  async function postForm(url, params) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body: new URLSearchParams(params).toString(),
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { data = { error: text }; }
    if (!res.ok || data.error) throw new Error(data.error_description || data.error || ("HTTP " + res.status));
    return data;
  }
  async function getJson(url, token) {
    const res = await fetch(url, { headers: token ? { Authorization: "Bearer " + token, Accept: "application/json" } : { Accept: "application/json" } });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch (e) { data = { error: text }; }
    if (!res.ok) throw new Error(data.message || data.error || ("HTTP " + res.status));
    return data;
  }

  // ---------- GitHub (device flow) ----------
  const GH = {
    name: "GitHub",
    icon: "🐙",
    clientIdKey: "github_client_id",
    scope: "gist",
    async startDeviceFlow(clientId) {
      if (!clientId) throw new Error("GitHub OAuth Client ID দিন");
      const data = await postForm("https://github.com/login/device/code", { client_id: clientId, scope: GH.scope });
      return data; // device_code, user_code, verification_uri, expires_in, interval
    },
    async pollToken(clientId, deviceCode, interval) {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const deadline = Date.now() + 15 * 60 * 1000;
      while (Date.now() < deadline) {
        await wait((interval || 5) * 1000);
        let res, text;
        try {
          res = await fetch("https://github.com/login/oauth/access_token", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
            body: new URLSearchParams({ client_id: clientId, device_code: deviceCode, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }).toString(),
          });
          text = await res.text();
        } catch (e) { continue; }
        let data;
        try { data = JSON.parse(text); } catch (e) { continue; }
        if (data.access_token) return data.access_token;
        if (data.error === "authorization_pending") continue;
        if (data.error === "slow_down") { interval = (interval || 5) + 5; continue; }
        if (data.error) throw new Error(data.error_description || data.error);
      }
      throw new Error("টাইমআউট — আবার চেষ্টা করো");
    },
    async getUser(token) {
      const u = await getJson("https://api.github.com/user", token);
      return u.login || u.name || "GitHub user";
    },
    async findGist(token) {
      // search first 100 gists for our file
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
        await fetch("https://api.github.com/gists/" + id, {
          method: "PATCH",
          headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ files: { "digital-note-sync.json": { content } } }),
        });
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
      const content = f.content || (f.raw_url ? await (await fetch(f.raw_url, { headers: { Authorization: "Bearer " + token } })).text() : null);
      if (!content) return null;
      return JSON.parse(content);
    },
  };

  // ---------- Google (PKCE -> Drive appDataFolder) ----------
  const GOOGLE = {
    name: "Google",
    icon: "🔵",
    clientIdKey: "google_client_id",
    scope: "https://www.googleapis.com/auth/drive.appdata",
    authUrl: "https://accounts.google.com/o/oauth2/v2/auth",
    tokenUrl: "https://oauth2.googleapis.com/token",
    redirectUri() { return window.location.origin + window.location.pathname; },
    async startAuth(clientId) {
      if (!clientId) throw new Error("Google OAuth Client ID দিন");
      const verifier = randomString(64);
      const challenge = b64url(await sha256(verifier));
      sessionStorage.setItem("dn_pkce_google", JSON.stringify({ verifier, clientId }));
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: GOOGLE.redirectUri(),
        response_type: "code",
        scope: GOOGLE.scope,
        code_challenge: challenge,
        code_challenge_method: "S256",
        access_type: "offline",
        prompt: "consent",
      });
      window.location.href = GOOGLE.authUrl + "?" + params.toString();
    },
    async finishAuth(code) {
      const saved = JSON.parse(sessionStorage.getItem("dn_pkce_google") || "{}");
      sessionStorage.removeItem("dn_pkce_google");
      if (!saved.verifier) throw new Error("PKCE state হারিয়ে গেছে");
      const data = await postForm(GOOGLE.tokenUrl, {
        client_id: saved.clientId,
        code,
        code_verifier: saved.verifier,
        grant_type: "authorization_code",
        redirect_uri: GOOGLE.redirectUri(),
      });
      return { token: data.access_token, clientId: saved.clientId };
    },
    async findFile(token) {
      const q = encodeURIComponent("name='digital-note-sync.json' and 'appDataFolder' in parents and trashed=false");
      const d = await getJson("https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=" + q + "&fields=files(id,name)", token);
      return (d.files && d.files[0]) || null;
    },
    async push(token, data) {
      const content = JSON.stringify(data);
      const existing = await GOOGLE.findFile(token);
      const meta = { name: "digital-note-sync.json", parents: ["appDataFolder"] };
      const boundary = "dn_boundary_" + Math.random().toString(36).slice(2);
      const body = [
        "--" + boundary,
        "Content-Type: application/json; charset=UTF-8",
        "",
        JSON.stringify(existing ? { name: "digital-note-sync.json" } : meta),
        "--" + boundary,
        "Content-Type: application/json",
        "",
        content,
        "--" + boundary + "--",
      ].join("\r\n");
      const url = existing
        ? "https://www.googleapis.com/upload/drive/v3/files/" + existing.id + "?uploadType=multipart"
        : "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
      const method = existing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { Authorization: "Bearer " + token, "Content-Type": "multipart/related; boundary=" + boundary },
        body,
      });
      if (!res.ok) throw new Error("Drive upload failed: " + res.status);
      return true;
    },
    async pull(token) {
      const existing = await GOOGLE.findFile(token);
      if (!existing) return null;
      const res = await fetch("https://www.googleapis.com/drive/v3/files/" + existing.id + "?alt=media", {
        headers: { Authorization: "Bearer " + token },
      });
      if (!res.ok) throw new Error("Drive download failed: " + res.status);
      return JSON.parse(await res.text());
    },
  };

  // ---------- Microsoft (PKCE -> OneDrive app folder) ----------
  const MS = {
    name: "Microsoft",
    icon: "🪟",
    clientIdKey: "microsoft_client_id",
    scope: "Files.ReadWrite.AppFolder offline_access",
    authUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    tokenUrl: "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    redirectUri() { return window.location.origin + window.location.pathname; },
    async startAuth(clientId) {
      if (!clientId) throw new Error("Microsoft OAuth Client ID দিন");
      const verifier = randomString(64);
      const challenge = b64url(await sha256(verifier));
      sessionStorage.setItem("dn_pkce_ms", JSON.stringify({ verifier, clientId }));
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: MS.redirectUri(),
        response_type: "code",
        scope: MS.scope,
        code_challenge: challenge,
        code_challenge_method: "S256",
      });
      window.location.href = MS.authUrl + "?" + params.toString();
    },
    async finishAuth(code) {
      const saved = JSON.parse(sessionStorage.getItem("dn_pkce_ms") || "{}");
      sessionStorage.removeItem("dn_pkce_ms");
      if (!saved.verifier) throw new Error("PKCE state হারিয়ে গেছে");
      const data = await postForm(MS.tokenUrl, {
        client_id: saved.clientId,
        code,
        code_verifier: saved.verifier,
        grant_type: "authorization_code",
        redirect_uri: MS.redirectUri(),
        scope: MS.scope,
      });
      return { token: data.access_token, clientId: saved.clientId };
    },
    async findFile(token) {
      const d = await getJson("https://graph.microsoft.com/v1.0/me/drive/special/approot:/digital-note-sync.json", token);
      return d.id ? d : null;
    },
    async push(token, data) {
      const content = JSON.stringify(data);
      const res = await fetch("https://graph.microsoft.com/v1.0/me/drive/special/approot:/digital-note-sync.json:/content", {
        method: "PUT",
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: content,
      });
      if (!res.ok) throw new Error("OneDrive upload failed: " + res.status);
      return true;
    },
    async pull(token) {
      try {
        const res = await fetch("https://graph.microsoft.com/v1.0/me/drive/special/approot:/digital-note-sync.json:/content", {
          headers: { Authorization: "Bearer " + token },
        });
        if (res.status === 404) return null;
        if (!res.ok) throw new Error("OneDrive download failed: " + res.status);
        return JSON.parse(await res.text());
      } catch (e) {
        if (String(e).includes("404")) return null;
        throw e;
      }
    },
  };

  const PROVIDERS = { github: GH, google: GOOGLE, microsoft: MS };

  // ---------- state management ----------
  function connected() {
    return state.provider && state.token ? { provider: state.provider, token: state.token, clientId: state.clientId, user: state.user } : null;
  }
  function setConnected(provider, token, clientId, user) {
    state.provider = provider;
    state.token = token;
    state.clientId = clientId;
    state.user = user;
    state.lastSync = Date.now();
    saveState();
  }
  function disconnect() {
    state.provider = null;
    state.token = null;
    state.clientId = null;
    state.user = null;
    state.lastSync = null;
    saveState();
  }

  // ---------- redirect callback handling ----------
  async function handleRedirectCallback() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const err = params.get("error");
    if (err) {
      // clean URL
      window.history.replaceState({}, "", window.location.pathname);
      return { error: err };
    }
    if (!code) return null;
    // determine provider by sessionStorage
    let provider = null;
    if (sessionStorage.getItem("dn_pkce_google")) provider = "google";
    else if (sessionStorage.getItem("dn_pkce_ms")) provider = "microsoft";
    if (!provider) return null;
    // clean URL
    window.history.replaceState({}, "", window.location.pathname);
    try {
      const p = PROVIDERS[provider];
      const result = await p.finishAuth(code);
      const user = provider === "google" ? "Google user" : "Microsoft user";
      setConnected(provider, result.token, result.clientId, user);
      return { provider, user };
    } catch (e) {
      return { error: e.message };
    }
  }

  // ---------- public API ----------
  const API = {
    providers: PROVIDERS,
    state,
    connected,
    async connectGitHub(clientId, onCode) {
      const dev = await GH.startDeviceFlow(clientId);
      if (onCode) onCode(dev.user_code, dev.verification_uri);
      const token = await GH.pollToken(clientId, dev.device_code, dev.interval);
      const user = await GH.getUser(token);
      setConnected("github", token, clientId, user);
      return { user };
    },
    async connectGoogle(clientId) { GOOGLE.startAuth(clientId); },
    async connectMicrosoft(clientId) { MS.startAuth(clientId); },
    disconnect() { disconnect(); },
    async push(data) {
      const c = connected();
      if (!c) throw new Error("কোনো অ্যাকাউন্ট কানেক্ট নেই");
      const p = PROVIDERS[c.provider];
      await p.push(c.token, data);
      state.lastSync = Date.now();
      saveState();
      return true;
    },
    async pull() {
      const c = connected();
      if (!c) throw new Error("কোনো অ্যাকাউন্ট কানেক্ট নেই");
      const p = PROVIDERS[c.provider];
      const data = await p.pull(c.token);
      if (data) { state.lastSync = Date.now(); saveState(); }
      return data;
    },
    getClientId(provider) { return state[provider + "_client_id"] || ""; },
    setClientId(provider, id) { state[provider + "_client_id"] = id; saveState(); },
    handleRedirectCallback,
  };

  window.DN_SYNC = API;
})();