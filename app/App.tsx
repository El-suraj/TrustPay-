/**
 * TrustPay AI — App Entry Point
 */

import React from "react";
import { StatusBar } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createStackNavigator } from "@react-navigation/stack";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { HomeScreen } from "./src/screens/HomeScreen";
import { DealScreen } from "./src/screens/DealScreen";
import { DemoScreen } from "./src/screens/DemoScreen";
import { NewDealScreen } from "./src/screens/NewDealScreen";

const Stack = createStackNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: "#1e293b" },
  headerTintColor: "#f8fafc",
  headerTitleStyle: { fontWeight: "bold" as const },
  cardStyle: { backgroundColor: "#0f172a" },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      <NavigationContainer>
        <Stack.Navigator initialRouteName="Home" screenOptions={screenOptions}>
          <Stack.Screen
            name="Home"
            component={HomeScreen}
            options={{ title: "🛡️ TrustPay AI" }}
          />
          <Stack.Screen
            name="Deal"
            component={DealScreen}
            options={{ title: "Deal Details" }}
          />
          <Stack.Screen
            name="NewDeal"
            component={NewDealScreen}
            options={{ title: "New Deal" }}
          />
          <Stack.Screen
            name="Demo"
            component={DemoScreen}
            options={{ title: "Demo Mode" }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
