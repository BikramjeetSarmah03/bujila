import { BujilaCard, BujilaPill, ChunkyButton } from "@/components/ui";
import {
  useClaimDailyBonus,
  useCourses,
  useLearnerMe,
} from "@/hooks/use-learner";
import { THEME } from "@bujila/shared";
import { useRouter } from "expo-router";
import {
  CheckCircle2,
  ChevronRight,
  Gift,
  Play,
  Sparkles,
} from "lucide-react-native";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function HomeScreen() {
  const router = useRouter();
  const meQuery = useLearnerMe();
  const coursesQuery = useCourses();
  const claimBonusMutation = useClaimDailyBonus();
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  if (meQuery.isLoading || coursesQuery.isLoading) {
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

  if (meQuery.isError || coursesQuery.isError) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          gap: 12,
          backgroundColor: THEME.outerBg,
        }}
      >
        <Text style={{ fontWeight: "800", fontSize: 16, color: THEME.text }}>
          Unable to load your dashboard
        </Text>
        <ChunkyButton
          title="Retry"
          onPress={() => {
            void meQuery.refetch();
            void coursesQuery.refetch();
          }}
        />
      </View>
    );
  }

  const profile = meQuery.data?.profile;
  const missions = meQuery.data?.missions ?? [];
  const dailyBonus = meQuery.data?.dailyBonus;
  const allCourses = coursesQuery.data?.courses ?? [];
  const activeCourse =
    allCourses.find((c) => c.id === selectedCourseId) ?? allCourses[0];
  const nextEpisode =
    activeCourse?.chapters[0]?.episodes.find(
      (e) => e.unlocked && e.progress?.status !== "completed",
    ) ?? activeCourse?.chapters[0]?.episodes[0];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {/* Welcome Banner matching demo.jsx */}
      <View style={styles.heroCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroMeta}>
            CLASS {profile?.classGrade ?? 7} • {profile?.board ?? "CBSE"} •{" "}
            {profile?.dailyGoalMinutes ?? 10} MIN/DAY
          </Text>
          <Text style={styles.heroTitle}>
            Namaste, {profile?.displayName ?? "Explorer"}!
          </Text>
          <Text style={styles.heroSub}>Ready to learn & teach Pip today?</Text>
        </View>
        <Image
          source={require("@bujila/assets/mascot/bujila/poses/bujila-waving.png")}
          style={styles.heroOwl}
          resizeMode="contain"
        />
      </View>

      {/* Choose What To Learn */}
      {allCourses.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {allCourses.map((c) => {
            const isSelected = activeCourse?.id === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                onPress={() => setSelectedCourseId(c.id)}
                style={[
                  styles.courseChip,
                  isSelected && styles.courseChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.courseChipText,
                    isSelected && { color: "#FFFFFF" },
                  ]}
                >
                  {c.subject || c.title}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Up Next Episode */}
      {nextEpisode && (
        <BujilaCard>
          <View style={styles.rowBetween}>
            <BujilaPill
              label={`UP NEXT • ${activeCourse?.subject?.toUpperCase() ?? "LESSON"}`}
              tone="default"
            />
            <Text style={styles.metaText}>
              {nextEpisode.estimatedMinutes} min
            </Text>
          </View>
          <Text style={styles.epTitle}>{nextEpisode.title}</Text>
          <Text style={styles.epSummary}>{nextEpisode.summary}</Text>
          <ChunkyButton
            title={
              nextEpisode.progress?.status === "in_progress"
                ? "Resume Lesson"
                : "Start Lesson"
            }
            icon={<Play size={16} color="#FFFFFF" fill="#FFFFFF" />}
            onPress={() =>
              router.push(`/(protected)/episode/${nextEpisode.id}`)
            }
          />
        </BujilaCard>
      )}

      {/* Subjects / Courses */}
      <View style={{ gap: 10 }}>
        <Text style={styles.sectionLabel}>CHOOSE A SUBJECT</Text>
        {allCourses.map((course) => {
          const allEps = course.chapters.flatMap((ch) => ch.episodes);
          const doneEps = allEps.filter(
            (e) => e.progress?.status === "completed",
          ).length;
          const firstEp =
            allEps.find(
              (e) => e.unlocked && e.progress?.status !== "completed",
            ) ?? allEps[0];
          return (
            <TouchableOpacity
              key={course.id}
              activeOpacity={0.85}
              onPress={() => {
                setSelectedCourseId(course.id);
                if (firstEp) {
                  router.push(`/(protected)/episode/${firstEp.id}`);
                } else {
                  router.push("/(protected)/(tabs)/courses");
                }
              }}
              style={styles.subjectBtn}
            >
              <View style={styles.subjectIcon}>
                <Sparkles size={22} color={THEME.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.subjectTitle}>{course.title}</Text>
                <Text style={styles.subjectSub} numberOfLines={1}>
                  {doneEps}/{allEps.length} lessons completed • {course.board}
                </Text>
              </View>
              <ChevronRight size={20} color={THEME.primary} />
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Daily Quests */}
      <BujilaCard>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionLabel}>DAILY QUESTS</Text>
          <BujilaPill
            label={dailyBonus?.claimed ? "Claimed +30 XP" : "+30 XP Bonus"}
            tone={dailyBonus?.claimed ? "success" : "default"}
          />
        </View>
        {missions.map((m) => {
          const pct = Math.min(
            100,
            Math.round((m.currentCount / Math.max(1, m.targetCount)) * 100),
          );
          return (
            <View key={m.id} style={styles.questBlock}>
              <View style={styles.missionRow}>
                <CheckCircle2
                  size={18}
                  color={m.completed ? THEME.successEdge : THEME.track}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.missionTitle}>{m.title}</Text>
                  <Text style={styles.missionSub}>
                    {m.currentCount}/{m.targetCount} • +{m.xpReward} XP
                  </Text>
                </View>
                <BujilaPill
                  label={m.completed ? "Done" : "Active"}
                  tone={m.completed ? "success" : "default"}
                />
              </View>
              <View style={styles.questTrack}>
                <View
                  style={[
                    styles.questFill,
                    {
                      width: `${pct}%`,
                      backgroundColor: m.completed
                        ? THEME.successEdge
                        : THEME.primary,
                    },
                  ]}
                />
              </View>
            </View>
          );
        })}

        <TouchableOpacity
          disabled={!dailyBonus?.eligible || claimBonusMutation.isPending}
          onPress={() => claimBonusMutation.mutate()}
          style={[
            styles.claimBtn,
            dailyBonus?.claimed
              ? styles.claimBtnDone
              : dailyBonus?.eligible
                ? styles.claimBtnReady
                : styles.claimBtnLocked,
          ]}
        >
          <Gift
            size={16}
            color={
              dailyBonus?.eligible
                ? "#FFFFFF"
                : dailyBonus?.claimed
                  ? THEME.successEdge
                  : THEME.muted
            }
          />
          <Text
            style={[
              styles.claimText,
              {
                color: dailyBonus?.eligible
                  ? "#FFFFFF"
                  : dailyBonus?.claimed
                    ? THEME.successEdge
                    : THEME.muted,
              },
            ]}
          >
            {dailyBonus?.claimed
              ? "Daily +30 XP Claimed!"
              : claimBonusMutation.isPending
                ? "Claiming..."
                : dailyBonus?.eligible
                  ? "Claim +30 XP Reward"
                  : "Complete all quests to unlock +30 XP"}
          </Text>
        </TouchableOpacity>
      </BujilaCard>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 18,
    gap: 16,
    backgroundColor: THEME.outerBg,
    flexGrow: 1,
  },
  heroCard: {
    backgroundColor: THEME.card,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: THEME.track,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  heroMeta: {
    fontSize: 11,
    fontWeight: "800",
    color: THEME.primary,
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: THEME.text,
    marginTop: 2,
  },
  heroSub: {
    fontSize: 13,
    fontWeight: "600",
    color: THEME.muted,
    marginTop: 2,
  },
  heroOwl: {
    width: 68,
    height: 68,
  },
  courseChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  courseChipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  courseChipText: {
    fontSize: 13,
    fontWeight: "800",
    color: THEME.text,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metaText: {
    fontSize: 12,
    fontWeight: "800",
    color: THEME.muted,
  },
  epTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: THEME.text,
  },
  epSummary: {
    fontSize: 13,
    fontWeight: "600",
    color: THEME.muted,
    lineHeight: 19,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: THEME.muted,
    letterSpacing: 0.8,
  },
  subjectBtn: {
    backgroundColor: THEME.card,
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: THEME.track,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  subjectIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: THEME.sky,
    alignItems: "center",
    justifyContent: "center",
  },
  subjectTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: THEME.text,
  },
  subjectSub: {
    fontSize: 12,
    fontWeight: "600",
    color: THEME.muted,
    marginTop: 2,
  },
  missionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 2,
    borderTopColor: THEME.card,
  },
  missionTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: THEME.text,
  },
  missionSub: {
    fontSize: 12,
    fontWeight: "600",
    color: THEME.muted,
  },
  questBlock: { gap: 6 },
  questTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: THEME.track,
    overflow: "hidden",
  },
  questFill: {
    height: "100%",
    borderRadius: 999,
  },
  claimBtn: {
    marginTop: 6,
    borderRadius: 16,
    borderWidth: 2,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  claimBtnReady: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primaryEdge,
  },
  claimBtnDone: {
    backgroundColor: "#DCFCE7",
    borderColor: THEME.successEdge,
  },
  claimBtnLocked: {
    backgroundColor: THEME.card,
    borderColor: THEME.track,
  },
  claimText: { fontSize: 13, fontWeight: "800" },
});
