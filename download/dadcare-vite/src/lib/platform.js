let cachedPlatform = null;

/**
 * Detects the current runtime platform.
 * Caches the result after the first call.
 *
 * @returns {{ isNative: boolean, isAndroid: boolean, isIOS: boolean, isWeb: boolean, isCapacitor: boolean }}
 */
export function getPlatform() {
  if (cachedPlatform) return cachedPlatform;

  const platform = {
    isNative: false,
    isAndroid: false,
    isIOS: false,
    isWeb: true,
    isCapacitor: false,
  };

  // Check for Capacitor native platform
  const isCapacitorNative =
    typeof window !== "undefined" &&
    window.Capacitor &&
    typeof window.Capacitor.isNativePlatform === "function" &&
    window.Capacitor.isNativePlatform();

  if (isCapacitorNative) {
    platform.isNative = true;
    platform.isCapacitor = true;
    platform.isWeb = false;

    // Determine which native platform
    const capPlatform =
      window.Capacitor.getPlatform && window.Capacitor.getPlatform();

    if (capPlatform === "android") {
      platform.isAndroid = true;
    } else if (capPlatform === "ios") {
      platform.isIOS = true;
    }
  }

  cachedPlatform = platform;
  return platform;
}

/**
 * Returns true if the app is running as a native Capacitor app.
 */
export function isNativeApp() {
  return getPlatform().isNative;
}

/**
 * Returns the cached platform object without re-computing.
 * Falls back to getPlatform() if not yet cached.
 */
export function getPlatformCached() {
  return getPlatform();
}