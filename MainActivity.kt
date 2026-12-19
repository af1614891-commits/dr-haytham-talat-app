package com.drhaithamtalaat.academy

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import androidx.core.view.WindowCompat
import androidx.webkit.WebViewAssetLoader
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private val ioExecutor = Executors.newSingleThreadExecutor()
    private var pendingInstallFile: File? = null
    private var isDownloading = false

    companion object {
        private const val START_URL = "https://appassets.androidplatform.net/assets/index.html"
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#0B1120")
        window.navigationBarColor = Color.parseColor("#0B1120")
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0B1120"))
            fitsSystemWindows = true
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0B1120"))
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
        }

        root.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        setContentView(root)

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            allowFileAccess = true
            allowContentAccess = true
            loadWithOverviewMode = true
            useWideViewPort = true
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            mediaPlaybackRequiresUserGesture = false
            textZoom = 100
        }

        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")

        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val url = request.url.toString()

                // 1) Allow app assets & embedded YouTube players inside WebView
                if (url.startsWith("https://appassets.androidplatform.net/") ||
                    url.contains("youtube.com/embed") ||
                    url.contains("youtube-nocookie.com/embed") ||
                    url.contains("docs.google.com/gview")
                ) {
                    return false
                }

                // 2) Intercept any YouTube watch/short/youtu.be link and open inside the built-in player modal
                val ytMatch = Regex("(?:youtu\\.be/|youtube\\.com/(?:watch\\?v=|shorts/|live/))([A-Za-z0-9_-]{11})")
                    .find(url)
                if (ytMatch != null) {
                    val vid = ytMatch.groupValues[1]
                    view.post {
                        view.evaluateJavascript(
                            "window.htOpenVideoPlayer && window.htOpenVideoPlayer('مشاهدة المحاضرة', '$vid');",
                            null
                        )
                    }
                    return true
                }

                // 3) Any other external URL opens in browser
                openExternalUrl(url)
                return true
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("window.__handleAndroidBack ? window.__handleAndroidBack() : false") { result ->
                    if (result != "true") {
                        isEnabled = false
                        onBackPressedDispatcher.onBackPressed()
                        isEnabled = true
                    }
                }
            }
        })

        webView.loadUrl(START_URL)
    }

    override fun onResume() {
        super.onResume()
        val file = pendingInstallFile
        if (file != null && file.exists()) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || packageManager.canRequestPackageInstalls()) {
                pendingInstallFile = null
                launchApkInstaller(file)
            }
        }
    }

    override fun onDestroy() {
        ioExecutor.shutdownNow()
        webView.destroy()
        super.onDestroy()
    }

    private fun openExternalUrl(rawUrl: String) {
        try {
            val trimmed = rawUrl.trim()
            val normalized = if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("mailto:") || trimmed.startsWith("tg:")) {
                trimmed
            } else {
                "https://$trimmed"
            }
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(normalized)).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "لا يوجد تطبيق لفتح هذا الرابط", Toast.LENGTH_SHORT).show()
        } catch (e: Exception) {
            Toast.makeText(this, "تعذر فتح الرابط", Toast.LENGTH_SHORT).show()
        }
    }

    private fun sendUpdateEvent(status: String, progress: Int, message: String) {
        val payload = JSONObject().apply {
            put("status", status)
            put("progress", progress)
            put("message", message)
        }.toString()
        runOnUiThread {
            if (!isFinishing && !isDestroyed) {
                webView.evaluateJavascript(
                    "window.__onNativeUpdateEvent && window.__onNativeUpdateEvent($payload);" +
                    "window.onApkDownloadProgress && window.onApkDownloadProgress($progress, 0, 0, '$message');",
                    null
                )
            }
        }
    }

    private fun openConnectionFollowingRedirects(startUrl: String, maxRedirects: Int = 8): HttpURLConnection {
        var currentUrl = startUrl
        var redirects = 0
        while (redirects <= maxRedirects) {
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = 20000
                readTimeout = 60000
                requestMethod = "GET"
                setRequestProperty("User-Agent", "DrHaithamTalaatApp-Android")
                setRequestProperty("Accept", "*/*")
            }
            val code = conn.responseCode
            if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 || code == 308
            ) {
                val loc = conn.getHeaderField("Location")
                conn.disconnect()
                if (loc.isNullOrBlank()) {
                    throw IllegalStateException("Redirect location missing")
                }
                currentUrl = URL(URL(currentUrl), loc).toString()
                redirects++
            } else {
                return conn
            }
        }
        throw IllegalStateException("Too many redirects")
    }

    private fun launchApkInstaller(apkFile: File) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !packageManager.canRequestPackageInstalls()) {
                pendingInstallFile = apkFile
                sendUpdateEvent("permission", 100, "يرجى تفعيل السماح بتثبيت التطبيقات من هذا المصدر ثم العودة للتطبيق")
                val intent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:$packageName")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                startActivity(intent)
                return
            }

            val uri = FileProvider.getUriForFile(this, "${packageName}.fileprovider", apkFile)
            val installIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            sendUpdateEvent("ready", 100, "تم التحميل بنجاح، جاري فتح شاشة التحديث...")
            startActivity(installIntent)
        } catch (e: Exception) {
            sendUpdateEvent("error", 0, "تعذر تشغيل مثبّت التحديث: ${e.localizedMessage ?: "خطأ غير معروف"}")
        }
    }

    inner class AndroidBridge {

        @JavascriptInterface
        fun getAppVersionCode(): Int {
            return try {
                val pInfo = packageManager.getPackageInfo(packageName, 0)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                    pInfo.longVersionCode.toInt()
                } else {
                    @Suppress("DEPRECATION")
                    pInfo.versionCode
                }
            } catch (e: Exception) {
                1
            }
        }

        @JavascriptInterface
        fun getAppVersionName(): String {
            return try {
                packageManager.getPackageInfo(packageName, 0).versionName ?: "1.0.0"
            } catch (e: Exception) {
                "1.0.0"
            }
        }

        @JavascriptInterface
        fun openExternal(url: String) {
            runOnUiThread { openExternalUrl(url) }
        }

        @JavascriptInterface
        fun setSystemBars(isDark: Boolean) {
            runOnUiThread {
                val barColor = if (isDark) Color.parseColor("#0B1120") else Color.parseColor("#F8FAFC")
                window.statusBarColor = barColor
                window.navigationBarColor = barColor
                WindowCompat.getInsetsController(window, window.decorView).apply {
                    isAppearanceLightStatusBars = !isDark
                    isAppearanceLightNavigationBars = !isDark
                }
            }
        }

        @JavascriptInterface
        fun toast(message: String) {
            runOnUiThread {
                Toast.makeText(this@MainActivity, message, Toast.LENGTH_SHORT).show()
            }
        }

        @JavascriptInterface
        fun downloadAndInstallApk(apkUrl: String) {
            downloadAndInstallUpdate(apkUrl, "latest")
        }

        @JavascriptInterface
        fun downloadAndInstallUpdate(apkUrl: String, versionName: String) {
            if (isDownloading) {
                sendUpdateEvent("progress", 0, "يوجد تحميل تحديث جارٍ بالفعل...")
                return
            }
            if (!apkUrl.startsWith("https://") && !apkUrl.startsWith("http://")) {
                sendUpdateEvent("error", 0, "رابط ملف التحديث غير صالح")
                return
            }

            isDownloading = true
            sendUpdateEvent("start", 0, "جاري الاتصال بخادم التحديثات...")

            ioExecutor.execute {
                var conn: HttpURLConnection? = null
                try {
                    val updatesDir = File(cacheDir, "updates").apply {
                        if (exists()) {
                            listFiles()?.forEach { it.delete() }
                        } else {
                            mkdirs()
                        }
                    }
                    val safeName = versionName.replace(Regex("[^A-Za-z0-9._-]"), "_")
                    val targetApk = File(updatesDir, "dr-haytham-talaat-$safeName.apk")

                    conn = openConnectionFollowingRedirects(apkUrl)
                    val code = conn.responseCode
                    if (code !in 200..299) {
                        throw IllegalStateException("HTTP $code")
                    }

                    val totalBytes = conn.contentLengthLong
                    conn.inputStream.use { input ->
                        FileOutputStream(targetApk).use { output ->
                            val buffer = ByteArray(16 * 1024)
                            var downloaded = 0L
                            var lastPercent = -1
                            while (true) {
                                val read = input.read(buffer)
                                if (read == -1) break
                                output.write(buffer, 0, read)
                                downloaded += read
                                if (totalBytes > 0) {
                                    val percent = ((downloaded * 100) / totalBytes).toInt().coerceIn(0, 100)
                                    if (percent != lastPercent && (percent % 2 == 0 || percent == 100)) {
                                        lastPercent = percent
                                        val mbDone = String.format("%.1f", downloaded / (1024.0 * 1024.0))
                                        val mbTotal = String.format("%.1f", totalBytes / (1024.0 * 1024.0))
                                        sendUpdateEvent("progress", percent, "جاري التحميل: $mbDone / $mbTotal ميجابايت")
                                    }
                                } else {
                                    val mbDone = String.format("%.1f", downloaded / (1024.0 * 1024.0))
                                    sendUpdateEvent("progress", 50, "جاري التحميل: $mbDone ميجابايت...")
                                }
                            }
                            output.flush()
                        }
                    }

                    if (targetApk.length() < 100_000L) {
                        throw IllegalStateException("ملف APK غير مكتمل")
                    }

                    runOnUiThread {
                        launchApkInstaller(targetApk)
                    }
                } catch (e: Exception) {
                    sendUpdateEvent("error", 0, "فشل تحميل التحديث (${e.localizedMessage ?: "خطأ شبكة"})")
                } finally {
                    conn?.disconnect()
                    isDownloading = false
                }
            }
        }
    }
}
