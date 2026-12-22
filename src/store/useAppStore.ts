import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePreference = 'system' | 'light' | 'dark';
export type AppLanguage = 'no' | 'en';

interface AppState {
  isBottomSheetOpen: boolean;
  setBottomSheetOpen: (open: boolean) => void;
  toggleBottomSheet: () => void;
  theme: ThemePreference;
  setTheme: (theme: ThemePreference) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      isBottomSheetOpen: false,
      setBottomSheetOpen: (open) => set({ isBottomSheetOpen: open }),
      toggleBottomSheet: () => set((state) => ({ isBottomSheetOpen: !state.isBottomSheetOpen })),
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      language: 'no',
      setLanguage: (language) => set({ language }),
    }),
    {
      name: 'mintech-theme-storage',
      partialize: (state) => ({ theme: state.theme, language: state.language }),
    }
  )
);
