package android.bluetooth;
import java.util.*;
/** Sahte GATT: yazılanları zamanıyla kaydeder. */
public class BluetoothGatt {
    public static final int GATT_SUCCESS = 0;
    public final BluetoothDevice d; public final BluetoothGattCallback geri; public boolean kapali, mesgul;
    BluetoothGatt(BluetoothDevice d, BluetoothGattCallback g) { this.d = d; geri = g; }
    public boolean discoverServices() { d.ui.postDelayed(new Runnable() { public void run() { geri.onServicesDiscovered(BluetoothGatt.this, 0); } }, 50); return true; }
    public List<BluetoothGattService> getServices() { return d.servisler; }
    public boolean setCharacteristicNotification(BluetoothGattCharacteristic c, boolean b) { return true; }
    public int writeDescriptor(BluetoothGattDescriptor x, byte[] v) { x.deger = v; return writeDescriptor(x) ? 0 : 201; }
    public boolean writeDescriptor(final BluetoothGattDescriptor x) {
        if (mesgul) { d.cakisma++; return false; }
        d.cccdSay++; final int durum = d.cccdHata > 0 ? 133 : d.cccdDurum; if (d.cccdHata > 0) d.cccdHata--; else d.abone = true;
        if (d.cccdDurum < 0) return true;      // hiç yanıt vermeyen kopya
        d.ui.postDelayed(new Runnable() { public void run() { geri.onDescriptorWrite(BluetoothGatt.this, x, durum); } }, 20); return true;
    }
    public int writeCharacteristic(BluetoothGattCharacteristic c, byte[] v, int t) { c.tur = t; c.deger = v; return writeCharacteristic(c) ? 0 : 201; }
    public boolean writeCharacteristic(final BluetoothGattCharacteristic c) {
        if (kapali) throw new IllegalStateException("kapalı hatta yazma");
        if (mesgul) { d.cakisma++; return false; }
        if (d.reddet > 0) { d.reddet--; return false; }
        d.yazilan.add(new String(c.deger)); d.anlar.add(android.os.SystemClock.simdi); d.sonTur = c.tur;
        mesgul = true;
        if (d.yanitsiz) return true;
        d.ui.postDelayed(new Runnable() { public void run() { mesgul = false; if (!kapali) geri.onCharacteristicWrite(BluetoothGatt.this, c, d.yazmaDurum); } }, d.yazmaSure);
        return true;
    }
    public void disconnect() { }
    public void close() { kapali = true; }
    public static final int CONNECTION_PRIORITY_BALANCED = 0, CONNECTION_PRIORITY_HIGH = 1;
    public boolean requestConnectionPriority(int p) { return true; }
}
