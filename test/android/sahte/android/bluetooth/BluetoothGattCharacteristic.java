package android.bluetooth;
import java.util.UUID;
public class BluetoothGattCharacteristic {
    private final UUID u; private final int o; public BluetoothGattDescriptor cccd = new BluetoothGattDescriptor();
    public int tur; public byte[] deger;
    public BluetoothGattCharacteristic(String u, int o) { this.u = UUID.fromString(u); this.o = o; }
    public UUID getUuid() { return u; }
    public int getProperties() { return o; }
    public BluetoothGattDescriptor getDescriptor(UUID x) { return cccd; }
    public void setWriteType(int t) { tur = t; }
    public boolean setValue(byte[] v) { deger = v; return true; }
    public byte[] getValue() { return deger; }
}
