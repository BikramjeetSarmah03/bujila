import { BujilaCard } from "@/components/ui";
import { useSavedNotes } from "@/hooks/use-learner";
import { THEME } from "@bujila/shared";
import { BookOpen } from "lucide-react-native";
import { ScrollView, StyleSheet, Text } from "react-native";

export default function NotesScreen() {
  const { data } = useSavedNotes();
  const notes = data?.notes ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Saved Episode Notes</Text>
      {notes.length === 0 ? (
        <BujilaCard lavender style={styles.emptyCard}>
          <BookOpen size={28} color={THEME.primary} />
          <Text style={styles.emptyText}>
            Complete an episode to automatically save its key recap notes here!
          </Text>
        </BujilaCard>
      ) : (
        notes.map((n) => (
          <BujilaCard key={n.id}>
            <Text style={styles.title}>{n.title}</Text>
            {n.bulletsJson.map((b, i) => (
              <Text key={i.toString()} style={styles.bullet}>
                • {b}
              </Text>
            ))}
          </BujilaCard>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 18,
    gap: 12,
    backgroundColor: THEME.outerBg,
    flexGrow: 1,
  },
  heading: { fontSize: 20, fontWeight: "900", color: THEME.text },
  emptyCard: { alignItems: "center", paddingVertical: 28 },
  emptyText: {
    color: THEME.muted,
    fontWeight: "700",
    textAlign: "center",
    fontSize: 14,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
    color: THEME.text,
    marginBottom: 4,
  },
  bullet: {
    fontSize: 14,
    fontWeight: "600",
    color: THEME.muted,
    lineHeight: 20,
  },
});
