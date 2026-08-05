"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { useMounted as useMountedClient } from "@/hooks/app/use-mounted";
import {
  DEFAULT_TIMES,
  type Frequency,
  type HistoryEntry,
  type Medicine,
  type MedicineType,
  type Settings,
  type User,
} from "./types";
import { isValidEmail, todayKey, nowHM, uid } from "./utils";

interface AppState {
  hasHydrated: boolean;
  users: User[];
  currentUser: User | null;
  medicines: Medicine[];
  history: HistoryEntry[];
  settings: Settings;

  // hydration
  setHasHydrated: (v: boolean) => void;

  // auth
  signup: (
    name: string,
    email: string,
    password: string,
  ) => { ok: boolean; error?: string };
  login: (
    email: string,
    password: string,
  ) => { ok: boolean; error?: string };
  logout: () => void;

  // medicines
  addMedicine: (input: {
    name: string;
    dosage: string;
    type: MedicineType;
    frequency: Frequency;
    times: string[];
    notes: string;
  }) => void;
  updateMedicine: (
    id: string,
    input: {
      name: string;
      dosage: string;
      type: MedicineType;
      frequency: Frequency;
      times: string[];
      notes: string;
    },
  ) => void;
  deleteMedicine: (id: string) => void;
  markTaken: (medicineId: string, scheduledTime: string, date?: string) => void;
  unmarkTaken: (medicineId: string, scheduledTime: string, date?: string) => void;

  // settings
  setNotificationsEnabled: (v: boolean) => void;

  // data
  deleteAllMedicines: () => void;
  exportData: () => string;
  importData: (json: string) => { ok: boolean; error?: string };
  seedDemoData: () => void;
}

function defaultTimesFor(frequency: Frequency): string[] {
  return [...DEFAULT_TIMES[frequency]];
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      hasHydrated: false,
      users: [],
      currentUser: null,
      medicines: [],
      history: [],
      settings: { notificationsEnabled: false },

      setHasHydrated: (v) => set({ hasHydrated: v }),

      signup: (name, email, password) => {
        const cleanName = name.trim();
        const cleanEmail = email.trim().toLowerCase();
        if (cleanName.length < 2)
          return { ok: false, error: "Please enter your full name." };
        if (!isValidEmail(cleanEmail))
          return { ok: false, error: "Please enter a valid email address." };
        if (password.length < 6)
          return {
            ok: false,
            error: "Password must be at least 6 characters long.",
          };
        const exists = get().users.some((u) => u.email === cleanEmail);
        if (exists)
          return {
            ok: false,
            error: "An account with this email already exists.",
          };
        const user: User = {
          id: uid(),
          name: cleanName,
          email: cleanEmail,
          password,
          createdAt: Date.now(),
        };
        set((s) => ({ users: [...s.users, user], currentUser: user }));
        return { ok: true };
      },

      login: (email, password) => {
        const cleanEmail = email.trim().toLowerCase();
        if (!isValidEmail(cleanEmail))
          return { ok: false, error: "Please enter a valid email address." };
        const user = get().users.find((u) => u.email === cleanEmail);
        if (!user || user.password !== password)
          return { ok: false, error: "Incorrect email or password." };
        set({ currentUser: user });
        return { ok: true };
      },

      logout: () => set({ currentUser: null }),

      addMedicine: (input) => {
        const med: Medicine = {
          id: uid(),
          name: input.name.trim(),
          dosage: input.dosage.trim(),
          type: input.type,
          frequency: input.frequency,
          times: input.times.length ? input.times : defaultTimesFor(input.frequency),
          notes: input.notes.trim(),
          createdAt: Date.now(),
        };
        set((s) => ({ medicines: [med, ...s.medicines] }));
      },

      updateMedicine: (id, input) => {
        set((s) => ({
          medicines: s.medicines.map((m) =>
            m.id === id
              ? {
                  ...m,
                  name: input.name.trim(),
                  dosage: input.dosage.trim(),
                  type: input.type,
                  frequency: input.frequency,
                  times: input.times.length
                    ? input.times
                    : defaultTimesFor(input.frequency),
                  notes: input.notes.trim(),
                }
              : m,
          ),
        }));
      },

      deleteMedicine: (id) => {
        set((s) => ({
          medicines: s.medicines.filter((m) => m.id !== id),
          history: s.history.filter((h) => h.medicineId !== id),
        }));
      },

      markTaken: (medicineId, scheduledTime, date) => {
        const dateKey = date ?? todayKey();
        const med = get().medicines.find((m) => m.id === medicineId);
        if (!med) return;
        // Avoid duplicates for the same dose.
        const exists = get().history.some(
          (h) =>
            h.medicineId === medicineId &&
            h.date === dateKey &&
            h.scheduledTime === scheduledTime &&
            h.status === "Taken",
        );
        if (exists) return;
        const entry: HistoryEntry = {
          id: uid(),
          medicineId,
          medicineName: med.name,
          dosage: med.dosage,
          type: med.type,
          date: dateKey,
          status: "Taken",
          timeTaken: nowHM(),
          scheduledTime,
          recordedAt: Date.now(),
        };
        set((s) => ({ history: [entry, ...s.history] }));
      },

      unmarkTaken: (medicineId, scheduledTime, date) => {
        const dateKey = date ?? todayKey();
        set((s) => ({
          history: s.history.filter(
            (h) =>
              !(
                h.medicineId === medicineId &&
                h.date === dateKey &&
                h.scheduledTime === scheduledTime &&
                h.status === "Taken"
              ),
          ),
        }));
      },

      setNotificationsEnabled: (v) =>
        set((s) => ({ settings: { ...s.settings, notificationsEnabled: v } })),

      deleteAllMedicines: () => set({ medicines: [], history: [] }),

      exportData: () => {
        const state = get();
        const payload = {
          app: "AI Medicine Reminder",
          version: 1,
          exportedAt: new Date().toISOString(),
          users: state.users,
          currentUser: state.currentUser,
          medicines: state.medicines,
          history: state.history,
          settings: state.settings,
        };
        return JSON.stringify(payload, null, 2);
      },

      importData: (json) => {
        try {
          const data = JSON.parse(json);
          if (!data || typeof data !== "object")
            return { ok: false, error: "Invalid file contents." };
          set({
            users: Array.isArray(data.users) ? data.users : [],
            currentUser: data.currentUser ?? null,
            medicines: Array.isArray(data.medicines) ? data.medicines : [],
            history: Array.isArray(data.history) ? data.history : [],
            settings: {
              notificationsEnabled:
                data.settings?.notificationsEnabled ?? false,
            },
          });
          return { ok: true };
        } catch {
          return { ok: false, error: "Could not parse the file as JSON." };
        }
      },

      seedDemoData: () => {
        const now = Date.now();
        const demo: Medicine[] = [
          {
            id: uid(),
            name: "Metformin",
            dosage: "500 mg",
            type: "Tablet",
            frequency: "Twice Daily",
            times: ["08:00", "20:00"],
            notes: "Take after meals to avoid stomach upset.",
            createdAt: now - 1000 * 60 * 60 * 24 * 3,
          },
          {
            id: uid(),
            name: "Vitamin D3",
            dosage: "1000 IU",
            type: "Capsule",
            frequency: "Once Daily",
            times: ["09:00"],
            notes: "Best taken with breakfast.",
            createdAt: now - 1000 * 60 * 60 * 24 * 2,
          },
          {
            id: uid(),
            name: "Cough Syrup",
            dosage: "10 ml",
            type: "Syrup",
            frequency: "Three Times Daily",
            times: ["08:00", "14:00", "20:00"],
            notes: "Shake well before use.",
            createdAt: now - 1000 * 60 * 60 * 24,
          },
        ];
        set((s) => ({ medicines: [...demo, ...s.medicines] }));
      },
    }),
    {
      name: "ai-medicine-reminder",
      version: 1,
      storage: createJSONStorage(() => {
        // Guard against environments where localStorage is blocked (e.g.,
      // sandboxed cross-origin iframes such as the Z.ai preview panel).
      // In those cases persist falls back to a no-op in-memory store.
      try {
        if (typeof window !== "undefined" && window.localStorage) {
          return window.localStorage;
        }
      } catch {
        /* localStorage access throws in some sandboxed iframes */
      }
      // Return a no-op storage shim so the app still loads.
      return {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      } as unknown as Storage;
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
      partialize: (s) => ({
        users: s.users,
        currentUser: s.currentUser,
        medicines: s.medicines,
        history: s.history,
        settings: s.settings,
      }),
    },
  ),
);

/** Hook that returns true once the persisted store has rehydrated on the client. */
export function useHydrated(): boolean {
  const hydrated = useAppStore((s) => s.hasHydrated);
  const mounted = useMountedClient();

  // Timeout fallback: if the store hasn't signalled hydration within 2.5s
  // (e.g., localStorage blocked in a sandboxed iframe, or an error during
  // rehydration), force the app to load anyway so the user never sees a
  // stuck splash screen.
  const [timeoutHydrated, setTimeoutHydrated] = useState(false);
  useEffect(() => {
    if (hydrated) return;
    const t = setTimeout(() => setTimeoutHydrated(true), 2500);
    return () => clearTimeout(t);
  }, [hydrated]);

  return (hydrated || timeoutHydrated) && mounted;
}
