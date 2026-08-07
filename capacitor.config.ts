import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.aimedicinereminder.app",
  appName: "AI Medicine Reminder",
  webDir: "out",
  bundledWebRuntime: false,
  android: {
    allowMixedContent: true,
    backgroundColor: "#2563EB",
  },
  plugins: {
    LocalNotifications: {
      smallIcon: "ic_stat_icon",
      iconColor: "#2563EB",
      sound: null, // null = use the device's default notification sound
    },
  },
};

export default config;
