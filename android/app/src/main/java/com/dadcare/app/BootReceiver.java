package com.dadcare.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import android.os.Build;

import com.getcapacitor.CapacitorWebView;

/**
 * Boot Receiver for DadCare.
 *
 * When the device restarts, Android kills all apps and clears scheduled alarms.
 * This receiver is triggered after boot completes and launches the MainActivity
 * in a minimal way so that JavaScript can re-read medicines from localStorage
 * and re-schedule all notification alarms.
 *
 * The app opens briefly, the NotificationScheduler component detects native mode
 * and re-schedules, then the activity can be safely closed by the user.
 */
public class BootReceiver extends BroadcastReceiver {
    private static final String TAG = "DadCare.BootReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (action == null) return;

        if (action.equals(Intent.ACTION_BOOT_COMPLETED) ||
            action.equals("android.intent.action.QUICKBOOT_POWERON") ||
            action.equals("android.intent.action.MY_PACKAGE_REPLACED")) {

            Log.i(TAG, "Device booted or app updated - launching DadCare to reschedule reminders");

            try {
                // Launch the main activity so JavaScript can re-schedule notifications
                Intent launchIntent = new Intent(context, MainActivity.class);
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                launchIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP);
                launchIntent.putExtra("FROM_BOOT", true);
                context.startActivity(launchIntent);
            } catch (Exception e) {
                Log.e(TAG, "Failed to launch MainActivity after boot", e);
            }
        }
    }
}