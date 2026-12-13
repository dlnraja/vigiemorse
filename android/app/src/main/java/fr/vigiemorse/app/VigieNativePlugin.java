package fr.vigiemorse.app;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.content.pm.PackageManager;
import android.net.wifi.p2p.WifiP2pDevice;
import android.net.wifi.p2p.WifiP2pDeviceList;
import android.net.wifi.p2p.WifiP2pManager;
import android.content.Intent;
import android.net.Uri;
import android.net.wifi.aware.AttachCallback;
import android.net.wifi.aware.WifiAwareManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelUuid;
import android.telephony.SmsManager;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.UUID;

@CapacitorPlugin(name = "VigieNative")
public class VigieNativePlugin extends Plugin {
    static final UUID SERVICE = UUID.fromString("8d5c2e1a-6b7f-4a90-9c3d-1e2f3a4b5c6d");
    static volatile boolean armed = false;
    private static VigieNativePlugin instance;
    private BluetoothLeAdvertiser advertiser;
    private BluetoothLeScanner scanner;

    @Override
    public void load() {
        instance = this;
    }

    public static void emitVolume() {
        emitTrigger("volume");
    }

    public static void emitTrigger(String source) {
        if (instance == null) return;
        JSObject payload = new JSObject();
        payload.put("source", source);
        instance.notifyListeners("trigger", payload);
    }

    @PluginMethod
    public void setArmed(PluginCall call) {
        armed = call.getBoolean("armed", false);
        JSObject result = new JSObject();
        result.put("armed", armed);
        result.put("platform", "android");
        call.resolve(result);
    }

    @PluginMethod
    public void advertise(PluginCall call) {
        if (!ensureBle(call)) return;
        String payload = call.getString("payload", "");
        byte[] bytes;
        try {
            bytes = Base64.decode(payload, Base64.DEFAULT);
        } catch (IllegalArgumentException error) {
            call.reject("Paquet illisible");
            return;
        }
        BluetoothAdapter adapter = adapter();
        if (adapter == null || adapter.getBluetoothLeAdvertiser() == null) {
            call.reject("Bluetooth LE indisponible sur cet appareil");
            return;
        }
        advertiser = adapter.getBluetoothLeAdvertiser();
        AdvertiseSettings settings = new AdvertiseSettings.Builder()
            .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
            .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_HIGH)
            .setConnectable(false)
            .build();
        AdvertiseData data = new AdvertiseData.Builder()
            .addServiceData(new ParcelUuid(SERVICE), bytes)
            .setIncludeDeviceName(false)
            .build();
        advertiser.startAdvertising(settings, data, new AdvertiseCallback() {});
        JSObject result = new JSObject();
        result.put("mode", "ble");
        call.resolve(result);
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (!ensureBle(call)) return;
        BluetoothAdapter adapter = adapter();
        if (adapter == null || adapter.getBluetoothLeScanner() == null) {
            call.reject("Scan Bluetooth indisponible");
            return;
        }
        scanner = adapter.getBluetoothLeScanner();
        scanner.startScan(new ScanCallback() {
            @Override
            public void onScanResult(int callbackType, ScanResult result) {
                if (result.getScanRecord() == null) return;
                byte[] data = result.getScanRecord().getServiceData(new ParcelUuid(SERVICE));
                if (data == null) return;
                JSObject payload = new JSObject();
                payload.put("payload", Base64.encodeToString(data, Base64.NO_WRAP));
                payload.put("transport", "ble");
                notifyListeners("mesh", payload);
            }
        });
        JSObject ok = new JSObject();
        ok.put("mode", "ble");
        call.resolve(ok);
    }

    @PluginMethod
    public void startWifiDirect(PluginCall call) {
        WifiP2pManager manager = (WifiP2pManager) getContext().getSystemService(Context.WIFI_P2P_SERVICE);
        if (manager == null) {
            call.reject("Wi-Fi Direct indisponible");
            return;
        }
        WifiP2pManager.Channel channel = manager.initialize(getContext(), getContext().getMainLooper(), null);
        manager.discoverPeers(channel, new WifiP2pManager.ActionListener() {
            @Override
            public void onSuccess() {
                manager.requestPeers(channel, (WifiP2pDeviceList peers) -> {
                    JSObject result = new JSObject();
                    result.put("mode", "wifi-direct");
                    result.put("peers", peers.getDeviceList().size());
                    call.resolve(result);
                    for (WifiP2pDevice device : peers.getDeviceList()) {
                        JSObject found = new JSObject();
                        found.put("name", device.deviceName);
                        found.put("transport", "wifi-direct");
                        notifyListeners("peer", found);
                    }
                });
            }

            @Override
            public void onFailure(int reason) {
                call.reject("Découverte Wi-Fi Direct refusée (" + reason + ")");
            }
        });
    }

    @PluginMethod
    public void placeCall(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("allow", false))) {
            call.reject("Appel direct désactivé dans les réglages");
            return;
        }
        if (getContext().checkSelfPermission(Manifest.permission.CALL_PHONE) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Permission CALL_PHONE refusée");
            return;
        }
        String number = call.getString("number", "");
        Intent intent = new Intent(Intent.ACTION_CALL, Uri.parse("tel:" + number));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        JSObject result = new JSObject();
        result.put("status", "sent");
        call.resolve(result);
    }

    @PluginMethod
    public void sendSms(PluginCall call) {
        if (!Boolean.TRUE.equals(call.getBoolean("allow", false))) {
            call.reject("SMS direct désactivé dans les réglages");
            return;
        }
        if (getContext().checkSelfPermission(Manifest.permission.SEND_SMS) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Permission SEND_SMS refusée");
            return;
        }
        String number = call.getString("number", "");
        String body = call.getString("body", "");
        SmsManager sms = Build.VERSION.SDK_INT >= 31
            ? getContext().getSystemService(SmsManager.class)
            : SmsManager.getDefault();
        if (sms == null) {
            call.reject("SMS indisponible");
            return;
        }
        sms.sendTextMessage(number, null, body, null, null);
        JSObject result = new JSObject();
        result.put("status", "sent");
        call.resolve(result);
    }

    @PluginMethod
    public void startListening(PluginCall call) {
        Intent service = new Intent(getContext(), PerimeterService.class);
        if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(service);
        else getContext().startService(service);
        JSObject result = new JSObject();
        result.put("status", "sent");
        call.resolve(result);
    }

    @PluginMethod
    public void probeRoot(PluginCall call) {
        boolean rooted = false;
        try {
            Process process = new ProcessBuilder("su", "-c", "id").redirectErrorStream(true).start();
            boolean finished = process.waitFor(2, java.util.concurrent.TimeUnit.SECONDS);
            if (!finished) process.destroyForcibly();
            else {
                java.io.BufferedReader reader = new java.io.BufferedReader(new java.io.InputStreamReader(process.getInputStream()));
                String line = reader.readLine();
                rooted = line != null && line.contains("uid=0");
            }
        } catch (Exception ignored) {
            rooted = false;
        }
        JSObject result = new JSObject();
        result.put("rooted", rooted);
        call.resolve(result);
    }

    @PluginMethod
    public void startAware(PluginCall call) {
        JSObject result = new JSObject();
        if (Build.VERSION.SDK_INT < 26) {
            result.put("mode", "unavailable");
            call.resolve(result);
            return;
        }
        try {
            WifiAwareManager aware = getContext().getSystemService(WifiAwareManager.class);
            if (aware == null || !aware.isAvailable()) {
                result.put("mode", "unavailable");
                call.resolve(result);
                return;
            }
            aware.attach(new AttachCallback() {}, new Handler(Looper.getMainLooper()));
            result.put("mode", "aware");
        } catch (SecurityException error) {
            result.put("mode", "unavailable");
        }
        call.resolve(result);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        BluetoothAdapter adapter = adapter();
        if (advertiser != null) advertiser.stopAdvertising(new AdvertiseCallback() {});
        if (scanner != null && adapter != null) scanner.stopScan(new ScanCallback() {});
        call.resolve();
    }

    private BluetoothAdapter adapter() {
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return manager == null ? null : manager.getAdapter();
    }

    private boolean ensureBle(PluginCall call) {
        if (Build.VERSION.SDK_INT < 31) return true;
        boolean advertise = getContext().checkSelfPermission(Manifest.permission.BLUETOOTH_ADVERTISE) == PackageManager.PERMISSION_GRANTED;
        boolean scan = getContext().checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED;
        boolean connect = getContext().checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
        if (advertise && scan && connect) return true;
        call.reject("Autorisez le Bluetooth à proximité pour le relais hors réseau");
        return false;
    }
}
