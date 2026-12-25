package android.bluetooth;
import android.content.Context;
import android.os.Handler;
import java.util.*;
public class BluetoothDevice {
    public static final int TRANSPORT_LE = 2;
    public Handler ui; public List<BluetoothGattService> servisler = new ArrayList<BluetoothGattService>();
    public List<String> yazilan = new ArrayList<String>(); public List<Long> anlar = new ArrayList<Long>();
    public List<BluetoothGatt> gattlar = new ArrayList<BluetoothGatt>();
    public int cccdHata, cccdSay; public boolean abone; public int hata133, cccdDurum, yazmaDurum, yazmaSure = 5, reddet, cakisma, sonTur; public boolean yanitsiz, sessiz;
    public BluetoothGatt connectGatt(Context c, boolean o, BluetoothGattCallback cb, int t) {
        final BluetoothGatt g = new BluetoothGatt(this, cb); gattlar.add(g);
        if (sessiz) return g;
        ui.postDelayed(new Runnable() { public void run() {
            if (hata133 > 0) { hata133--; g.geri.onConnectionStateChange(g, 133, 0); } else g.geri.onConnectionStateChange(g, 0, 2);
        } }, 100);
        return g;
    }
    public BluetoothGatt son() { return gattlar.get(gattlar.size() - 1); }
    public int acikGatt() { int n = 0; for (BluetoothGatt g : gattlar) if (!g.kapali) n++; return n; }
}
