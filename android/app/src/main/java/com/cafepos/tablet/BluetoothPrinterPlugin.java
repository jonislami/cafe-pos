package com.cafepos.tablet;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.IOException;
import java.io.OutputStream;
import java.util.Set;
import java.util.UUID;

/**
 * Printim në printer termik me Bluetooth klasik (SPP), p.sh. Xprinter, Goojprt,
 * MTP-II, printerët 58/80 mm. Printeri duhet të jetë i çiftuar (paired) më parë
 * te Cilësimet e Android-it → Bluetooth.
 */
@CapacitorPlugin(
    name = "BluetoothPrinter",
    permissions = {
        @Permission(alias = "bluetooth", strings = { Manifest.permission.BLUETOOTH_CONNECT })
    }
)
public class BluetoothPrinterPlugin extends Plugin {

    private static final UUID SPP = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final Object lock = new Object();

    private BluetoothAdapter adapter() {
        BluetoothManager m = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return m != null ? m.getAdapter() : null;
    }

    /** Android 12+ kërkon lejen BLUETOOTH_CONNECT; versionet e vjetra jo. */
    private boolean needsPermission() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
            && getPermissionState("bluetooth") != PermissionState.GRANTED;
    }

    private boolean ensurePermission(PluginCall call, String callback) {
        if (needsPermission()) {
            requestPermissionForAlias("bluetooth", call, callback);
            return false;
        }
        return true;
    }

    @PermissionCallback
    private void listPermCallback(PluginCall call) {
        if (needsPermission()) { call.reject("Leja për Bluetooth nuk u dha"); return; }
        listPaired(call);
    }

    @PermissionCallback
    private void printPermCallback(PluginCall call) {
        if (needsPermission()) { call.reject("Leja për Bluetooth nuk u dha"); return; }
        print(call);
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void listPaired(PluginCall call) {
        if (!ensurePermission(call, "listPermCallback")) return;
        BluetoothAdapter a = adapter();
        if (a == null) { call.reject("Ky tablet nuk ka Bluetooth"); return; }
        if (!a.isEnabled()) { call.reject("Bluetooth është i fikur. Ndizeni te Cilësimet e tabletit."); return; }

        JSArray list = new JSArray();
        Set<BluetoothDevice> bonded = a.getBondedDevices();
        if (bonded != null) {
            for (BluetoothDevice d : bonded) {
                JSObject o = new JSObject();
                o.put("name", d.getName() != null ? d.getName() : d.getAddress());
                o.put("address", d.getAddress());
                list.put(o);
            }
        }
        JSObject ret = new JSObject();
        ret.put("devices", list);
        call.resolve(ret);
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void print(PluginCall call) {
        if (!ensurePermission(call, "printPermCallback")) return;
        final String address = call.getString("address");
        final String data = call.getString("data");
        if (address == null || address.isEmpty()) { call.reject("Nuk është zgjedhur printeri Bluetooth"); return; }
        if (data == null) { call.reject("Nuk ka të dhëna për printim"); return; }

        final BluetoothAdapter a = adapter();
        if (a == null) { call.reject("Ky tablet nuk ka Bluetooth"); return; }
        if (!a.isEnabled()) { call.reject("Bluetooth është i fikur. Ndizeni te Cilësimet e tabletit."); return; }

        final byte[] bytes = Base64.decode(data, Base64.DEFAULT);

        // Lidhja Bluetooth zgjat; bëhet jashtë thread-it kryesor. Një printim në një kohë.
        new Thread(() -> {
            synchronized (lock) {
                BluetoothSocket socket = null;
                try {
                    BluetoothDevice device = a.getRemoteDevice(address);
                    try { a.cancelDiscovery(); } catch (Exception ignored) {}
                    socket = connect(device);
                    OutputStream out = socket.getOutputStream();
                    // dërgo me copa që printerët e lirë të mos humbin të dhëna
                    int chunk = 512;
                    for (int i = 0; i < bytes.length; i += chunk) {
                        out.write(bytes, i, Math.min(chunk, bytes.length - i));
                        out.flush();
                        Thread.sleep(20);
                    }
                    // jepi kohë printerit të marrë gjithçka para mbylljes
                    Thread.sleep(600);
                    JSObject ret = new JSObject();
                    ret.put("success", true);
                    ret.put("printer", device.getName() != null ? device.getName() : address);
                    call.resolve(ret);
                } catch (Exception e) {
                    call.reject("Printeri Bluetooth nuk u lidh: " + e.getMessage()
                        + ". Kontrolloni që printeri është ndezur dhe afër tabletit.");
                } finally {
                    if (socket != null) {
                        try { socket.close(); } catch (IOException ignored) {}
                    }
                }
            }
        }).start();
    }

    @SuppressLint("MissingPermission")
    private BluetoothSocket connect(BluetoothDevice device) throws IOException {
        try {
            BluetoothSocket s = device.createRfcommSocketToServiceRecord(SPP);
            s.connect();
            return s;
        } catch (IOException first) {
            // disa printerë pranojnë vetëm lidhje "insecure"
            try {
                BluetoothSocket s = device.createInsecureRfcommSocketToServiceRecord(SPP);
                s.connect();
                return s;
            } catch (IOException second) {
                // zgjidhja e fundit: kanali 1 direkt (punon me shumë printerë kinezë)
                try {
                    BluetoothSocket s = (BluetoothSocket) device.getClass()
                        .getMethod("createRfcommSocket", int.class).invoke(device, 1);
                    s.connect();
                    return s;
                } catch (Exception third) {
                    throw first;
                }
            }
        }
    }
}
