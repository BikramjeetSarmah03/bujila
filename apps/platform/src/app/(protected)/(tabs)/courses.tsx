import { useCourses } from "@/hooks/use-learner";
import { THEME } from "@bujila/shared";
import { useRouter } from "expo-router";
import { Lock, Play, Star } from "lucide-react-native";
import { useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function CoursesScreen() {
  const router = useRouter();
  const { data } = useCourses();
  const [selectedSubject, setSelectedSubject] = useState<string>("All");
  const allCourses = data?.courses ?? [];
  const subjects = [
    "All",
    ...Array.from(new Set(allCourses.map((c) => c.subject || c.title))),
  ];
  const visibleCourses =
    selectedSubject === "All"
      ? allCourses
      : allCourses.filter((c) => (c.subject || c.title) === selectedSubject);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {subjects.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {subjects.map((subj) => {
            const active = selectedSubject === subj;
            return (
              <TouchableOpacity
                key={subj}
                onPress={() => setSelectedSubject(subj)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && { color: "#FFFFFF" },
                  ]}
                >
                  {subj}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
      {visibleCourses.map((course) => (
        <View key={course.id} style={styles.courseBlock}>
          <Text style={styles.courseTitle}>{course.title}</Text>
          <Text style={styles.courseDesc}>{course.description}</Text>

          {course.chapters.map((ch) => (
            <View key={ch.id} style={styles.chapterCard}>
              <Text style={styles.chapterTitle}>{ch.title}</Text>

              <View style={styles.pathList}>
                {ch.episodes.map((ep, idx) => {
                  const isActive =
                    ep.unlocked && ep.progress?.status !== "completed";
                  const isDone = ep.progress?.status === "completed";
                  return (
                    <View
                      key={ep.id}
                      style={[
                        styles.pathRow,
                        {
                          justifyContent:
                            idx % 2 === 0 ? "flex-start" : "flex-end",
                        },
                      ]}
                    >
                      <TouchableOpacity
                        disabled={!ep.unlocked}
                        activeOpacity={0.85}
                        onPress={() =>
                          router.push(`/(protected)/episode/${ep.id}`)
                        }
                        style={[
                          styles.epCard,
                          {
                            backgroundColor: isActive
                              ? THEME.primary
                              : THEME.card,
                            borderColor: isActive ? THEME.primary : THEME.track,
                            borderBottomColor: isActive
                              ? THEME.primaryEdge
                              : THEME.track,
                            opacity: ep.unlocked ? 1 : 0.65,
                          },
                        ]}
                      >
                        <View
                          style={[
                            styles.epIconBox,
                            {
                              backgroundColor: isActive
                                ? "#FFFFFF"
                                : THEME.track,
                            },
                          ]}
                        >
                          {ep.unlocked ? (
                            <Play
                              size={16}
                              color={isActive ? THEME.primary : THEME.text}
                              fill={isActive ? THEME.primary : THEME.text}
                            />
                          ) : (
                            <Lock size={16} color={THEME.muted} />
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.epTitle,
                              { color: isActive ? "#FFFFFF" : THEME.text },
                            ]}
                          >
                            {ep.title}
                          </Text>
                          <View style={styles.epMetaRow}>
                            <Star
                              size={12}
                              color={THEME.yellow}
                              fill={isDone ? THEME.yellow : "none"}
                            />
                            <Text
                              style={[
                                styles.epMeta,
                                { color: isActive ? "#E9E3FF" : THEME.muted },
                              ]}
                            >
                              {ep.estimatedMinutes} min •{" "}
                              {isDone
                                ? `+${ep.progress?.xpEarned ?? 50} XP`
                                : ep.unlocked
                                  ? "Ready"
                                  : "Locked"}
                            </Text>
                          </View>
                        </View>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </View>
          ))}
        </View>
      ))}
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
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  filterChipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: "800",
    color: THEME.text,
  },
  courseBlock: { gap: 12 },
  courseTitle: { fontSize: 22, fontWeight: "900", color: THEME.text },
  courseDesc: { fontSize: 13, fontWeight: "600", color: THEME.muted },
  chapterCard: {
    backgroundColor: THEME.bg,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: THEME.track,
    padding: 16,
    gap: 12,
  },
  chapterTitle: { fontSize: 16, fontWeight: "800", color: THEME.primary },
  pathList: { gap: 12 },
  pathRow: { width: "100%", flexDirection: "row" },
  epCard: {
    width: "88%",
    borderRadius: 22,
    borderWidth: 2,
    borderBottomWidth: 6,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  epIconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  epTitle: { fontSize: 15, fontWeight: "800" },
  epMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },
  epMeta: { fontSize: 11, fontWeight: "700" },
});
