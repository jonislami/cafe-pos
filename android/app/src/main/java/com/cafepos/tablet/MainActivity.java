package com.cafepos.tablet;

import android.content.pm.ActivityInfo;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(BluetoothPrinterPlugin.class);
        registerPlugin(PhoneServerPlugin.class);
        // Telefoni dhe tableti rrotullohen lirisht (respektohet bllokimi i rrotullimit
        // nga përdoruesi). Pamja përshtatet me gjerësinë; porosia nuk humbet sepse
        // aktiviteti nuk rikrijohet (configChanges në AndroidManifest).
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_FULL_USER);
        super.onCreate(savedInstanceState);

        // POS: ekrani nuk fiket gjatë punës
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Madhësia e shkronjave të sistemit nuk duhet ta prishë pamjen e programit
        WebView webView = getBridge().getWebView();
        if (webView != null) webView.getSettings().setTextZoom(100);

        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Ekran i plotë: fsheh shiritin e orës dhe të navigimit (shfaqen me rrëshqitje nga skaji). */
    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
