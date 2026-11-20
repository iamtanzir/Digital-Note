package com.example.digitalnote

import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewAssetLoader

class MainActivity : AppCompatActivity() {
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
            }
        }

        setContentView(webView)
        // https:// + the asset loader gives localStorage a real origin, so notes
        // survive app restarts, and the bundled files load without file:// CORS.
        webView.loadUrl("https://appassets.androidplatform.net/assets/web/index.html")
    }
}
