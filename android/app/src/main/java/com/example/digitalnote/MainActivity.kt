package com.example.digitalnote

import android.content.Intent
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

    private var updater: Updater? = null

    // Re-check for updates when returning from Settings > Install unknown apps.
    // (updater.check() is invoked from onResume / onActivityResult.)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true       // localStorage -> offline persistence
            settings.allowFileAccess = false
            settings.cacheMode = android.webkit.WebSettings.LOAD_DEFAULT

            webViewClient = object : android.webkit.WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView?,
                    request: WebResourceRequest?
                ): WebResourceResponse? {
                    return request?.url?.let { assetLoader.shouldInterceptRequest(it) }
                }

                // The app is one page; don't navigate it away to external sites.
                override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                    val url = request?.url ?: return false
                    if (url.host == "appassets.androidplatform.net") return false
                    openExternally(url)
                    return true
                }

                // Check for updates once the page can actually receive events
                // (onResume fires before the web bundle has finished loading).
                override fun onPageFinished(view: WebView?, url: String?) {
                    updater?.check()
                }
            }
        }

        setContentView(webView)

        // Self-update (GitHub Releases): exposes window.AndroidUpdater and
        // calls window.DN_AndroidUpdate(...) on check/download/install events.
        updater = Updater(this).apply {
            attach(webView)
            // JavascriptInterface methods run on a background thread; they only
            // touch thread-safe fields / the main-posted emitter.
            webView.addJavascriptInterface(bridge(), "AndroidUpdater")
        }

        // https:// + the asset loader gives localStorage a real origin, so notes
        // survive app restarts, and the bundled files load without file:// CORS.
        webView.loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
    }

    /** Open http(s)/mailto/etc in the user's browser instead of inside the WebView. */
    private fun openExternally(url: android.net.Uri) {
        try {
            val intent = Intent(Intent.ACTION_VIEW, url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            startActivity(intent)
        } catch (_: Exception) { /* no browser installed */ }
    }

    override fun onResume() {
        super.onResume()
        // Fresh check whenever the app comes back (e.g. after granting the
        // "install unknown apps" permission). Network runs off the main
        // thread inside Updater; a no-network check fails silently there.
        updater?.check()
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        updater?.check()
    }

    override fun onDestroy() {
        updater?.detach()
        updater = null
        super.onDestroy()
    }
}
