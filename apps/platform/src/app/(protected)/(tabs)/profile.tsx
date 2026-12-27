import { BujilaCard } from "@/components/ui";
import {
  useDeleteAccount,
  useLearnerMe,
  useSignOut,
  useUpdatePreferences,
} from "@/hooks/use-learner";
import { useBujilaStore } from "@/stores/use-bujila-store";
import { SUPPORTED_BOARDS, SUPPORTED_LANGUAGES, THEME } from "@bujila/shared";
import { useRouter } from "expo-router";
import { Award, Flame, Lock, LogOut, Star } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function ProfileScreen() {
  const router = useRouter();
  const { data } = useLearnerMe();
  const prefMutation = useUpdatePreferences();
  const signOutMutation = useSignOut(() => router.replace("/(public)"));
  const deleteMutation = useDeleteAccount(() => router.replace("/(public)"));
  const preferredLanguage = useBujilaStore((s) => s.preferredLanguage);
  const setPreferredLanguage = useBujilaStore((s) => s.setPreferredLanguage);

  const profile = data?.profile;
  const badges = data?.badges ?? [];
  const [editName, setEditName] = useState(profile?.displayName ?? "");
  const [editGrade, setEditGrade] = useState(profile?.classGrade ?? 7);
  const [editBoard, setEditBoard] = useState(profile?.board ?? "CBSE");
  const [editGoal, setEditGoal] = useState(profile?.dailyGoalMinutes ?? 10);

  useEffect(() => {
    if (profile) {
      setEditName(profile.displayName);
      setEditGrade(profile.classGrade);
      setEditBoard(profile.board);
      setEditGoal(profile.dailyGoalMinutes);
    }
  }, [profile]);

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
          {badges.map((b) => (
            <BujilaCard
              key={b.code}
              lavender={b.earned}
              style={{ ...styles.badgeCard, opacity: b.earned ? 1 : 0.55 }}
            >
              {b.earned ? (
                <Award size={24} color={THEME.yellow} />
              ) : (
                <Lock size={22} color={THEME.muted} />
              )}
              <Text style={styles.badgeText}>{b.name}</Text>
              <Text style={styles.badgeSub}>{b.progressLabel}</Text>
            </BujilaCard>
          ))}
        </View>
      </View>

      <BujilaCard>
        <Text style={styles.sectionLabel}>LEARNER DETAILS</Text>
        <TextInput
          style={styles.nameInput}
          value={editName}
          onChangeText={setEditName}
          placeholder="Display name"
        />
        <View style={styles.chipRow}>
          {[6, 7, 8].map((g) => (
            <TouchableOpacity
              key={g}
              onPress={() => setEditGrade(g)}
              style={[styles.chip, editGrade === g && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  editGrade === g && { color: "#FFFFFF" },
                ]}
              >
                Class {g}
              </Text>
            </TouchableOpacity>
          ))}
          {SUPPORTED_BOARDS.slice(0, 2).map((b) => (
            <TouchableOpacity
              key={b}
              onPress={() => setEditBoard(b)}
              style={[styles.chip, editBoard === b && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  editBoard === b && { color: "#FFFFFF" },
                ]}
              >
                {b}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.chipRow}>
          {[5, 10, 15, 20].map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setEditGoal(m)}
              style={[styles.chip, editGoal === m && styles.chipActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  editGoal === m && { color: "#FFFFFF" },
                ]}
              >
                {m}m/day
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={styles.saveProfileBtn}
          onPress={() =>
            prefMutation.mutate({
              displayName: editName.trim() || profile?.displayName || "Learner",
              classGrade: editGrade,
              board: editBoard,
              dailyGoalMinutes: editGoal,
            })
          }
          disabled={prefMutation.isPending}
        >
          <Text style={styles.saveProfileText}>
            {prefMutation.isPending ? "Saving..." : "Save Profile"}
          </Text>
        </TouchableOpacity>
      </BujilaCard>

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
        style={styles.signOutBtn}
        onPress={() => signOutMutation.mutate()}
        disabled={signOutMutation.isPending}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <LogOut size={16} color={THEME.primary} />
          <Text style={styles.signOutText}>
            {signOutMutation.isPending ? "Signing out..." : "Sign Out"}
          </Text>
        </View>
      </TouchableOpacity>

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
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badgeCard: {
    width: "31%",
    alignItems: "center",
    padding: 10,
    gap: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: THEME.text,
    textAlign: "center",
  },
  badgeSub: {
    fontSize: 9,
    fontWeight: "700",
    color: THEME.muted,
    textAlign: "center",
  },
  nameInput: {
    backgroundColor: THEME.card,
    borderWidth: 2,
    borderColor: THEME.track,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: "700",
    color: THEME.text,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  chipActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  chipText: { fontSize: 12, fontWeight: "700", color: THEME.text },
  saveProfileBtn: {
    borderRadius: 16,
    backgroundColor: THEME.primary,
    paddingVertical: 11,
    alignItems: "center",
  },
  saveProfileText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
  signOutBtn: {
    borderRadius: 20,
    borderWidth: 2,
    borderBottomWidth: 5,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
    paddingVertical: 14,
    alignItems: "center",
  },
  signOutText: { color: THEME.primary, fontWeight: "800", fontSize: 14 },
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
