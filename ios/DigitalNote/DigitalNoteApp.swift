import SwiftUI
import UIKit
import WebKit

@main
struct DigitalNoteApp: App {
    var body: some Scene {
        WindowGroup {
            NotesWebView()
                .ignoresSafeArea()
        }
    }
}

struct NotesWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(LocalSchemeHandler(), forURLScheme: "app")
        config.preferences.javaScriptEnabled = true

        // iOS update check (no silent self-install exists; notify + re-sideload).
        let updateCheck = UpdateCheck()
        context.coordinator.updateCheck = updateCheck
        let userContent = WKUserContentController()
        userContent.add(updateCheck, name: UpdateCheck.messageName)
        userContent.addUserScript(WKUserScript(
            source: UpdateCheck.injectedScript,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))
        config.userContentController = userContent

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.scrollView.bounces = false
        webView.allowsBackForwardNavigationGestures = false
        updateCheck.webView = webView

        // Check once the bundled page can receive events.
        webView.navigationDelegate = context.coordinator

        guard let url = URL(string: "app://local/index.html") else { return webView }
        webView.load(URLRequest(url: url))
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    final class Coordinator: NSObject, WKNavigationDelegate {
        var updateCheck: UpdateCheck?

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            updateCheck?.emitVersion()
            updateCheck?.check()
        }

        // External links (support page, GitHub, downloads) must open in the
        // user's browser — otherwise the single-page app navigates away to a
        // website with no back button (back gestures are disabled above).
        // The bundled app:// scheme always loads inside the webview.
        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            guard let url = navigationAction.request.url, url.scheme != "app" else {
                decisionHandler(.allow)
                return
            }
            if navigationAction.navigationType == .linkActivated || navigationAction.targetFrame?.isMainFrame != true {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
                decisionHandler(.cancel)
            } else {
                decisionHandler(.allow)
            }
        }

        // target="_blank" links: WKWebView does not create a window by
        // itself; hand the URL to the system browser instead of dropping it.
        func webView(
            _ webView: WKWebView,
            createWebViewWith configuration: WKWebViewConfiguration,
            for navigationAction: WKNavigationAction,
            windowFeatures: WKWindowFeatures
        ) -> WKWebView? {
            if let url = navigationAction.request.url, url.scheme != "app" {
                UIApplication.shared.open(url, options: [:], completionHandler: nil)
            }
            return nil
        }
    }
}
