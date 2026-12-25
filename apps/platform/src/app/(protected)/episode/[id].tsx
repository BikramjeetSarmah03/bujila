import { DrawingPad } from "@/components/drawing-pad";
import { MascotAvatar } from "@/components/mascot-avatar";
import { WhiteboardCanvas } from "@/components/whiteboard-canvas";
import { useBujilaStore } from "@/stores/use-bujila-store";
import { mobileFetch } from "@/utils/api-client";
import {
  type EpisodeStepDto,
  type RaiseHandResponse,
  THEME,
  type TeachPipResponse,
} from "@bujila/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Audio } from "expo-av";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ChevronRight,
  Flag,
  Hand,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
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
    steps: EpisodeStepDto[];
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

export default function EpisodePlayerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["episode", id],
    queryFn: () =>
      mobileFetch<EpisodeDetailResponse>(`/api/courses/episodes/${id}`),
    enabled: Boolean(id),
  });

  const ep = data?.episode;
  const [stageMode, setStageMode] = useState<StageMode>("lesson");
  const [stepIdx, setStepIdx] = useState(0);
  const [currentMs, setCurrentMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const speed = useBujilaStore((s) => s.speed);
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
  const step = ep?.steps[stepIdx];

  // Sync timer for whiteboard & captions
  useEffect(() => {
    if (stageMode !== "lesson" || !isPlaying || !step) return;
    const interval = setInterval(() => {
      setCurrentMs((prev) => {
        const next = prev + 100 * speed;
        if (next >= step.durationMs) {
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
      if (!stepAudioUrl || stageMode !== "lesson") return;
      try {
        const { sound } = await Audio.Sound.createAsync(
          { uri: stepAudioUrl },
          { shouldPlay: false, shouldCorrectPitch: true },
        );
        if (mounted) {
          soundRef.current = sound;
        } else {
          await sound.unloadAsync().catch(() => {});
        }
      } catch {
        // Silent/mock audio fallback on simulator/web
      }
    }
    loadAudio();
    return () => {
      mounted = false;
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, [stepAudioUrl, stageMode]);

  // Sync play/pause and playback speed with the loaded sound
  useEffect(() => {
    const sound = soundRef.current;
    if (!sound) return;
    sound.setRateAsync(speed, true).catch(() => {});
    if (isPlaying) {
      sound.playAsync().catch(() => {});
    } else {
      sound.pauseAsync().catch(() => {});
    }
  }, [isPlaying, speed]);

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
        <Text style={styles.epTitle} numberOfLines={1}>
          {ep.title}
        </Text>
        <TouchableOpacity
          onPress={() => setReportOpen(true)}
          style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
        >
          <Flag size={14} color={THEME.danger} />
          <Text style={styles.reportLink}>Report</Text>
        </TouchableOpacity>
      </View>

      {stageMode === "lesson" && step && (
        <View style={styles.section}>
          <MascotAvatar
            character="guru"
            status={isPlaying ? "speaking" : "paused"}
            subtitle={`Step ${step.stepOrder} of ${ep.steps.length}: ${step.title}`}
          />

          <WhiteboardCanvas
            blocks={step.whiteboardBlocks}
            currentMs={currentMs}
          />

          <View style={styles.captionBox}>
            <Text style={styles.captionText}>{activeCaption}</Text>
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

            <TouchableOpacity style={styles.ctrlBtn} onPress={cycleSpeed}>
              <Text style={styles.ctrlText}>{speed}x</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.ctrlBtn, simplerMode && styles.ctrlActive]}
              onPress={toggleSimplerMode}
            >
              <Text
                style={[styles.ctrlText, simplerMode && { color: "#FFFFFF" }]}
              >
                Simpler
              </Text>
            </TouchableOpacity>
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
              placeholder="Example: When water freezes, molecules form an open lattice with space..."
            />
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
                  : "Send Explanation to Pip"}
              </Text>
            </TouchableOpacity>

            {pipResult && (
              <View style={styles.feedbackBox}>
                <Text style={styles.feedbackScore}>
                  Pip's Score: {pipResult.score}/100{" "}
                  {pipResult.passed ? "🎉" : "💡"}
                </Text>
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
              placeholder="Type your question in English or Hinglish..."
            />
            {doubtReply && (
              <View style={styles.feedbackBox}>
                <Text style={styles.feedbackText}>{doubtReply.answerText}</Text>
                {doubtReply.sourceNote && (
                  <Text style={styles.sourceText}>
                    Source: {doubtReply.sourceNote}
                  </Text>
                )}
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
    justifyContent: "space-between",
    alignItems: "center",
  },
  epTitle: { fontSize: 18, fontWeight: "800", color: THEME.text, flex: 1 },
  reportLink: { fontSize: 13, fontWeight: "800", color: THEME.danger },
  section: { gap: 12 },
  captionBox: {
    backgroundColor: THEME.card,
    borderWidth: 2,
    borderColor: THEME.track,
    borderRadius: 18,
    padding: 12,
  },
  captionText: {
    color: THEME.text,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
    textAlign: "center",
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
