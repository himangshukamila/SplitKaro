import { LIGHT_COLORS, DARK_COLORS } from '../constants/colors';
import useThemeStore from '../store/themeStore';

/**
 * Returns the active color palette and theme controls.
 *
 * Usage in any component:
 *   const { colors, isDark, toggleTheme } = useTheme();
 *   const styles = useMemo(() => makeStyles(colors), [colors]);
 */
export default function useTheme() {
  const isDark = useThemeStore((s) => s.isDark);
  const toggleTheme = useThemeStore((s) => s.toggle);
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;
  return { isDark, colors, toggleTheme };
}
