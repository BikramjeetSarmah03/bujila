import { useLearnerMe } from "@/hooks/use-learner";
import { useBujilaStore } from "@/stores/use-bujila-store";
import { THEME } from "@bujila/shared";
import { Flame, Star, Volume2, VolumeX } from "lucide-react-native";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function BujilaHeader() {
  const { data } = useLearnerMe();
  const muted = useBujilaStore((s) => s.muted);
  const toggleMuted = useBujilaStore((s) => s.toggleMuted);

  const streak = data?.profile?.streakDays ?? 0;
  const xp = data?.profile?.xp ?? 0;

  return (
    <SafeAreaView edges={["top"]} style={styles.safe}>
      <View style={styles.bar}>
        <View style={styles.brandRow}>
          <Image
            source={require("@bujila/assets/brand/icon-1024.png")}
            style={styles.logo}
          />
          <Text style={styles.brandText}>Bujila</Text>
        </View>

        <View style={styles.rightRow}>
          <TouchableOpacity
            onPress={toggleMuted}
            style={styles.soundBtn}
            accessibilityLabel={muted ? "Unmute" : "Mute"}
          >
            {muted ? (
              <VolumeX size={16} color={THEME.primary} />
            ) : (
              <Volume2 size={16} color={THEME.primary} />
            )}
          </TouchableOpacity>

          <View style={styles.pill}>
            <Flame size={14} color={THEME.coral} fill={THEME.coral} />
            <Text style={[styles.pillText, { color: THEME.coral }]}>
              {streak}
            </Text>
          </View>

          <View style={styles.pill}>
            <Star size={14} color={THEME.yellow} fill={THEME.yellow} />
            <Text style={[styles.pillText, { color: THEME.text }]}>
              {xp} XP
            </Text>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    backgroundColor: THEME.bg,
  },
  bar: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: THEME.bg,
    borderBottomWidth: 2,
    borderBottomColor: THEME.track,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  logo: {
    width: 30,
    height: 30,
    borderRadius: 9,
  },
  brandText: {
    fontSize: 22,
    fontWeight: "900",
    color: THEME.primary,
    letterSpacing: -0.5,
  },
  rightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  soundBtn: {
    padding: 8,
    borderRadius: 999,
    backgroundColor: THEME.card,
    borderWidth: 2,
    borderColor: THEME.track,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.card,
    borderWidth: 2,
    borderColor: THEME.track,
  },
  pillText: {
    fontSize: 12,
    fontWeight: "800",
  },
});
