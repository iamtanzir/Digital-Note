import Foundation
import UIKit
import WebKit

/// iOS counterpart of the Android in-app updater.
///
/// Reality on iOS: a self-signed / sideloaded app can NEVER install an update
/// silently, and it cannot replace its own binary. The most an app can do is:
///   1. ask GitHub Releases for the latest version,
///   2. compare it with its own `CFBundleShortVersionString`/`CFBundleVersion`,
///   3. tell the user, and
///   4. open the re-sideload page (release asset / your sideloading tool).
///
/// App Store apps would instead use the App Store update flow; TestFlight
/// updates via TestFlight. None of that lets a *self-signed* app self-install.
///
/// Exposes `window.IOSUpdater` + emits `window.DN_AndroidUpdate(...)` events
/// on the SAME contract as Android (`type=check`, `status=available|current|
/// error`; `versionName`, `versionCode`, `apkUrl`) so the shared web UI works
/// unchanged. Only `version()` + `checkNow()` are real; `downloadAndInstall`
/// opens the download page (no silent install exists on iOS).
final class UpdateCheck: NSObject, WKScriptMessageHandler {

    static let messageName = "IOSUpdater"
    private let releaseAPI = URL(string: "https://api.github.com/repos/iamtanzir/Digital-Note/releases/latest")!
    private let downloadPage = URL(string: "https://github.com/iamtanzir/Digital-Note/releases/latest")!

    weak var webView: WKWebView?

    // ---------------------------------------------------------------- bridge

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        // JS sends { action: "checkNow" | "version" | "downloadAndInstall" | "openInstallSettings" }
        if let body = message.body as? [String: Any], let action = body["action"] as? String {
            switch action {
            case "version": emitVersion()
            case "downloadAndInstall", "openInstallSettings": openDownloadPage()
            default: check()
            }
        } else {
            check()
        }
    }

    /// Inject a `window.IOSUpdater` object that posts messages back to native.
    static let injectedScript = """
    (function(){
      if (window.IOSUpdater) return;
      window.IOSUpdater = {
        version: function(){ return window.__iosVersion || '{"versionCode":0,"versionName":""}'; },
        checkNow: function(){ try { window.webkit.messageHandlers.\(messageName).postMessage({action:'checkNow'}); } catch(e){} },
        downloadAndInstall: function(){ try { window.webkit.messageHandlers.\(messageName).postMessage({action:'downloadAndInstall'}); } catch(e){} },
        openInstallSettings: function(){ try { window.webkit.messageHandlers.\(messageName).postMessage({action:'openInstallSettings'}); } catch(e){} },
        canInstallPackages: function(){ return false; }
      };
    })();
    """

    // ---------------------------------------------------------------- checks

    func check() {
        // Push our own version to the page first, then the network answer.
        emitVersion()
        var request = URLRequest(url: releaseAPI)
        request.setValue("application/vnd.github+json", forHTTPHeaderField: "Accept")
        request.setValue("DigitalNote-iOS", forHTTPHeaderField: "User-Agent")
        request.timeoutInterval = 15

        URLSession.shared.dataTask(with: request) { [weak self] data, response, error in
            guard let self = self else { return }
            if let error = error {
                self.emit(type: "check", ["status": "error", "message": error.localizedDescription]); return
            }
            guard let data = data,
                  let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
                  (response as? HTTPURLResponse).map({ (200..<300).contains($0.statusCode) }) == true else {
                self.emit(type: "check", ["status": "error", "message": "network error"]); return
            }

            let tag = (json["tag_name"] as? String) ?? (json["name"] as? String) ?? ""
            let versionName = tag.trimmingCharacters(in: .whitespacesAndNewlines).dropLeadingV()
            let remoteCode = UpdateCheck.versionCode(from: versionName)
            let localCode = self.installedVersionCode()
            let localName = self.installedVersionName()

            // Sideloaded apps can't auto-install; still surface "a newer
            // version exists" honestly. A different local build counts too.
            let newer = remoteCode > localCode ||
                (remoteCode == localCode && !versionName.isEmpty && localName != versionName && localCode == 0)

            if newer {
                self.emit(type: "check", [
                    "status": "available",
                    "versionName": versionName,
                    "versionCode": remoteCode,
                    "apkUrl": self.downloadPage.absoluteString,
                ])
            } else {
                self.emit(type: "check", ["status": "current", "versionName": versionName, "versionCode": remoteCode])
            }
        }.resume()
    }

    func emitVersion() {
        let payload = "{\"versionCode\":\(installedVersionCode()),\"versionName\":\"\(installedVersionName())\"}"
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.__iosVersion=\(payload);", completionHandler: nil)
        }
    }

    func openDownloadPage() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            UIApplication.shared.open(self.downloadPage, options: [:], completionHandler: nil)
        }
    }

    // ---------------------------------------------------------------- version

    func installedVersionCode() -> Int {
        let name = installedVersionName()
        let code = UpdateCheck.versionCode(from: name)
        if code != 0 { return code }
        // fall back to CFBundleVersion
        if let v = Bundle.main.infoDictionary?["CFBundleVersion"] as? String, let n = Int(v) { return n }
        return 0
    }

    func installedVersionName() -> String {
        (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String) ?? ""
    }

    /// 1.0.0 -> 1000000, 1.1.2 -> 1001002, v2 -> 2000000. Unknown -> 0.
    static func versionCode(from versionName: String) -> Int {
        let cleaned = versionName.trimmingCharacters(in: .whitespacesAndNewlines).dropLeadingV()
        let parts = cleaned.split(separator: ".").map { String($0) }
        func num(_ i: Int) -> Int {
            guard i < parts.count else { return 0 }
            let digits = parts[i].prefix { $0.isNumber }
            return Int(digits) ?? 0
        }
        return num(0) * 1_000_000 + num(1) * 1_000 + num(2)
    }

    // ---------------------------------------------------------------- emit

    private func emit(type: String, _ data: [String: Any]) {
        var obj: [String: Any] = ["type": type]
        for (k, v) in data { obj[k] = v }
        guard let jsonData = try? JSONSerialization.data(withJSONObject: obj),
              let json = String(data: jsonData, encoding: .utf8) else { return }
        let js = "window.DN_AndroidUpdate && window.DN_AndroidUpdate(\(json));"
        DispatchQueue.main.async { [weak self] in self?.webView?.evaluateJavaScript(js, completionHandler: nil) }
    }
}

private extension String {
    func dropLeadingV() -> String {
        hasPrefix("v") ? String(dropFirst(1)) : self
    }
}
