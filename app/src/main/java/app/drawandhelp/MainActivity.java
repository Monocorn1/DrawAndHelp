package app.drawandhelp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/** Shows the pages in assets/www. Nothing is loaded from the internet. */
public class MainActivity extends Activity {
    // A host name Android reserves for an app's own files. It gives the page a
    // fixed https address, which its on-device storage is tied to: don't change it.
    private static final String HOST = "appassets.androidplatform.net";

    private static final int PICK_FILE = 1;

    private WebView web;
    private ValueCallback<Uri[]> picking;   // the page waiting for a chosen file

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bg));
        web.addJavascriptInterface(new Bars(), "NoterBars");
        setContentView(web);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request.getUrl());
            }

            // The newer form of this method calls this one, so it covers every Android version.
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !HOST.equals(Uri.parse(url).getHost());
            }
        });

        // Opens Android's file picker for the page's "Import sheet".
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picking != null) picking.onReceiveValue(null);
                picking = callback;
                try {
                    startActivityForResult(params.createIntent(), PICK_FILE);
                } catch (ActivityNotFoundException noPicker) {
                    picking = null;
                    return false;
                }
                return true;
            }
        });

        if (state == null || web.restoreState(state) == null) {
            web.loadUrl("https://" + HOST + "/index.html");
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILE) {
            super.onActivityResult(request, result, data);
        } else if (picking != null) {
            picking.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result, data));
            picking = null;
        }
    }

    /** Lets the page give the system bars its theme's colors. */
    private class Bars {
        @JavascriptInterface
        public void set(final String top, final String bottom) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    getWindow().setStatusBarColor(Color.parseColor(top));
                    getWindow().setNavigationBarColor(Color.parseColor(bottom));
                    web.setBackgroundColor(Color.parseColor(top));
                }
            });
        }
    }

    private WebResourceResponse serve(Uri url) {
        String path = url.getPath();
        if (HOST.equals(url.getHost()) && path != null) {
            try {
                return new WebResourceResponse(mime(path), "utf-8", getAssets().open("www" + path));
            } catch (IOException missing) {
                // Falls through to "not found".
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String mime(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js")) return "text/javascript";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    /** Back closes an open note, then returns to the list of players, then leaves the app. */
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("!!(window.noterBack && window.noterBack())", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String handled) {
                if (!"true".equals(handled)) finish();
            }
        });
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
