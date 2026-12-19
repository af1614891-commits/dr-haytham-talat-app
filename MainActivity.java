package com.drahmedyahya.academy;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.Window;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends AppCompatActivity {

    private static final String ASSET_ORIGIN = "https://appassets.androidplatform.net";
    private static final String START_URL = ASSET_ORIGIN + "/assets/index.html";

    private WebView webView;
    private WebViewAssetLoader assetLoader;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService executor = Executors.newCachedThreadPool();

    private String pendingApkUrl = null;
    private String pendingApkVersion = null;
    private ValueCallback<Uri[]> filePathCallback = null;
    private static final int FILECHOOSER_REQUEST_CODE = 2049;
    private boolean waitingForInstallPermission = false;
    private File readyApkFile = null;

    @SuppressLint({"SetJavaScriptEnabled", "JavascriptInterface"})
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        applyBarColors(true);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#0B1117"));
        setContentView(webView);

        assetLoader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        webView.addJavascriptInterface(new AndroidBridge(), "AndroidBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Nullable
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return assetLoader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(ASSET_ORIGIN + "/")) {
                    return false;
                }
                openUrlExternally(url);
                return true;
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams fileChooserParams) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = callback;
                try {
                    android.content.Intent intent = new android.content.Intent(android.content.Intent.ACTION_GET_CONTENT);
                    intent.addCategory(android.content.Intent.CATEGORY_OPENABLE);
                    String[] acceptTypes = fileChooserParams != null ? fileChooserParams.getAcceptTypes() : null;
                    if (acceptTypes != null && acceptTypes.length > 0 && acceptTypes[0] != null && !acceptTypes[0].isEmpty()) {
                        intent.setType("*/*");
                        intent.putExtra(android.content.Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", "image/*"});
                    } else {
                        intent.setType("*/*");
                        intent.putExtra(android.content.Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", "image/*"});
                    }
                    startActivityForResult(android.content.Intent.createChooser(intent, "اختر ملف PDF أو صورة"), FILECHOOSER_REQUEST_CODE);
                    return true;
                } catch (Exception e) {
                    filePathCallback = null;
                    return false;
                }
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                return super.onConsoleMessage(cm);
            }
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                webView.evaluateJavascript(
                        "(function(){ return (window.__handleBackButton && window.__handleBackButton()) ? 'handled' : 'exit'; })()",
                        value -> {
                            if (value != null && value.contains("handled")) {
                                return;
                            }
                            if (webView.canGoBack()) {
                                webView.goBack();
                            } else {
                                finish();
                            }
                        }
                );
            }
        });

        webView.loadUrl(START_URL);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (waitingForInstallPermission && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            if (getPackageManager().canRequestPackageInstalls()) {
                waitingForInstallPermission = false;
                if (readyApkFile != null && readyApkFile.exists()) {
                    launchApkInstaller(readyApkFile);
                } else if (pendingApkUrl != null) {
                    String url = pendingApkUrl;
                    String ver = pendingApkVersion != null ? pendingApkVersion : "";
                    pendingApkUrl = null;
                    pendingApkVersion = null;
                    startApkDownload(url, ver);
                }
            }
        }
    }

    @Override
    protected void onDestroy() {
        executor.shutdownNow();
        if (webView != null) {
            webView.destroy();
        }
        super.onDestroy();
    }

    private void applyBarColors(boolean isDark) {
        Window window = getWindow();
        int bgColor = Color.parseColor(isDark ? "#0B1117" : "#F8FAFC");
        window.setStatusBarColor(bgColor);
        window.setNavigationBarColor(bgColor);
        View decor = window.getDecorView();
        WindowInsetsControllerCompat controller = new WindowInsetsControllerCompat(window, decor);
        controller.setAppearanceLightStatusBars(!isDark);
        controller.setAppearanceLightNavigationBars(!isDark);
    }

    private void openUrlExternally(String url) {
        if (url == null || url.trim().isEmpty()) return;
        String cleanUrl = url.trim();
        if (!(cleanUrl.startsWith("https://") || cleanUrl.startsWith("http://")
                || cleanUrl.startsWith("tg://") || cleanUrl.startsWith("vnd.youtube:")
                || cleanUrl.startsWith("mailto:"))) {
            showToast("الرابط غير صالح");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(cleanUrl));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            showToast("لا يوجد تطبيق مناسب لفتح هذا الرابط");
        } catch (Exception e) {
            showToast("تعذر فتح الرابط");
        }
    }

    private void showToast(String msg) {
        mainHandler.post(() -> Toast.makeText(MainActivity.this, msg, Toast.LENGTH_SHORT).show());
    }

    private void emitUpdateProgress(int percent, String status, String message) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("percent", percent);
            obj.put("status", status);
            obj.put("message", message);
            String js = "window.__onUpdateProgress && window.__onUpdateProgress(" + obj.toString() + ");";
            mainHandler.post(() -> webView.evaluateJavascript(js, null));
        } catch (Exception ignored) {
        }
    }

    private HttpURLConnection openFollowingRedirects(String rawUrl) throws Exception {
        String current = rawUrl;
        for (int i = 0; i < 8; i++) {
            URL u = new URL(current);
            HttpURLConnection conn = (HttpURLConnection) u.openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "DrAhmedYahyaAcademy-AndroidUpdater");
            conn.connect();
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_TEMP
                    || code == HttpURLConnection.HTTP_MOVED_PERM
                    || code == HttpURLConnection.HTTP_SEE_OTHER
                    || code == 307 || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || loc.isEmpty()) {
                    throw new Exception("Redirect without Location header");
                }
                current = new URL(u, loc).toString();
                continue;
            }
            return conn;
        }
        throw new Exception("Too many redirects");
    }

    private void startApkDownload(String apkUrl, String versionName) {
        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                emitUpdateProgress(0, "downloading", "جاري الاتصال بخادم التحديث...");
                conn = openFollowingRedirects(apkUrl);
                int code = conn.getResponseCode();
                if (code < 200 || code >= 300) {
                    emitUpdateProgress(0, "error", "تعذر تنزيل التحديث (رمز الاستجابة: " + code + ")");
                    return;
                }

                long total = conn.getContentLengthLong();
                File dir = new File(getCacheDir(), "updates");
                if (!dir.exists()) {
                    dir.mkdirs();
                }
                File outFile = new File(dir, "update.apk");
                if (outFile.exists()) {
                    outFile.delete();
                }

                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(outFile)) {
                    byte[] buf = new byte[16384];
                    int read;
                    long downloaded = 0;
                    int lastPercent = -1;
                    while ((read = in.read(buf)) != -1) {
                        out.write(buf, 0, read);
                        downloaded += read;
                        if (total > 0) {
                            int pct = (int) Math.min(99, (downloaded * 100L) / total);
                            if (pct != lastPercent) {
                                lastPercent = pct;
                                emitUpdateProgress(pct, "downloading", "جاري تحميل التحديث... " + pct + "%");
                            }
                        } else {
                            long mb = downloaded / (1024 * 1024);
                            emitUpdateProgress(50, "downloading", "جاري التحميل... (" + mb + " MB)");
                        }
                    }
                    out.flush();
                }

                // Verify APK magic header (ZIP: 'P' 'K') and reasonable file size
                if (outFile.length() < 100_000) {
                    emitUpdateProgress(0, "error", "الملف الذي تم تنزيله غير صالح أو ناقص. تأكد من رابط الـ APK.");
                    return;
                }
                try (FileInputStream fis = new FileInputStream(outFile)) {
                    int b0 = fis.read();
                    int b1 = fis.read();
                    if (b0 != 0x50 || b1 != 0x4B) {
                        emitUpdateProgress(0, "error", "الرابط لا يشير إلى ملف APK مباشر.");
                        return;
                    }
                }

                readyApkFile = outFile;
                emitUpdateProgress(100, "ready", "اكتمل تحميل التحديث، جاري فتح التثبيت...");

                mainHandler.post(() -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !getPackageManager().canRequestPackageInstalls()) {
                        waitingForInstallPermission = true;
                        showToast("يرجى تفعيل خيار السماح بتثبيت التطبيقات من هذا المصدر");
                        Intent permIntent = new Intent(
                                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                Uri.parse("package:" + getPackageName())
                        );
                        startActivity(permIntent);
                    } else {
                        launchApkInstaller(outFile);
                    }
                });
            } catch (Exception e) {
                emitUpdateProgress(0, "error", "فشل تحميل التحديث: " + (e.getMessage() != null ? e.getMessage() : "خطأ في الاتصال"));
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void launchApkInstaller(File apkFile) {
        try {
            Uri apkUri = FileProvider.getUriForFile(
                    this,
                    getPackageName() + ".fileprovider",
                    apkFile
            );
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            emitUpdateProgress(0, "error", "تعذر فتح مثبت التطبيقات: " + e.getMessage());
            showToast("تعذر فتح مثبت التطبيقات");
        }
    }

    private class AndroidBridge {

        @JavascriptInterface
        public void openExternalUrl(String url) {
            mainHandler.post(() -> openUrlExternally(url));
        }

        @JavascriptInterface
        public String getAppInfo() {
            try {
                PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                long vc = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                        ? pi.getLongVersionCode()
                        : pi.versionCode;
                JSONObject obj = new JSONObject();
                obj.put("versionCode", vc);
                obj.put("versionName", pi.versionName != null ? pi.versionName : "1.0.0");
                obj.put("packageName", getPackageName());
                obj.put("platform", "android");
                return obj.toString();
            } catch (Exception e) {
                return "{\"versionCode\":1,\"versionName\":\"1.0.0\",\"platform\":\"android\"}";
            }
        }

        @JavascriptInterface
        public void downloadAndInstallApk(String apkUrl, String versionName) {
            if (apkUrl == null || apkUrl.trim().isEmpty()) {
                emitUpdateProgress(0, "error", "رابط ملف التحديث غير متوفر.");
                return;
            }
            String clean = apkUrl.trim();
            if (!clean.startsWith("https://") && !clean.startsWith("http://")) {
                emitUpdateProgress(0, "error", "رابط التحديث يجب أن يبدأ بـ https://");
                return;
            }
            pendingApkUrl = clean;
            pendingApkVersion = versionName;
            startApkDownload(clean, versionName);
        }

        @JavascriptInterface
        public void fetchText(String reqId, String url) {
            executor.execute(() -> {
                HttpURLConnection conn = null;
                try {
                    conn = openFollowingRedirects(url);
                    int code = conn.getResponseCode();
                    if (code < 200 || code >= 300) {
                        sendFetchCallback(reqId, false, "HTTP " + code);
                        return;
                    }
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader br = new BufferedReader(
                            new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) {
                            sb.append(line).append('\n');
                        }
                    }
                    sendFetchCallback(reqId, true, sb.toString());
                } catch (Exception e) {
                    sendFetchCallback(reqId, false, e.getMessage() != null ? e.getMessage() : "network error");
                } finally {
                    if (conn != null) conn.disconnect();
                }
            });
        }

        private void sendFetchCallback(String reqId, boolean ok, String body) {
            String js = "window.__onNativeFetch && window.__onNativeFetch("
                    + JSONObject.quote(reqId) + ", "
                    + (ok ? "true" : "false") + ", "
                    + JSONObject.quote(body != null ? body : "") + ");";
            mainHandler.post(() -> webView.evaluateJavascript(js, null));
        }

        @JavascriptInterface
        public void setThemeBars(boolean isDark) {
            mainHandler.post(() -> {
                applyBarColors(isDark);
                webView.setBackgroundColor(Color.parseColor(isDark ? "#0B1117" : "#F8FAFC"));
            });
        }

        @JavascriptInterface
        public void shareText(String title, String text) {
            mainHandler.post(() -> {
                try {
                    Intent sendIntent = new Intent(Intent.ACTION_SEND);
                    sendIntent.setType("text/plain");
                    sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                    sendIntent.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(sendIntent, "مشاركة عبر"));
                } catch (Exception e) {
                    showToast("تعذر فتح المشاركة");
                }
            });
        }

        @JavascriptInterface
        public void copyToClipboard(String text) {
            mainHandler.post(() -> {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) {
                    cm.setPrimaryClip(ClipData.newPlainText("text", text));
                    showToast("تم النسخ");
                }
            });
        }

        @JavascriptInterface
        public void showToast(String msg) {
            MainActivity.this.showToast(msg);
        }
    }
}
