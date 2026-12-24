package me.alideniz.mebo;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.util.Log;

/** Robot bağlıyken uygulamayı arka planda ve ekran kapalıyken ayakta tutar; bildirimde DUR düğmesi vardır. */
public final class ArkaServis extends Service {
    static final String DUR = "me.alideniz.mebo.DUR";
    private static final String KANAL = "robot";
    private static boolean calisiyor;
    private PowerManager.WakeLock kilit;

    static void ac(Context c) {
        if (calisiyor) return;
        try {
            Intent i = new Intent(c, ArkaServis.class);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
            calisiyor = true;
        } catch (RuntimeException e) { Log.w("Mebo", "arka plan servisi açılamadı", e); }
    }
    static void kapat(Context c) {
        if (!calisiyor) return;
        calisiyor = false;
        c.stopService(new Intent(c, ArkaServis.class));
    }

    @Override public IBinder onBind(Intent i) { return null; }
    @Override public int onStartCommand(Intent i, int f, int id) {
        try {
            Notification n = bildirim();
            if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_CONNECTED_DEVICE);
            else startForeground(1, n);
            if (kilit == null) {
                kilit = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mebo:robot");
                kilit.acquire(3 * 60 * 60 * 1000L);
            }
        } catch (RuntimeException e) { Log.w("Mebo", "arka plan servisi başlatılamadı", e); calisiyor = false; stopSelf(); }
        return START_NOT_STICKY;
    }
    @Override public void onDestroy() {
        calisiyor = false;
        if (kilit != null && kilit.isHeld()) kilit.release();
        kilit = null;
        super.onDestroy();
    }
    @SuppressWarnings("deprecation")
    private Notification bildirim() {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel k = new NotificationChannel(KANAL, "Robot bağlantısı", NotificationManager.IMPORTANCE_LOW);
            k.setShowBadge(false);
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(k);
            b = new Notification.Builder(this, KANAL);
        } else b = new Notification.Builder(this).setPriority(Notification.PRIORITY_LOW);
        Intent ac = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int f = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
        PendingIntent dur = PendingIntent.getBroadcast(this, 1, new Intent(DUR).setPackage(getPackageName()), f);
        b.setSmallIcon(R.drawable.ic_bildirim).setColor(0xFFFFC629).setOngoing(true).setShowWhen(false)
            .setContentTitle("Mebo bağlı").setContentText("Arka planda çalışıyor. Durdurmak için DUR’a bas.")
            .setContentIntent(PendingIntent.getActivity(this, 0, ac, f))
            .addAction(new Notification.Action.Builder(Icon.createWithResource(this, R.drawable.ic_bildirim), "DUR", dur).build());
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }
}
