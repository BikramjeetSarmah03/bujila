import { API_BASE, apiClient } from "@/utils/api-client";
import { SUPPORTED_LANGUAGES, THEME } from "@bujila/shared";
import { Audio } from "expo-av";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type Doc = {
  id: string;
  filename: string;
  mimeType?: string;
  pageCount: number;
  sourceUrl: string;
  pages: { pageNumber: number; extractedText: string }[];
};
type Explained = {
  explanation: string;
  romanizedText?: string | null;
  audioUrl?: string | null;
};
const modes = ["simple", "doubt", "long"] as const;
function playable(url?: string | null) {
  return url
    ?.replace(/^http:\/\/localhost:3000/, API_BASE)
    .replace(/^http:\/\/127\.0\.0\.1:3000/, API_BASE);
}

export default function ScannerScreen() {
  const [doc, setDoc] = useState<Doc | null>(null);
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState<(typeof modes)[number]>("simple");
  const [language, setLanguage] = useState("en-IN");
  const [roman, setRoman] = useState(false);
  const [answer, setAnswer] = useState<Explained | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  useEffect(
    () => () => {
      void sound?.unloadAsync();
    },
    [sound],
  );
  async function ingest(asset: {
    uri: string;
    name?: string;
    mimeType?: string;
    base64?: string;
  }) {
    setBusy(true);
    setError("");
    try {
      const base64 =
        asset.base64 ??
        (await FileSystem.readAsStringAsync(asset.uri, { encoding: "base64" }));
      const { data } = await apiClient.post<Doc>(
        "/api/studio/documents/ingest",
        {
          filename: asset.name ?? `scan-${Date.now()}.jpg`,
          mimeType: asset.mimeType ?? "image/jpeg",
          fileBase64: base64,
          language,
        },
      );
      setDoc(data);
      setPage(1);
      setAnswer(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not upload this file.");
    } finally {
      setBusy(false);
    }
  }
  async function chooseImage(camera: boolean) {
    const result = camera
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ["images"],
          base64: true,
          quality: 0.8,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          base64: true,
          quality: 0.8,
        });
    if (!result.canceled && result.assets[0])
      await ingest({
        uri: result.assets[0].uri,
        name: `photo-${Date.now()}.jpg`,
        mimeType: "image/jpeg",
        base64: result.assets[0].base64 ?? undefined,
      });
  }
  async function choosePdf() {
    const result = await DocumentPicker.getDocumentAsync({
      type: "application/pdf",
      copyToCacheDirectory: true,
    });
    if (!result.canceled && result.assets[0])
      await ingest({
        uri: result.assets[0].uri,
        name: result.assets[0].name,
        mimeType: result.assets[0].mimeType ?? "application/pdf",
      });
  }
  async function explain() {
    if (!doc) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await apiClient.post<Explained>(
        `/api/studio/documents/${doc.id}/pages/${page}/explain`,
        { mode, language, speaker: "advait" },
      );
      setAnswer(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not explain this page.");
    } finally {
      setBusy(false);
    }
  }
  async function play() {
    const uri = playable(answer?.audioUrl);
    if (!uri) return;
    await sound?.unloadAsync();
    const created = await Audio.Sound.createAsync({ uri });
    setSound(created.sound);
    await created.sound.playAsync();
  }
  return (
    <ScrollView contentContainerStyle={s.container}>
      <Text style={s.title}>Page by Page Scanner</Text>
      <Text style={s.sub}>
        Scan a textbook page or upload a PDF and learn one page at a time.
      </Text>
      <View style={s.row}>
        <Button label="Camera" onPress={() => void chooseImage(true)} />
        <Button label="Choose image" onPress={() => void chooseImage(false)} />
        <Button label="Choose PDF" onPress={() => void choosePdf()} />
      </View>
      {doc && (
        <>
          <Text style={s.file}>
            {doc.filename} · {doc.pageCount} page
            {doc.pageCount === 1 ? "" : "s"}
          </Text>
          {doc.mimeType?.startsWith("image/") && (
            <Image source={{ uri: doc.sourceUrl }} style={s.preview} />
          )}
          <View style={s.row}>
            <Button
              label="‹ Previous"
              disabled={page <= 1}
              onPress={() => {
                setPage(Math.max(1, page - 1));
                setAnswer(null);
              }}
            />
            <Text style={s.page}>
              Page {page} of {doc.pageCount}
            </Text>
            <Button
              label="Next ›"
              disabled={page >= doc.pageCount}
              onPress={() => {
                setPage(Math.min(doc.pageCount, page + 1));
                setAnswer(null);
              }}
            />
          </View>
          <Text style={s.label}>Explain mode</Text>
          <View style={s.row}>
            {modes.map((m) => (
              <Button
                key={m}
                label={m[0].toUpperCase() + m.slice(1)}
                active={mode === m}
                onPress={() => setMode(m)}
              />
            ))}
          </View>
          <Text style={s.label}>Language</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {SUPPORTED_LANGUAGES.map((l) => (
              <Button
                key={l.code}
                label={l.nativeLabel}
                active={language === l.code}
                onPress={() => {
                  setLanguage(l.code);
                  setAnswer(null);
                }}
              />
            ))}
          </ScrollView>
          <Button
            label={roman ? "Hide Romanized text" : "Show Romanized text"}
            active={roman}
            onPress={() => setRoman(!roman)}
          />
          <Button
            label="Explain this page"
            active
            onPress={() => void explain()}
          />
          {!!doc.pages.find((p) => p.pageNumber === page)?.extractedText && (
            <Text style={s.body}>
              {doc.pages.find((p) => p.pageNumber === page)?.extractedText}
            </Text>
          )}
          {answer && (
            <View style={s.answer}>
              <Text style={s.body}>{answer.explanation}</Text>
              {roman && !!answer.romanizedText && (
                <Text style={s.roman}>{answer.romanizedText}</Text>
              )}
              <Button
                label="▶ Play Bulbul narration"
                onPress={() => void play()}
              />
            </View>
          )}
        </>
      )}
      {busy && <ActivityIndicator color={THEME.primary} />}
      {!!error && <Text style={s.error}>{error}</Text>}
    </ScrollView>
  );
}
function Button({
  label,
  onPress,
  active,
  disabled,
}: {
  label: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      disabled={disabled}
      onPress={onPress}
      style={[s.button, active && s.buttonActive, disabled && { opacity: 0.4 }]}
    >
      <Text style={[s.buttonText, active && s.buttonTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}
const s = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 18,
    gap: 14,
    backgroundColor: THEME.outerBg,
  },
  title: { fontSize: 24, fontWeight: "900", color: THEME.text },
  sub: { color: THEME.muted },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  button: {
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#D8D5E8",
  },
  buttonActive: { backgroundColor: THEME.primary, borderColor: THEME.primary },
  buttonText: { color: THEME.text, fontWeight: "800" },
  buttonTextActive: { color: "#fff" },
  page: { fontWeight: "900", color: THEME.text },
  file: { fontWeight: "800", color: THEME.text },
  label: { fontWeight: "900", color: THEME.text },
  preview: {
    width: "100%",
    height: 200,
    resizeMode: "contain",
    backgroundColor: "#fff",
    borderRadius: 16,
  },
  body: { color: THEME.text, fontSize: 16, lineHeight: 24 },
  answer: { padding: 16, borderRadius: 18, backgroundColor: "#fff", gap: 12 },
  roman: { color: THEME.muted, fontSize: 15, lineHeight: 22 },
  error: { color: "#B42318", fontWeight: "700" },
});
