import { create } from 'zustand';
import { getItem, setItem } from '../utils/secureStorage';

const THEME_KEY = 'splitkaro_theme';

const useThemeStore = create((set) => ({
  isDark: true,

  /**
   * Load persisted theme preference on app start.
   * Called once from RootNavigator on mount.
   */
  initialize: async () => {
    try {
      const stored = await getItem(THEME_KEY);
      if (stored === 'dark') {
        set({ isDark: true });
      } else if (stored === 'light') {
        set({ isDark: false });
      }
      // null/undefined → keep default (isDark: true)
    } catch {
      // silently fall back to default
    }
  },

  /**
   * Toggle dark/light and persist the choice.
   */
  toggle: () => {
    set((state) => {
      const next = !state.isDark;
      setItem(THEME_KEY, next ? 'dark' : 'light').catch(() => {});
      return { isDark: next };
    });
  },
}));

export default useThemeStore;
