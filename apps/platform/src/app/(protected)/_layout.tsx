import { useLearnerMe } from "@/hooks/use-learner";
import { THEME } from "@bujila/shared";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function ProtectedLayout() {
  const router = useRouter();
  const meQuery = useLearnerMe();

  useEffect(() => {
    if (!meQuery.isLoading && (!meQuery.data?.user || !meQuery.data?.profile)) {
      router.replace("/(public)");
    }
  }, [meQuery.isLoading, meQuery.data, router]);

  if (meQuery.isLoading) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: THEME.outerBg,
        }}
      >
        <ActivityIndicator size="large" color={THEME.primary} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: THEME.bg },
        headerTitleStyle: { fontWeight: "800", color: THEME.text },
        headerShadowVisible: false,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="episode/[id]" options={{ title: "Episode" }} />
      <Stack.Screen name="studio" options={{ title: "AI Study Studio" }} />
    </Stack>
  );
}
