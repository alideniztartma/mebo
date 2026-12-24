package android.bluetooth;
import java.util.*;
public class BluetoothGattService {
    private final UUID u; private final List<BluetoothGattCharacteristic> l;
    public BluetoothGattService(String u, BluetoothGattCharacteristic... c) { this.u = UUID.fromString(u); l = Arrays.asList(c); }
    public UUID getUuid() { return u; }
    public List<BluetoothGattCharacteristic> getCharacteristics() { return l; }
}
