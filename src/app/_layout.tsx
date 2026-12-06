import { LeagueGothic_400Regular } from "@expo-google-fonts/league-gothic";
import { PlusJakartaSans_400Regular } from "@expo-google-fonts/plus-jakarta-sans/400Regular";
import { PlusJakartaSans_500Medium } from "@expo-google-fonts/plus-jakarta-sans/500Medium";
import { PlusJakartaSans_600SemiBold } from "@expo-google-fonts/plus-jakarta-sans/600SemiBold";
import { PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans/700Bold";
import { PlusJakartaSans_800ExtraBold } from "@expo-google-fonts/plus-jakarta-sans/800ExtraBold";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { Stack } from "expo-router/stack";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { LogBox } from "react-native";
import { Splash } from "@/components/splash";
import { ContentProvider } from "@/lib/content";
import { StoreProvider } from "@/lib/store";
import { c } from "@/theme";

SplashScreen.preventAutoHideAsync();
// Expected inside Expo Go: only remote push is missing there, and the app uses local reminders.
LogBox.ignoreLogs([/expo-notifications/]);

export default function RootLayout() {
  const [loaded, error] = useFonts({
    PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
    LeagueGothic_400Regular,
  });
  useEffect(() => { if (loaded || error) SplashScreen.hideAsync(); }, [loaded, error]);
  if (!loaded && !error) return null;

  return (
    <ContentProvider>
    <StoreProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: "slide_from_right", contentStyle: { backgroundColor: c.porcelain } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ animation: "fade", gestureEnabled: false }} />
        <Stack.Screen name="visit/[ref]" />
        <Stack.Screen name="guide" />
        <Stack.Screen name="find-booking" />
        <Stack.Screen name="waitlist" />
        <Stack.Screen name="legal/[doc]" options={{ presentation: "modal", animation: "slide_from_bottom" }} />
        <Stack.Screen name="look/[id]" options={{ animation: "fade_from_bottom" }} />
      </Stack>
      <Splash />
    </StoreProvider>
    </ContentProvider>
  );
}
