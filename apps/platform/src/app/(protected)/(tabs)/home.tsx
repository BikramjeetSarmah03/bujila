import { BujilaCard, BujilaPill, ChunkyButton } from "@/components/ui";
import { useCourses, useLearnerMe } from "@/hooks/use-learner";
import { THEME } from "@bujila/shared";
import { useRouter } from "expo-router";
import {
  CheckCircle2,
  ChevronRight,
  Play,
  Sparkles,
} from "lucide-react-native";
import {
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

  const profile = meQuery.data?.profile;
  const missions = meQuery.data?.missions ?? [];
  const allCourses = coursesQuery.data?.courses ?? [];
  const nextEpisode =
    allCourses[0]?.chapters[0]?.episodes.find(
      (e) => e.unlocked && e.progress?.status !== "completed",
    ) ?? allCourses[0]?.chapters[0]?.episodes[0];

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

      {/* Up Next Episode */}
      {nextEpisode && (
        <BujilaCard>
          <View style={styles.rowBetween}>
            <BujilaPill label="UP NEXT EPISODE" tone="default" />
            <Text style={styles.metaText}>
              {nextEpisode.estimatedMinutes} min
            </Text>
          </View>
          <Text style={styles.epTitle}>{nextEpisode.title}</Text>
          <Text style={styles.epSummary}>{nextEpisode.summary}</Text>
          <ChunkyButton
            title="Start Lesson"
            icon={<Play size={16} color="#FFFFFF" fill="#FFFFFF" />}
            onPress={() =>
              router.push(`/(protected)/episode/${nextEpisode.id}`)
            }
          />
        </BujilaCard>
      )}

      {/* Subjects / Courses */}
      <View style={{ gap: 10 }}>
        <Text style={styles.sectionLabel}>YOUR SUBJECTS</Text>
        {allCourses.map((course) => (
          <TouchableOpacity
            key={course.id}
            activeOpacity={0.85}
            onPress={() => router.push("/(protected)/(tabs)/courses")}
            style={styles.subjectBtn}
          >
            <View style={styles.subjectIcon}>
              <Sparkles size={22} color={THEME.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.subjectTitle}>{course.title}</Text>
              <Text style={styles.subjectSub} numberOfLines={1}>
                {course.chapters.length} chapters • NCERT aligned
              </Text>
            </View>
            <ChevronRight size={20} color={THEME.primary} />
          </TouchableOpacity>
        ))}
      </View>

      {/* Today's Missions */}
      <BujilaCard>
        <Text style={styles.sectionLabel}>TODAY'S MISSIONS</Text>
        {missions.map((m) => (
          <View key={m.id} style={styles.missionRow}>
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
        ))}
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
});
