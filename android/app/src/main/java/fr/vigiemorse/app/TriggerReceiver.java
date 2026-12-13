package fr.vigiemorse.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Déclenchement depuis Gadgetbridge : action fr.vigiemorse.app.TRIGGER. */
public class TriggerReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Intent open = new Intent(context, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        open.putExtra("vigie_trigger", true);
        context.startActivity(open);
        VigieNativePlugin.emitTrigger("gadgetbridge");
    }
}
