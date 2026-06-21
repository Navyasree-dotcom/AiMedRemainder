import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.dadcare.app",
  appName: "DadCare",
  /**
   * Capacitor needs a static web directory.
   * For development with live reload, use the "server" config below.
   * For production builds, point this to the "out" directory.
   *
   * The "build:android" script creates the "out" directory from the Next.js build.
   */
  webDir: "out",
  server: {
    // Uncomment for development with live reload:
    // url: "http://192.168.1.100:3000",
    // cleartext: true,
    androidScheme: "https",
  },
  plugins: {
    LocalNotifications: {
      // Small icon (must be a white silhouette on transparent bg in res/drawable/)
      smallIcon: "ic_stat_icon",
      // Icon color tint
      iconColor: "#6366f1",
      // Use device default notification sound
      sound: "default",
      // Vibration pattern
      vibrationPattern: [200, 100, 200, 100, 200],
    },
    Preferences: {
      group: "DadCare",
    },
  },
  android: {
    // Allow mixed content (if needed for local APIs)
    allowMixedContent: false,
    // Background color behind the webview
    backgroundColor: "#ffffff",
  },
};

export default config;