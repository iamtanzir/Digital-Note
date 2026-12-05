package com.example.digitalnote

import android.app.DownloadManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.database.Cursor
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

/**
 * In-app updater for the self-distributed (GitHub Releases) build.
 *
 * A self-signed app can never trigger a *silent* install: Android always
 * shows its own confirmation screen, and Play Protect may add a warning the
 * user has to acknowledge (More details -> Install anyway / keep anyway).
 * What CAN be automated is finding the new version, downloading the APK and
 * handing it to Android's package installer with the same signing key.
 *
 * Pipeline, mirroring an "auto update" but ending at Android's confirmation:
 *   check()          -> compare versionCode with the latest GitHub Release
 *   downloadAndInstall() -> download APK, verify SHA-256 + signing cert match,
 *                         hand the file to PackageInstaller (system dialog),
 *                         asking for the install-unknown-apps permission first
 *
 * The web UI talks to it through `window.AndroidUpdater` (JavascriptInterface)
 * and listens on `window.DN_AndroidUpdate(...)`. Every callback runs on the
 * main thread. No data leaves the device except the release check itself.
 */
class Updater(private val activity: androidx.appcompat.app.AppCompatActivity) {

    companion object {
        private const val RELEASE_API =
            "https://api.github.com/repos/iamtanzir/Digital-Note/releases/latest"
        private const val APK_NAME = "DigitalNote-Android.apk"
        private const val SUMS_NAME = "SHA256SUMS.txt"
        private const val USER_AGENT = "DigitalNote-Android"
        private const val CHANNEL_ID = "app_updates"
        private const val PROVIDER_AUTHORITY_SUFFIX = ".fileprovider"
        private const val REQUEST_INSTALL_PERMISSION = 4242
    }

    private val main = Handler(Looper.getMainLooper())
    private val pool = Executors.newSingleThreadExecutor()
    private var webView: WebView? = null
    private var downloadId: Long = -1L

    /** Filled in by [check]; reused by [downloadAndInstall]. */
    @Volatile private var pendingApkUrl: String? = null
    @Volatile private var pendingSumsUrl: String? = null
    @Volatile private var pendingVersionCode: Int = 0
    @Volatile private var pendingVersionName: String? = null

    private val downloadReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            val id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L)
            if (id != downloadId) return
            onDownloadFinished()
        }
    }

    fun attach(view: WebView) {
        webView = view
        registerReceiver()
        createChannel()
    }

    fun detach() {
        try { activity.unregisterReceiver(downloadReceiver) } catch (_: Exception) {}
        webView = null
        pool.shutdownNow()
    }

    /** JavascriptInterface bridge exposed as `window.AndroidUpdater`. */
    inner class Bridge {
        /** Current installed version: {"versionCode":1,"versionName":"1.0.0"}. */
        @JavascriptInterface
        fun version(): String = JSONObject()
            .put("versionCode", installedVersionCode())
            .put("versionName", installedVersionName())
            .toString()

        /** Manual trigger; result arrives via DN_AndroidUpdate type=check. */
        @JavascriptInterface
        fun checkNow(): Unit = this@Updater.check()

        /** Download + verify + hand to the system installer. */
        @JavascriptInterface
        fun downloadAndInstall(): Unit = this@Updater.downloadAndInstall()

        /** Open Settings > Install unknown apps for this app. */
        @JavascriptInterface
        fun openInstallSettings(): Unit = this@Updater.openInstallSettings()

        /** Whether the user has allowed this app to install APKs. */
        @JavascriptInterface
        fun canInstallPackages(): Boolean = this@Updater.canInstallPackages()
    }

    fun bridge(): Bridge = Bridge()

    // ------------------------------------------------------------ versioning

    fun installedVersionCode(): Int = try {
        val info = activity.packageManager.getPackageInfo(activity.packageName, 0)
        if (Build.VERSION.SDK_INT >= 28) info.longVersionCode.toInt() else @Suppress("DEPRECATION") info.versionCode
    } catch (_: Exception) { 0 }

    // Our CI versions releases vX.Y.Z; the shipped app's own versionCode must
    // match this formula (tools/build_web.py documents it) or every check
    // reports an update. Falls back to the real installed versionCode.
    fun installedSemverVersionCode(): Int = try {
        val name = activity.packageManager.getPackageInfo(activity.packageName, 0).versionName ?: return installedVersionCode()
        versionCodeFrom(name).takeIf { it > 0 } ?: installedVersionCode()
    } catch (_: Exception) { installedVersionCode() }

    fun installedVersionName(): String = try {
        activity.packageManager.getPackageInfo(activity.packageName, 0).versionName ?: ""
    } catch (_: Exception) { "" }

    // ------------------------------------------------------------ check

    /** Runs on a background thread; emits type=check to the web UI. */
    fun check() {
        pool.execute {
            try {
                val json = httpGetJson(RELEASE_API)
                val tag = json.optString("tag_name").removePrefix("v").trim()
                val versionName = tag.ifEmpty { json.optString("name").trim() }
                val versionCode = versionCodeFrom(versionName)

                // Locate our APK + checksum asset; browser_download_url needs no auth.
                var apkUrl: String? = null
                var sumsUrl: String? = null
                val assets = json.optJSONArray("assets")
                if (assets != null) {
                    for (i in 0 until assets.length()) {
                        val asset = assets.getJSONObject(i)
                        val name = asset.optString("name")
                        val url = asset.optString("browser_download_url")
                        if (name == APK_NAME) apkUrl = url
                        if (name == SUMS_NAME) sumsUrl = url
                    }
                }

                pendingApkUrl = apkUrl
                pendingSumsUrl = sumsUrl
                pendingVersionCode = versionCode
                pendingVersionName = versionName.ifEmpty { null }

                if (apkUrl.isNullOrEmpty()) {
                    emit("check", mapOf("status" to "error", "message" to "No APK in latest release"))
                    return@execute
                }

                // The app's versionCode (set by CI to the semver formula) is the
                // source of truth; if it's missing fall back to parsing versionName.
                val installed = installedVersionCode().takeIf { it > 0 } ?: installedSemverVersionCode()

                if (versionCode > installed) {
                    emit(
                        "check",
                        mapOf(
                            "status" to "available",
                            "versionName" to versionName,
                            "versionCode" to versionCode,
                            "apkUrl" to apkUrl,
                        )
                    )
                } else {
                    emit("check", mapOf("status" to "current", "versionName" to versionName, "versionCode" to versionCode))
                }
            } catch (e: Exception) {
                emit("check", mapOf("status" to "error", "message" to (e.message ?: "network error")))
            }
        }
    }

    /** 1.0.0 -> 1000000, 1.2.3 -> 1002003, v2 -> 2000000. Unknown -> 0. */
    private fun versionCodeFrom(versionName: String): Int {
        val parts = versionName.trim().removePrefix("v").split(".")
        fun num(i: Int): Int = parts.getOrNull(i)?.takeWhile { it.isDigit() }?.toIntOrNull() ?: 0
        // Pre-release/build suffixes ("1.1.0-beta") compare as the base version.
        val major = num(0); val minor = num(1); val patch = num(2)
        return major * 1_000_000 + minor * 1_000 + patch
    }

    // ------------------------------------------------------ download + install

    fun downloadAndInstall() {
        val url = pendingApkUrl
        if (url.isNullOrEmpty()) {
            emit("download", mapOf("status" to "error", "message" to "No update found; check first"))
            return
        }
        if (!canInstallPackages()) {
            emit("install", mapOf("status" to "permission"))
            return
        }
        // Re-verify the latest version is still newer than what's installed.
        val installed = installedVersionCode().takeIf { it > 0 } ?: installedSemverVersionCode()
        if (pendingVersionCode != 0 && pendingVersionCode <= installed) {
            emit("download", mapOf("status" to "current"))
            return
        }

        val file = updateFile()
        try { if (file.exists()) file.delete() } catch (_: Exception) {}

        val manager = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val request = DownloadManager.Request(Uri.parse(url))
            .setTitle("Digital Note update")
            .setDescription("Downloading the latest version…")
            .setMimeType("application/vnd.android.package-archive")
            .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE)
            .setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS, file.name)
            .setAllowedOverMetered(true)
            .setAllowedOverRoaming(false)
        request.addRequestHeader("User-Agent", USER_AGENT)

        downloadId = manager.enqueue(request)
        emit("download", mapOf("status" to "started"))
        startProgressLoop(manager)
    }

    private fun startProgressLoop(manager: DownloadManager) {
        pool.execute {
            while (true) {
                if (Thread.currentThread().isInterrupted) return@execute
                val query = DownloadManager.Query().setFilterById(downloadId)
                val cursor: Cursor? = try { manager.query(query) } catch (_: Exception) { null }
                if (cursor == null) break
                // Read the row without `Cursor.use` returning: `total`/`done`
                // are computed here so nothing escapes a lambda scope.
                var done = -1L
                var total = -1L
                cursor.use {
                    if (it.moveToFirst()) {
                        done = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
                        total = it.getLong(it.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
                        val status = it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
                        if (status == DownloadManager.STATUS_SUCCESSFUL || status == DownloadManager.STATUS_FAILED) {
                            // total known; loop exits below on done>=total
                        }
                    }
                }
                val percent = if (total > 0) ((done * 100) / total).toInt().coerceIn(0, 100) else 0
                emit("download", mapOf("status" to "progress", "percent" to percent))
                if (done >= total && total > 0) break
                try { Thread.sleep(400) } catch (_: InterruptedException) { return@execute }
            }
        }
    }

    /** Called when DownloadManager reports completion. */
    private fun onDownloadFinished() {
        val manager = activity.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val query = DownloadManager.Query().setFilterById(downloadId)
        val cursor: Cursor? = try { manager.query(query) } catch (_: Exception) { null }
        val status = cursor?.use { if (it.moveToFirst()) it.getInt(it.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) else -1 } ?: -1

        val file = updateFile()
        if (status != DownloadManager.STATUS_SUCCESSFUL || !file.exists()) {
            emit("download", mapOf("status" to "error", "message" to "Download failed (status $status)"))
            return
        }

        pool.execute {
            try {
                // Integrity + authenticity BEFORE installing:
                //  1. SHA-256 against the release's SHA256SUMS.txt (best-effort)
                //  2. signing certificate identical to the installed app's
                verifyChecksum(file)?.let { problem ->
                    emit("download", mapOf("status" to "error", "message" to problem))
                    file.delete()
                    return@execute
                }
                if (!signatureMatchesInstalled(file)) {
                    emit(
                        "download",
                        mapOf("status" to "error", "message" to "APK is not signed with the same key as the installed app")
                    )
                    file.delete()
                    return@execute
                }
                emit("download", mapOf("status" to "installing"))
                notifyUpdateReady()
                launchInstaller(file)
            } catch (e: Exception) {
                emit("download", mapOf("status" to "error", "message" to (e.message ?: "verify failed")))
            }
        }
    }

    /** Returns a human-readable problem, or null when OK / not checkable. */
    private fun verifyChecksum(file: File): String? {
        val sumsUrl = pendingSumsUrl ?: return null // no checksum published: skip
        return try {
            val sums = httpGet(sumsUrl)
            val expected = sums.lineSequence()
                .map { it.trim() }
                .filter { it.endsWith(APK_NAME) }
                .map { it.substringBefore(' ').substringBefore('\t').trim() }
                .firstOrNull()
                ?.lowercase()
                ?: return null // asset listed nowhere: can't verify, don't block
            val actual = sha256(file)
            if (actual != expected) "Checksum mismatch — download may be incomplete" else null
        } catch (_: Exception) {
            null // network hiccup fetching checksums shouldn't block install
        }
    }

    /** The update MUST be signed with the same certificate as the installed app. */
    private fun signatureMatchesInstalled(apk: File): Boolean {
        return try {
            val pm = activity.packageManager
            val ours = ownSigningCerts(pm)
            val theirs = apkSigningCerts(pm, apk)
            ours.isNotEmpty() && theirs.isNotEmpty() && ours == theirs
        } catch (_: Throwable) {
            false
        }
    }

    /** Sorted SHA-256 digests of every signer of the installed package. */
    private fun ownSigningCerts(pm: android.content.pm.PackageManager): List<String> = try {
        if (Build.VERSION.SDK_INT >= 28) {
            pm.getPackageInfo(activity.packageName, android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES)
                .signingInfo?.apkContentsSigners?.mapNotNull { certDigest(it.toByteArray()) }?.sorted() ?: emptyList()
        } else {
            @Suppress("DEPRECATION")
            pm.getPackageInfo(activity.packageName, android.content.pm.PackageManager.GET_SIGNATURES)
                .signatures?.mapNotNull { certDigest(it.toByteArray()) }?.sorted() ?: emptyList()
        }
    } catch (_: Throwable) { emptyList() }

    /** Sorted SHA-256 digests of every signer recorded inside the APK. */
    private fun apkSigningCerts(pm: android.content.pm.PackageManager, apk: File): List<String> = try {
        if (Build.VERSION.SDK_INT >= 28) {
            pm.getPackageArchiveInfo(apk.absolutePath, android.content.pm.PackageManager.GET_SIGNING_CERTIFICATES)
                ?.signingInfo?.apkContentsSigners?.mapNotNull { certDigest(it.toByteArray()) }?.sorted() ?: emptyList()
        } else {
            @Suppress("DEPRECATION")
            pm.getPackageArchiveInfo(apk.absolutePath, android.content.pm.PackageManager.GET_SIGNATURES)
                ?.signatures?.mapNotNull { certDigest(it.toByteArray()) }?.sorted() ?: emptyList()
        }
    } catch (_: Throwable) { emptyList() }

    private fun certDigest(bytes: ByteArray?): String? =
        if (bytes == null) null else MessageDigest.getInstance("SHA-256").digest(bytes).joinToString("") { "%02x".format(it) }

    // ------------------------------------------------------------ install

    fun canInstallPackages(): Boolean =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) activity.packageManager.canRequestPackageInstalls() else true

    fun openInstallSettings() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.packageName))
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            try { activity.startActivityForResult(intent, REQUEST_INSTALL_PERMISSION) } catch (_: Exception) { activity.startActivity(intent) }
        }
    }

    private fun launchInstaller(file: File) {
        val uri = FileProvider.getUriForFile(activity, activity.packageName + PROVIDER_AUTHORITY_SUFFIX, file)
        val intent = Intent(Intent.ACTION_VIEW)
            .setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        activity.startActivity(intent)
        emit("install", mapOf("status" to "launched"))
    }

    private fun notifyUpdateReady() {
        try {
            val file = updateFile()
            val uri = FileProvider.getUriForFile(activity, activity.packageName + PROVIDER_AUTHORITY_SUFFIX, file)
            val intent = Intent(Intent.ACTION_VIEW)
                .setDataAndType(uri, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val pending = PendingIntent.getActivity(
                activity, 0, intent,
                if (Build.VERSION.SDK_INT >= 23) PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT else PendingIntent.FLAG_UPDATE_CURRENT
            )
            val nm = activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                android.app.Notification.Builder(activity, CHANNEL_ID)
            } else {
                @Suppress("DEPRECATION") android.app.Notification.Builder(activity)
            }
            builder.setContentTitle("নতুন Digital Note ডাউনলোড হয়েছে")
                .setContentText("ইনস্টল করতে চাপো")
                .setSmallIcon(activity.applicationInfo.icon)
                .setContentIntent(pending)
                .setAutoCancel(true)
            nm.notify(1001, builder.build())
        } catch (_: Exception) { /* notification is best-effort */ }
    }

    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(CHANNEL_ID, "App updates", NotificationManager.IMPORTANCE_LOW)
            (activity.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager).createNotificationChannel(channel)
        }
    }

    // ------------------------------------------------------------ plumbing

    private fun updateFile(): File {
        val dir = activity.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: activity.filesDir
        if (!dir.exists()) dir.mkdirs()
        return File(dir, APK_NAME)
    }

    private fun registerReceiver() {
        val filter = IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            activity.registerReceiver(downloadReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag") activity.registerReceiver(downloadReceiver, filter)
        }
    }

    /** Emit a `window.DN_AndroidUpdate(...)` call on the main thread. */
    private fun emit(type: String, data: Map<String, Any?>) {
        val obj = JSONObject()
        obj.put("type", type)
        for ((k, v) in data) obj.put(k, v ?: JSONObject.NULL)
        val js = "window.DN_AndroidUpdate && window.DN_AndroidUpdate(" + obj.toString() + ")"
        main.post { webView?.evaluateJavascript(js, null) }
    }

    // ------------------------------------------------------------ http

    private fun httpGetJson(url: String): JSONObject = JSONObject(httpGet(url))

    private fun httpGet(url: String): String {
        val connection = URL(url).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = "GET"
            connection.setRequestProperty("User-Agent", USER_AGENT)
            connection.setRequestProperty("Accept", "application/vnd.github+json")
            connection.connectTimeout = 15000
            connection.readTimeout = 20000
            connection.instanceFollowRedirects = true
            val code = connection.responseCode
            if (code !in 200..299) throw IllegalStateException("HTTP $code")
            return connection.inputStream.bufferedReader().use { it.readText() }
        } finally {
            connection.disconnect()
        }
    }

    private fun sha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        file.inputStream().use { input ->
            val buf = ByteArray(8192)
            while (true) {
                val read = input.read(buf)
                if (read < 0) break
                digest.update(buf, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }
}
