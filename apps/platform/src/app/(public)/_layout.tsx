import { useLearnerMe } from "@/hooks/use-learner";
import { THEME } from "@bujila/shared";
import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";

export default function PublicLayout() {
  const router = useRouter();
  const meQuery = useLearnerMe();

  useEffect(() => {
    if (meQuery.data?.profile && meQuery.data?.parentalConsent) {
      router.replace("/(protected)/(tabs)/home");
    }
  }, [meQuery.data, router]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: THEME.outerBg },
      }}
    >
      <Stack.Screen name="index" />
    </Stack>
  );
}
