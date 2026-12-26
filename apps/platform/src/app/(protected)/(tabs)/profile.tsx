import { BujilaCard } from "@/components/ui";
import {
  useDeleteAccount,
  useLearnerMe,
  useUpdatePreferences,
} from "@/hooks/use-learner";
import { useBujilaStore } from "@/stores/use-bujila-store";
import { SUPPORTED_LANGUAGES, THEME } from "@bujila/shared";
import { useRouter } from "expo-router";
import { Award, Flame, Star } from "lucide-react-native";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function ProfileScreen() {
  const router = useRouter();
  const { data } = useLearnerMe();
  const prefMutation = useUpdatePreferences();
  const deleteMutation = useDeleteAccount(() => router.replace("/(public)"));
  const preferredLanguage = useBujilaStore((s) => s.preferredLanguage);
  const setPreferredLanguage = useBujilaStore((s) => s.setPreferredLanguage);

  const profile = data?.profile;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <BujilaCard lavender style={styles.headerCard}>
        <Image
          source={require("@bujila/assets/mascot/bujila/poses/bujila-celebrating.png")}
          style={styles.owl}
          resizeMode="contain"
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>
            {profile?.displayName ?? "Student Explorer"}
          </Text>
          <Text style={styles.email}>{data?.user.email}</Text>
          <Text style={styles.meta}>
            Class {profile?.classGrade ?? 7} • {profile?.board ?? "CBSE"} •{" "}
            {profile?.dailyGoalMinutes ?? 10}m/day
          </Text>
        </View>
      </BujilaCard>

      <View style={styles.statsGrid}>
        <BujilaCard lavender style={styles.statCard}>
          <Flame size={24} color={THEME.coral} fill={THEME.coral} />
          <Text style={styles.statVal}>{profile?.streakDays ?? 0}</Text>
          <Text style={styles.statLbl}>Day Streak</Text>
        </BujilaCard>
        <BujilaCard lavender style={styles.statCard}>
          <Star size={24} color={THEME.yellow} fill={THEME.yellow} />
          <Text style={styles.statVal}>{profile?.xp ?? 0}</Text>
          <Text style={styles.statLbl}>Total XP</Text>
        </BujilaCard>
      </View>

      <View style={{ gap: 8 }}>
        <Text style={styles.sectionLabel}>BADGES</Text>
        <View style={styles.badgeRow}>
          {[
            { name: "First Lesson", color: THEME.sky },
            { name: "Fast Learner", color: THEME.yellow },
            { name: "Kind Teacher", color: THEME.coral },
          ].map((b) => (
            <BujilaCard key={b.name} lavender style={styles.badgeCard}>
              <Award size={26} color={b.color} />
              <Text style={styles.badgeText}>{b.name}</Text>
            </BujilaCard>
          ))}
        </View>
      </View>

      <BujilaCard>
        <Text style={styles.sectionLabel}>
          VOICE & LESSON LANGUAGE (10 LANGUAGES)
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active =
              (preferredLanguage || profile?.preferredLanguage || "en-IN") ===
              lang.code;
            return (
              <TouchableOpacity
                key={lang.code}
                onPress={() => {
                  setPreferredLanguage(lang.code);
                  prefMutation.mutate({ preferredLanguage: lang.code });
                }}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                  borderWidth: 2,
                  borderColor: active ? THEME.primary : THEME.track,
                  backgroundColor: active ? THEME.primary : THEME.card,
                }}
              >
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: "800",
                    color: active ? "#FFFFFF" : THEME.text,
                  }}
                >
                  {lang.label} ({lang.nativeLabel})
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </BujilaCard>

      <BujilaCard>
        <Text style={styles.sectionLabel}>ACCESSIBILITY & DATA SAVER</Text>
        <ToggleRow
          label="Reduced Motion"
          value={Boolean(profile?.reducedMotion)}
          onChange={(v) => prefMutation.mutate({ reducedMotion: v })}
        />
        <ToggleRow
          label="Text-Only Mode (No Whiteboard SVG)"
          value={Boolean(profile?.textOnlyMode)}
          onChange={(v) => prefMutation.mutate({ textOnlyMode: v })}
        />
        <ToggleRow
          label="Data Saver (Low-Bandwidth Audio)"
          value={Boolean(profile?.dataSaver)}
          onChange={(v) => prefMutation.mutate({ dataSaver: v })}
        />
      </BujilaCard>

      <TouchableOpacity
        style={styles.deleteBtn}
        onPress={() =>
          Alert.alert(
            "Delete Account & Data",
            "This permanently deletes your profile, progress, and notes under India DPDP rules.",
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete",
                style: "destructive",
                onPress: () => deleteMutation.mutate(),
              },
            ],
          )
        }
      >
        <Text style={styles.deleteText}>Delete My Account & Data</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch value={value} onValueChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 18,
    gap: 16,
    backgroundColor: THEME.outerBg,
    flexGrow: 1,
  },
  headerCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  owl: { width: 64, height: 64 },
  name: { fontSize: 20, fontWeight: "900", color: THEME.text },
  email: { fontSize: 12, fontWeight: "600", color: THEME.muted },
  meta: { fontSize: 12, fontWeight: "700", color: THEME.primary, marginTop: 2 },
  statsGrid: { flexDirection: "row", gap: 12 },
  statCard: { flex: 1, alignItems: "center", gap: 4 },
  statVal: { fontSize: 24, fontWeight: "900", color: THEME.text },
  statLbl: { fontSize: 11, fontWeight: "700", color: THEME.muted },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: THEME.muted,
    letterSpacing: 0.8,
  },
  badgeRow: { flexDirection: "row", gap: 8 },
  badgeCard: { flex: 1, alignItems: "center", padding: 12, gap: 6 },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: THEME.text,
    textAlign: "center",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  toggleLabel: { fontSize: 14, fontWeight: "600", color: THEME.text, flex: 1 },
  deleteBtn: {
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: THEME.danger,
    backgroundColor: THEME.dangerBg,
    paddingVertical: 14,
    alignItems: "center",
  },
  deleteText: { color: THEME.danger, fontWeight: "800", fontSize: 14 },
});
