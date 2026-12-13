package fr.vigiemorse.app;

import android.os.Bundle;
import android.os.SystemClock;
import android.view.KeyEvent;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private int volumeHits = 0;
    private long volumeWindow = 0;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VigieNativePlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        boolean volume = keyCode == KeyEvent.KEYCODE_VOLUME_DOWN || keyCode == KeyEvent.KEYCODE_VOLUME_UP;
        if (VigieNativePlugin.armed && volume && event.getRepeatCount() == 0) {
            long now = SystemClock.elapsedRealtime();
            if (now - volumeWindow > 1600) {
                volumeHits = 0;
                volumeWindow = now;
            }
            volumeHits += 1;
            if (volumeHits >= 3) {
                volumeHits = 0;
                VigieNativePlugin.emitVolume();
            }
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }
}
