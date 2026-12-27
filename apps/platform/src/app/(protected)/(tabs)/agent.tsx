import { WhiteboardCanvas } from "@/components/whiteboard-canvas";
import { useBujilaStore } from "@/stores/use-bujila-store";
import {
  API_BASE,
  apiClient,
  getSessionCookieHeader,
} from "@/utils/api-client";
import {
  SUPPORTED_LANGUAGES,
  THEME,
  type WhiteboardBlock,
} from "@bujila/shared";
import { Audio, InterruptionModeAndroid } from "expo-av";
import { Link } from "expo-router";
import { Mic, Send, Square, Volume2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface ChatMessage {
  id: string;
  role: "user" | "guru";
  text: string;
  romanizedText?: string | null;
  whiteboardBlocks?: WhiteboardBlock[];
  audioUrl?: string | null;
}

const AGENT_TOPICS = [
  "How do rainbows form?",
  "Teach me Konnichiwa",
  "What is gravity?",
  "Explain 1/2 + 1/4",
];

function resolvePlayableUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url
    .replace(/^http:\/\/localhost:3000/, API_BASE)
    .replace(/^http:\/\/127\.0\.0\.1:3000/, API_BASE);
}

export default function AgentScreen() {
  const voiceLanguage = useBujilaStore((s) => s.voiceLanguage);
  const setPreferredLanguage = useBujilaStore((s) => s.setPreferredLanguage);
  const muted = useBujilaStore((s) => s.muted);

  const [agentState, setAgentState] = useState<
    "idle" | "listening" | "thinking" | "speaking"
  >("idle");
  const [autoListen, setAutoListen] = useState(false);
  const autoListenRef = useRef(false);
  autoListenRef.current = autoListen;
  const [input, setInput] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "guru",
      text: "Namaste! Tap the mic to speak or type any Science, Maths, or language question!",
    },
  ]);

  const scrollRef = useRef<ScrollView | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const bobAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (agentState === "idle") {
      bobAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: -5,
          duration: 600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [agentState, bobAnim]);

  useEffect(() => {
    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
      recordingRef.current?.stopAndUnloadAsync().catch(() => {});
    };
  }, []);

  async function playAgentAudio(audioUrl: string | null | undefined) {
    const playable = resolvePlayableUrl(audioUrl);
    if (!playable || muted) return;
    try {
      await Audio.setIsEnabledAsync(true);
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
      if (soundRef.current) {
        await soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }
      const { sound } = await Audio.Sound.createAsync({ uri: playable });
      soundRef.current = sound;
      sound.setOnPlaybackStatusUpdate((status) => {
        if (!status.isLoaded) return;
        if (status.didJustFinish) {
          setAgentState("idle");
          if (autoListenRef.current) {
            setTimeout(() => {
              void startListening();
            }, 400);
          }
        }
      });
      await sound.setVolumeAsync(1.0);
      setAgentState("speaking");
      await sound.playAsync();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Audio error";
      setErrorMsg(
        msg.includes("AudioFocusNotAcquiredException")
          ? "Audio blocked by active call on phone"
          : msg,
      );
      setAgentState("idle");
    }
  }

  async function handleAskText(promptText: string) {
    const clean = promptText.trim();
    if (!clean || agentState === "thinking") return;
    setErrorMsg("");
    setInput("");
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: clean,
    };
    const streamMsgId = `g-${Date.now() + 1}`;
    const nextHistory = [...messages, userMsg];
    setMessages([...nextHistory, { id: streamMsgId, role: "guru", text: "" }]);
    setAgentState("thinking");

    try {
      const cookieHeader = await getSessionCookieHeader();
      const doneData = await new Promise<{
        replyText: string;
        romanizedText?: string | null;
        whiteboardBlocks?: WhiteboardBlock[];
        audioUrl?: string | null;
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", `${API_BASE}/api/playback/agent-stream`);
        xhr.setRequestHeader("Content-Type", "application/json");
        if (cookieHeader) {
          xhr.setRequestHeader("Cookie", cookieHeader);
        }
        let processedLen = 0;
        let streamedText = "";
        let finalPayload: {
          replyText: string;
          romanizedText?: string | null;
          whiteboardBlocks?: WhiteboardBlock[];
          audioUrl?: string | null;
        } | null = null;

        const consumeChunk = () => {
          const chunk = xhr.responseText.slice(processedLen);
          processedLen = xhr.responseText.length;
          for (const raw of chunk.split("\n")) {
            const line = raw.trim();
            if (!line) continue;
            try {
              const evt = JSON.parse(line) as {
                type: string;
                text?: string;
                replyText?: string;
                romanizedText?: string | null;
                whiteboardBlocks?: WhiteboardBlock[];
                audioUrl?: string | null;
                error?: string;
              };
              if (evt.type === "delta" && evt.text) {
                streamedText += evt.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === streamMsgId ? { ...m, text: streamedText } : m,
                  ),
                );
              } else if (evt.type === "done") {
                finalPayload = {
                  replyText: evt.replyText ?? streamedText,
                  romanizedText: evt.romanizedText,
                  whiteboardBlocks: evt.whiteboardBlocks,
                  audioUrl: evt.audioUrl,
                };
              } else if (evt.type === "error") {
                reject(new Error(evt.error ?? "Streaming failed"));
              }
            } catch {
              // Wait for complete NDJSON line
            }
          }
        };

        xhr.onprogress = consumeChunk;
        xhr.onload = () => {
          consumeChunk();
          if (xhr.status >= 200 && xhr.status < 300 && finalPayload) {
            resolve(finalPayload);
          } else {
            reject(new Error(`HTTP ${xhr.status}`));
          }
        };
        xhr.onerror = () => reject(new Error("Network error during stream"));
        xhr.send(
          JSON.stringify({
            message: clean,
            language: voiceLanguage,
            history: nextHistory.slice(-6).map((m) => ({
              role: m.role,
              text: m.text,
            })),
          }),
        );
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === streamMsgId
            ? {
                ...m,
                text: doneData.replyText,
                romanizedText: doneData.romanizedText,
                whiteboardBlocks: doneData.whiteboardBlocks,
                audioUrl: doneData.audioUrl,
              }
            : m,
        ),
      );

      if (doneData.audioUrl && !muted) {
        await playAgentAudio(doneData.audioUrl);
      } else {
        setAgentState("idle");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reach agent");
      setAgentState("idle");
    }
  }

  async function toggleMic() {
    setErrorMsg("");
    if (agentState === "listening" && recordingRef.current) {
      setAgentState("thinking");
      try {
        await recordingRef.current.stopAndUnloadAsync();
        const uri = recordingRef.current.getURI();
        recordingRef.current = null;
        if (!uri) {
          setErrorMsg("No audio recorded");
          setAgentState("idle");
          return;
        }
        const form = new FormData();
        form.append("audio", {
          uri,
          name: "voice.m4a",
          type: "audio/m4a",
        } as unknown as Blob);
        form.append("language", voiceLanguage);
        form.append(
          "history",
          JSON.stringify(
            messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          ),
        );

        const { data } = await apiClient.post<{
          transcript: string;
          replyText: string;
          romanizedText?: string | null;
          whiteboardBlocks?: WhiteboardBlock[];
          audioUrl?: string | null;
        }>("/api/playback/agent-voice", form, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        setMessages((prev) => [
          ...prev,
          { id: `u-${Date.now()}`, role: "user", text: data.transcript },
          {
            id: `g-${Date.now() + 1}`,
            role: "guru",
            text: data.replyText,
            romanizedText: data.romanizedText,
            whiteboardBlocks: data.whiteboardBlocks,
            audioUrl: data.audioUrl,
          },
        ]);

        if (data.audioUrl && !muted) {
          await playAgentAudio(data.audioUrl);
        } else {
          setAgentState("idle");
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Voice transcription failed",
        );
        setAgentState("idle");
      }
      return;
    }

    await startListening();
  }

  async function startListening() {
    try {
      await soundRef.current?.stopAsync().catch(() => {});
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg("Microphone permission is required to talk to Bujila.");
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      recordingRef.current = recording;
      setAgentState("listening");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not start microphone",
      );
      setAgentState("idle");
    }
  }

  const mascotSource =
    agentState === "listening"
      ? require("@bujila/assets/mascot/bujila/poses/bujila-waving.png")
      : agentState === "thinking"
        ? require("@bujila/assets/mascot/bujila/poses/bujila-thinking.png")
        : agentState === "speaking"
          ? require("@bujila/assets/mascot/bujila/poses/bujila-celebrating.png")
          : require("@bujila/assets/mascot/bujila/poses/bujila-speaking.png");

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <Link
        href="/(protected)/scanner"
        style={{
          color: THEME.primary,
          fontWeight: "900",
          paddingHorizontal: 16,
          paddingTop: 8,
        }}
      >
        📷 Scan homework / solve a doubt
      </Link>
      <Link
        href="/(protected)/studio"
        style={{
          color: THEME.primary,
          fontWeight: "900",
          paddingHorizontal: 16,
          paddingTop: 8,
        }}
      >
        Ask a regional doubt
      </Link>
      {/* Language Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.langRow}
      >
        {SUPPORTED_LANGUAGES.map((lang) => {
          const active = voiceLanguage === lang.code;
          return (
            <TouchableOpacity
              key={lang.code}
              onPress={() => setPreferredLanguage(lang.code)}
              style={[styles.langChip, active && styles.langChipActive]}
            >
              <Text
                style={[styles.langChipText, active && { color: "#FFFFFF" }]}
              >
                {lang.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Live Voice Agent Card */}
      <View style={styles.agentCard}>
        <Animated.View
          style={{
            width: 64,
            height: 64,
            transform: [{ translateY: bobAnim }],
          }}
        >
          <Image
            source={mascotSource}
            style={{ width: "100%", height: "100%" }}
            resizeMode="contain"
          />
        </Animated.View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor:
                    agentState === "listening"
                      ? THEME.coral
                      : agentState === "speaking"
                        ? THEME.successEdge
                        : agentState === "thinking"
                          ? THEME.yellow
                          : THEME.muted,
                },
              ]}
            />
            <Text style={styles.agentTitle}>Bujila Voice Agent</Text>
          </View>
          <Text style={styles.agentSub}>
            {agentState === "listening"
              ? "Listening... tap Stop when done!"
              : agentState === "thinking"
                ? "Thinking via Sarvam 105B..."
                : agentState === "speaking"
                  ? "Speaking via Bulbul v3..."
                  : "Tap the mic or type any question"}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setAutoListen((v) => !v)}
          style={[
            styles.autoListenBtn,
            autoListen && styles.autoListenBtnActive,
          ]}
        >
          <Text
            style={[styles.autoListenText, autoListen && { color: "#FFFFFF" }]}
          >
            {autoListen ? "Auto: ON" : "Auto: OFF"}
          </Text>
        </TouchableOpacity>
      </View>

      {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

      {/* Chat Thread */}
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.chatList}
        onContentSizeChange={() =>
          scrollRef.current?.scrollToEnd({ animated: true })
        }
      >
        {messages.map((m) => (
          <View
            key={m.id}
            style={[
              styles.bubble,
              m.role === "user" ? styles.userBubble : styles.guruBubble,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                m.role === "user" && { color: "#FFFFFF" },
              ]}
            >
              {m.text}
            </Text>
            {m.romanizedText ? (
              <Text style={styles.romanText}>({m.romanizedText})</Text>
            ) : null}
            {m.whiteboardBlocks && m.whiteboardBlocks.length > 0 ? (
              <View style={styles.miniBoardWrap}>
                <WhiteboardCanvas
                  blocks={m.whiteboardBlocks}
                  currentMs={5000}
                />
              </View>
            ) : null}
            {m.audioUrl ? (
              <TouchableOpacity
                onPress={() => void playAgentAudio(m.audioUrl)}
                style={styles.replayRow}
              >
                <Volume2 size={14} color={THEME.primary} />
                <Text style={styles.replayText}>Replay Voice</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ))}
        {agentState === "thinking" && (
          <View style={[styles.bubble, styles.guruBubble]}>
            <ActivityIndicator size="small" color={THEME.primary} />
          </View>
        )}
      </ScrollView>

      {/* Quick Topic Chips */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ flexGrow: 0 }}
        contentContainerStyle={styles.topicRow}
      >
        {AGENT_TOPICS.map((topic) => (
          <TouchableOpacity
            key={topic}
            onPress={() => void handleAskText(topic)}
            style={styles.topicChip}
          >
            <Text style={styles.topicText}>{topic}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Input + 1-Tap Voice Mic */}
      <View style={styles.inputRow}>
        <TouchableOpacity
          onPress={() => void toggleMic()}
          disabled={agentState === "thinking"}
          style={[
            styles.micBtn,
            agentState === "listening" && styles.micBtnActive,
          ]}
        >
          {agentState === "listening" ? (
            <Square size={18} color="#FFFFFF" />
          ) : (
            <Mic size={18} color="#FFFFFF" />
          )}
        </TouchableOpacity>
        <TextInput
          style={styles.textInput}
          value={input}
          onChangeText={setInput}
          placeholder="Ask Bujila anything..."
          onSubmitEditing={() => void handleAskText(input)}
        />
        <TouchableOpacity
          onPress={() => void handleAskText(input)}
          disabled={!input.trim() || agentState === "thinking"}
          style={styles.sendBtn}
        >
          <Send size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.outerBg,
    padding: 14,
    gap: 10,
  },
  langRow: { gap: 8, paddingVertical: 2 },
  langChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  langChipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  langChipText: { fontSize: 12, fontWeight: "800", color: THEME.text },
  agentCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  agentTitle: { fontSize: 16, fontWeight: "900", color: THEME.text },
  agentSub: { fontSize: 12, fontWeight: "700", color: THEME.muted },
  autoListenBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.bg,
  },
  autoListenBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  autoListenText: { fontSize: 11, fontWeight: "800", color: THEME.text },
  miniBoardWrap: { marginTop: 6, width: 260 },
  errorText: {
    color: THEME.danger,
    backgroundColor: THEME.dangerBg,
    padding: 8,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: "700",
  },
  chatList: { gap: 10, paddingVertical: 4 },
  bubble: {
    maxWidth: "85%",
    padding: 12,
    borderRadius: 18,
    gap: 4,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: THEME.primary,
  },
  guruBubble: {
    alignSelf: "flex-start",
    backgroundColor: THEME.bg,
    borderWidth: 2,
    borderColor: THEME.track,
  },
  bubbleText: { fontSize: 14, fontWeight: "700", color: THEME.text },
  romanText: { fontSize: 12, fontWeight: "700", color: THEME.primary },
  replayRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  replayText: { fontSize: 12, fontWeight: "800", color: THEME.primary },
  topicRow: { gap: 8 },
  topicChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FEF3C7",
    borderWidth: 2,
    borderColor: "#FCD34D",
  },
  topicText: { fontSize: 12, fontWeight: "800", color: "#92400E" },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  micBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  micBtnActive: { backgroundColor: THEME.danger },
  textInput: {
    flex: 1,
    height: 46,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.bg,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: "600",
    color: THEME.text,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: THEME.primary,
    alignItems: "center",
    justifyContent: "center",
  },
});
