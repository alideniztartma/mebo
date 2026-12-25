package me.alideniz.mebo;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.drawable.ColorDrawable;
import android.location.LocationManager;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.widget.TextView;

import java.util.Locale;

/** Arayüz sayfasını (web/dist/index.html) saran kabuk: Bluetooth, ses ve titreşim köprüsü. */
@SuppressLint("MissingPermission")
public final class MainActivity extends Activity {
    private static final String SAYFA = "file:///android_asset/index.html";
    private static final int IZIN_BLE = 1, IZIN_MIK = 2, ISTEK_BT = 3;
    private static final int IS_YOK = 0, IS_TARA = 1, IS_BAGLAN = 2;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private FrameLayout kok;
    private WebView web;
    private boolean sayfaHazir, testBekliyor, kapandi;
    private int zemin = 0xFFAEBBD0;

    private BluetoothAdapter adaptor;
    private BleTarama tarama;
    private BleHat hat;
    private SesHatti ses;
    private int bekleyenIs = IS_YOK;
    private String bekleyenAdres;
    private boolean mikBekliyor;

    /* ------------------------------ yaşam ------------------------------- */
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        BluetoothManager m = (BluetoothManager) getSystemService(BLUETOOTH_SERVICE);
        adaptor = m == null ? null : m.getAdapter();
        tarama = new BleTarama(ui, new TaramaOlay());
        ses = new SesHatti(this, ui, new SesOlay());
        IntentFilter f = new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED);
        // Yalnız sistemin gönderebildiği korumalı bir yayın
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(btDurumu, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(btDurumu, f);
        IntentFilter d = new IntentFilter(ArkaServis.DUR);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(durDinle, d, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(durDinle, d);

        kok = new FrameLayout(this);
        setContentView(kok);
        renkUygula(zemin);
        testBekliyor = testMi(getIntent());
        sayfaKur();
    }
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        setIntent(i);
        if (testMi(i)) { testBekliyor = true; testDene(); }
        if (hataAyiklama() && "arka".equals(i.getStringExtra("test")) && web != null && hat == null) {   // arka planda zamanlayıcılar yaşıyor mu
            arkaAyarla(true);
            web.evaluateJavascript("window.meboArkaTest&&window.meboArkaTest()", null);
        }
    }
    /** İzin penceresi de buraya düşer: robot durur ama bağlantı ve sayfa açık kalır. */
    @Override protected void onPause() {
        if (hat != null && !arka) hat.dur();
        super.onPause();
    }
    @Override protected void onStop() {
        js("gorunum", "false");
        tarama.bitir();
        if (ses.dinliyor()) { ses.birak(); js("sozhata", Mantik.js("arkaplan")); }
        if (!arka) ses.sus();
        SensorManager m = (SensorManager) getSystemService(SENSOR_SERVICE);
        if (m != null && !arka) m.unregisterListener(jiroDinle);
        super.onStop();
    }
    @Override protected void onStart() {
        super.onStart();
        js("gorunum", "true");
        if (jiroAcik) jiroAc(true);
    }
    @Override protected void onDestroy() {
        kapandi = true;
        unregisterReceiver(btDurumu);
        unregisterReceiver(durDinle);
        ArkaServis.kapat(this);
        tarama.bitir();
        hatKapat(true);
        ses.kapat();
        webYik();
        super.onDestroy();
    }
    @Override @SuppressWarnings("deprecation") public void onBackPressed() {
        if (web == null || !sayfaHazir) { finish(); return; }
        final boolean[] yanit = { false };
        web.evaluateJavascript("(function(){try{return !!(window.meboGeri&&window.meboGeri())}catch(e){console.error(e);return false}})()",
            new ValueCallback<String>() {
                @Override public void onReceiveValue(String v) {
                    if (yanit[0]) return;
                    yanit[0] = true;
                    if (!"true".equals(v)) finish();
                }
            });
        // Sayfa kilitlendiyse de uygulamadan çıkılabilsin
        ui.postDelayed(new Runnable() { @Override public void run() { if (!yanit[0]) { yanit[0] = true; finish(); } } }, 1500);
    }

    /* --------------------------- arka plan ------------------------------- */
    private boolean arka;
    /** Arka plan izni açıkken sayfaya "gizlendin" denmez; yoksa zamanlayıcılar saniyede bire düşer ve robot durur. */
    private final class AcikWebView extends WebView {
        AcikWebView(Context c) { super(c); }
        @Override protected void onWindowVisibilityChanged(int g) { if (g == View.VISIBLE || !arka) super.onWindowVisibilityChanged(g); }
    }
    private void arkaAyarla(boolean a) {
        arka = a;
        if (!a) { ArkaServis.kapat(this); return; }
        if (Build.VERSION.SDK_INT >= 33 && !var("android.permission.POST_NOTIFICATIONS")) requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, 9);
        ArkaServis.ac(this);
    }
    private final BroadcastReceiver durDinle = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) { if (hat != null) hat.dur(); js("dur", "null"); }
    };

    /* ------------------------------ sayfa ------------------------------- */
    @SuppressLint({ "SetJavaScriptEnabled", "AddJavascriptInterface" })
    private void sayfaKur() {
        sayfaHazir = false;
        try { web = new AcikWebView(this); }
        catch (RuntimeException e) {                        // WebView bileşeni kapalı ya da güncelleniyor
            Log.e("Mebo", "WebView açılamadı", e);
            TextView t = new TextView(this);
            t.setText("Mebo'nun ekranı için telefondaki “Android System WebView” gerekli. Play Store'dan açıp güncelledikten sonra yeniden dene.");
            t.setTextColor(0xFF17223B); t.setTextSize(18); t.setGravity(Gravity.CENTER); t.setPadding(64, 64, 64, 64);
            kok.addView(t);
            return;
        }
        WebSettings a = web.getSettings();
        a.setJavaScriptEnabled(true);
        a.setDomStorageEnabled(true);
        a.setAllowFileAccess(false);                        // android_asset bundan etkilenmez
        a.setAllowContentAccess(false);
        a.setBlockNetworkLoads(true);
        a.setMediaPlaybackRequiresUserGesture(false);
        a.setTextZoom(100);
        a.setSupportZoom(false);
        web.setBackgroundColor(zemin);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOnLongClickListener(new View.OnLongClickListener() {
            @Override public boolean onLongClick(View v) {  // joystick basılı tutulunca metin seçimi açılmasın
                WebView.HitTestResult h = ((WebView) v).getHitTestResult();
                return h == null || h.getType() != WebView.HitTestResult.EDIT_TEXT_TYPE;
            }
        });
        web.setHapticFeedbackEnabled(false);
        if (hataAyiklama()) WebView.setWebContentsDebuggingEnabled(true);
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                boolean hata = m.messageLevel() == ConsoleMessage.MessageLevel.ERROR;
                Log.println(hata ? Log.ERROR : Log.INFO, "MeboJS", hata ? m.message() + " @" + m.lineNumber() : m.message());
                return true;
            }
        });
        web.setWebViewClient(new Istemci());
        web.addJavascriptInterface(new Kopru(), "MeboAndroid");
        kok.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        Log.i("Mebo", "WebView " + a.getUserAgentString());
        web.loadUrl(SAYFA);
    }
    private void webYik() {
        WebView w = web;
        web = null; sayfaHazir = false;
        if (w == null) return;
        kok.removeView(w);
        w.destroy();
    }
    private final class Istemci extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !SAYFA.equals(r.getUrl().toString()); }
        @Override public void onPageFinished(WebView v, String url) {
            if (v != web) return;
            sayfaHazir = true;
            testDene();
        }
        @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            Log.e("Mebo", "sayfa motoru kapandı, yeniden yükleniyor");
            if (v != web) return true;
            hatKapat(true);                                 // kumanda gitti: önce robot dursun
            tarama.bitir(); ses.birak(); ses.sus();
            bekleyenIs = IS_YOK; mikBekliyor = false;
            webYik();
            ui.postDelayed(new Runnable() { @Override public void run() { if (!kapandi && web == null) sayfaKur(); } }, 300);
            return true;
        }
    }
    /** Java -> JS. veri hazır JSON olmalı. */
    private void js(String tur, String veri) {
        if (web != null) web.evaluateJavascript("window.meboYerel&&window.meboYerel(" + Mantik.js(tur) + "," + veri + ")", null);
    }

    private boolean hataAyiklama() { return (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0; }
    private boolean testMi(Intent i) { return hataAyiklama() && i != null && "sim".equals(i.getStringExtra("test")); }
    /** Sayfa içi öz test; gerçek robot bağlıyken asla çalışmaz. */
    private void testDene() {
        if (!testBekliyor || !sayfaHazir || web == null) return;
        testBekliyor = false;
        if (hat != null) { Log.w("Mebo", "robot bağlı, öz test atlandı"); return; }
        web.evaluateJavascript("(function d(n){function h(e){console.error('MEBO TEST HATA '+(e&&e.stack||e))}"
            + "if(window.meboTest){try{Promise.resolve(window.meboTest()).catch(h)}catch(e){h(e)}}"
            + "else if(n<40)setTimeout(function(){d(n+1)},250);else h('meboTest yok')})(0)", null);
    }

    private void renkUygula(int r) {
        zemin = r;
        getWindow().setStatusBarColor(r);
        getWindow().setBackgroundDrawable(new ColorDrawable(r));
        if (web != null) web.setBackgroundColor(r);
        // Simgeler her renkte koyu
        View d = getWindow().getDecorView();
        int g = d.getSystemUiVisibility() | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 27) g |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        d.setSystemUiVisibility(g);
    }

    /* --------------------------- JS -> Java ----------------------------- */
    private final class Kopru {
        @JavascriptInterface public void tara() { ui.post(new Runnable() { @Override public void run() { if (!kapandi) bleIs(IS_TARA, null); } }); }
        @JavascriptInterface public void taramaBitir() { ui.post(new Runnable() { @Override public void run() {
            if (bekleyenIs == IS_TARA) bekleyenIs = IS_YOK;
            tarama.bitir();
        } }); }
        @JavascriptInterface public void baglan(final String adres) { ui.post(new Runnable() { @Override public void run() { if (!kapandi) bleIs(IS_BAGLAN, adres); } }); }
        @JavascriptInterface public void yaz(final String metin) { ui.post(new Runnable() { @Override public void run() {
            if (hat != null && metin != null) hat.yaz(metin); else js("yazildi", "null");
        } }); }
        @JavascriptInterface public void tazele() { ui.post(new Runnable() { @Override public void run() { if (hat != null) hat.tazele(); } }); }
        @JavascriptInterface public void kapat() { ui.post(new Runnable() { @Override public void run() {
            if (bekleyenIs == IS_BAGLAN) bekleyenIs = IS_YOK;
            hatKapat(false);
        } }); }
        @JavascriptInterface public void dinle() { ui.post(new Runnable() { @Override public void run() { if (!kapandi) dinleBasla(); } }); }
        @JavascriptInterface public void dinlemeyiBirak() { ui.post(new Runnable() { @Override public void run() { mikBekliyor = false; ses.birak(); } }); }
        @JavascriptInterface public void konus(final String s) { ui.post(new Runnable() { @Override public void run() { if (!kapandi) ses.konus(s); } }); }
        @JavascriptInterface public void sus() { ui.post(new Runnable() { @Override public void run() { ses.sus(); } }); }
        @JavascriptInterface public void arka(final boolean a) { ui.post(new Runnable() { @Override public void run() { if (!kapandi) arkaAyarla(a); } }); }
        @JavascriptInterface public void jiro(final boolean ac) { ui.post(new Runnable() { @Override public void run() { if (!kapandi) jiroAc(ac); } }); }
        @JavascriptInterface public void titre(final int ms) { ui.post(new Runnable() { @Override public void run() { titret(ms); } }); }
        @JavascriptInterface public void renk(final String hex) { ui.post(new Runnable() { @Override public void run() {
            Integer r = Mantik.renk(hex);
            if (r != null && !kapandi) renkUygula(r);
        } }); }
    }
    @SuppressWarnings("deprecation")
    private void titret(int ms) {
        Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator() || ms <= 0) return;
        ms = Math.min(ms, 1000);
        try {
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
            else v.vibrate(ms);
        } catch (RuntimeException e) { /* titreşim olmasa da olur */ }
    }

    /* ---------------------------- jiroskop ------------------------------ */
    // Telefon robotun üstündeyken: yer çekimi ekseni etrafındaki dönüş (derece, saat yönünün tersi artı)
    private boolean jiroAcik;
    private double jiroAci;
    private long jiroZaman, jiroGitti;
    private final float[] yukari = { 0, 0, 9.81f };
    private final SensorEventListener jiroDinle = new SensorEventListener() {
        @Override public void onAccuracyChanged(Sensor s, int d) { }
        @Override public void onSensorChanged(SensorEvent e) {
            if (e.sensor.getType() != Sensor.TYPE_GYROSCOPE) { for (int i = 0; i < 3; i++) yukari[i] = yukari[i] * 0.95f + e.values[i] * 0.05f; return; }
            if (jiroZaman != 0) {
                double b = Math.sqrt(yukari[0] * yukari[0] + yukari[1] * yukari[1] + yukari[2] * yukari[2]);
                double w = b < 1 ? 0 : (e.values[0] * yukari[0] + e.values[1] * yukari[1] + e.values[2] * yukari[2]) / b;
                jiroAci += Math.toDegrees(w) * Math.min(0.1, (e.timestamp - jiroZaman) / 1e9);
            }
            jiroZaman = e.timestamp;
            if (e.timestamp - jiroGitti > 18000000L) { jiroGitti = e.timestamp; js("jiro", String.format(Locale.ROOT, "%.2f", jiroAci)); }
        }
    };
    private void jiroAc(boolean ac) {
        SensorManager m = (SensorManager) getSystemService(SENSOR_SERVICE);
        if (m == null) return;
        m.unregisterListener(jiroDinle);
        jiroAcik = ac; jiroZaman = 0; if (!ac) return;
        Sensor g = m.getDefaultSensor(Sensor.TYPE_GYROSCOPE), a = m.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if (g == null || a == null) { jiroAcik = false; return; }
        m.registerListener(jiroDinle, a, SensorManager.SENSOR_DELAY_GAME);
        m.registerListener(jiroDinle, g, SensorManager.SENSOR_DELAY_GAME);
    }

    /* ---------------------------- Bluetooth ----------------------------- */
    private boolean var(String izin) { return checkSelfPermission(izin) == PackageManager.PERMISSION_GRANTED; }
    private boolean bleIzni(int is) {
        if (Build.VERSION.SDK_INT >= 31) return var(Manifest.permission.BLUETOOTH_SCAN) && var(Manifest.permission.BLUETOOTH_CONNECT);
        return is == IS_BAGLAN || var(Manifest.permission.ACCESS_FINE_LOCATION);
    }
    private boolean btAcik() {
        try { return adaptor.isEnabled(); } catch (SecurityException e) { return false; }
    }
    private void bleHata(int is, String neden) {
        if (is == IS_TARA) js("tarama", "{\"durum\":\"hata\",\"neden\":" + Mantik.js(neden) + "}");
        else if (is == IS_BAGLAN) js("koptu", Mantik.js(neden));
    }
    /** İzin ve Bluetooth açık mı diye bakar; eksikse kullanıcıya sorar, yanıt gelince işi sürdürür. */
    @SuppressWarnings("deprecation")
    private void bleIs(int is, String adres) {
        if (adaptor == null || !getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) { bleHata(is, "yok"); return; }
        if (!bleIzni(is)) {
            bekleyenIs = is; bekleyenAdres = adres;
            requestPermissions(Build.VERSION.SDK_INT >= 31
                ? new String[] { Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT }
                : new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, IZIN_BLE);
            return;
        }
        if (!btAcik()) {
            bekleyenIs = is; bekleyenAdres = adres;
            try { startActivityForResult(new Intent(BluetoothAdapter.ACTION_REQUEST_ENABLE), ISTEK_BT); }
            catch (RuntimeException e) { bekleyenIs = IS_YOK; bleHata(is, "kapali"); }
            return;
        }
        bekleyenIs = IS_YOK;
        if (is == IS_TARA) {
            if (Build.VERSION.SDK_INT < 31 && !konumAcik()) { bleHata(is, "konum"); return; }
            tarama.basla(adaptor);
        } else baglan(adres);
    }
    @SuppressWarnings("deprecation")
    private boolean konumAcik() {
        if (Build.VERSION.SDK_INT >= 28) {
            LocationManager k = (LocationManager) getSystemService(LOCATION_SERVICE);
            return k != null && k.isLocationEnabled();
        }
        return Settings.Secure.getInt(getContentResolver(), Settings.Secure.LOCATION_MODE, 0) != 0;
    }
    private void baglan(String adres) {
        String a = adres == null ? "" : adres.trim().toUpperCase(Locale.ROOT);
        if (!BluetoothAdapter.checkBluetoothAddress(a)) { bleHata(IS_BAGLAN, "adres"); return; }
        tarama.bitir();                                     // tarama sürerken bağlanmak sık sık 133 verir
        hatKapat(false);
        BluetoothDevice c = tarama.bul(a);
        if (c == null) c = adaptor.getRemoteDevice(a);
        hat = new BleHat(getApplicationContext(), ui, c, new HatOlay());
        hat.ac();
    }
    private void hatKapat(boolean durdur) {
        BleHat h = hat;
        hat = null;
        if (h != null) h.kapat(durdur);
    }

    private final class HatOlay implements BleHat.Dinleyici {
        @Override public void acildi(BleHat h) { if (h == hat) js("acildi", "null"); }
        @Override public void veri(BleHat h, String s) { if (h == hat) js("veri", Mantik.js(s)); }
        @Override public void yazildi(BleHat h) { if (h == hat) js("yazildi", "null"); }
        @Override public void koptu(BleHat h, String neden) { if (h == hat) { hat = null; js("koptu", Mantik.js(neden)); } }
    }
    private final class TaramaOlay implements BleTarama.Dinleyici {
        @Override public void durum(String d, String neden) {
            js("tarama", "{\"durum\":" + Mantik.js(d) + (neden == null ? "" : ",\"neden\":" + Mantik.js(neden)) + "}");
        }
        @Override public void cihaz(String ad, String adres, int rssi, boolean mebo) {
            js("cihaz", "{\"ad\":" + Mantik.js(ad) + ",\"adres\":" + Mantik.js(adres) + ",\"rssi\":" + rssi + ",\"mebo\":" + mebo + "}");
        }
    }
    private final BroadcastReceiver btDurumu = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            int d = i.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR);
            if (d != BluetoothAdapter.STATE_TURNING_OFF && d != BluetoothAdapter.STATE_OFF) return;
            tarama.hataylaBitir("kapali");
            if (hat != null) { hatKapat(false); js("koptu", Mantik.js("kapali")); }
        }
    };

    /* ------------------------------- ses -------------------------------- */
    private void dinleBasla() {
        if (!var(Manifest.permission.RECORD_AUDIO)) {
            mikBekliyor = true;
            requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, IZIN_MIK);
            return;
        }
        ses.dinle();
    }
    private final class SesOlay implements SesHatti.Dinleyici {
        @Override public void konusma(boolean s) { js("konusma", String.valueOf(s)); }
        @Override public void soz(String m, boolean son) { js("soz", "{\"metin\":" + Mantik.js(m) + ",\"son\":" + son + "}"); }
        @Override public void sozHata(String n) { js("sozhata", Mantik.js(n)); }
    }

    /* ------------------------- izin yanıtları --------------------------- */
    @Override public void onRequestPermissionsResult(int kod, String[] p, int[] r) {
        super.onRequestPermissionsResult(kod, p, r);
        if (kod == IZIN_BLE && bekleyenIs != IS_YOK) {
            int is = bekleyenIs;
            bekleyenIs = IS_YOK;
            if (bleIzni(is)) bleIs(is, bekleyenAdres); else bleHata(is, "izin");
        } else if (kod == IZIN_MIK && mikBekliyor) {
            mikBekliyor = false;
            if (var(Manifest.permission.RECORD_AUDIO)) ses.dinle(); else js("sozhata", Mantik.js("izin"));
        }
    }
    @Override protected void onActivityResult(int kod, int sonuc, Intent v) {
        super.onActivityResult(kod, sonuc, v);
        if (kod != ISTEK_BT || bekleyenIs == IS_YOK) return;
        int is = bekleyenIs;
        bekleyenIs = IS_YOK;
        if (btAcik()) bleIs(is, bekleyenAdres); else bleHata(is, "kapali");
    }
}
