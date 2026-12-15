// Digital Note — service-worker registration (web/PWA builds).
//
// Kept in its own file (not inline in index.html) so it also runs inside the
// Tauri desktop shell, whose CSP allows script-src 'self' only — an inline
// script would be blocked there. Registration simply rejects on origins that
// cannot have service workers (tauri://, the iOS custom scheme, file://);
// every failure is swallowed, and the bundled files work without a worker.
//
// When a new version takes over (skipWaiting + clients.claim in sw.js),
// reload once so the user never keeps running the previous build.
(function () {
  "use strict";
  if (!("serviceWorker" in navigator)) return;
  var hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (hadController) location.reload();
  });
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(function () {});
  });
})();
