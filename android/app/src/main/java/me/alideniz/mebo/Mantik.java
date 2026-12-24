package me.alideniz.mebo;

import java.util.List;
import java.util.Locale;

/** Android'e bağımlı olmayan saf mantık. Testi: test/android/MantikTest.java */
final class Mantik {
    private Mantik() { }

    // BluetoothGattCharacteristic.PROPERTY_* ve WRITE_TYPE_* ile aynı değerler
    static final int YANITSIZ = 0x04, YAZ = 0x08, BILDIR = 0x10, BELIRT = 0x20;
    static final int TUR_YANITLI = 2, TUR_YANITSIZ = 1;
    static final int PAKET = 20;

    static final String FFE0 = kisa("ffe0");
    /** Tercih sırasıyla seri köprü servisleri: HM-10 ve kopyaları, FFF0, DFRobot, Nordic UART, ISSC. */
    static final String[] SERVISLER = {
        FFE0, kisa("fff0"), kisa("dfb0"),
        "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
        "49535343-fe7d-4ae5-8fa9-9fafd205e455",
    };
    /** Servis içinde önce denenecek karakteristikler (gerçek veri hattı; AT/komut uçları değil). */
    private static final String[] OKU_ONCE = {
        kisa("ffe1"), kisa("fff1"), kisa("dfb1"),
        "6e400003-b5a3-f393-e0a9-e50e24dcca9e", "49535343-1e4d-4bd9-ba61-23c647249616",
    };
    private static final String[] YAZ_ONCE = {
        kisa("ffe1"), kisa("fff1"), kisa("dfb1"),
        "6e400002-b5a3-f393-e0a9-e50e24dcca9e", "49535343-8841-43f4-a8d4-ecbe34729bb3",
        kisa("ffe2"), kisa("fff2"),
    };
    private static final String[] ADLAR = { "HM", "BT05", "MLT", "AT-09", "CC41", "JDY", "MEB" };

    static String kisa(String x) { return "0000" + x + "-0000-1000-8000-00805f9b34fb"; }

    /** Bir karakteristiğin seçim için gereken özeti. */
    static final class Uc {
        final String servis, uuid; final int ozellik; final Object asil;
        Uc(String servis, String uuid, int ozellik, Object asil) {
            this.servis = servis.toLowerCase(Locale.ROOT);
            this.uuid = uuid.toLowerCase(Locale.ROOT);
            this.ozellik = ozellik; this.asil = asil;
        }
        boolean okunur() { return (ozellik & (BILDIR | BELIRT)) != 0; }
        boolean yazilir() { return (ozellik & (YANITSIZ | YAZ)) != 0; }
    }
    static final class Secim {
        final Uc oku, yaz;
        Secim(Uc oku, Uc yaz) { this.oku = oku; this.yaz = yaz; }
    }

    /** Bildirim ve yazma ucunu seçer; uygun servis yoksa null. */
    static Secim sec(List<Uc> uclar) {
        for (String s : SERVISLER) {
            Uc oku = bul(uclar, s, OKU_ONCE, false), yaz = bul(uclar, s, YAZ_ONCE, true);
            if (oku != null && yaz != null) return new Secim(oku, yaz);
        }
        return null;
    }
    private static Uc bul(List<Uc> uclar, String servis, String[] once, boolean yazma) {
        for (String u : once)
            for (Uc c : uclar) if (c.servis.equals(servis) && c.uuid.equals(u) && (yazma ? c.yazilir() : c.okunur())) return c;
        for (Uc c : uclar) if (c.servis.equals(servis) && (yazma ? c.yazilir() : c.okunur())) return c;
        return null;
    }

    static int yazmaTuru(int ozellik) { return (ozellik & YANITSIZ) != 0 ? TUR_YANITSIZ : TUR_YANITLI; }

    static boolean meboMu(String ad, boolean ffe0) {
        if (ffe0) return true;
        if (ad == null) return false;
        String a = ad.trim().toUpperCase(Locale.ROOT);
        for (String x : ADLAR) if (a.startsWith(x)) return true;
        return false;
    }

    /** Bağlantı kurulurken gelen geçici radyo hataları (133 GATT_ERROR, 62 kurulamadı): en çok 2 yeniden deneme. */
    static boolean yenidenDene(int durum, int deneme) { return (durum == 133 || durum == 62) && deneme <= 2; }

    static String kopmaNedeni(int durum) {
        switch (durum) {
            case 0: case 19: return "uzak";      // karşı taraf kapattı
            case 8: return "menzil";             // sinyal kesildi: uzaklaştı ya da gücü gitti
            default: return "gatt-" + durum;
        }
    }

    /** Metni JS dizgisine çevirir (evaluateJavascript içine güvenle konur). */
    static String js(String s) {
        if (s == null) return "null";
        StringBuilder b = new StringBuilder(s.length() + 8).append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c == '\n') b.append("\\n");
            else if (c == '\r') b.append("\\r");
            else if (c < 0x20 || c == 0x7f || c == '<' || c == 0x2028 || c == 0x2029) b.append(String.format(Locale.ROOT, "\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }

    /** "#RGB" ya da "#RRGGBB" -> 0xFFRRGGBB; geçersizse null. */
    static Integer renk(String h) {
        if (h == null) return null;
        String s = h.trim();
        if (!s.matches("#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})")) return null;
        s = s.substring(1);
        if (s.length() == 3) s = "" + s.charAt(0) + s.charAt(0) + s.charAt(1) + s.charAt(1) + s.charAt(2) + s.charAt(2);
        return 0xFF000000 | Integer.parseInt(s, 16);
    }

    /** Baytları en çok 20'lik parçalara böler. */
    static byte[][] bol(byte[] b) {
        int n = (b.length + PAKET - 1) / PAKET;
        byte[][] r = new byte[n][];
        for (int i = 0; i < n; i++) {
            int bas = i * PAKET, boy = Math.min(PAKET, b.length - bas);
            r[i] = new byte[boy];
            System.arraycopy(b, bas, r[i], 0, boy);
        }
        return r;
    }
}
