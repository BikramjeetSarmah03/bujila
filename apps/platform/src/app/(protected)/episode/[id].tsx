import { DrawingPad } from "@/components/drawing-pad";
import { MascotAvatar } from "@/components/mascot-avatar";
import { WhiteboardCanvas } from "@/components/whiteboard-canvas";
import { useBujilaStore } from "@/stores/use-bujila-store";
import { API_BASE, apiClient, mobileFetch } from "@/utils/api-client";
import {
  type EpisodeStepDto,
  type RaiseHandResponse,
  SUPPORTED_LANGUAGES,
  THEME,
  type TeachPipResponse,
} from "@bujila/shared";
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { Audio, InterruptionModeAndroid } from "expo-av";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  Globe,
  Hand,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface EpisodeDetailResponse {
  episode: {
    id: string;
    title: string;
    storyHook: string;
    pipPrompt: string;
    drawPrompt: string;
    drawExpectedLabels: string[];
    recapBullets: string[];
    language: string;
    sourceRef: string;
    steps: Array<
      EpisodeStepDto & {
        romanizedText?: string | null;
        englishText?: string | null;
      }
    >;
    quizQuestions: Array<{
      id: string;
      prompt: string;
      options: string[];
      hint: string;
    }>;
    progress: { lastStepOrder: number; pausedAtMs: number } | null;
  };
}

type StageMode = "lesson" | "teach_pip" | "draw" | "quiz" | "complete";

function resolvePlayableUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url
    .replace(/^http:\/\/localhost:3000/, API_BASE)
    .replace(/^http:\/\/127\.0\.0\.1:3000/, API_BASE);
}

export default function EpisodePlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const textLanguage = useBujilaStore((s) => s.textLanguage);
  const voiceLanguage = useBujilaStore((s) => s.voiceLanguage);
  const setTextLanguage = useBujilaStore((s) => s.setTextLanguage);
  const setVoiceLanguage = useBujilaStore((s) => s.setVoiceLanguage);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [langModalTarget, setLangModalTarget] = useState<"text" | "voice">(
    "text",
  );

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["episode", id, textLanguage, voiceLanguage],
    queryFn: () =>
      mobileFetch<EpisodeDetailResponse>(
        `/api/courses/episodes/${id}?textLang=${encodeURIComponent(textLanguage)}&voiceLang=${encodeURIComponent(voiceLanguage)}`,
      ),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });

  const ep = data?.episode;
  const [stageMode, setStageMode] = useState<StageMode>("lesson");
  const [stepIdx, setStepIdx] = useState(0);
  const [currentMs, setCurrentMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const speed = useBujilaStore((s) => s.speed);
  const muted = useBujilaStore((s) => s.muted);
  const cycleSpeed = useBujilaStore((s) => s.cycleSpeed);
  const simplerMode = useBujilaStore((s) => s.simplerMode);
  const toggleSimplerMode = useBujilaStore((s) => s.toggleSimplerMode);

  // Raise Hand modal
  const [doubtOpen, setDoubtOpen] = useState(false);
  const [doubtText, setDoubtText] = useState("");
  const [doubtReply, setDoubtReply] = useState<RaiseHandResponse | null>(null);

  // Report modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportDesc, setReportDesc] = useState("");

  // Teach Pip
  const [pipInput, setPipInput] = useState("");
  const [pipResult, setPipResult] = useState<TeachPipResponse | null>(null);

  // Draw feedback
  const [drawFeedback, setDrawFeedback] = useState<{
    score: number;
    feedback: string;
  } | null>(null);

  // Quiz
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>(
    {},
  );
  const [quizResult, setQuizResult] = useState<{
    quizScore: number;
    xpEarned: number;
    streakDays: number;
    results: Array<{
      questionId: string;
      correct: boolean;
      explanation: string;
    }>;
  } | null>(null);

  const soundRef = useRef<Audio.Sound | null>(null);
  const replySoundRef = useRef<Audio.Sound | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const [audioStatus, setAudioStatus] = useState<string>("");
  const [audioDurationMs, setAudioDurationMs] = useState<number>(0);
  const timelineWidthRef = useRef<number>(280);
  const mascotX = useRef(new Animated.Value(0)).current;
  const mascotY = useRef(new Animated.Value(0)).current;
  const mascotBob = useRef(new Animated.Value(0)).current;
  const mascotScale = useRef(new Animated.Value(1)).current;
  const mascotTilt = useRef(new Animated.Value(0)).current;
  const [emotionIdx, setEmotionIdx] = useState(0);

  useEffect(() => {
    if (!isPlaying || stageMode !== "lesson") return;
    const timer = setInterval(() => {
      setEmotionIdx((i) => (i + 1) % 5);
    }, 3800);
    return () => clearInterval(timer);
  }, [isPlaying, stageMode]);

  useEffect(() => {
    const spots = [
      { x: 0, y: 0 },
      { x: 55, y: -6 },
      { x: 115, y: 0 },
      { x: 30, y: -12 },
    ];
    const target = spots[stepIdx % spots.length] ?? { x: 0, y: 0 };
    const easing = Easing.inOut(Easing.ease);
    Animated.parallel([
      Animated.timing(mascotX, {
        toValue: target.x,
        duration: 1500,
        easing,
        useNativeDriver: true,
      }),
      Animated.timing(mascotY, {
        toValue: target.y,
        duration: 1500,
        easing,
        useNativeDriver: true,
      }),
    ]).start();
  }, [stepIdx, mascotX, mascotY]);

  useEffect(() => {
    if (!isPlaying || stageMode !== "lesson") {
      mascotBob.setValue(0);
      mascotScale.setValue(1);
      mascotTilt.setValue(0);
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    const loop = Animated.loop(
      Animated.parallel([
        Animated.sequence([
          Animated.timing(mascotBob, {
            toValue: -5,
            duration: 1400,
            easing: ease,
            useNativeDriver: true,
          }),
          Animated.timing(mascotBob, {
            toValue: 0,
            duration: 1400,
            easing: ease,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(mascotScale, {
            toValue: 1.03,
            duration: 1400,
            easing: ease,
            useNativeDriver: true,
          }),
          Animated.timing(mascotScale, {
            toValue: 0.99,
            duration: 1400,
            easing: ease,
            useNativeDriver: true,
          }),
        ]),
        Animated.sequence([
          Animated.timing(mascotTilt, {
            toValue: 0.5,
            duration: 1400,
            easing: ease,
            useNativeDriver: true,
          }),
          Animated.timing(mascotTilt, {
            toValue: -0.5,
            duration: 1400,
            easing: ease,
            useNativeDriver: true,
          }),
        ]),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isPlaying, stageMode, mascotBob, mascotScale, mascotTilt]);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const stepIdxRef = useRef(stepIdx);
  stepIdxRef.current = stepIdx;
  const stepsLenRef = useRef(ep?.steps.length ?? 0);
  stepsLenRef.current = ep?.steps.length ?? 0;
  const [recordingFor, setRecordingFor] = useState<"doubt" | "pip" | null>(
    null,
  );
  const [transcribing, setTranscribing] = useState(false);

  async function playRemoteVoice(audioUrl: string | null | undefined) {
    const playable = resolvePlayableUrl(audioUrl);
    if (!playable) return;
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });
      if (replySoundRef.current) {
        await replySoundRef.current.unloadAsync();
        replySoundRef.current = null;
      }
      const { sound } = await Audio.Sound.createAsync(
        { uri: playable },
        { shouldPlay: true },
      );
      replySoundRef.current = sound;
    } catch {
      // Non-blocking fallback if audio playback fails
    }
  }

  async function toggleMicRecording(target: "doubt" | "pip") {
    if (recordingFor === target && recordingRef.current) {
      setRecordingFor(null);
      setTranscribing(true);
      try {
        await recordingRef.current.stopAndUnloadAsync();
        const uri = recordingRef.current.getURI();
        recordingRef.current = null;
        if (uri && ep) {
          const form = new FormData();
          form.append("audio", {
            uri,
            name: "voice.m4a",
            type: "audio/m4a",
          } as unknown as Blob);
          form.append("language", voiceLanguage);
          if (target === "doubt") {
            const { data: res } = await apiClient.post<{
              transcript: string;
            }>("/api/playback/transcribe", form, {
              headers: { "Content-Type": "multipart/form-data" },
            });
            if (res.transcript) {
              setDoubtText((prev) =>
                prev ? `${prev} ${res.transcript}` : res.transcript,
              );
            } else {
              setAudioStatus("Mic: no speech heard");
            }
          } else {
            const { data: res } = await apiClient.post<{
              cleanText: string;
            }>("/api/playback/dictate", form, {
              headers: { "Content-Type": "multipart/form-data" },
            });
            if (res.cleanText) {
              setPipInput((prev) =>
                prev ? `${prev} ${res.cleanText}` : res.cleanText,
              );
            } else {
              setAudioStatus("Mic: no speech heard");
            }
          }
        }
      } catch (err) {
        console.warn("[Mic STT] Error:", err);
      } finally {
        setTranscribing(false);
      }
      return;
    }

    try {
      const perm = await Audio.requestPermissionsAsync();
      if (!perm.granted) return;
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      recordingRef.current = recording;
      setRecordingFor(target);
      if (target === "doubt") setIsPlaying(false);
    } catch {
      setRecordingFor(null);
    }
  }

  const step = ep?.steps[stepIdx];

  // Sync timer for whiteboard & captions (auto-advances when no audio is active)
  useEffect(() => {
    if (stageMode !== "lesson" || !isPlaying || !step) return;
    const interval = setInterval(() => {
      if (soundRef.current) return; // Audio playback drives currentMs & auto-advance
      setCurrentMs((prev) => {
        const next = prev + 100 * speed;
        if (next >= step.durationMs) {
          if (stepIdxRef.current + 1 < stepsLenRef.current) {
            setStepIdx(stepIdxRef.current + 1);
            return 0;
          }
          setIsPlaying(false);
          return step.durationMs;
        }
        return next;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [stageMode, isPlaying, step, speed]);

  const stepAudioUrl = step?.audioUrl ?? null;

  // Load step audio when step or stage changes
  useEffect(() => {
    let mounted = true;
    async function loadAudio() {
      if (soundRef.current) {
        await soundRef.current.unloadAsync().catch(() => {});
        soundRef.current = null;
      }
      const playableUrl = resolvePlayableUrl(stepAudioUrl);
      if (!playableUrl || stageMode !== "lesson") {
        setAudioStatus("");
        return;
      }
      try {
        setAudioStatus("Loading voice...");
        await Audio.setIsEnabledAsync(true);
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
          staysActiveInBackground: false,
          interruptionModeAndroid: InterruptionModeAndroid.DuckOthers,
          shouldDuckAndroid: true,
          playThroughEarpieceAndroid: false,
        });
        const { sound } = await Audio.Sound.createAsync({ uri: playableUrl });
        if (!mounted) {
          await sound.unloadAsync().catch(() => {});
          return;
        }
        soundRef.current = sound;
        sound.setOnPlaybackStatusUpdate((status) => {
          if (!mounted || !status.isLoaded) return;
          if (
            typeof status.durationMillis === "number" &&
            status.durationMillis > 0
          ) {
            setAudioDurationMs(status.durationMillis);
          }
          if (typeof status.positionMillis === "number") {
            setCurrentMs(status.positionMillis);
          }
          if (status.didJustFinish) {
            if (stepIdxRef.current + 1 < stepsLenRef.current) {
              setStepIdx(stepIdxRef.current + 1);
              setCurrentMs(0);
            } else {
              setIsPlaying(false);
              setAudioStatus("Finished");
            }
          }
        });
        await sound.setVolumeAsync(1.0);
        await sound.setIsMutedAsync(mutedRef.current).catch(() => {});
        if (speedRef.current !== 1) {
          await sound.setRateAsync(speedRef.current, true).catch(() => {});
        }
        if (isPlayingRef.current) {
          try {
            await sound.playAsync();
          } catch {
            await new Promise<void>((r) => setTimeout(r, 300));
            await sound.playAsync();
          }
          setAudioStatus("Speaking");
        } else {
          setAudioStatus("Paused");
        }
      } catch (err) {
        console.warn("[Audio] Playback error for", playableUrl, err);
        const msg = err instanceof Error ? err.message : "failed";
        setAudioStatus(
          msg.includes("AudioFocusNotAcquiredException")
            ? "Audio blocked by active call"
            : `Audio err: ${msg}`,
        );
      }
    }
    loadAudio();
    return () => {
      mounted = false;
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, [stepAudioUrl, stageMode]);

  // Sync play/pause, mute, and playback speed with the loaded sound
  useEffect(() => {
    const sound = soundRef.current;
    if (!sound) return;
    sound.setIsMutedAsync(muted).catch(() => {});
    sound.setRateAsync(speed, true).catch(() => {});
    if (isPlaying) {
      sound.playAsync().catch(() => {});
    } else {
      sound.pauseAsync().catch(() => {});
    }
  }, [isPlaying, speed, muted]);

  const raiseHandMutation = useMutation({
    mutationFn: () => {
      if (!ep) throw new Error("Episode not loaded");
      return mobileFetch<RaiseHandResponse>("/api/playback/raise-hand", {
        method: "POST",
        body: JSON.stringify({
          episodeId: ep.id,
          stepOrder: step?.stepOrder ?? 1,
          pausedAtMs: Math.round(currentMs),
          questionText: doubtText,
          language: ep.language,
          explainSimpler: simplerMode,
        }),
      });
    },
    onSuccess: (res) => {
      setDoubtReply(res);
      void playRemoteVoice(res.audioUrl);
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
  });

  const teachPipMutation = useMutation({
    mutationFn: () => {
      if (!ep) throw new Error("Episode not loaded");
      return mobileFetch<TeachPipResponse>("/api/playback/teach-pip", {
        method: "POST",
        body: JSON.stringify({
          episodeId: ep.id,
          explanationText: pipInput,
          language: ep.language,
        }),
      });
    },
    onSuccess: (res) => {
      setPipResult(res);
      void playRemoteVoice(res.audioUrl);
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
    },
  });

  const drawMutation = useMutation({
    mutationFn: (payload: { strokeCount: number; labelsUsed: string[] }) => {
      if (!ep) throw new Error("Episode not loaded");
      return mobileFetch<{ score: number; feedback: string }>(
        "/api/playback/draw-feedback",
        {
          method: "POST",
          body: JSON.stringify({
            episodeId: ep.id,
            ...payload,
          }),
        },
      );
    },
    onSuccess: (res) => setDrawFeedback(res),
  });

  const quizMutation = useMutation({
    mutationFn: () => {
      if (!ep) throw new Error("Episode not loaded");
      return mobileFetch<{
        quizScore: number;
        xpEarned: number;
        streakDays: number;
        results: Array<{
          questionId: string;
          correct: boolean;
          explanation: string;
        }>;
      }>("/api/playback/quiz-submit", {
        method: "POST",
        body: JSON.stringify({
          episodeId: ep.id,
          answers: ep.quizQuestions.map((q) => ({
            questionId: q.id,
            selectedIndex: answers[q.id] ?? 0,
          })),
        }),
      });
    },
    onSuccess: (res) => {
      setQuizResult(res);
      setStageMode("complete");
      queryClient.invalidateQueries({ queryKey: ["learner-me"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      queryClient.invalidateQueries({ queryKey: ["saved-notes"] });
    },
  });

  const reportMutation = useMutation({
    mutationFn: () => {
      if (!ep) throw new Error("Episode not loaded");
      return mobileFetch("/api/playback/report", {
        method: "POST",
        body: JSON.stringify({
          episodeId: ep.id,
          stepId: step?.id,
          category: "factual_error",
          description: reportDesc,
        }),
      });
    },
    onSuccess: () => {
      setReportOpen(false);
      setReportDesc("");
    },
  });

  const effectiveDurationMs = Math.max(
    1000,
    audioDurationMs || step?.durationMs || 8000,
  );

  function seekToRatio(ratio: number) {
    const clamped = Math.max(0, Math.min(1, ratio));
    const targetMs = Math.round(clamped * effectiveDurationMs);
    setCurrentMs(targetMs);
    soundRef.current?.setPositionAsync(targetMs).catch(() => {});
  }

  const timelineResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (evt) => {
      seekToRatio(evt.nativeEvent.locationX / timelineWidthRef.current);
    },
    onPanResponderMove: (evt) => {
      seekToRatio(evt.nativeEvent.locationX / timelineWidthRef.current);
    },
  });

  if (isLoading || !ep) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </View>
    );
  }

  const activeCaption =
    step?.captions.find((c) => currentMs >= c.startMs && currentMs <= c.endMs)
      ?.text ?? (simplerMode ? step?.simplerText : step?.narrationText);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.headerIconBtn}
        >
          <ChevronLeft size={18} color={THEME.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.epTitle} numberOfLines={1}>
            {ep.title}
          </Text>
          {stageMode === "lesson" && step && (
            <Text style={styles.stepSub} numberOfLines={1}>
              Step {step.stepOrder} of {ep.steps.length} • {step.title}
            </Text>
          )}
        </View>
        <TouchableOpacity
          onPress={() => setReportOpen(true)}
          style={styles.headerReportBtn}
        >
          <Flag size={14} color={THEME.danger} />
        </TouchableOpacity>
      </View>

      <View style={styles.subHeaderRow}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${
                  stageMode === "lesson" && step
                    ? Math.round((step.stepOrder / ep.steps.length) * 100)
                    : 100
                }%`,
              },
            ]}
          />
        </View>
        <TouchableOpacity
          style={styles.headerChip}
          onPress={() => setLangModalOpen(true)}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Globe size={12} color={THEME.primary} />
            <Text style={styles.headerChipText}>
              {textLanguage.split("-")[0]?.toUpperCase() ?? "EN"}/
              {voiceLanguage.split("-")[0]?.toUpperCase() ?? "EN"}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.headerChip} onPress={cycleSpeed}>
          <Text style={styles.headerChipText}>{speed}x</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.headerChip, simplerMode && styles.ctrlActive]}
          onPress={toggleSimplerMode}
        >
          <Text
            style={[styles.headerChipText, simplerMode && { color: "#FFFFFF" }]}
          >
            Simpler
          </Text>
        </TouchableOpacity>
      </View>

      {stageMode === "lesson" && step && (
        <View style={styles.section}>
          <View style={styles.whiteboardWrap}>
            <WhiteboardCanvas
              blocks={step.whiteboardBlocks}
              currentMs={currentMs}
            />
            <Animated.View
              style={[
                styles.boardTeacher,
                {
                  transform: [
                    { translateX: mascotX },
                    { translateY: Animated.add(mascotY, mascotBob) },
                    { scale: mascotScale },
                    {
                      rotate: mascotTilt.interpolate({
                        inputRange: [-1, 1],
                        outputRange: ["-5deg", "5deg"],
                      }),
                    },
                  ],
                },
              ]}
            >
              <Image
                source={
                  !isPlaying
                    ? require("@bujila/assets/mascot/bujila/poses/bujila-teaching-chalk.png")
                    : emotionIdx === 0
                      ? require("@bujila/assets/mascot/bujila/poses/bujila-speaking.png")
                      : emotionIdx === 1
                        ? require("@bujila/assets/mascot/bujila/poses/bujila-pointing.png")
                        : emotionIdx === 2
                          ? require("@bujila/assets/mascot/bujila/poses/bujila-curious.png")
                          : emotionIdx === 3
                            ? require("@bujila/assets/mascot/bujila/poses/bujila-celebrating.png")
                            : require("@bujila/assets/mascot/bujila/poses/bujila-waving.png")
                }
                style={{ width: "100%", height: "100%" }}
                resizeMode="contain"
              />
            </Animated.View>
          </View>

          <View style={styles.captionBox}>
            <View style={styles.captionLangRow}>
              <Text style={styles.captionLangTag}>
                TEXT:{" "}
                {SUPPORTED_LANGUAGES.find((l) => l.code === textLanguage)
                  ?.nativeLabel ?? textLanguage}
              </Text>
              {isFetching ? (
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
                >
                  <ActivityIndicator size="small" color={THEME.primary} />
                  <Text style={styles.captionLangTag}>Updating...</Text>
                </View>
              ) : (
                <Text style={styles.captionLangTag}>
                  VOICE:{" "}
                  {SUPPORTED_LANGUAGES.find((l) => l.code === voiceLanguage)
                    ?.nativeLabel ?? voiceLanguage}
                </Text>
              )}
            </View>
            <Text style={styles.captionText}>{activeCaption}</Text>
            {step.romanizedText ? (
              <Text style={styles.captionSubText}>({step.romanizedText})</Text>
            ) : null}
            {step.englishText && textLanguage !== "en-IN" ? (
              <Text style={styles.captionEnText}>[{step.englishText}]</Text>
            ) : null}
          </View>

          {/* Interactive Timeline Scrubber */}
          <View style={styles.timelineWrap}>
            <Text style={styles.timeText}>
              {(currentMs / 1000).toFixed(1)}s
            </Text>
            <View
              style={styles.timelineTrack}
              onLayout={(e) => {
                timelineWidthRef.current = Math.max(
                  80,
                  e.nativeEvent.layout.width,
                );
              }}
              {...timelineResponder.panHandlers}
            >
              <View
                style={[
                  styles.timelineFill,
                  {
                    width: `${Math.min(
                      100,
                      Math.round((currentMs / effectiveDurationMs) * 100),
                    )}%`,
                  },
                ]}
              />
              <View
                style={[
                  styles.timelineThumb,
                  {
                    left: `${Math.min(
                      96,
                      Math.max(
                        0,
                        Math.round((currentMs / effectiveDurationMs) * 100) - 2,
                      ),
                    )}%`,
                  },
                ]}
              />
            </View>
            <Text style={styles.timeText}>
              {(effectiveDurationMs / 1000).toFixed(1)}s
            </Text>
          </View>

          <View style={styles.controlsRow}>
            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={() => {
                if (currentMs >= step.durationMs) setCurrentMs(0);
                setIsPlaying((p) => !p);
              }}
            >
              {isPlaying ? (
                <Pause size={16} color={THEME.primary} />
              ) : (
                <Play size={16} color={THEME.primary} fill={THEME.primary} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.ctrlBtn}
              onPress={() => {
                setCurrentMs(0);
                setIsPlaying(true);
              }}
            >
              <RotateCcw size={16} color={THEME.text} />
            </TouchableOpacity>

            {audioStatus ? (
              <View style={styles.audioBadge}>
                <Volume2 size={14} color={THEME.primary} />
                <Text style={styles.audioBadgeText} numberOfLines={1}>
                  {audioStatus}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.raiseHandBtn}
              onPress={() => {
                setIsPlaying(false);
                setDoubtReply(null);
                setDoubtOpen(true);
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <Hand size={16} color={THEME.text} />
                <Text style={styles.raiseHandText}>Raise Hand</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.nextBtn}
              onPress={() => {
                if (stepIdx + 1 < ep.steps.length) {
                  setStepIdx(stepIdx + 1);
                  setCurrentMs(0);
                  setIsPlaying(true);
                } else {
                  setIsPlaying(false);
                  setStageMode("teach_pip");
                }
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                <Text style={styles.nextText}>
                  {stepIdx + 1 < ep.steps.length ? "Next Step" : "Teach Pip"}
                </Text>
                <ChevronRight size={16} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {stageMode === "teach_pip" && (
        <View style={styles.section}>
          <MascotAvatar
            character="pip"
            status="listening"
            subtitle={ep.pipPrompt}
          />
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Explain it to Pip in your own words
            </Text>
            <TextInput
              style={styles.textArea}
              multiline
              numberOfLines={4}
              value={pipInput}
              onChangeText={setPipInput}
              placeholder="Tap the mic to speak, or type your explanation..."
            />
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[
                  styles.ctrlBtn,
                  recordingFor === "pip" && {
                    borderColor: "#E11D48",
                    backgroundColor: "#FFF1F2",
                  },
                ]}
                onPress={() => void toggleMicRecording("pip")}
                disabled={transcribing}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  {recordingFor === "pip" ? (
                    <Square size={15} color="#E11D48" />
                  ) : (
                    <Mic size={15} color="#4F46E5" />
                  )}
                  <Text style={styles.ctrlText}>
                    {recordingFor === "pip"
                      ? "Stop & Transcribe"
                      : transcribing
                        ? "Transcribing..."
                        : "Speak to Pip"}
                  </Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={() => teachPipMutation.mutate()}
                disabled={
                  teachPipMutation.isPending || pipInput.trim().length < 5
                }
              >
                <Text style={styles.nextText}>
                  {teachPipMutation.isPending
                    ? "Pip is listening..."
                    : "Send to Pip"}
                </Text>
              </TouchableOpacity>
            </View>

            {pipResult && (
              <View style={styles.feedbackBox}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text style={styles.feedbackScore}>
                    Pip's Score: {pipResult.score}/100{" "}
                    {pipResult.passed ? "🎉" : "💡"}
                  </Text>
                  {pipResult.audioUrl && (
                    <TouchableOpacity
                      onPress={() => void playRemoteVoice(pipResult.audioUrl)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <Volume2 size={15} color="#4F46E5" />
                      <Text style={styles.hintLink}>Replay</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <Text style={styles.feedbackText}>{pipResult.pipReply}</Text>
                <TouchableOpacity
                  style={[styles.nextBtn, { marginTop: 10 }]}
                  onPress={() => setStageMode("draw")}
                >
                  <Text style={styles.nextText}>Continue to Drawing →</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      )}

      {stageMode === "draw" && (
        <View style={styles.section}>
          <DrawingPad
            prompt={ep.drawPrompt}
            expectedLabels={ep.drawExpectedLabels}
            onSubmit={(payload) => drawMutation.mutate(payload)}
            submitting={drawMutation.isPending}
          />
          {drawFeedback && (
            <View style={styles.feedbackBox}>
              <Text style={styles.feedbackScore}>
                Sketch Score: {drawFeedback.score}/100
              </Text>
              <Text style={styles.feedbackText}>{drawFeedback.feedback}</Text>
            </View>
          )}
          <TouchableOpacity
            style={styles.nextBtn}
            onPress={() => setStageMode("quiz")}
          >
            <Text style={styles.nextText}>Continue to Quick Quiz →</Text>
          </TouchableOpacity>
        </View>
      )}

      {stageMode === "quiz" && (
        <View style={styles.section}>
          <Text style={styles.cardTitle}>Quick Understanding Check</Text>
          {ep.quizQuestions.map((q, qIdx) => (
            <View key={q.id} style={styles.card}>
              <Text style={styles.qPrompt}>
                {qIdx + 1}. {q.prompt}
              </Text>
              {q.options.map((opt, optIdx) => {
                const selected = answers[q.id] === optIdx;
                return (
                  <TouchableOpacity
                    key={`${q.id}-${opt}`}
                    onPress={() =>
                      setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                    }
                    style={[styles.optBtn, selected && styles.optSelected]}
                  >
                    <Text
                      style={[
                        styles.optText,
                        selected && { color: "#4F46E5", fontWeight: "700" },
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              <TouchableOpacity
                onPress={() =>
                  setRevealedHints((h) => ({ ...h, [q.id]: !h[q.id] }))
                }
              >
                <Text style={styles.hintLink}>
                  {revealedHints[q.id] ? `Hint: ${q.hint}` : "Need a hint?"}
                </Text>
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity
            style={styles.nextBtn}
            onPress={() => quizMutation.mutate()}
            disabled={quizMutation.isPending}
          >
            <Text style={styles.nextText}>
              {quizMutation.isPending ? "Grading..." : "Submit Quiz & Claim XP"}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {stageMode === "complete" && quizResult && (
        <View style={styles.card}>
          <Text style={styles.celebration}>Episode Complete! 🎉</Text>
          <Text style={styles.feedbackScore}>
            Quiz: {quizResult.quizScore}% • +{quizResult.xpEarned} XP •{" "}
            {quizResult.streakDays}d Streak
          </Text>
          <Text style={styles.sectionLabel}>SAVED TO YOUR NOTES</Text>
          {ep.recapBullets.map((b, i) => (
            <Text key={i.toString()} style={styles.bullet}>
              • {b}
            </Text>
          ))}
          <TouchableOpacity
            style={[styles.nextBtn, { marginTop: 12 }]}
            onPress={() => router.replace("/(protected)/(tabs)/home")}
          >
            <Text style={styles.nextText}>Back to Home</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Raise Hand Modal */}
      <Modal visible={doubtOpen} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>✋ Ask Bujila Anything</Text>
            <Text style={styles.modalSub}>
              Paused at {(currentMs / 1000).toFixed(1)}s — we'll resume right
              here.
            </Text>
            <TextInput
              style={styles.textArea}
              multiline
              value={doubtText}
              onChangeText={setDoubtText}
              placeholder="Speak with mic or type your question in English/Hindi..."
            />
            <TouchableOpacity
              style={[
                styles.ctrlBtn,
                { alignSelf: "flex-start" },
                recordingFor === "doubt" && {
                  borderColor: "#E11D48",
                  backgroundColor: "#FFF1F2",
                },
              ]}
              onPress={() => void toggleMicRecording("doubt")}
              disabled={transcribing}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                {recordingFor === "doubt" ? (
                  <Square size={15} color="#E11D48" />
                ) : (
                  <Mic size={15} color="#4F46E5" />
                )}
                <Text style={styles.ctrlText}>
                  {recordingFor === "doubt"
                    ? "Stop & Transcribe"
                    : transcribing
                      ? "Transcribing..."
                      : "Speak Doubt (Saaras)"}
                </Text>
              </View>
            </TouchableOpacity>
            {doubtReply && (
              <View style={styles.feedbackBox}>
                <Text style={styles.feedbackText}>{doubtReply.answerText}</Text>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginTop: 4,
                  }}
                >
                  {doubtReply.sourceNote && (
                    <Text style={styles.sourceText}>
                      Source: {doubtReply.sourceNote}
                    </Text>
                  )}
                  {doubtReply.audioUrl && (
                    <TouchableOpacity
                      onPress={() => void playRemoteVoice(doubtReply.audioUrl)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <Volume2 size={15} color="#4F46E5" />
                      <Text style={styles.hintLink}>Replay Voice</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            )}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.ctrlBtn}
                onPress={() => {
                  setDoubtOpen(false);
                  setIsPlaying(true);
                }}
              >
                <Text style={styles.ctrlText}>Resume Lesson</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={() => raiseHandMutation.mutate()}
                disabled={raiseHandMutation.isPending || !doubtText.trim()}
              >
                <Text style={styles.nextText}>
                  {raiseHandMutation.isPending
                    ? "Bujila is thinking..."
                    : "Ask Bujila"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Language Picker Modal */}
      <Modal visible={langModalOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Text & Voice Languages</Text>
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={[
                  styles.ctrlBtn,
                  langModalTarget === "text" && styles.ctrlActive,
                ]}
                onPress={() => setLangModalTarget("text")}
              >
                <Text
                  style={[
                    styles.ctrlText,
                    langModalTarget === "text" && { color: "#FFFFFF" },
                  ]}
                >
                  Text ({textLanguage.split("-")[0]?.toUpperCase()})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.ctrlBtn,
                  langModalTarget === "voice" && styles.ctrlActive,
                ]}
                onPress={() => setLangModalTarget("voice")}
              >
                <Text
                  style={[
                    styles.ctrlText,
                    langModalTarget === "voice" && { color: "#FFFFFF" },
                  ]}
                >
                  Voice ({voiceLanguage.split("-")[0]?.toUpperCase()})
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 300 }}>
              <View style={{ gap: 8 }}>
                {SUPPORTED_LANGUAGES.map((lang) => {
                  const currentCode =
                    langModalTarget === "text" ? textLanguage : voiceLanguage;
                  const active = currentCode === lang.code;
                  return (
                    <TouchableOpacity
                      key={lang.code}
                      onPress={() => {
                        if (langModalTarget === "text") {
                          setTextLanguage(lang.code);
                        } else {
                          setVoiceLanguage(lang.code);
                        }
                      }}
                      style={[styles.optBtn, active && styles.optSelected]}
                    >
                      <Text
                        style={[
                          styles.optText,
                          active && { color: "#4F46E5", fontWeight: "800" },
                        ]}
                      >
                        {lang.label} ({lang.nativeLabel})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
            <TouchableOpacity
              style={styles.nextBtn}
              onPress={() => setLangModalOpen(false)}
            >
              <Text style={styles.nextText}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Report Mistake Modal */}
      <Modal visible={reportOpen} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.cardTitle}>Report a Mistake or Issue</Text>
            <TextInput
              style={styles.textArea}
              multiline
              value={reportDesc}
              onChangeText={setReportDesc}
              placeholder="Describe what looked wrong or out of sync..."
            />
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.ctrlBtn}
                onPress={() => setReportOpen(false)}
              >
                <Text style={styles.ctrlText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.nextBtn}
                onPress={() => reportMutation.mutate()}
                disabled={reportDesc.trim().length < 5}
              >
                <Text style={styles.nextText}>Submit Report</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: THEME.outerBg,
  },
  container: {
    padding: 16,
    gap: 14,
    backgroundColor: THEME.outerBg,
    flexGrow: 1,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
    alignItems: "center",
    justifyContent: "center",
  },
  epTitle: { fontSize: 16, fontWeight: "800", color: THEME.text },
  stepSub: {
    fontSize: 11,
    fontWeight: "700",
    color: THEME.muted,
    marginTop: 1,
  },
  headerChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  headerChipText: { fontSize: 12, fontWeight: "800", color: THEME.text },
  headerReportBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "#FECACA",
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  subHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  progressTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    backgroundColor: THEME.track,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: THEME.primary,
  },
  whiteboardWrap: {
    position: "relative",
    overflow: "visible",
    marginBottom: 8,
  },
  boardTeacher: {
    position: "absolute",
    left: 8,
    bottom: -18,
    width: 82,
    height: 82,
    zIndex: 10,
  },
  section: { gap: 12 },
  captionBox: {
    backgroundColor: THEME.card,
    borderWidth: 2,
    borderColor: THEME.track,
    borderRadius: 18,
    padding: 14,
    paddingRight: 20,
    gap: 6,
  },
  captionLangRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  captionLangTag: {
    fontSize: 10,
    fontWeight: "800",
    color: THEME.primary,
    letterSpacing: 0.4,
  },
  captionText: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
  },
  captionSubText: {
    color: THEME.primary,
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17,
    textAlign: "center",
  },
  captionEnText: {
    color: THEME.muted,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 16,
    textAlign: "center",
  },
  timelineWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 4,
  },
  timeText: {
    fontSize: 11,
    fontWeight: "800",
    color: THEME.muted,
    width: 38,
    textAlign: "center",
  },
  timelineTrack: {
    flex: 1,
    height: 12,
    borderRadius: 999,
    backgroundColor: THEME.track,
    justifyContent: "center",
    position: "relative",
  },
  timelineFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: THEME.primary,
  },
  timelineThumb: {
    position: "absolute",
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 3,
    borderColor: THEME.primary,
    top: -4,
  },
  audioBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: THEME.track,
    backgroundColor: THEME.card,
  },
  audioBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: THEME.primary,
    maxWidth: 150,
  },
  controlsRow: { flexDirection: "row", gap: 8 },
  ctrlBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: THEME.bg,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: THEME.track,
    alignItems: "center",
  },
  ctrlActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primaryEdge,
  },
  ctrlText: { fontSize: 13, fontWeight: "800", color: THEME.text },
  actionRow: { flexDirection: "row", gap: 10 },
  raiseHandBtn: {
    flex: 1,
    backgroundColor: THEME.yellow,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: THEME.yellow,
    borderBottomColor: THEME.yellowEdge,
    borderRadius: 20,
    paddingVertical: 13,
    alignItems: "center",
  },
  raiseHandText: { fontWeight: "800", color: THEME.text, fontSize: 13 },
  nextBtn: {
    flex: 1,
    backgroundColor: THEME.primary,
    borderWidth: 2,
    borderBottomWidth: 6,
    borderColor: THEME.primary,
    borderBottomColor: THEME.primaryEdge,
    borderRadius: 20,
    paddingVertical: 13,
    alignItems: "center",
  },
  nextText: { fontWeight: "800", color: THEME.primaryText, fontSize: 14 },
  card: {
    backgroundColor: THEME.bg,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: THEME.track,
    padding: 16,
    gap: 10,
  },
  cardTitle: { fontSize: 17, fontWeight: "800", color: THEME.text },
  textArea: {
    borderWidth: 2,
    borderColor: THEME.track,
    borderRadius: 16,
    padding: 12,
    minHeight: 84,
    textAlignVertical: "top",
    backgroundColor: THEME.bg,
    color: THEME.text,
    fontWeight: "600",
    fontSize: 14,
  },
  feedbackBox: {
    backgroundColor: THEME.card,
    borderWidth: 2,
    borderColor: THEME.track,
    borderRadius: 16,
    padding: 12,
    gap: 4,
  },
  feedbackScore: { fontSize: 15, fontWeight: "800", color: THEME.primary },
  feedbackText: {
    fontSize: 14,
    fontWeight: "600",
    color: THEME.text,
    lineHeight: 20,
  },
  sourceText: {
    fontSize: 11,
    fontWeight: "700",
    color: THEME.muted,
    marginTop: 4,
  },
  qPrompt: { fontSize: 15, fontWeight: "800", color: THEME.text },
  optBtn: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 2,
    borderBottomWidth: 4,
    borderColor: THEME.track,
    backgroundColor: THEME.bg,
  },
  optSelected: { borderColor: THEME.primary, backgroundColor: THEME.card },
  optText: { fontSize: 14, fontWeight: "600", color: THEME.text },
  hintLink: { fontSize: 12, fontWeight: "800", color: THEME.yellowEdge },
  celebration: { fontSize: 22, fontWeight: "800", color: THEME.successEdge },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: THEME.muted,
    marginTop: 6,
  },
  bullet: {
    fontSize: 14,
    fontWeight: "600",
    color: THEME.text,
    lineHeight: 20,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(30, 22, 80, 0.55)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: THEME.bg,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 2,
    borderColor: THEME.track,
    padding: 20,
    gap: 12,
  },
  modalSub: { fontSize: 12, fontWeight: "600", color: THEME.muted },
});
