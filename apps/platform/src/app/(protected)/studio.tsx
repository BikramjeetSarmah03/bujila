import { API_BASE, apiClient } from "@/utils/api-client";
import { SUPPORTED_LANGUAGES, THEME } from "@bujila/shared";
import { Audio, InterruptionModeAndroid } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type Answer = {
  questionText: string;
  detectedLanguage: string;
  targetLanguage: string;
  explanation: string;
  analogy?: string;
  practiceQuestions: string[];
  romanizedText?: string | null;
  audioUrl?: string | null;
};
export default function StudioScreen() {
  const [question, setQuestion] = useState("");
  const [language, setLanguage] = useState("auto");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [loading, setLoading] = useState(false);
  const [roman, setRoman] = useState(false);
  const [error, setError] = useState("");
  const sound = useRef<Audio.Sound | null>(null);
  useEffect(
    () => () => {
      void sound.current?.unloadAsync();
    },
    [],
  );
  async function solve(
    extra: { audioBase64?: string; imageBase64?: string } = {},
  ) {
    setLoading(true);
    setError("");
    try {
      const { data } = await apiClient.post<Answer>("/api/studio/doubt", {
        question,
        language,
        gradeLevel: 6,
        ...extra,
      });
      setAnswer(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not solve this doubt.");
    } finally {
      setLoading(false);
    }
  }
  async function photo() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      base64: true,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]?.base64)
      void solve({ imageBase64: result.assets[0].base64 });
  }
  async function play() {
    if (!answer?.audioUrl) return;
    const uri = answer.audioUrl.replace(/^http:\/\/localhost:3000/, API_BASE);
    await sound.current?.unloadAsync();
    await Audio.setAudioModeAsync({
      allowsRecordingIOS: false,
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
      shouldDuckAndroid: true,
      playThroughEarpieceAndroid: false,
    });
    const created = await Audio.Sound.createAsync({ uri });
    sound.current = created.sound;
    await created.sound.playAsync();
  }
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text style={s.title}>Regional Doubt Solver</Text>
      <Text style={s.hint}>
        Type a question, speak it in Agent, or upload a homework photo.
      </Text>
      <TextInput
        value={question}
        onChangeText={setQuestion}
        placeholder="What are you stuck on?"
        multiline
        style={s.input}
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        {SUPPORTED_LANGUAGES.map((l) => (
          <TouchableOpacity
            key={l.code}
            onPress={() => setLanguage(l.code)}
            style={[s.chip, language === l.code && s.active]}
          >
            <Text style={language === l.code ? s.activeText : s.text}>
              {l.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      <View style={s.row}>
        <Action label="Solve doubt" onPress={() => void solve()} />
        <Action label="📷 Homework photo" onPress={() => void photo()} />
      </View>
      {loading && <ActivityIndicator color={THEME.primary} />}
      {!!error && <Text style={s.error}>{error}</Text>}
      {answer && (
        <View style={s.card}>
          <Text style={s.badge}>Detected: {answer.detectedLanguage}</Text>
          <Text style={s.body}>{answer.explanation}</Text>
          {!!answer.analogy && (
            <Text style={s.body}>Everyday example: {answer.analogy}</Text>
          )}
          <Text style={s.section}>Try these</Text>
          {answer.practiceQuestions.map((q, i) => (
            <Text key={i.toString()} style={s.body}>
              {i + 1}. {q}
            </Text>
          ))}
          {roman && !!answer.romanizedText && (
            <Text style={s.roman}>{answer.romanizedText}</Text>
          )}
          <View style={s.row}>
            <Action
              label={roman ? "Hide Romanized" : "Show Romanized"}
              onPress={() => setRoman(!roman)}
            />
            <Action label="▶ Bulbul audio" onPress={() => void play()} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}
function Action({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={s.action}>
      <Text style={s.actionText}>{label}</Text>
    </TouchableOpacity>
  );
}
const s = StyleSheet.create({
  page: { flexGrow: 1, padding: 18, gap: 14, backgroundColor: THEME.outerBg },
  title: { fontSize: 24, fontWeight: "900", color: THEME.text },
  hint: { color: THEME.muted },
  input: {
    minHeight: 100,
    borderRadius: 16,
    backgroundColor: "#fff",
    padding: 14,
    textAlignVertical: "top",
    color: THEME.text,
  },
  chip: {
    padding: 10,
    backgroundColor: "#fff",
    borderRadius: 14,
    marginRight: 8,
  },
  active: { backgroundColor: THEME.primary },
  text: { color: THEME.text, fontWeight: "800" },
  activeText: { color: "#fff", fontWeight: "800" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  action: { padding: 12, borderRadius: 14, backgroundColor: "#fff" },
  actionText: { fontWeight: "900", color: THEME.primary },
  card: { padding: 16, backgroundColor: "#fff", borderRadius: 18, gap: 12 },
  badge: { fontWeight: "900", color: THEME.primary },
  body: { fontSize: 16, color: THEME.text, lineHeight: 24 },
  section: { fontWeight: "900", color: THEME.text },
  roman: { color: THEME.muted },
  error: { color: "#B42318" },
});
