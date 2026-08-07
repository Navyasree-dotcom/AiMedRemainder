# Building the Android App (APK / AAB)

This guide explains how to build the AI Medicine Reminder Android app using Capacitor.

## Prerequisites

1. **Android Studio** (Hedgehog or newer) — https://developer.android.com/studio
2. **Java JDK 17** (bundled with Android Studio)
3. **Android SDK** (API 34+, installed via Android Studio SDK Manager)
4. **Node.js 18+** and **Bun** (already configured in this project)

## One-Time Setup

### 1. Add the Android platform

```bash
npx cap add android
```

This creates the `android/` folder with Gradle, the native wrapper activity, and default resources.

### 2. Apply custom Android resources

After `cap add android`, copy the custom resources to configure the app name, theme, and manifest:

```bash
# App name + strings
cp android-resources/strings.xml android/app/src/main/res/values/strings.xml

# Theme (primary color #2563EB)
cp android-resources/styles.xml android/app/src/main/res/values/styles.xml

# Merge the manifest permissions (POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM, etc.)
# Open android/app/src/main/AndroidManifest.xml and merge in the permissions and
# receivers from android-resources/AndroidManifest.xml, OR simply replace it:
cp android-resources/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
```

### 3. Generate app icons

Use the Capacitor assets generator (or Android Studio's Image Asset tool):

```bash
npm install -D @capacitor/assets
npx capacitor-assets generate --android
```

This generates `ic_launcher.png` / `ic_launcher_round.png` in all densities (`mipmap-mdpi` through `mipmap-xxxhdpi`) from `public/icon-512.png`.

## Building the Web App

The web app must be built as a **static export** for Capacitor:

```bash
# Build static export into ./out (uses CAPACITOR_BUILD=1 env var)
npm run cap:build
```

This runs `next build` with `output: "export"` and then `cap sync android` to copy the static files into the Android project.

## Building the APK / AAB

### Option A: Build via Android Studio (recommended)

```bash
npx cap open android
```

Android Studio opens → **Build → Generate Signed Bundle / APK** → follow the wizard.

### Option B: Build via Gradle (CLI)

```bash
cd android

# Debug APK
./gradlew assembleDebug
# Output: android/app/build/outputs/apk/debug/app-debug.apk

# Release APK (needs signing config in app/build.gradle)
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk

# Android App Bundle (AAB) — for Google Play Store
./gradlew bundleRelease
# Output: android/app/build/outputs/bundle/release/app-release.aab
```

## Signing for Release

Create a keystore (one-time):

```bash
keytool -genkey -v -keystore release.keystore -alias aimr -keyalg RSA -keysize 2048 -validity 10000
```

Add to `android/app/build.gradle`:

```gradle
android {
    signingConfigs {
        release {
            storeFile file('../../release.keystore')
            storePassword 'your-store-password'
            keyAlias 'aimr'
            keyPassword 'your-key-password'
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
```

## Notification Architecture

The app uses **Capacitor Local Notifications** (not Web Push / VAPID):

- Medicines are stored in the Zustand store (localStorage on web, native storage on Android).
- When a medicine is added/edited, `NotificationScheduler` calls `scheduleMedicineReminders()` which uses `@capacitor/local-notifications` to schedule native Android notifications.
- Notifications fire via Android's AlarmManager — works when the app is closed, after device reboot (via `BootCompletedReceiver`), and offline.
- The phone's **default notification sound** and **default vibration** are used (no custom audio files).
- Action buttons: "✅ Mark as Taken" (marks dose in history) and "⏰ Snooze 10 Minutes" (reschedules).
- Android 13+ runtime permission (`POST_NOTIFICATIONS`) is requested automatically.

## Google Play Store Publishing

1. Build the AAB: `./gradlew bundleRelease`
2. Upload `app-release.aab` to the [Google Play Console](https://play.google.com/console)
3. Complete the store listing, content rating, and privacy policy
4. Submit for review

## Environment Variables for AI Features

The AI Assistant and Prescription Scanner use server-side API routes. In the Android app (static export), these routes don't run. Configure a remote backend:

1. Deploy the app to Vercel (web version with API routes)
2. Set `NEXT_PUBLIC_API_BASE_URL` to your Vercel URL before building:
   ```bash
   NEXT_PUBLIC_API_BASE_URL=https://your-app.vercel.app npm run cap:build
   ```

The API client automatically uses this base URL when running inside Capacitor.
