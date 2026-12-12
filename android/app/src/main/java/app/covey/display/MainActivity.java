package app.covey.display;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.nsd.NsdManager;
import android.net.Uri;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;

import java.net.InetAddress;
import java.util.ArrayList;
import java.util.Locale;

import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String SERVICE_TYPE = "_covey._tcp.";
    private static final String PREFS = "covey_display";
    private static final String SERVER_URL = "server_url";
    private static final int VOICE_INPUT_REQUEST = 2401;
    private static final int TERRACOTTA = Color.rgb(221, 109, 74);
    private static final int INK = Color.rgb(30, 41, 59);
    private static final int CANVAS = Color.rgb(246, 242, 237);

    private final Handler handler = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView webView;
    private View connectionView;
    private TextView statusText;
    private EditText addressInput;
    private NsdManager nsdManager;
    private NsdManager.DiscoveryListener discoveryListener;
    private WifiManager.MulticastLock multicastLock;
    private SharedPreferences preferences;
    private String pendingUrl;
    private boolean pageLoaded;
    private boolean mainFrameFailed;
    private boolean manualChooserOpen;
    private boolean explicitServerSelection;
    private boolean voiceInputInProgress;
    private final Runnable reconnect = new Runnable() {
        @Override public void run() {
            if (!pageLoaded && pendingUrl != null && connectionView.getVisibility() == View.VISIBLE) {
                mainFrameFailed = false;
                loadPendingUrl(false);
                handler.postDelayed(this, 5000);
            }
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        preferences = getSharedPreferences(PREFS, MODE_PRIVATE);
        nsdManager = (NsdManager) getSystemService(Context.NSD_SERVICE);

        root = new FrameLayout(this);
        root.setBackgroundColor(CANVAS);
        setContentView(root);
        configureWebView();
        connectionView = buildConnectionView();
        root.addView(connectionView);
        enterImmersiveMode();

        String savedUrl = preferences.getString(SERVER_URL, "");
        if (savedUrl.isEmpty()) {
            startDiscovery();
        } else {
            addressInput.setText(savedUrl);
            connect(savedUrl, true);
        }
    }

    private void configureWebView() {
        webView = new WebView(this);
        webView.setBackgroundColor(CANVAS);
        webView.setVisibility(View.GONE);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setTextZoom(100);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setUserAgentString(settings.getUserAgentString() + " CoveyDisplay/0.1.0");
        webView.addJavascriptInterface(new CoveyBridge(), "CoveyNative");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                if (mainFrameFailed) return;
                if (!isPendingUrl(url)) return;
                pageLoaded = true;
                handler.removeCallbacks(reconnect);
                preferences.edit().putString(SERVER_URL, pendingUrl).apply();
                stopDiscovery();
                connectionView.setVisibility(View.GONE);
                webView.setVisibility(View.VISIBLE);
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                if (!isPendingUrl(request.getUrl().toString())) return;
                pageLoaded = false;
                mainFrameFailed = true;
                if (explicitServerSelection) {
                    showConnectionState("Covey Server isn’t reachable at this address yet. We’ll keep retrying.");
                } else {
                    showConnectionState("Covey Server isn’t reachable yet. We’ll keep looking.");
                    startDiscovery();
                }
                handler.removeCallbacks(reconnect);
                handler.postDelayed(reconnect, 5000);
            }
        });
        root.addView(webView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));
    }

    private final class CoveyBridge {
        @JavascriptInterface
        public void startVoiceInput() {
            handler.post(() -> {
                if (voiceInputInProgress || !pageLoaded || !isPendingUrl(webView.getUrl())) return;
                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
                intent.putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak your event or task");
                try {
                    voiceInputInProgress = true;
                    startActivityForResult(intent, VOICE_INPUT_REQUEST);
                } catch (ActivityNotFoundException error) {
                    voiceInputInProgress = false;
                    deliverVoiceInput("", "Speech input is unavailable on this device.");
                }
            });
        }

        @JavascriptInterface
        public void openReleaseUrl(String value) {
            Uri uri = Uri.parse(value == null ? "" : value);
            if (!"https".equals(uri.getScheme()) || !"github.com".equals(uri.getHost()) ||
                uri.getPath() == null || !uri.getPath().startsWith("/monster-party/Covey/releases")) return;
            runOnUiThread(() -> startActivity(new Intent(Intent.ACTION_VIEW, uri)));
        }

        @JavascriptInterface
        public String getServerConfig() {
            String value = preferences.getString(SERVER_URL, pendingUrl == null ? "" : pendingUrl);
            String normalized = normalizeUrl(value);
            android.net.Uri uri = normalized == null ? android.net.Uri.EMPTY : android.net.Uri.parse(normalized);
            JSONObject result = new JSONObject();
            try {
                result.put("address", uri.getHost() == null ? "" : uri.getHost());
                result.put("port", uri.getPort() == -1 ? 3030 : uri.getPort());
            } catch (org.json.JSONException ignored) { }
            return result.toString();
        }

        @JavascriptInterface
        public boolean updateServer(String address, int port) {
            if (address == null || address.trim().isEmpty() || port < 1 || port > 65535) return false;
            String value = address.trim();
            if (!value.matches("^[a-zA-Z][a-zA-Z0-9+.-]*://.*$")) value = "http://" + value;
            android.net.Uri uri = android.net.Uri.parse(value);
            String host = uri.getHost();
            if (host == null || host.isEmpty()) return false;
            String scheme = uri.getScheme() == null ? "http" : uri.getScheme();
            String urlHost = host.contains(":") ? "[" + host + "]" : host;
            String target = scheme + "://" + urlHost + ":" + port;
            handler.post(() -> {
                preferences.edit().putString(SERVER_URL, target).apply();
                addressInput.setText(target);
                connect(target, true);
            });
            return true;
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != VOICE_INPUT_REQUEST) return;
        voiceInputInProgress = false;
        if (resultCode == RESULT_OK && data != null) {
            ArrayList<String> results = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (results != null && !results.isEmpty()) {
                deliverVoiceInput(results.get(0), "");
                return;
            }
        }
        deliverVoiceInput("", resultCode == RESULT_CANCELED ? "Dictation cancelled." : "No speech captured. Try again.");
    }

    private void deliverVoiceInput(String transcript, String error) {
        if (webView == null || webView.getVisibility() != View.VISIBLE) return;
        String script = "window.CoveyVoiceInput?.receive(" + JSONObject.quote(transcript) + "," + JSONObject.quote(error) + ")";
        webView.evaluateJavascript(script, null);
    }

    private View buildConnectionView() {
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.setPadding(dp(32), dp(32), dp(32), dp(32));

        TextView mark = new TextView(this);
        mark.setText("⌂");
        mark.setTextColor(TERRACOTTA);
        mark.setTextSize(52);
        mark.setGravity(Gravity.CENTER);
        panel.addView(mark, sized(ViewGroup.LayoutParams.MATCH_PARENT, dp(72)));

        TextView title = new TextView(this);
        title.setText("Connect to Covey Server");
        title.setTextColor(INK);
        title.setTextSize(26);
        title.setGravity(Gravity.CENTER);
        title.setTypeface(title.getTypeface(), android.graphics.Typeface.BOLD);
        panel.addView(title, spaced(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, 8));

        statusText = new TextView(this);
        statusText.setText("Looking for Covey Server on this Wi-Fi network…\nYou can also enter any Covey Server address below.");
        statusText.setTextColor(Color.rgb(89, 99, 116));
        statusText.setTextSize(16);
        statusText.setGravity(Gravity.CENTER);
        panel.addView(statusText, spaced(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, 20));

        ProgressBar progress = new ProgressBar(this);
        progress.setIndeterminateTintList(android.content.res.ColorStateList.valueOf(TERRACOTTA));
        panel.addView(progress, spaced(dp(40), dp(40), 22));

        addressInput = new EditText(this);
        addressInput.setSingleLine(true);
        addressInput.setTextSize(16);
        addressInput.setHint("192.168.1.20:3030");
        addressInput.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI);
        addressInput.setPadding(dp(16), 0, dp(16), 0);
        android.graphics.drawable.GradientDrawable field = new android.graphics.drawable.GradientDrawable();
        field.setColor(Color.WHITE);
        field.setCornerRadius(dp(14));
        field.setStroke(dp(1), Color.rgb(218, 214, 210));
        addressInput.setBackground(field);
        LinearLayout.LayoutParams fieldParams = spaced(ViewGroup.LayoutParams.MATCH_PARENT, dp(56), 28);
        fieldParams.width = Math.min(dp(440), getResources().getDisplayMetrics().widthPixels - dp(64));
        panel.addView(addressInput, fieldParams);

        Button connect = new Button(this);
        connect.setText("Connect");
        connect.setTextColor(Color.WHITE);
        connect.setTextSize(16);
        connect.setAllCaps(false);
        android.graphics.drawable.GradientDrawable button = new android.graphics.drawable.GradientDrawable();
        button.setColor(TERRACOTTA);
        button.setCornerRadius(dp(14));
        connect.setBackground(button);
        connect.setOnClickListener(view -> connect(addressInput.getText().toString(), true));
        LinearLayout.LayoutParams buttonParams = spaced(dp(180), dp(56), 12);
        panel.addView(connect, buttonParams);

        FrameLayout holder = new FrameLayout(this);
        holder.setBackgroundColor(CANVAS);
        FrameLayout.LayoutParams panelParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        );
        holder.addView(panel, panelParams);
        return holder;
    }

    private void connect(String value) {
        connect(value, false);
    }

    private void connect(String value, boolean userSelected) {
        String url = normalizeUrl(value);
        if (url == null) {
            showConnectionState("Enter the network address of the computer running Covey Server.");
            return;
        }
        pendingUrl = url;
        explicitServerSelection = userSelected;
        manualChooserOpen = false;
        pageLoaded = false;
        mainFrameFailed = false;
        handler.removeCallbacks(reconnect);
        addressInput.setText(url);
        showConnectionState("Connecting to " + url.replace("http://", "") + "…");
        stopDiscovery();
        loadPendingUrl(userSelected);
    }

    private void loadPendingUrl(boolean clearCachedPage) {
        if (pendingUrl == null) return;
        webView.stopLoading();
        if (clearCachedPage) {
            webView.clearHistory();
            webView.clearCache(true);
        }
        webView.loadUrl(pendingUrl);
    }

    private boolean isPendingUrl(String value) {
        if (pendingUrl == null || value == null) return false;
        String candidate = value.replaceFirst("/+$", "");
        return candidate.equals(pendingUrl) || candidate.startsWith(pendingUrl + "/");
    }

    private String normalizeUrl(String value) {
        String url = value == null ? "" : value.trim();
        if (url.isEmpty()) return null;
        if (!url.matches("^[a-zA-Z][a-zA-Z0-9+.-]*://.*$")) url = "http://" + url;
        android.net.Uri uri = android.net.Uri.parse(url);
        if (uri.getHost() == null) return null;
        if (uri.getPort() == -1) {
            url = url.replaceFirst("/+$", "") + ":3030";
        }
        return url.replaceFirst("/+$", "");
    }

    private void showConnectionState(String message) {
        statusText.setText(message);
        connectionView.setVisibility(View.VISIBLE);
        webView.setVisibility(View.GONE);
    }

    private void startDiscovery() {
        if (discoveryListener != null) return;
        WifiManager wifi = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        multicastLock = wifi.createMulticastLock("covey-discovery");
        multicastLock.setReferenceCounted(false);
        multicastLock.acquire();

        discoveryListener = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String type) {
                showConnectionState("Looking for Covey Server on this Wi-Fi network…\nYou can also enter any Covey Server address below.");
            }
            @Override public void onServiceFound(NsdServiceInfo service) {
                if (!service.getServiceType().toLowerCase(Locale.US).contains("_covey._tcp")) return;
                nsdManager.resolveService(service, new NsdManager.ResolveListener() {
                    @Override public void onResolveFailed(NsdServiceInfo info, int code) { }
                    @Override public void onServiceResolved(NsdServiceInfo info) {
                        InetAddress host = info.getHost();
                        if (host == null) return;
                        handler.post(() -> {
                            String discoveredUrl = "http://" + host.getHostAddress() + ":" + info.getPort();
                            if (manualChooserOpen) {
                                addressInput.setText(discoveredUrl);
                                showConnectionState("Found Covey Server. Tap Connect to use it, or enter another address.");
                            } else {
                                connect(discoveredUrl);
                            }
                        });
                    }
                });
            }
            @Override public void onServiceLost(NsdServiceInfo service) { }
            @Override public void onDiscoveryStopped(String type) { }
            @Override public void onStartDiscoveryFailed(String type, int code) { stopDiscovery(); }
            @Override public void onStopDiscoveryFailed(String type, int code) { stopDiscovery(); }
        };
        try {
            nsdManager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, discoveryListener);
        } catch (RuntimeException ignored) {
            stopDiscovery();
            showConnectionState("Automatic discovery isn’t available. Enter the server address below.");
        }
    }

    private void stopDiscovery() {
        NsdManager.DiscoveryListener listener = discoveryListener;
        discoveryListener = null;
        if (listener != null) {
            try { nsdManager.stopServiceDiscovery(listener); } catch (RuntimeException ignored) { }
        }
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
        multicastLock = null;
    }

    private void enterImmersiveMode() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        );
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterImmersiveMode();
    }

    @Override protected void onResume() {
        super.onResume();
        enterImmersiveMode();
        webView.onResume();
    }

    @Override protected void onPause() {
        webView.onPause();
        super.onPause();
    }

    @Override protected void onDestroy() {
        handler.removeCallbacks(reconnect);
        stopDiscovery();
        webView.destroy();
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (webView.getVisibility() == View.VISIBLE && webView.canGoBack()) {
            webView.goBack();
        } else if (webView.getVisibility() == View.VISIBLE) {
            showServerChooser();
        } else {
            enterImmersiveMode();
        }
    }

    private void showServerChooser() {
        manualChooserOpen = true;
        explicitServerSelection = false;
        pageLoaded = false;
        handler.removeCallbacks(reconnect);
        stopDiscovery();
        String savedUrl = preferences.getString(SERVER_URL, pendingUrl == null ? "" : pendingUrl);
        addressInput.setText(savedUrl);
        showConnectionState("Enter a Covey Server address, or let Covey find one on this network.");
        startDiscovery();
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private LinearLayout.LayoutParams sized(int width, int height) {
        return new LinearLayout.LayoutParams(width, height);
    }

    private LinearLayout.LayoutParams spaced(int width, int height, int bottom) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(width, height);
        params.bottomMargin = dp(bottom);
        return params;
    }
}
