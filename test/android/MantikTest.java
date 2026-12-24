package me.alideniz.mebo;

import java.util.ArrayList;
import java.util.List;

/** Düz java ile koşar: bash test/android/calistir.sh */
public final class MantikTest {
    private static int gecen, kalan;
    private static void bak(String ad, Object beklenen, Object gelen) {
        if (beklenen == null ? gelen == null : beklenen.equals(gelen)) { gecen++; return; }
        kalan++;
        System.out.println("KALDI " + ad + ": beklenen " + beklenen + ", gelen " + gelen);
    }
    private static final int OKU = 0x02, YS = 0x04, Y = 0x08, N = 0x10, I = 0x20;

    /** "servis/uuid:özellik" kısa yazımıyla seçim; sonuç "oku>yaz:tür" */
    private static String sec(Object... p) {
        List<Mantik.Uc> l = new ArrayList<Mantik.Uc>();
        for (int i = 0; i < p.length; i += 3) l.add(new Mantik.Uc(u((String) p[i]), u((String) p[i + 1]), (Integer) p[i + 2], p[i + 1]));
        Mantik.Secim s = Mantik.sec(l);
        return s == null ? null : s.oku.asil + ">" + s.yaz.asil + ":" + Mantik.yazmaTuru(s.yaz.ozellik);
    }
    private static String u(String x) { return x.length() == 4 ? Mantik.kisa(x) : x; }

    public static void main(String[] a) {
        bak("HM-10", "FFE1>FFE1:1", sec("1800", "2A00", OKU, "FFE0", "FFE1", OKU | YS | N));
        bak("yalnız yanıtlı yazma", "ffe1>ffe1:2", sec("ffe0", "ffe1", Y | N));
        bak("ayrı FFE2", "ffe1>ffe2:1", sec("ffe0", "ffe2", YS, "ffe0", "ffe1", N));
        bak("ters FFE2 bildirim", "ffe2>ffe1:1", sec("ffe0", "ffe1", YS | Y, "ffe0", "ffe2", N));
        bak("JDY: komut ucu FFE2 seçilmez", "ffe1>ffe1:1", sec("ffe0", "ffe2", YS | N, "ffe0", "ffe1", YS | N));
        bak("indicate", "ffe1>ffe1:2", sec("ffe0", "ffe1", Y | I));
        bak("FFF0", "fff1>fff2:1", sec("fff0", "fff1", N, "fff0", "fff2", YS));
        bak("FFF0 ters", "fff2>fff1:1", sec("fff0", "fff1", YS, "fff0", "fff2", N));
        bak("DFRobot", "dfb1>dfb1:1", sec("dfb0", "dfb2", Y | N, "dfb0", "dfb1", OKU | YS | Y | N));
        String nus = "6e40000%s-b5a3-f393-e0a9-e50e24dcca9e";
        String n1 = String.format(nus, 1), n2 = String.format(nus, 2), n3 = String.format(nus, 3);
        bak("Nordic", n3 + ">" + n2 + ":1", sec(n1, n2, YS | Y, n1, n3, N));
        String is = "49535343-fe7d-4ae5-8fa9-9fafd205e455", tx = "49535343-1e4d-4bd9-ba61-23c647249616", rx = "49535343-8841-43f4-a8d4-ecbe34729bb3", k = "49535343-aca3-481c-91ec-d85e28a60318";
        bak("ISSC", tx + ">" + rx + ":1", sec(is, k, Y | N, is, tx, N, is, rx, YS | Y));
        bak("FFE0 önce", "ffe1>ffe1:1", sec("fff0", "fff1", YS | N, "ffe0", "ffe1", YS | N));
        bak("yarım FFE0 atlanır", "fff1>fff1:1", sec("ffe0", "ffe1", N, "fff0", "fff1", YS | N));
        bak("yabancı cihaz", null, sec("180a", "2a29", OKU, "abcd", "abce", YS | N));
        bak("boş", null, sec());

        for (String ad : new String[] { "HMSoft", "hm-10", "BT05", "MLT-BT05", "AT-09", "CC41-A", "JDY-08", "Mebo", "MEBKIT", " BT05 " }) bak("ad " + ad, true, Mantik.meboMu(ad, false));
        for (String ad : new String[] { null, "", "JBL Flip", "Mi Band", "AT", "BT" }) bak("ad " + ad, false, Mantik.meboMu(ad, false));
        bak("ffe0 yayını", true, Mantik.meboMu(null, true));

        bak("133 ilk", true, Mantik.yenidenDene(133, 1));
        bak("133 ikinci", true, Mantik.yenidenDene(133, 2));
        bak("133 üçüncü", false, Mantik.yenidenDene(133, 3));
        bak("uzak kapattı", false, Mantik.yenidenDene(19, 1));
        bak("neden 8", "menzil", Mantik.kopmaNedeni(8));
        bak("neden 0", "uzak", Mantik.kopmaNedeni(0));
        bak("neden 133", "gatt-133", Mantik.kopmaNedeni(133));

        bak("js", "\"a\\\"b\\\\c\\nd\\r\\u0000\\u2028ş\\u003c/x\"", Mantik.js("a\"b\\c\nd\r\0\u2028ş</x"));
        bak("js null", "null", Mantik.js(null));
        bak("renk", 0xFFFF4B3E, Mantik.renk("#FF4B3E"));
        bak("renk kısa", 0xFFAABBCC, Mantik.renk(" #abc "));
        for (String h : new String[] { null, "", "FF4B3E", "#ff4b3", "red", "#gg0000" }) bak("renk " + h, null, Mantik.renk(h));

        bak("böl 0", 0, Mantik.bol(new byte[0]).length);
        bak("böl 20", 1, Mantik.bol(new byte[20]).length);
        byte[][] b = Mantik.bol(new byte[45]);
        bak("böl 45", "3/20/5", b.length + "/" + b[0].length + "/" + b[2].length);

        System.out.println("Mantik: " + gecen + " geçti, " + kalan + " kaldı");
        if (kalan > 0) System.exit(1);
    }
}
