package io.github.saaitt.deadshift;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Locale;
import java.util.Map;

/**
 * Shows the web game. Solo play comes from the app's own files. For co-op the page is loaded from
 * the computer that runs server.js, so both always have the same version of the rules.
 */
public class MainActivity extends Activity {
    // Google reserves this name for app content, so it never leads to a real website.
    private static final String APP_HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + APP_HOST + "/index.html";
    private static final String JOIN_PATH = "/join-server";
    private static final Map<String, String> TYPES = Map.of(
            "html", "text/html",
            "css", "text/css",
            "js", "text/javascript",
            "woff2", "font/woff2");

    // The page hides this button when it does not come from a server.
    private static final String SHOW_TOGETHER =
            "(() => { const b = document.getElementById('together'); b.hidden = false;"
                    + " b.onclick = () => { location.href = '" + JOIN_PATH + "'; }; })()";

    // Back leaves the lobby or opens the pause menu. It returns true when there is nowhere to go back to.
    private static final String GO_BACK =
            "(() => { const $ = (id) => document.getElementById(id);"
                    + " if (!$('screen-title')) return true;"
                    + " if ($('screen-title').closest('.hidden')) {"
                    + "   window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return false; }"
                    + " if ($('screen-lobby').hidden) return true;"
                    + " $($('lobby-room').hidden ? 'lobby-back' : 'lobby-leave').click(); return false; })()";

    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams layout = getWindow().getAttributes();
            layout.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(layout);
        }
        openWeb();
    }

    private void openWeb() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.background));
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // A large system font would push the game's buttons off the screen.
        settings.setTextZoom(100);
        web.setWebViewClient(new Client());
        setContentView(web);
        web.loadUrl(HOME);
    }

    private boolean isHome() {
        return web.getUrl() == null || web.getUrl().startsWith("https://" + APP_HOST);
    }

    private void askForServer() {
        SharedPreferences saved = getPreferences(MODE_PRIVATE);
        EditText address = new EditText(this);
        address.setHint(R.string.join_hint);
        address.setText(saved.getString("server", ""));
        address.setSingleLine(true);
        address.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        address.setImeOptions(EditorInfo.IME_FLAG_NO_EXTRACT_UI | EditorInfo.IME_ACTION_GO);
        FrameLayout box = new FrameLayout(this);
        int side = Math.round(20 * getResources().getDisplayMetrics().density);
        box.setPadding(side, 0, side, 0);
        box.addView(address);
        AlertDialog ask = new AlertDialog.Builder(this)
                .setTitle(R.string.join_title)
                .setMessage(R.string.join_help)
                .setView(box)
                .setNegativeButton(android.R.string.cancel, null)
                .setPositiveButton(R.string.connect, (dialog, button) -> {
                    String url = serverUrl(address.getText().toString());
                    if (url == null) {
                        unreachable();
                        return;
                    }
                    saved.edit().putString("server", address.getText().toString().trim()).apply();
                    web.loadUrl(url);
                })
                .show();
        // In landscape the keyboard covers the buttons, so its Go key and Enter also connect.
        address.setOnEditorActionListener((view, action, event) -> {
            ask.getButton(AlertDialog.BUTTON_POSITIVE).performClick();
            return true;
        });
    }

    /** Accepts "192.168.1.20", "192.168.1.20:8081" and full http addresses. */
    static String serverUrl(String typed) {
        String text = typed.trim();
        if (text.isEmpty()) return null;
        boolean full = text.toLowerCase(Locale.ROOT).matches("https?://.*");
        Uri uri = Uri.parse(full ? text : "http://" + text);
        if (uri.getHost() == null || uri.getHost().isEmpty()) return null;
        // server.js uses 8080 unless told otherwise.
        if (!full && uri.getPort() == -1) return "http://" + uri.getHost() + ":8080/";
        return uri.toString();
    }

    private void unreachable() {
        Toast.makeText(this, R.string.unreachable, Toast.LENGTH_LONG).show();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript(GO_BACK, (atTop) -> {
            if ("false".equals(atTop)) return;
            if (isHome()) finish();
            else web.loadUrl(HOME);
        });
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) hideBars();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController bars = getWindow().getInsetsController();
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    protected void onPause() {
        web.onPause();
        // Also stops the timers that play the music.
        web.pauseTimers();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.resumeTimers();
        web.onResume();
        // A solo game waits on the pause screen, because the player is not ready yet.
        web.evaluateJavascript("window.dispatchEvent(new Event('blur'))", null);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!APP_HOST.equals(url.getHost()) || !JOIN_PATH.equals(url.getPath())) return false;
            askForServer();
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!APP_HOST.equals(url.getHost())) return null;
            String path = url.getPath() == null ? "" : url.getPath().substring(1);
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            try {
                if (type != null) return new WebResourceResponse(type, "utf-8", getAssets().open(path));
            } catch (IOException missing) {
                // Answered below.
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(),
                    new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            if (url.startsWith(HOME)) view.evaluateJavascript(SHOW_TOGETHER, null);
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame() || APP_HOST.equals(request.getUrl().getHost())) return;
            unreachable();
            view.loadUrl(HOME);
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            // Android may take the page's memory while the app is in the background. Start again.
            view.destroy();
            openWeb();
            return true;
        }
    }
}
