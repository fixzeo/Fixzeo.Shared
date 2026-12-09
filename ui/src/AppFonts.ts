import { Mukta_400Regular, Mukta_500Medium, Mukta_600SemiBold, Mukta_700Bold } from '@expo-google-fonts/mukta';
import { useFonts } from 'expo-font';

/**
 * Loads the app typeface (names match `fonts` in @fixzeo/ui-tokens).
 * Returns true once they are ready, or if loading failed (the system font is the fallback).
 */
export function useAppFonts(): boolean {
  const [loaded, error] = useFonts({
    Mukta_400Regular,
    Mukta_500Medium,
    Mukta_600SemiBold,
    Mukta_700Bold,
  });
  return loaded || error != null;
}
