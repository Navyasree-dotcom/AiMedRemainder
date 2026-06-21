---
Task ID: 1
Agent: Main Agent
Task: Convert DadCare PWA into Capacitor Android app with native notifications

Work Log:
- Explored existing DadCare project structure (Next.js 16 + Zustand + PWA)
- Installed @capacitor/core, @capacitor/cli, @capacitor/local-notifications, @capacitor/app, @capacitor/preferences, @capacitor/android
- Created capacitor.config.ts with DadCare app ID, notification plugin config
- Created src/lib/dadcare/platform.ts - platform detection (web vs native Capacitor)
- Created src/lib/dadcare/native-notifications.ts - complete native notification service:
  - initNativeNotifications() - creates channels, requests permissions, registers action types
  - createChannels() - medicine-reminders (HIGH importance) and medicine-urgent (MAX importance)
  - scheduleAllReminders() - schedules normal/second/urgent notifications using exact alarms
  - cancelDoseReminders() - cancels pending notifications when dose is marked taken
  - snoozeNotification() - 10-minute snooze support
  - handleActionPerformed() - processes Mark Taken and Snooze button taps
  - rescheduleReminders() - for app resume and boot scenarios
- Rewrote notification-scheduler.tsx with dual scheduler:
  - WebNotificationScheduler - original PWA/SW approach (for web browsers)
  - NativeNotificationScheduler - Capacitor native approach (for Android app)
  - NotificationScheduler auto-selects based on platform detection
- Updated notifications.ts to skip browser notifications in native mode
- Updated settings-page.tsx with native Android permission handling, native status indicators
- Updated dadcare-app.tsx to initialize native notifications instead of SW/audio in native mode
- Updated pwa-install-prompt.tsx to not render in native mode
- Updated use-notification-permission.ts to return "native" for Capacitor mode
- Added Android platform: npx cap add android
- Configured AndroidManifest.xml with permissions:
  - POST_NOTIFICATIONS (Android 13+)
  - SCHEDULE_EXACT_ALARM, USE_EXACT_ALARM (Android 12+)
  - RECEIVE_BOOT_COMPLETED
  - VIBRATE, WAKE_LOCK, FOREGROUND_SERVICE
- Created BootReceiver.java - relaunches app after device restart to reschedule alarms
- Updated MainActivity.java - registers notification channels at native level
- Created notification icon resource (ic_stat_icon.xml - white pill silhouette)
- Added DadCare brand colors to styles.xml
- Created scripts/build-android.sh - full build pipeline (temporarily switches to static export, builds, syncs)
- Updated package.json with Capacitor scripts (build:android, cap:sync, android:dev, android:build, android:release)
- Verified both standalone (web) and Android builds compile successfully

Stage Summary:
- Complete Capacitor Android project generated at /home/z/my-project/android/
- All web code is backward-compatible - web PWA still works normally
- Native notifications use @capacitor/local-notifications with exact alarm timing
- Notification channels: medicine-reminders (HIGH) and medicine-urgent (MAX/importance)
- Action buttons: "Mark as Taken" and "Snooze 10 Min" registered via registerActionTypes
- Boot receiver ensures reminders reschedule after device restart
- Build verified: `bun run build` (web) and `bun run build:android` (Android) both succeed
- APK generation: `cd android && ./gradlew assembleDebug`