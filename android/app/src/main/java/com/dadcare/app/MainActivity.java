package com.dadcare.app;

import android.os.Bundle;
import android.util.Log;

import com.getcapacitor.BridgeActivity;

/**
 * Main Activity for DadCare.
 *
 * Handles:
 * - Capacitor bridge initialization
 * - Boot receiver intent (re-schedule notifications after restart)
 * - Notification channel creation
 */
public class MainActivity extends BridgeActivity {
    private static final String TAG = "DadCare.MainActivity";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Check if launched from boot receiver
        if (getIntent() != null && getIntent().getBooleanExtra("FROM_BOOT", false)) {
            Log.i(TAG, "Launched from boot receiver - notifications will be rescheduled by JS");
        }

        // Register notification channels on app start
        // (The Capacitor LocalNotifications plugin handles channel creation,
        // but we ensure the channels exist at the native level too)
        registerNotificationChannels();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    /**
     * Create notification channels for Android 8.0+ (Oreo).
     * This ensures channels exist even before the JavaScript initializes.
     */
    private void registerNotificationChannels() {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            android.app.NotificationManager notificationManager =
                (android.app.NotificationManager) getSystemService(android.content.Context.NOTIFICATION_SERVICE);

            if (notificationManager == null) return;

            // Medicine Reminder Channel - HIGH importance
            android.app.NotificationChannel medicineChannel = new android.app.NotificationChannel(
                "medicine-reminders",
                "Medicine Reminders",
                android.app.NotificationManager.IMPORTANCE_HIGH
            );
            medicineChannel.setDescription("Daily medicine dose reminders with sound and vibration");
            medicineChannel.enableVibration(true);
            medicineChannel.setVibrationPattern(new long[]{200, 100, 200, 100, 200});
            medicineChannel.enableLights(true);
            medicineChannel.setLightColor(0xFF6366F1); // Indigo
            medicineChannel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
            medicineChannel.setShowBadge(true);
            medicineChannel.setBypassDnd(false); // Respect Do Not Disturb
            notificationManager.createNotificationChannel(medicineChannel);

            // Urgent Medicine Channel - MAX importance (heads-up)
            android.app.NotificationChannel urgentChannel = new android.app.NotificationChannel(
                "medicine-urgent",
                "Urgent Medicine Alerts",
                android.app.NotificationManager.IMPORTANCE_MAX
            );
            urgentChannel.setDescription("High priority alerts for missed medicines");
            urgentChannel.enableVibration(true);
            urgentChannel.setVibrationPattern(new long[]{300, 100, 300, 100, 300});
            urgentChannel.enableLights(true);
            urgentChannel.setLightColor(0xFFEF4444); // Red
            urgentChannel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
            urgentChannel.setShowBadge(true);
            urgentChannel.setBypassDnd(true); // Override Do Not Disturb for urgent alerts
            notificationManager.createNotificationChannel(urgentChannel);

            Log.i(TAG, "Notification channels registered");
        }
    }
}