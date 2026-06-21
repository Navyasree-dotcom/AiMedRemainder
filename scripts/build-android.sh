#!/bin/bash
# build-android.sh - Build DadCare for Capacitor Android
#
# This script:
# 1. Temporarily switches next.config.ts to static export mode
# 2. Temporarily marks the API route as dynamic (or removes it)
# 3. Builds the Next.js app as static export
# 4. Copies all static files to the "out" directory (required by Capacitor)
# 5. Syncs with the Android project
# 6. Restores the original config

set -e

echo "=== DadCare Android Build ==="

# Save original config
cp next.config.ts next.config.ts.backup

# Temporarily rename the API route (it's server-side only, not needed in the Android app)
if [ -f "src/app/api/route.ts" ]; then
  mv src/app/api/route.ts src/app/api/route.ts.disabled
  echo ">>> Temporarily disabled API route for static export"
fi

# Create Android-specific config (static export)
cat > next.config.ts << 'ANDROID_CONFIG'
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
ANDROID_CONFIG

# Clean previous output
rm -rf out .next

# Build
echo ">>> Building static export..."
npx next build

# Check if output directory was created
if [ ! -d "out" ]; then
  echo "ERROR: 'out' directory not created. Static export may have failed."
  mv next.config.ts.backup next.config.ts
  mv src/app/api/route.ts.disabled src/app/api/route.ts 2>/dev/null || true
  exit 1
fi

# Copy public assets (icons, sounds, manifest, etc.) into out/
echo ">>> Copying public assets to out/..."
cp -r public/* out/ 2>/dev/null || true

# Restore original config and API route
mv next.config.ts.backup next.config.ts
if [ -f "src/app/api/route.ts.disabled" ]; then
  mv src/app/api/route.ts.disabled src/app/api/route.ts
  echo ">>> Restored API route"
fi

# Sync with Capacitor Android
echo ">>> Syncing with Android project..."
npx cap sync android

echo ""
echo "=== Build Complete ==="
echo "APK location: android/app/build/outputs/apk/debug/app-debug.apk"
echo ""
echo "To open in Android Studio:  npx cap open android"
echo "To build debug APK:          cd android && ./gradlew assembleDebug"
echo "To build release APK:        cd android && ./gradlew assembleRelease"