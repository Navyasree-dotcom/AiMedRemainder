"use client";

/**
 * Platform detection utility for DadCare.
 * Determines whether the app is running inside Capacitor (native Android)
 * or as a standard web PWA.
 */

export interface PlatformInfo {
  isNative: boolean;
  isAndroid: boolean;
  isIOS: boolean;
  isWeb: boolean;
  isCapacitor: boolean;
}

/**
 * Detect the current runtime platform.
 * Must be called client-side only.
 */
export function getPlatform(): PlatformInfo {
  if (typeof window === "undefined") {
    return { isNative: false, isAndroid: false, isIOS: false, isWeb: true, isCapacitor: false };
  }

  // @ts-expect-error Capacitor injects Capacitor on window
  const cap = window.Capacitor;
  const isCapacitor = !!(
    cap &&
    cap.isNativePlatform &&
    cap.isNativePlatform()
  );

  if (isCapacitor) {
    // @ts-expect-error
    const platform = cap.getPlatform?.() || "android";
    return {
      isNative: true,
      isAndroid: platform === "android",
      isIOS: platform === "ios",
      isWeb: false,
      isCapacitor: true,
    };
  }

  // Web/PWA detection
  const ua = navigator.userAgent || "";
  const isAndroid = /android/i.test(ua);
  const isIOS = /iphone|ipad|ipod/i.test(ua);

  return {
    isNative: false,
    isAndroid,
    isIOS,
    isWeb: true,
    isCapacitor: false,
  };
}

/** Cached platform info. */
let _platform: PlatformInfo | null = null;

/**
 * Get cached platform info. Safe to call multiple times.
 */
export function getPlatformCached(): PlatformInfo {
  if (!_platform) {
    _platform = getPlatform();
  }
  return _platform;
}

/**
 * Check if running as a native Capacitor app on Android.
 */
export function isNativeAndroid(): boolean {
  const p = getPlatformCached();
  return p.isCapacitor && p.isAndroid;
}

/**
 * Check if running as a native Capacitor app on any platform.
 */
export function isNativeApp(): boolean {
  return getPlatformCached().isCapacitor;
}