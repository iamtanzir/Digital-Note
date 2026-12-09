package com.example.digitalnote

import android.content.Intent
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {

    private var updater: Updater? = null
    private var webView: WebView? = null

    // Last insets (px) pushed to the page as CSS variables; -1 = not yet known.
    private var inTop = -1
    private var inBottom = -1
    private var inLeft = -1
    private var inRight = -1

    // Re-check for updates when returning from Settings > Install unknown apps.
    // (updater.check() is invoked from onResume / onActivityResult.)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Draw edge-to-edge on every Android version (15/targetSdk 35 enforces
        // it anyway) so the window dispatches real insets. WebView env()
        // support varies by System WebView build, so we ALSO push the insets
        // to the page as CSS variables (--dn-sat/sab/sal/sar, see styles.css):
        // below the status bar/notch, above the gesture bar, clear of a
        // landscape cutout. Without this the banner sat under the system
        // clock on phones. Listening on the decorView and returning the
        // insets unconsumed keeps the WebView's own dispatch intact.
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ViewCompat.setOnApplyWindowInsetsListener(window.decorView) { _, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            )
            if (bars.top != inTop || bars.bottom != inBottom || bars.left != inLeft || bars.right != inRight) {
                inTop = bars.top; inBottom = bars.bottom; inLeft = bars.left; inRight = bars.right
                pushSafeAreaVars()
            }
            insets
        }

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        val webView = WebView(this).apply {
            this@MainActivity.webView = this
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
                    // Re-apply insets (the listener may have fired before the
                    // page existed), then check for updates.
                    pushSafeAreaVars()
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

    /** Push the last known window insets into the page as CSS variables. */
    private fun pushSafeAreaVars() {
        val view = webView ?: return
        if (inTop < 0) return
        val density = resources.displayMetrics.density
        fun px(v: Int) = (v / density).toInt()
        val js = "document.documentElement.style.setProperty('--dn-sat','${px(inTop)}px');" +
            "document.documentElement.style.setProperty('--dn-sab','${px(inBottom)}px');" +
            "document.documentElement.style.setProperty('--dn-sal','${px(inLeft)}px');" +
            "document.documentElement.style.setProperty('--dn-sar','${px(inRight)}px');"
        view.evaluateJavascript(js, null)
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
