import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor="#0f172a" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#1e293b" },
          headerTintColor: "#f8fafc",
          headerTitleStyle: { fontWeight: "bold", fontFamily: "System" },
          contentStyle: { backgroundColor: "#0f172a" },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" options={{ title: "🛡️ TrustPay AI" }} />
        <Stack.Screen name="deal/[id]" options={{ title: "Deal Details" }} />
        <Stack.Screen name="new-deal" options={{ title: "New Deal" }} />
        <Stack.Screen name="demo" options={{ title: "Demo Mode" }} />
      </Stack>
    </SafeAreaProvider>
  );
}
