# DadCare - Android Build & Deployment Guide

This guide explains how to build, test, and deploy the DadCare medicine reminder app as a native Android application using Capacitor.

## Prerequisites

### Required Software
- **Node.js** 18+ (for building the web app)
- **Java Development Kit (JDK)** 17+
  - macOS/Linux: `brew install openjdk@17` (Homebrew) or download from Oracle
  - Windows: Download from [Oracle JDK](https://www.oracle.com/java/technologies/downloads/)
  - Set `JAVA_HOME` environment variable to your JDK installation directory

- **Android Studio** (for Android SDK and emulator)
  - Download from [Android Studio](https://developer.android.com/studio)
  - During installation, ensure you install:
    - Android SDK (API 33+)
    - Android Emulator
    - Build Tools (for the API level you're targeting)

- **Android SDK** (via Android Studio or command-line tools)
  - Minimum SDK: API 26 (Android 8.0)
  - Target SDK: API 34 (Android 14)
  - Set `ANDROID_HOME` environment variable

### Verify Installation
```bash
# Check Java version (should be 17+)
java -version

# Check Android SDK is installed
ls $ANDROID_HOME/platforms

# Check Capacitor is installed
npm list @capacitor/cli
```

---

## Development Workflow

### Local Development (Web)
```bash
npm run dev
# App runs at http://localhost:3000
# Full hot module replacement (HMR) for quick iteration
```

### Live Reload Development (Native)
For testing native features while developing:

```bash
# 1. Start Next.js dev server (background)
npm run dev &

# 2. Start Capacitor with live reload
npm run serve:live
# This points the Android app to your local dev server
# Changes in code are reflected instantly
```

**Note:** For live reload, ensure your machine and Android device/emulator are on the same network.

### Build Web Assets
```bash
npm run build
# Creates optimized build in .next/standalone/
# Next step: sync to Android
```

---

## Android Build Process

### Step 1: Generate Web Assets
```bash
npm run build
# Output: .next/standalone/ (production-ready web app)
```

### Step 2: Sync Assets to Android Project
```bash
npm run sync:android
# Copies web assets to android/app/src/main/assets/public/
# Updates Capacitor configuration
```

**What this does:**
- Runs Next.js build
- Copies all assets to `android/app/src/main/assets/public/`
- Generates necessary configuration files
- Updates gradle dependencies if needed

### Step 3: Configure Android Project

Edit `android/app/build.gradle`:
```gradle
android {
    compileSdkVersion 34
    defaultConfig {
        targetSdkVersion 34
        minSdkVersion 26
        versionCode 1
        versionName "1.0.0"
    }
}
```

### Step 4: Build Debug APK
```bash
cd android
./gradlew assembleDebug
# Output: app/build/outputs/apk/debug/app-debug.apk
```

### Step 5: Test on Emulator or Device
```bash
# Install on connected device or emulator
adb install app/build/outputs/apk/debug/app-debug.apk

# Or open in Android Studio and run from there
npm run open:android
```

---

## Release Build (Signed APK / App Bundle)

### Prerequisites
1. Create a keystore file (once, keep it secure):
```bash
keytool -genkey -v -keystore dadcare-release.keystore \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -alias dadcare-key \
  -storepass your_store_password \
  -keypass your_key_password
```

2. Store the keystore securely (not in git!)

### Build Signed Release APK
```bash
cd android

# Option 1: Using Gradle with properties
./gradlew assembleRelease \
  -Pandroid.injected.signing.store.file=../dadcare-release.keystore \
  -Pandroid.injected.signing.store.password=your_store_password \
  -Pandroid.injected.signing.key.alias=dadcare-key \
  -Pandroid.injected.signing.key.password=your_key_password

# Output: app/build/outputs/apk/release/app-release.apk
```

### Build App Bundle (For Google Play Store)
```bash
cd android

# App bundles are recommended for Play Store distribution
./gradlew bundleRelease \
  -Pandroid.injected.signing.store.file=../dadcare-release.keystore \
  -Pandroid.injected.signing.store.password=your_store_password \
  -Pandroid.injected.signing.key.alias=dadcare-key \
  -Pandroid.injected.signing.key.password=your_key_password

# Output: app/build/outputs/bundle/release/app-release.aab
```

---

## Android Studio Setup

### Open Project in Android Studio
```bash
npm run open:android
# Opens android/ directory in Android Studio
```

### Build and Run from Android Studio
1. **Connect Device** or **Start Emulator**
2. In Android Studio, click **Build** → **Build Bundle(s) / APK(s)** → **Build APK(s)**
3. Connect an Android device via USB (with USB debugging enabled)
4. Click the **Run** button (green play icon)
5. Select your device/emulator

### Troubleshooting

**Gradle Sync Fails:**
- Go to **File** → **Sync Now**
- Check **Tools** → **Android** → **SDK Manager** for missing SDK versions
- Update Build Tools if needed

**Compilation Errors:**
- Ensure JDK version is 17+: **File** → **Project Structure** → **SDK Location**
- Update gradle-wrapper: `./gradlew wrapper --gradle-version 8.0`

---

## Device Setup

### Enable USB Debugging
1. **Settings** → **About Phone** → Tap **Build Number** 7 times
2. **Settings** → **Developer Options** → Enable **USB Debugging**
3. Connect device via USB

### List Connected Devices
```bash
adb devices
# Should show your device with status "device"
```

### Install APK via ADB
```bash
# Debug APK
adb install app/build/outputs/apk/debug/app-debug.apk

# Release APK (after signing)
adb install app/build/outputs/apk/release/app-release.apk
```

---

## Native Features Used

### Local Notifications
- **Medicine Reminders**: Scheduled via `@capacitor/local-notifications`
- **Notification Channels**: High-priority and urgent channels configured
- **Notification Actions**: "Mark as Taken" and "Snooze 10 Min" buttons
- **Vibration & Sound**: Device defaults (configurable)

### Preferences Storage
- **Medicine Data**: Persisted via `@capacitor/preferences`
- **User Settings**: Notification preferences, theme, language
- **Notification Recovery**: Reminders persist across app restarts

### App Lifecycle
- **Foreground/Background**: Properly handles app state changes
- **Device Reboot**: Reminders are recovered after device restart
- **Deep Links**: Shortcuts from manifest can open specific screens

---

## Gradle Configuration

### Key Gradle Properties

**android/app/build.gradle:**
```gradle
android {
    namespace "com.dadcare.app"
    compileSdkVersion 34
    
    defaultConfig {
        applicationId "com.dadcare.app"
        minSdkVersion 26
        targetSdkVersion 34
        versionCode 1
        versionName "1.0.0"
    }
    
    buildTypes {
        release {
            minifyEnabled true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt')
        }
    }
}
```

---

## Publishing to Google Play Store

### Prerequisites
1. Google Play Developer Account ($25 one-time fee)
2. Signed app bundle (.aab file)
3. App screenshots (at least 2)
4. App icon (512x512)
5. Privacy policy
6. Permissions justification

### Steps
1. Build signed app bundle: `./gradlew bundleRelease` (see above)
2. Go to [Google Play Console](https://play.google.com/console)
3. Create new app → Select **Android**
4. Fill in app details (name, category, rating, etc.)
5. Upload app bundle under **Release** → **Production**
6. Review and submit for review

---

## Environment Variables

The app uses these environment variables (already configured):

### Web/API
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY` - Web push (unused on native)
- `VAPID_PRIVATE_KEY` - Web push (unused on native)

### Database
- `DATABASE_URL` - Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` - Auth session encryption key

### AI
- `GEMINI_API_KEY` - Google Gemini for AI features
- `OPENAI_API_KEY` - OpenAI (if used)

**Note:** In Capacitor Android, these are handled by your backend API (not embedded in the app).

---

## Troubleshooting

### "Build Failed: Gradle Build"
- Run `./gradlew clean`
- Sync gradle: `./gradlew --stop && ./gradlew sync`
- Update SDK: Android Studio → SDK Manager

### "Notification Permission Denied"
- App is asking for POST_NOTIFICATIONS at runtime
- User must grant permission in Settings → Permissions
- App asks on first install (handled automatically)

### "APK Won't Install"
- Check device compatibility (API 26+)
- Try: `adb uninstall com.dadcare.app` before reinstalling
- Check available storage on device

### "App Crashes on Startup"
- Check logcat: `adb logcat | grep DadCare`
- Verify `ANDROID_HOME` environment variable is set
- Ensure all dependencies are installed

### "Live Reload Not Working"
- Both machine and device must be on same Wi-Fi network
- Check firewall isn't blocking port 3000
- Verify local IP address in capacitor dev server settings

---

## Next Steps

1. **Test Locally**: Use emulator or test device
2. **Test All Features**: Medicines, reminders, notifications
3. **Optimize Performance**: Check app size, loading times
4. **Prepare Store Listing**: Screenshots, description, keywords
5. **Submit to Play Store**: Follow the steps above
6. **Monitor Crashes**: Use Google Play Console's crash reporting

---

## References

- [Capacitor Docs](https://capacitorjs.com/)
- [Capacitor Local Notifications](https://capacitorjs.com/docs/apis/local-notifications)
- [Android Studio Docs](https://developer.android.com/studio/intro)
- [Google Play Console Help](https://support.google.com/googleplay/android-developer)
- [Android App Permissions](https://developer.android.com/guide/topics/permissions/overview)

---

**Build Date:** August 3, 2026  
**Capacitor Version:** 6.x  
**Target SDK:** 34 (Android 14)  
**Min SDK:** 26 (Android 8.0)
