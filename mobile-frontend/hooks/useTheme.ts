import { useColorScheme } from "react-native";
import { Colors } from "@/lib/theme";

/** Colours for the current light or dark mode. */
export function useTheme() {
  const isDark = useColorScheme() === "dark";
  return {
    isDark,
    bg: isDark ? Colors.dark.background : Colors.background,
    surface: isDark ? Colors.dark.surface : Colors.surface,
    textPrimary: isDark ? Colors.dark.textPrimary : Colors.textPrimary,
    textSecondary: isDark ? Colors.dark.textSecondary : Colors.textSecondary,
    border: isDark ? Colors.dark.border : Colors.border,
    inputBg: isDark ? "rgba(255,255,255,0.05)" : "#f8fafc",
  };
}
