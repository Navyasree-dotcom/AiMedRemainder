export type MedicineType = "Tablet" | "Syrup" | "Capsule" | "Injection";

export type Frequency = "Once Daily" | "Twice Daily" | "Three Times Daily";

export interface Medicine {
  id: string;
  name: string;
  dosage: string;
  type: MedicineType;
  frequency: Frequency;
  /** Reminder times as HH:MM (24h). Length matches the frequency. */
  times: string[];
  notes: string;
  createdAt: number;
}

export type DoseStatus = "Taken" | "Pending" | "Missed";

export interface HistoryEntry {
  id: string;
  medicineId: string;
  medicineName: string;
  dosage: string;
  type: MedicineType;
  /** YYYY-MM-DD */
  date: string;
  status: "Taken";
  /** HH:MM when it was actually taken */
  timeTaken: string;
  /** HH:MM scheduled time */
  scheduledTime: string;
  recordedAt: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  /** Demo only – stored locally, never sent anywhere. */
  password: string;
  createdAt: number;
}

export interface Settings {
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  darkMode: boolean;
}

export type AuthView = "login" | "signup";

export type DashboardPage =
  | "dashboard"
  | "medicines"
  | "tracker"
  | "history"
  | "settings";

export const MEDICINE_TYPES: MedicineType[] = [
  "Tablet",
  "Syrup",
  "Capsule",
  "Injection",
];

export const FREQUENCIES: Frequency[] = [
  "Once Daily",
  "Twice Daily",
  "Three Times Daily",
];

/** Default reminder time presets based on frequency. */
export const DEFAULT_TIMES: Record<Frequency, string[]> = {
  "Once Daily": ["09:00"],
  "Twice Daily": ["09:00", "21:00"],
  "Three Times Daily": ["08:00", "14:00", "20:00"],
};