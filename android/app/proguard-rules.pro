# Covey's native shell has no reflected application classes to preserve.
# Keep methods exposed to Covey's JavaScript settings bridge.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
