-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keep class com.drahmedyahya.academy.MainActivity$AndroidBridge { *; }
