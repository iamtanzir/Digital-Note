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

  // ---------- GitHub (Personal Access Token -> private Gist) ----------
  // GitHub's device-code endpoint has no CORS headers, so we cannot run the
  // OAuth device flow from a browser. Instead the user creates a classic PAT
  // with the "gist" scope and pastes it here. The token is stored only on
  // this device and used against api.github.com (which DOES send CORS).
  const GH = {
    name: "GitHub",
    icon: "\u{1F419}",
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
      return { token: data.access_token, clientId: saved.clientId, refreshToken: data.refresh_token || "" };
    },
    // Access tokens live ~1 hour. Without this the app kept a dead token and
    // every push/pull failed with 401 until the user reconnected by hand.
    async refresh(refreshToken, clientId) {
      if (!refreshToken) throw new Error("refresh token নেই — আবার কানেক্ট করো");
      const data = await postForm(GOOGLE.tokenUrl, {
        client_id: clientId,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      });
      return { token: data.access_token, refreshToken: data.refresh_token || refreshToken };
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
      return { token: data.access_token, clientId: saved.clientId, refreshToken: data.refresh_token || "" };
    },
    async refresh(refreshToken, clientId) {
      if (!refreshToken) throw new Error("refresh token নেই — আবার কানেক্ট করো");
      const data = await postForm(MS.tokenUrl, {
        client_id: clientId,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
        scope: MS.scope,
      });
      return { token: data.access_token, refreshToken: data.refresh_token || refreshToken };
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
    return state.provider && state.token
      ? {
          provider: state.provider,
          token: state.token,
          clientId: state.clientId,
          user: state.user,
          refreshToken: state.refreshToken,
          lastSync: state.lastSync,
        }
      : null;
  }
  function setConnected(provider, token, clientId, user, refreshToken) {
    state.provider = provider;
    state.token = token;
    state.clientId = clientId;
    state.user = user;
    state.refreshToken = refreshToken || "";
    state.lastSync = Date.now();
    saveState();
  }
  function disconnect() {
    state.provider = null;
    state.token = null;
    state.clientId = null;
    state.user = null;
    state.refreshToken = null;
    state.lastSync = null;
    saveState();
  }

  // Run a provider call and, if it fails because the access token expired,
  // refresh once and retry. GitHub PATs never expire this way (no refresh()).
  async function withRefresh(provider, fn) {
    const c = connected();
    if (!c) throw new Error("কোনো অ্যাকাউন্ট কানেক্ট নেই");
    const p = PROVIDERS[provider];
    try {
      return await fn(p, c.token);
    } catch (e) {
      const msg = String((e && e.message) || e);
      if (!/401|403|invalid_token|InvalidAuthenticationToken|unauthenticated/i.test(msg)) throw e;
      if (typeof p.refresh !== "function" || !c.refreshToken) {
        throw new Error("সেশন মেয়াদোত্তীর্ণ — আবার কানেক্ট করো");
      }
      const r = await p.refresh(c.refreshToken, c.clientId);
      state.token = r.token;
      state.refreshToken = r.refreshToken || c.refreshToken;
      saveState();
      return await fn(p, r.token);
    }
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
    if (!provider) {
      // A code without the PKCE state (private window, cleared storage, or a
      // stale bookmarked URL) can never be exchanged. Clean the URL so the
      // next load is not stuck on it.
      window.history.replaceState({}, "", window.location.pathname);
      return { error: "লগইন সেশন পাওয়া যায়নি — আবার কানেক্ট করো" };
    }
    // clean URL
    window.history.replaceState({}, "", window.location.pathname);
    try {
      const p = PROVIDERS[provider];
      const result = await p.finishAuth(code);
      const user = provider === "google" ? "Google user" : "Microsoft user";
      setConnected(provider, result.token, result.clientId, user, result.refreshToken);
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
    async connectGitHub(pat) {
      if (!pat) throw new Error("GitHub Personal Access Token দিন");
      const user = await GH.validateToken(pat);
      setConnected("github", pat, "", user);
      return { user };
    },
    async connectGoogle(clientId) { GOOGLE.startAuth(clientId); },
    async connectMicrosoft(clientId) { MS.startAuth(clientId); },
    disconnect() { disconnect(); },
    async push(data) {
      const c = connected();
      if (!c) throw new Error("কোনো অ্যাকাউন্ট কানেক্ট নেই");
      await withRefresh(c.provider, (p, token) => p.push(token, data));
      state.lastSync = Date.now();
      saveState();
      return true;
    },
    async pull() {
      const c = connected();
      if (!c) throw new Error("কোনো অ্যাকাউন্ট কানেক্ট নেই");
      const data = await withRefresh(c.provider, (p, token) => p.pull(token));
      if (data) { state.lastSync = Date.now(); saveState(); }
      return data;
    },
    getClientId(provider) { return state[provider + "_client_id"] || ""; },
    setClientId(provider, id) { state[provider + "_client_id"] = id; saveState(); },
    handleRedirectCallback,
  };

  window.DN_SYNC = API;
})();