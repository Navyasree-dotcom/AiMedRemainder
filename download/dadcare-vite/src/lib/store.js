import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { uid, nowHM, todayKey, isValidEmail } from "./utils";
import { MEDICINE_TYPES, FREQUENCIES, DEFAULT_TIMES } from "./types";

const useDadCareStore = create(
  persist(
    (set, get) => ({
      // ── State ────────────────────────────────────────────────
      users: [],
      currentUser: null,
      medicines: [],
      history: [],
      hasHydrated: false,
      settings: {
        notificationsEnabled: false,
        soundEnabled: true,
      },

      // ── Hydration ────────────────────────────────────────────
      _setHasHydrated: (state) => {
        set({ hasHydrated: state });
      },

      // ── Auth ─────────────────────────────────────────────────
      signup(name, email, password) {
        if (!name || !name.trim()) {
          return { ok: false, error: "Name is required." };
        }
        if (!email || !isValidEmail(email)) {
          return { ok: false, error: "A valid email is required." };
        }
        if (!password || password.length < 4) {
          return { ok: false, error: "Password must be at least 4 characters." };
        }

        const { users } = get();
        const existing = users.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase()
        );
        if (existing) {
          return { ok: false, error: "An account with this email already exists." };
        }

        const newUser = {
          id: uid(),
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          users: [...state.users, newUser],
          currentUser: newUser,
        }));

        return { ok: true };
      },

      login(email, password) {
        if (!email || !isValidEmail(email)) {
          return { ok: false, error: "A valid email is required." };
        }
        if (!password) {
          return { ok: false, error: "Password is required." };
        }

        const { users } = get();
        const user = users.find(
          (u) => u.email.toLowerCase() === email.trim().toLowerCase()
        );

        if (!user) {
          return { ok: false, error: "No account found with that email." };
        }
        if (user.password !== password) {
          return { ok: false, error: "Incorrect password." };
        }

        set({ currentUser: user });
        return { ok: true };
      },

      logout() {
        set({ currentUser: null });
      },

      // ── Medicines ────────────────────────────────────────────
      addMedicine({ name, dosage, type, frequency, times, notes }) {
        if (!name || !name.trim()) {
          return;
        }
        const medicine = {
          id: uid(),
          name: name.trim(),
          dosage: dosage || "",
          type: type || "Tablet",
          frequency: frequency || "Once Daily",
          times: times || DEFAULT_TIMES["Once Daily"],
          notes: notes || "",
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          medicines: [medicine, ...state.medicines],
        }));

        return medicine;
      },

      updateMedicine(id, input) {
        if (!id) return;
        set((state) => ({
          medicines: state.medicines.map((med) =>
            med.id === id ? { ...med, ...input, id: med.id } : med
          ),
        }));
      },

      deleteMedicine(id) {
        if (!id) return;
        set((state) => ({
          medicines: state.medicines.filter((med) => med.id !== id),
          history: state.history.filter(
            (entry) => entry.medicineId !== id
          ),
        }));
      },

      deleteAllMedicines() {
        set((state) => ({
          medicines: [],
          history: [],
        }));
      },

      // ── History ──────────────────────────────────────────────
      markTaken(medicineId, scheduledTime, date) {
        if (!medicineId || !scheduledTime) return;
        const dateKey = date || todayKey();
        const timeTaken = nowHM();

        const entry = {
          id: uid(),
          medicineId,
          scheduledTime,
          date: dateKey,
          status: "Taken",
          timeTaken,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          history: [...state.history, entry],
        }));

        return entry;
      },

      unmarkTaken(medicineId, scheduledTime, date) {
        if (!medicineId || !scheduledTime) return;
        const dateKey = date || todayKey();

        set((state) => ({
          history: state.history.filter(
            (entry) =>
              !(
                entry.medicineId === medicineId &&
                entry.scheduledTime === scheduledTime &&
                entry.date === dateKey &&
                entry.status === "Taken"
              )
          ),
        }));
      },

      // ── Settings ─────────────────────────────────────────────
      setNotificationsEnabled(v) {
        set((state) => ({
          settings: { ...state.settings, notificationsEnabled: Boolean(v) },
        }));
      },

      setSoundEnabled(v) {
        set((state) => ({
          settings: { ...state.settings, soundEnabled: Boolean(v) },
        }));
      },

      // ── Data management ──────────────────────────────────────
      exportData() {
        const state = get();
        const data = {
          users: state.users,
          currentUser: state.currentUser,
          medicines: state.medicines,
          history: state.history,
          settings: state.settings,
          exportedAt: new Date().toISOString(),
        };
        return JSON.stringify(data, null, 2);
      },

      importData(json) {
        try {
          const data = JSON.parse(json);
          if (!data || typeof data !== "object") {
            return { ok: false, error: "Invalid data format." };
          }

          const updates = {};

          if (Array.isArray(data.users)) {
            updates.users = data.users;
          }
          if (data.currentUser && typeof data.currentUser === "object") {
            updates.currentUser = data.currentUser;
          }
          if (Array.isArray(data.medicines)) {
            updates.medicines = data.medicines;
          }
          if (Array.isArray(data.history)) {
            updates.history = data.history;
          }
          if (data.settings && typeof data.settings === "object") {
            updates.settings = {
              ...get().settings,
              ...data.settings,
            };
          }

          set(updates);
          return { ok: true };
        } catch (e) {
          return { ok: false, error: "Failed to parse JSON data: " + e.message };
        }
      },

      // ── Demo data ────────────────────────────────────────────
      seedDemoData() {
        const { medicines } = get();
        const demoMedicines = [
          {
            id: uid(),
            name: "Metformin",
            dosage: "500mg",
            type: "Tablet",
            frequency: "Twice Daily",
            times: ["09:00", "21:00"],
            notes: "Take with food to reduce stomach upset. Monitor blood sugar levels regularly.",
            createdAt: new Date().toISOString(),
          },
          {
            id: uid(),
            name: "Vitamin D3",
            dosage: "1000 IU",
            type: "Capsule",
            frequency: "Once Daily",
            times: ["08:00"],
            notes: "Take in the morning with a fatty meal for better absorption.",
            createdAt: new Date().toISOString(),
          },
          {
            id: uid(),
            name: "Cough Syrup",
            dosage: "10ml",
            type: "Syrup",
            frequency: "Three Times Daily",
            times: ["08:00", "14:00", "20:00"],
            notes: "Use the measuring cup provided. Do not exceed recommended dosage.",
            createdAt: new Date().toISOString(),
          },
        ];

        set((state) => ({
          medicines: [...demoMedicines, ...state.medicines],
        }));
      },
    }),
    {
      name: "dadcare-store",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        users: state.users,
        currentUser: state.currentUser,
        medicines: state.medicines,
        history: state.history,
        settings: state.settings,
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          useDadCareStore.setState({ hasHydrated: true });
        }
      },
    }
  )
);

/**
 * Hook that returns true once the persisted store has been hydrated from localStorage.
 * Useful for preventing flash of default state on page load.
 */
export function useHydrated() {
  return useDadCareStore((state) => state.hasHydrated);
}

export { useDadCareStore };
export default useDadCareStore;