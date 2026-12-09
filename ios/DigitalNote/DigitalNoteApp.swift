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

    func updateUIView(_ uiView: WKWebView, context: Context) {
        context.coordinator.applySafeArea(uiView)
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        var updateCheck: UpdateCheck?
        private var lastTop: CGFloat = -1
        private var lastBottom: CGFloat = -1
        private var lastLeft: CGFloat = -1
        private var lastRight: CGFloat = -1

        // The webview is edge-to-edge (ignoresSafeArea), so the page must pad
        // itself below the status bar/notch and above the home indicator.
        // WKWebView's env(safe-area-inset-*) support varies, so push the real
        // insets as CSS variables the stylesheet max()es with env() — this
        // works on every iOS version and never double-counts.
        func applySafeArea(_ webView: WKWebView) {
            let insets = webView.safeAreaInsets
            guard insets.top != lastTop || insets.bottom != lastBottom
                || insets.left != lastLeft || insets.right != lastRight else { return }
            lastTop = insets.top
            lastBottom = insets.bottom
            lastLeft = insets.left
            lastRight = insets.right
            let js = "document.documentElement.style.setProperty('--dn-sat','\(Int(insets.top))px');"
                + "document.documentElement.style.setProperty('--dn-sab','\(Int(insets.bottom))px');"
                + "document.documentElement.style.setProperty('--dn-sal','\(Int(insets.left))px');"
                + "document.documentElement.style.setProperty('--dn-sar','\(Int(insets.right))px');"
            webView.evaluateJavaScript(js, completionHandler: nil)
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            applySafeArea(webView)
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
