package fr.vigiemorse.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Réception UnifiedPush (ntfy ou autre distributeur) sans bibliothèque Google. */
public class UnifiedPushReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction() == null ? "" : intent.getAction();
        if (action.endsWith("MESSAGE") || "org.unifiedpush.android.connector.MESSAGE".equals(action)) {
            VigieNativePlugin.emitTrigger("unifiedpush");
            Intent service = new Intent(context, PerimeterService.class);
            context.startService(service);
        }
    }
}
