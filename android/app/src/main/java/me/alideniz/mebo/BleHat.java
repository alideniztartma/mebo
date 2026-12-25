package me.alideniz.mebo;

import android.annotation.SuppressLint;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattDescriptor;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.SystemClock;

import java.nio.charset.Charset;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.UUID;

/**
 * Tek bir robot bağlantısı. Bütün durum arayüz iş parçacığında yaşar; GATT geri çağrıları oraya taşınır.
 * Aynı anda tek GATT işlemi yürür. kapat() sonrası dinleyiciye hiçbir olay gitmez.
 */
@SuppressLint("MissingPermission")
final class BleHat {
    interface Dinleyici {
        void acildi(BleHat h);
        void veri(BleHat h, String s);
        void yazildi(BleHat h);
        void koptu(BleHat h, String neden);
    }
    private static final class Paket {
        final byte[] b; final boolean haberli, durdurma; int deneme;
        Paket(byte[] b, boolean haberli, boolean durdurma) { this.b = b; this.haberli = haberli; this.durdurma = durdurma; }
    }

    private static final UUID CCCD = UUID.fromString(Mantik.kisa("2902"));
    private static final Charset HAM = Charset.forName("ISO-8859-1");
    private static final int BAGLANMA_MS = 10000, YAZMA_MS = 800, ARA_MS = 8, KUYRUK = 12, COK_HATA = 15;
    // Yazılım yarım kalmış bir çerçeveyi 150 ms sonra bırakır; ikinci S ondan sonra gitsin ki kesin işlensin
    private static final int IKINCI_DUR_MS = 180;

    private final Context ctx;
    private final Handler ui;
    private final BluetoothDevice cihaz;
    private final Dinleyici dinleyici;
    private final ArrayDeque<Paket> kuyruk = new ArrayDeque<Paket>();
    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic oku, yaz;
    private int yazmaTuru, deneme, nesil, yazmaNo, hata;
    private Paket ucusta;
    private long sonrakiYazma;
    private int oku_ozellik, abone;
    private int tazeleHakki = 3;                       // CCCD'ye hiç yanıt vermeyen modülde sürüşü boşuna bekletme
    private boolean aboneUcusta, tazelenecek;
    private boolean hazirlaniyor, acik, kapaniyor, durduruyor, bitti, pompaBekliyor;

    BleHat(Context ctx, Handler ui, BluetoothDevice cihaz, Dinleyici d) {
        this.ctx = ctx; this.ui = ui; this.cihaz = cihaz; this.dinleyici = d;
    }

    boolean acikMi() { return acik && !kapaniyor && !bitti; }

    /* ------------------------------ bağlanma ------------------------------ */
    void ac() {
        if (bitti || kapaniyor) return;
        deneme++;
        final int n = ++nesil;
        try {
            gatt = cihaz.connectGatt(ctx, false, geri, BluetoothDevice.TRANSPORT_LE);
        } catch (SecurityException e) { kop("izin"); return; }
        catch (RuntimeException e) { kop("gatt"); return; }
        if (gatt == null) { kop("gatt"); return; }
        ui.postDelayed(new Runnable() { @Override public void run() {
            if (n == nesil && !acik) kop("zaman");
        } }, BAGLANMA_MS);
    }

    private final BluetoothGattCallback geri = new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(final BluetoothGatt g, final int durum, final int yeni) {
            ui.post(new Runnable() { @Override public void run() { if (g == gatt) baglantiDegisti(durum, yeni); } });
        }
        @Override public void onServicesDiscovered(final BluetoothGatt g, final int durum) {
            ui.post(new Runnable() { @Override public void run() { if (g == gatt) servisler(durum); } });
        }
        @Override public void onDescriptorWrite(final BluetoothGatt g, BluetoothGattDescriptor d, final int durum) {
            ui.post(new Runnable() { @Override public void run() { if (g == gatt) aboneBitti(durum); } });
        }
        @Override public void onCharacteristicWrite(final BluetoothGatt g, BluetoothGattCharacteristic c, final int durum) {
            ui.post(new Runnable() { @Override public void run() { if (g == gatt && ucusta != null) yazmaBitti(durum == BluetoothGatt.GATT_SUCCESS); } });
        }
        // API 33+ bunu çağırır, altı ikinciyi
        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] v) { gelen(g, v); }
        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) { gelen(g, c.getValue()); }
    };

    private void baglantiDegisti(int durum, int yeni) {
        if (yeni == BluetoothProfile.STATE_CONNECTED && durum == BluetoothGatt.GATT_SUCCESS) {
            final int n = nesil;
            // Bağlantı aralığı bilerek istenmez: tam servis keşfi sürerken gelen aralık değişikliği HM-10 kopyalarını
            // koparabiliyor, sık aralık da zayıf pilde modülü yoruyor. Android'in kendi değeri sürüşe yetiyor.
            ui.postDelayed(new Runnable() { @Override public void run() {
                if (n != nesil || gatt == null) return;
                boolean ok = false;
                try { ok = gatt.discoverServices(); } catch (RuntimeException e) { /* aşağıda ele alınır */ }
                if (!ok) kop("servis");
            } }, 100);
            return;
        }
        if (yeni != BluetoothProfile.STATE_DISCONNECTED && durum == BluetoothGatt.GATT_SUCCESS) return;
        if (!acik && !kapaniyor && Mantik.yenidenDene(durum, deneme)) {
            nesil++; hazirlaniyor = false;
            gattKapat();
            ui.postDelayed(new Runnable() { @Override public void run() { ac(); } }, 350L * deneme);
            return;
        }
        kop(Mantik.kopmaNedeni(durum));
    }

    private void servisler(int durum) {
        if (durum != BluetoothGatt.GATT_SUCCESS) { kop("servis"); return; }
        List<Mantik.Uc> uclar = new ArrayList<Mantik.Uc>();
        for (BluetoothGattService s : gatt.getServices())
            for (BluetoothGattCharacteristic c : s.getCharacteristics())
                uclar.add(new Mantik.Uc(s.getUuid().toString(), c.getUuid().toString(), c.getProperties(), c));
        Mantik.Secim secim = Mantik.sec(uclar);
        if (secim == null) { kop("servis"); return; }
        oku = (BluetoothGattCharacteristic) secim.oku.asil;
        yaz = (BluetoothGattCharacteristic) secim.yaz.asil;
        yazmaTuru = Mantik.yazmaTuru(secim.yaz.ozellik);
        oku_ozellik = secim.oku.ozellik; abone = 0; aboneUcusta = false;
        aboneOl();
    }
    /** Robotun sesini açar. Tutmazsa iki kez daha dener: abonelik açılmazsa robot sağlamken sessiz görünür. */
    private void aboneOl() {
        boolean var = true, bekle = false;
        abone++;
        try {
            gatt.setCharacteristicNotification(oku, true);
            BluetoothGattDescriptor d = oku.getDescriptor(CCCD);
            var = d != null;
            if (var) bekle = descriptorYaz(d, (oku_ozellik & Mantik.BILDIR) != 0
                ? BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE : BluetoothGattDescriptor.ENABLE_INDICATION_VALUE);
        } catch (RuntimeException e) { bekle = false; }
        if (!var) { hazir(); return; }
        if (!bekle) { aboneTekrar(); return; }
        aboneUcusta = true;
        final int n = nesil, a = abone;
        ui.postDelayed(new Runnable() { @Override public void run() { if (n == nesil && a == abone && aboneUcusta) { aboneUcusta = false; tazeleHakki--; aboneSon(); } } }, acik ? 300 : 1500);
    }
    private void aboneBitti(int durum) {
        if (!aboneUcusta) return;
        aboneUcusta = false;
        if (durum == BluetoothGatt.GATT_SUCCESS) aboneSon(); else aboneTekrar();
    }
    private void aboneTekrar() {
        // Bazı kopyalar hata dönse de bildirim gönderir; hak bitince yine açılır, el sıkışma sayfada doğrulanır
        if (acik || abone >= 3) { aboneSon(); return; }
        final int n = nesil;
        ui.postDelayed(new Runnable() { @Override public void run() { if (n == nesil && gatt != null && oku != null) aboneOl(); } }, 200);
    }
    private void aboneSon() { if (acik) pompala(); else hazir(); }
    /** Bağlıyken aboneliği yeniden yazar; sıradaki yazmayla çakışmasın diye kuyruğa saygılıdır. */
    void tazele() { if (acikMi() && !aboneUcusta && tazeleHakki > 0) { tazelenecek = true; pompala(); } }
    @SuppressWarnings("deprecation")
    private boolean descriptorYaz(BluetoothGattDescriptor d, byte[] v) {
        if (Build.VERSION.SDK_INT >= 33) return gatt.writeDescriptor(d, v) == 0;
        d.setValue(v);
        return gatt.writeDescriptor(d);
    }
    private void hazir() {
        if (hazirlaniyor || acik || bitti || kapaniyor || yaz == null) return;
        hazirlaniyor = true;
        final int n = nesil;
        ui.postDelayed(new Runnable() { @Override public void run() {
            if (n != nesil || bitti || kapaniyor) return;
            acik = true;
            dinleyici.acildi(BleHat.this);
        } }, 120);
    }

    /* ------------------------------- veri --------------------------------- */
    private void gelen(final BluetoothGatt g, byte[] v) {
        if (v == null || v.length == 0) return;
        final String s = new String(v, HAM);              // hemen kopyalanır: eski API aynı diziyi yeniden kullanır
        ui.post(new Runnable() { @Override public void run() { if (g == gatt && acikMi()) dinleyici.veri(BleHat.this, s); } });
    }

    void yaz(String s) {
        byte[][] p = Mantik.bol(s.getBytes(HAM));
        if (!acikMi() || p.length == 0) { if (!bitti && !kapaniyor) dinleyici.yazildi(this); return; }
        for (int i = 0; i < p.length; i++) kuyruk.addLast(new Paket(p[i], i == p.length - 1, false));
        while (kuyruk.size() > KUYRUK) eskiyiAt();               // hat tıkandıysa taze komut kalsın
        pompala();
    }

    private void eskiyiAt() {
        for (Iterator<Paket> i = kuyruk.iterator(); i.hasNext(); ) {
            Paket p = i.next();
            if (!p.durdurma) { i.remove(); birak(p); return; }  // durdurma asla atılmaz
        }
    }

    /** Robotu durdurur: kuyruktakiler atılır, 'S' iki kez gider. (X değil: X acil kilidi kapatır.) */
    void dur() {
        if (!acik || bitti) return;
        while (!kuyruk.isEmpty()) birak(kuyruk.pollFirst());
        sGonder();
        ui.postDelayed(new Runnable() { @Override public void run() { sGonder(); } }, IKINCI_DUR_MS);
    }
    private void sGonder() {
        if (!acik || bitti) return;
        kuyruk.addFirst(new Paket(new byte[] { 'S' }, false, true));
        pompala();
    }
    private void birak(Paket p) { if (p != null && p.haberli && !kapaniyor && !bitti) dinleyici.yazildi(this); }

    private void pompala() {
        if (ucusta != null || (aboneUcusta && !(!kuyruk.isEmpty() && kuyruk.peekFirst().durdurma)) || pompaBekliyor || gatt == null || !acik || bitti) return;
        if (tazelenecek && !kapaniyor && (kuyruk.isEmpty() || !kuyruk.peekFirst().durdurma)) { tazelenecek = false; aboneOl(); if (aboneUcusta) return; }
        if (kuyruk.isEmpty()) return;
        long kalan = sonrakiYazma - SystemClock.uptimeMillis();
        if (kalan > 0) {
            pompaBekliyor = true;
            ui.postDelayed(new Runnable() { @Override public void run() { pompaBekliyor = false; pompala(); } }, kalan);
            return;
        }
        final Paket p = ucusta = kuyruk.pollFirst();
        boolean ok = false;
        try { ok = gattYaz(p.b); } catch (RuntimeException e) { /* başarısız sayılır */ }
        if (ok) {
            final int no = ++yazmaNo;
            ui.postDelayed(new Runnable() { @Override public void run() { if (no == yazmaNo && ucusta == p) yazmaBitti(false); } }, YAZMA_MS);
        } else if (p.deneme++ < 4) {                       // yığın o an meşgul: aynı paketi biraz sonra yeniden dene
            ucusta = null;
            kuyruk.addFirst(p);
            sonrakiYazma = SystemClock.uptimeMillis() + 15;
            pompala();
        } else yazmaBitti(false);
    }
    @SuppressWarnings("deprecation")
    private boolean gattYaz(byte[] b) {
        if (Build.VERSION.SDK_INT >= 33) return gatt.writeCharacteristic(yaz, b, yazmaTuru) == 0;
        yaz.setWriteType(yazmaTuru);
        yaz.setValue(b);
        return gatt.writeCharacteristic(yaz);
    }
    private void yazmaBitti(boolean ok) {
        Paket p = ucusta;
        ucusta = null; yazmaNo++;
        sonrakiYazma = SystemClock.uptimeMillis() + ARA_MS;
        hata = ok ? 0 : hata + 1;
        birak(p);
        if (hata >= COK_HATA) { kop("yazma"); return; }
        if (kapaniyor && !durduruyor && kuyruk.isEmpty()) sonra(60); else pompala();
    }

    /* ------------------------------ kapanma ------------------------------- */
    private void kop(String neden) {
        if (bitti) return;
        boolean sessiz = kapaniyor;
        bitir();
        if (!sessiz) dinleyici.koptu(this, neden);
    }

    /** Sessizce kapatır; sırada bekleyen yazmalar (en çok 300 ms) önce gider. durdur: önce iki kez 'S'. */
    void kapat(boolean durdur) {
        if (bitti || kapaniyor) return;
        if (!acik) { kapaniyor = true; bitir(); return; }
        kapaniyor = true;
        if (durdur) { durduruyor = true; dur(); sonra(IKINCI_DUR_MS + 80); return; }
        if (kuyruk.isEmpty() && ucusta == null) sonra(0); else { pompala(); sonra(300); }
    }
    private void sonra(int ms) { ui.postDelayed(new Runnable() { @Override public void run() { bitir(); } }, ms); }
    private void bitir() {
        if (bitti) return;
        bitti = true; acik = false; nesil++; yazmaNo++;
        kuyruk.clear(); ucusta = null;
        gattKapat();
    }
    private void gattKapat() {
        BluetoothGatt g = gatt;
        gatt = null; oku = null; yaz = null;
        if (g == null) return;
        try { g.disconnect(); } catch (RuntimeException e) { /* Bluetooth kapanmış olabilir */ }
        try { g.close(); } catch (RuntimeException e) { /* aynı */ }
    }
}
