package me.alideniz.mebo;

import android.bluetooth.*;
import android.content.Context;
import android.os.Build;
import android.os.Handler;

import java.util.ArrayList;
import java.util.List;

/** Gerçek BleHat sınıfını sahte GATT ve sanal saatle sınar (sahte/ klasörü). Gerçek Bluetooth testi DEĞİLDİR. */
public final class BleHatTest {
    private static int gecen, kalan;
    private static void bak(String ad, Object beklenen, Object gelen) {
        if (beklenen.equals(gelen)) { gecen++; return; }
        kalan++;
        System.out.println("KALDI [API " + Build.VERSION.SDK_INT + "] " + ad + ": beklenen " + beklenen + ", gelen " + gelen);
    }
    static final class Duzen implements BleHat.Dinleyici {
        final Handler ui = new Handler(); final BluetoothDevice d = new BluetoothDevice();
        final BluetoothGattCharacteristic ffe1 = new BluetoothGattCharacteristic(Mantik.kisa("ffe1"), 0x04 | 0x10);
        final List<String> olay = new ArrayList<String>(); final BleHat hat;
        Duzen() { d.ui = ui; d.servisler.add(new BluetoothGattService(Mantik.FFE0, ffe1)); hat = new BleHat(new Context(), ui, d, this); }
        Duzen ac() { hat.ac(); ui.ilerlet(3000); olay.clear(); return this; }
        int say(String x) { int n = 0; for (String s : olay) if (s.equals(x)) n++; return n; }
        @Override public void acildi(BleHat h) { olay.add("acildi"); }
        @Override public void veri(BleHat h, String s) { olay.add("veri:" + s); }
        @Override public void yazildi(BleHat h) { olay.add("yazildi"); }
        @Override public void koptu(BleHat h, String n) { olay.add("koptu:" + n); }
    }
    private static void kos() {
        Duzen t = new Duzen(); t.hat.ac(); t.ui.ilerlet(1000);
        bak("açılış", "[acildi]", t.olay.toString());
        bak("CCCD yazıldı", 1, (int) t.ffe1.cccd.deger[0]);

        t = new Duzen(); t.d.hata133 = 2; t.hat.ac(); t.ui.ilerlet(3000);
        bak("133 iki kez sessiz", "[acildi] 3 1", t.olay + " " + t.d.gattlar.size() + " " + t.d.acikGatt());
        t = new Duzen(); t.d.hata133 = 9; t.hat.ac(); t.ui.ilerlet(20000);
        bak("133 sürerse kop", "[koptu:gatt-133] 3 0", t.olay + " " + t.d.gattlar.size() + " " + t.d.acikGatt());
        t = new Duzen(); t.d.sessiz = true; t.hat.ac(); t.ui.ilerlet(9900);
        bak("zaman aşımı erken değil", "[]", t.olay.toString());
        t.ui.ilerlet(200); bak("zaman aşımı", "[koptu:zaman] 0", t.olay + " " + t.d.acikGatt());
        t = new Duzen(); t.d.servisler.clear(); t.hat.ac(); t.ui.ilerlet(1000);
        bak("servis yok", "[koptu:servis]", t.olay.toString());
        t = new Duzen(); t.ffe1.cccd = null; t.hat.ac(); t.ui.ilerlet(1000);
        bak("CCCD'siz modül", "[acildi]", t.olay.toString());
        t = new Duzen(); t.d.cccdDurum = -1; t.hat.ac(); t.ui.ilerlet(3000);
        bak("CCCD yanıtsız modül", "[acildi]", t.olay.toString());
        t.olay.clear(); for (int i = 0; i < 6; i++) { t.hat.tazele(); t.hat.yaz("x" + i); t.ui.ilerlet(700); }
        bak("CCCD yanıtsızken yazma sürer", "[x0, x1, x2, x3, x4, x5]", t.d.yazilan.toString());
        t.d.yazilan.clear(); t = new Duzen(); t.d.cccdDurum = -1; t.hat.ac(); t.ui.ilerlet(3000);
        t.hat.tazele(); t.hat.dur(); t.ui.ilerlet(30); bak("abonelik beklerken DUR hemen gider", "[S]", t.d.yazilan.toString());
        t = new Duzen(); t.d.cccdHata = 2; t.hat.ac(); t.ui.ilerlet(1500);
        bak("abonelik tutmazsa yeniden denenir", "[acildi] 3 true", t.olay + " " + t.d.cccdSay + " " + t.d.abone);
        t = new Duzen(); t.d.cccdHata = 9; t.hat.ac(); t.ui.ilerlet(3000);
        bak("abonelik hiç tutmasa da açılır", "[acildi] 3", t.olay + " " + t.d.cccdSay);
        t = new Duzen().ac(); t.d.abone = false; t.hat.yaz("a"); t.hat.tazele(); t.hat.yaz("b"); t.ui.ilerlet(300);
        bak("bağlıyken tazelenir, sıra bozulmaz", "true [a, b] 0", t.d.abone + " " + t.d.yazilan + " " + t.d.cakisma);

        t = new Duzen().ac();
        t.hat.yaz("12345678901234567890"); t.hat.yaz("b"); t.hat.yaz("c"); t.ui.ilerlet(200);
        bak("sıra", "[12345678901234567890, b, c]", t.d.yazilan.toString());
        bak("her yazmaya haber", 3, t.say("yazildi"));
        bak("çakışma yok", 0, t.d.cakisma);
        bak("yanıtsız tür", 1, t.d.sonTur);
        bak("en az 8 ms ara", true, t.d.anlar.get(1) - t.d.anlar.get(0) >= 8 + t.d.yazmaSure);
        t.d.reddet = 2; t.hat.yaz("d"); t.ui.ilerlet(200);
        bak("meşgul yığın yeniden denenir", "d 4", t.d.yazilan.get(3) + " " + t.say("yazildi"));
        t.ffe1.deger = new byte[] { '#', 'T', (byte) 0xff };
        t.d.son().geri.onCharacteristicChanged(t.d.son(), t.ffe1, t.ffe1.deger); t.ui.ilerlet(1);
        bak("veri bir kez ve ham", "veri:#T\u00ff", t.olay.get(t.olay.size() - 1)); bak("veri tek", 1, t.say("veri:#T\u00ff"));

        // arka plana geçiş: bekleyenler atılır, S iki kez, ikincisi 150 ms çerçeve süresinden sonra
        t = new Duzen().ac();
        t.hat.yaz("a"); t.hat.yaz("b"); t.hat.yaz("c"); t.hat.dur(); t.ui.ilerlet(500);
        bak("dur", "[a, S, S]", t.d.yazilan.toString());
        bak("dur arası", true, t.d.anlar.get(2) - t.d.anlar.get(1) > 150);
        bak("dur: bekleyenlere haber", 3, t.say("yazildi"));
        bak("dur bağlantıyı koparmaz", "true 1", t.hat.acikMi() + " " + t.d.acikGatt());

        t = new Duzen().ac(); t.hat.yaz("a"); t.hat.kapat(true); t.ui.ilerlet(1000);
        bak("durdurup kapat", "[a, S, S] [] 0", t.d.yazilan + " " + t.olay + " " + t.d.acikGatt());
        t = new Duzen().ac(); t.hat.yaz("x"); t.hat.yaz("S"); t.hat.kapat(false); t.hat.yaz("sonra"); t.ui.ilerlet(1000);
        bak("kapatırken sıradakiler gider", "[x, S] [] 0", t.d.yazilan + " " + t.olay + " " + t.d.acikGatt());
        t = new Duzen(); t.hat.ac(); t.ui.ilerlet(50); t.hat.kapat(false); t.ui.ilerlet(20000);
        bak("bağlanırken vazgeç", "[] 0", t.olay + " " + t.d.acikGatt());
        t = new Duzen(); t.d.hata133 = 9; t.hat.ac(); t.ui.ilerlet(200); t.hat.kapat(false); t.ui.ilerlet(20000);
        bak("yeniden denerken vazgeç", "[] 1", t.olay + " " + t.d.gattlar.size());

        t = new Duzen().ac(); t.d.son().geri.onConnectionStateChange(t.d.son(), 8, 0); t.ui.ilerlet(10);
        bak("menzil", "[koptu:menzil] 0", t.olay + " " + t.d.acikGatt());
        t.hat.yaz("a"); t.hat.dur(); t.hat.kapat(true); t.ui.ilerlet(1000);
        bak("koptuktan sonra sessiz", "[koptu:menzil]", t.olay.toString());
        t = new Duzen().ac(); t.d.yazmaDurum = 3;
        for (int i = 0; i < 18; i++) { t.hat.yaz("k" + i); t.ui.ilerlet(60); }
        bak("sürekli yazma hatası", "15 1", t.say("yazildi") + " " + t.say("koptu:yazma"));
        t = new Duzen().ac(); t.d.yanitsiz = true; t.hat.yaz("a"); t.ui.ilerlet(900);
        bak("yanıtsız yazma da haber verir", 1, t.say("yazildi"));
        t = new Duzen().ac(); t.d.yanitsiz = true; t.hat.yaz("ilk"); t.hat.dur();
        for (int i = 0; i < 40; i++) t.hat.yaz("k" + i);
        bak("taşmada eskiler atılır", 29, t.say("yazildi"));
        t.d.yanitsiz = false; t.d.son().mesgul = false; t.ui.ilerlet(1500);
        bak("tıkanınca ilk giden S", "S", t.d.yazilan.get(1));
    }
    public static void main(String[] a) {
        for (int api : new int[] { 26, 34 }) { Build.VERSION.SDK_INT = api; kos(); }
        System.out.println("BleHat: " + gecen + " geçti, " + kalan + " kaldı");
        if (kalan > 0) System.exit(1);
    }
}
