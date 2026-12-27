import { BujilaCard } from "@/components/ui";
import { useSavedNotes } from "@/hooks/use-learner";
import { THEME } from "@bujila/shared";
import { Link } from "expo-router";
import { useRouter } from "expo-router";
import {
  BarChart3,
  BookOpen,
  HelpCircle,
  Presentation,
} from "lucide-react-native";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function NotesScreen() {
  const router = useRouter();
  const { data } = useSavedNotes();
  const notes = data?.notes ?? [];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>AI Study Tools</Text>
      <View style={styles.toolsRow}>
        <TouchableOpacity
          onPress={() => router.push("/(protected)/studio?tab=doubt")}
          style={[styles.toolCard, { backgroundColor: "#EEF2FF" }]}
        >
          <HelpCircle size={24} color={THEME.primary} />
          <Text style={styles.toolTitle}>Doubt Solver</Text>
          <Text style={styles.toolSub}>10 Indian languages</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push("/(protected)/studio?tab=graph")}
          style={[styles.toolCard, { backgroundColor: "#FEF3C7" }]}
        >
          <BarChart3 size={24} color="#D97706" />
          <Text style={styles.toolTitle}>Graph Maker</Text>
          <Text style={styles.toolSub}>Bar, Line & Pie SVG</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push("/(protected)/studio?tab=slides")}
          style={[styles.toolCard, { backgroundColor: "#DCFCE7" }]}
        >
          <Presentation size={24} color="#059669" />
          <Text style={styles.toolTitle}>Slide Decks</Text>
          <Text style={styles.toolSub}>Narrated Slides</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.heading}>Saved Episode Notes</Text>
      <Link href="/(protected)/scanner" style={styles.scanLink}>
        📷 Scan a page or upload a PDF
      </Link>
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
  scanLink: {
    color: THEME.primary,
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    fontWeight: "900",
    overflow: "hidden",
  },
  toolsRow: { flexDirection: "row", gap: 12 },
  toolCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: THEME.track,
    gap: 4,
  },
  toolTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: THEME.text,
    marginTop: 4,
  },
  toolSub: { fontSize: 12, fontWeight: "600", color: THEME.muted },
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
