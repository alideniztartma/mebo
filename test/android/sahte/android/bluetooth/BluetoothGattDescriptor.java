package android.bluetooth;
public class BluetoothGattDescriptor {
    public static final byte[] ENABLE_NOTIFICATION_VALUE = { 1, 0 }, ENABLE_INDICATION_VALUE = { 2, 0 };
    public byte[] deger;
    public boolean setValue(byte[] v) { deger = v; return true; }
}
