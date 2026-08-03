"use client";

// Note: This component is kept for backward compatibility but does not perform any registration.
// Service worker registration and install prompt initialization now happen in DadCareApp component
// via the pwa.ts module to ensure single, centralized registration point.
// This prevents duplicate registrations that could cause installability issues.

export function ServiceWorkerRegister() {
  return null;
}
