package fr.vigiemorse.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

/** Maintient l'écoute du périmètre sans service Google. */
public class PerimeterService extends Service {
    @Override
    public void onCreate() {
        super.onCreate();
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel("vigie-perimeter", "Écoute VigieMorse", NotificationManager.IMPORTANCE_LOW);
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) manager.createNotificationChannel(channel);
            Notification notification = new Notification.Builder(this, "vigie-perimeter")
                .setContentTitle("VigieMorse écoute le périmètre")
                .setContentText("Alerte locale, sans Google")
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .build();
            startForeground(71, notification);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        return START_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
