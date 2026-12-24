package me.alideniz.mebo;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.os.Handler;
import android.os.ParcelUuid;
import android.os.SystemClock;

import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** 12 saniyelik BLE taraması. İzin ve Bluetooth durumunu çağıran denetler. */
@SuppressLint("MissingPermission")
final class BleTarama {
    interface Dinleyici {
        void durum(String durum, String neden);
        void cihaz(String ad, String adres, int rssi, boolean mebo);
    }
    private static final class Gorulen { String ad = ""; boolean mebo; int rssi; long an; }

    private static final int SURE_MS = 12000;
    private static final ParcelUuid FFE0 = ParcelUuid.fromString(Mantik.FFE0);

    private final Handler ui;
    private final Dinleyici dinleyici;
    private final Map<String, Gorulen> gorulen = new HashMap<String, Gorulen>();
    private final Map<String, BluetoothDevice> cihazlar = new HashMap<String, BluetoothDevice>();
    private final ArrayDeque<Long> baslangiclar = new ArrayDeque<Long>();
    private BluetoothLeScanner tarayici;
    private ScanCallback geri;
    private final Runnable sureDoldu = new Runnable() { @Override public void run() { bitir(); } };

    BleTarama(Handler ui, Dinleyici d) { this.ui = ui; this.dinleyici = d; }

    /** Taramada görülen cihaz nesnesi (adres türünü de taşır); görülmediyse null. */
    BluetoothDevice bul(String adres) { return cihazlar.get(adres); }

    void basla(BluetoothAdapter adaptor) {
        gorulen.clear();
        if (geri != null) {                                 // zaten tarıyor: süreyi uzat, listeyi baştan bildir
            ui.removeCallbacks(sureDoldu);
            ui.postDelayed(sureDoldu, SURE_MS);
            dinleyici.durum("basladi", null);
            return;
        }
        // Android 30 saniyede 5'ten fazla başlatmayı sessizce boş döndürür; kullanıcıya dürüstçe söyle
        long simdi = SystemClock.elapsedRealtime();
        while (!baslangiclar.isEmpty() && simdi - baslangiclar.peekFirst() > 30000) baslangiclar.pollFirst();
        if (baslangiclar.size() >= 5) { dinleyici.durum("hata", "sik"); return; }

        tarayici = adaptor.getBluetoothLeScanner();
        if (tarayici == null) { dinleyici.durum("hata", "kapali"); return; }
        final ScanCallback bu = new ScanCallback() {
            @Override public void onScanResult(int tur, final ScanResult r) {
                ui.post(new Runnable() { @Override public void run() { if (geri == benim()) sonuc(r); } });
            }
            @Override public void onBatchScanResults(final List<ScanResult> l) {
                ui.post(new Runnable() { @Override public void run() { if (geri == benim()) for (ScanResult r : l) sonuc(r); } });
            }
            @Override public void onScanFailed(final int kod) {
                ui.post(new Runnable() { @Override public void run() {
                    if (geri != benim()) return;
                    durdur();
                    dinleyici.durum("hata", kod == 6 ? "sik" : "tarama-" + kod);
                } });
            }
            private ScanCallback benim() { return this; }
        };
        geri = bu;
        try {
            tarayici.startScan(null, new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), bu);
        } catch (SecurityException e) { durdur(); dinleyici.durum("hata", "izin"); return; }
        catch (RuntimeException e) { durdur(); dinleyici.durum("hata", "kapali"); return; }
        baslangiclar.addLast(simdi);
        ui.postDelayed(sureDoldu, SURE_MS);
        dinleyici.durum("basladi", null);
    }

    private void sonuc(ScanResult r) {
        BluetoothDevice c = r.getDevice();
        String adres = c.getAddress();
        cihazlar.put(adres, c);
        ScanRecord k = r.getScanRecord();
        String ad = k == null ? null : k.getDeviceName();
        if (ad == null || ad.trim().isEmpty()) {
            try { ad = c.getName(); } catch (SecurityException e) { ad = null; }
        }
        ad = ad == null ? "" : ad.trim();
        List<ParcelUuid> s = k == null ? null : k.getServiceUuids();
        boolean mebo = Mantik.meboMu(ad, s != null && s.contains(FFE0));

        long simdi = SystemClock.elapsedRealtime();
        Gorulen g = gorulen.get(adres);
        boolean yeni = g == null;
        if (yeni) { g = new Gorulen(); gorulen.put(adres, g); }
        // Ad çoğu zaman ikinci pakette (scan response) gelir; bir kez öğrenilen ad/işaret kaybolmasın
        boolean gelisti = (!ad.isEmpty() && !ad.equals(g.ad)) || (mebo && !g.mebo);
        boolean sinyal = Math.abs(r.getRssi() - g.rssi) >= 4 && simdi - g.an > 600;
        if (!yeni && !gelisti && !sinyal) return;
        if (!ad.isEmpty()) g.ad = ad;
        g.mebo |= mebo; g.rssi = r.getRssi(); g.an = simdi;
        dinleyici.cihaz(g.ad, adres, g.rssi, g.mebo);
    }

    void bitir() {
        if (geri == null) return;
        durdur();
        dinleyici.durum("bitti", null);
    }
    void hataylaBitir(String neden) {
        if (geri == null) return;
        durdur();
        dinleyici.durum("hata", neden);
    }
    private void durdur() {
        ui.removeCallbacks(sureDoldu);
        ScanCallback g = geri; BluetoothLeScanner t = tarayici;
        geri = null; tarayici = null;
        if (g != null && t != null) try { t.stopScan(g); } catch (RuntimeException e) { /* Bluetooth kapanmış olabilir */ }
    }
}
