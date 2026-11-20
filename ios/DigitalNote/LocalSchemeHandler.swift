import Foundation
import WebKit

/// Serves the bundled HTML/JS/CSS through a custom `app://` scheme.
/// This avoids file:// CORS restrictions, so fetch() works for data files.
final class LocalSchemeHandler: NSObject, WKURLSchemeHandler {
    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let url = urlSchemeTask.request.url else {
            urlSchemeTask.didFailWithError(Self.error(400))
            return
        }

        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }

        let relative = String(path.dropFirst()) // drop leading "/"
        let ns = relative as NSString
        let name = ns.deletingPathExtension
        let ext = ns.pathExtension

        guard let fileURL = Bundle.main.url(
            forResource: name,
            withExtension: ext.isEmpty ? nil : ext,
            subdirectory: "dist"
        ) else {
            urlSchemeTask.didFailWithError(Self.error(404))
            return
        }

        do {
            let data = try Data(contentsOf: fileURL)
            let mime = Self.mimeType(for: ext)
            let response = URLResponse(
                url: url,
                mimeType: mime,
                expectedContentLength: data.count,
                textEncodingName: nil
            )
            urlSchemeTask.didReceive(response)
            urlSchemeTask.didReceive(data)
            urlSchemeTask.didFinish()
        } catch {
            urlSchemeTask.didFailWithError(error)
        }
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    private static func mimeType(for ext: String) -> String {
        switch ext.lowercased() {
        case "html": return "text/html"
        case "js": return "application/javascript"
        case "css": return "text/css"
        case "json": return "application/json"
        case "webmanifest": return "application/manifest+json"
        case "woff2": return "font/woff2"
        case "ttf": return "font/ttf"
        case "png": return "image/png"
        case "svg": return "image/svg+xml"
        case "wasm": return "application/wasm"
        default: return "application/octet-stream"
        }
    }

    private static func error(_ code: Int) -> NSError {
        NSError(domain: "LocalSchemeHandler", code: code,
                userInfo: [NSLocalizedDescriptionKey: "Asset not found"])
    }
}
