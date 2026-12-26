import {
  BookOpen,
  CheckCircle2,
  FolderOpen,
  Pause,
  Play,
  Volume2,
  XCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StatusBadge } from "../../components/status-badge";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Textarea } from "../../components/ui/input";
import { WhiteboardPreview } from "../../components/whiteboard-preview";
import {
  useAdminEpisodeDetail,
  useAdminEpisodes,
  useReviewEpisode,
} from "../../hooks/use-admin-queries";

export function ReviewQueuePage() {
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [previewMs, setPreviewMs] = useState(12000);
  const [isPlaying, setIsPlaying] = useState(false);
  const [reviewerNotes, setReviewerNotes] = useState("");
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const episodesQuery = useAdminEpisodes();
  const detailQuery = useAdminEpisodeDetail(selectedId);
  const reviewMutation = useReviewEpisode(selectedId);

  const courses = episodesQuery.data?.courses ?? [];
  const chapters = episodesQuery.data?.chapters ?? [];
  const episodes = episodesQuery.data?.episodes ?? [];

  useEffect(() => {
    if (!selectedCourseId && courses[0]) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) ?? courses[0] ?? null;
  const courseChapters = chapters.filter(
    (ch) => !activeCourse || ch.courseId === activeCourse.id,
  );

  useEffect(() => {
    if (!selectedId && courseChapters[0]) {
      const firstEp = episodes.find((e) =>
        courseChapters.some((ch) => ch.id === e.chapterId),
      );
      if (firstEp) setSelectedId(firstEp.id);
    }
  }, [selectedId, courseChapters, episodes]);

  const selectedEp = detailQuery.data?.episode ?? null;
  const activeStep = selectedEp?.steps[activeStepIdx];

  useEffect(() => {
    if (selectedEp) {
      setActiveStepIdx(0);
      setPreviewMs(selectedEp.steps[0]?.durationMs ?? 10000);
      setIsPlaying(false);
      setReviewerNotes(selectedEp.reviewerNotes ?? "");
    }
  }, [selectedEp]);

  useEffect(() => {
    if (!isPlaying || !activeStep) return;
    const id = window.setInterval(() => {
      setPreviewMs((prev) => {
        if (prev + 100 >= activeStep.durationMs) {
          setIsPlaying(false);
          return activeStep.durationMs;
        }
        return prev + 100;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [isPlaying, activeStep]);

  function toggleSyncedPlayback() {
    if (!activeStep) return;
    if (isPlaying) {
      setIsPlaying(false);
      audioRef.current?.pause();
    } else {
      if (previewMs >= activeStep.durationMs) setPreviewMs(0);
      setIsPlaying(true);
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(() => {});
      }
    }
  }

  return (
    <div className="space-y-5">
      {/* Course Picker */}
      <div className="flex flex-wrap gap-2.5">
        {courses.map((course) => {
          const isCurrent = activeCourse?.id === course.id;
          return (
            <button
              type="button"
              key={course.id}
              onClick={() => {
                setSelectedCourseId(course.id);
                const chIds = chapters
                  .filter((ch) => ch.courseId === course.id)
                  .map((ch) => ch.id);
                const firstEp = episodes.find((ep) =>
                  chIds.includes(ep.chapterId),
                );
                setSelectedId(firstEp?.id ?? null);
              }}
              className={`px-4 py-2.5 rounded-[18px] border-2 text-left transition cursor-pointer flex items-center gap-2.5 ${
                isCurrent
                  ? "border-[var(--bujila-primary)] bg-[var(--bujila-primary)] text-white"
                  : "border-[var(--bujila-track)] bg-white text-[var(--bujila-text)] hover:bg-[var(--bujila-card)]/60"
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <div>
                <div className="text-sm font-extrabold leading-tight">
                  {course.title}
                </div>
                <div
                  className={`text-[11px] font-semibold ${
                    isCurrent ? "text-white/80" : "text-[var(--bujila-muted)]"
                  }`}
                >
                  {course.subject} • Class {course.classGrade} • {course.board}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Chapters -> Lessons + Lesson Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-4">
          {courseChapters.length === 0 ? (
            <Card className="p-6 text-sm font-semibold text-[var(--bujila-muted)]">
              No chapters in this course yet. Create one in AI Episode Pipeline.
            </Card>
          ) : (
            courseChapters.map((ch) => {
              const chEpisodes = episodes.filter(
                (ep) => ep.chapterId === ch.id,
              );
              return (
                <Card key={ch.id} className="p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold uppercase text-[var(--bujila-primary)]">
                    <FolderOpen className="w-3.5 h-3.5" />
                    {ch.title}
                  </div>
                  {chEpisodes.length === 0 ? (
                    <p className="text-xs font-semibold text-[var(--bujila-muted)]">
                      No lessons in this chapter yet.
                    </p>
                  ) : (
                    chEpisodes.map((ep) => (
                      <button
                        type="button"
                        key={ep.id}
                        onClick={() => setSelectedId(ep.id)}
                        className={`w-full text-left p-3 rounded-[16px] border-2 transition cursor-pointer ${
                          selectedId === ep.id
                            ? "border-[var(--bujila-primary)] bg-[var(--bujila-card)]"
                            : "border-[var(--bujila-track)] bg-white hover:bg-[var(--bujila-card)]/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-sm text-[var(--bujila-text)]">
                            {ep.title}
                          </span>
                          <StatusBadge status={ep.reviewStatus} />
                        </div>
                        <div className="text-xs font-semibold text-[var(--bujila-muted)] mt-1">
                          {ep.language} • {ep.sourceRef}
                        </div>
                      </button>
                    ))
                  )}
                </Card>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8">
          {!selectedEp ? (
            <Card className="p-10 text-center text-[var(--bujila-muted)] font-semibold">
              Select a lesson inside a chapter on the left to inspect its
              whiteboard and listen to its Bulbul voice audio.
            </Card>
          ) : (
            <Card className="p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <StatusBadge status={selectedEp.reviewStatus} />
                  <h2 className="font-chalk text-2xl mt-1">
                    {selectedEp.title}
                  </h2>
                  <p className="text-xs font-semibold text-[var(--bujila-muted)] mt-0.5">
                    Source: {selectedEp.sourceRef}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="success"
                    onClick={() =>
                      reviewMutation.mutate({
                        status: "approved",
                        reviewerNotes,
                      })
                    }
                    disabled={reviewMutation.isPending}
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approve & Publish
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() =>
                      reviewMutation.mutate({
                        status: "rejected",
                        reviewerNotes,
                      })
                    }
                    disabled={reviewMutation.isPending}
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </Button>
                </div>
              </div>

              <div className="flex gap-2 flex-wrap">
                {selectedEp.steps.map((s, idx) => (
                  <Button
                    key={s.id}
                    size="sm"
                    variant={idx === activeStepIdx ? "default" : "outline"}
                    onClick={() => {
                      setActiveStepIdx(idx);
                      setPreviewMs(s.durationMs);
                      setIsPlaying(false);
                      audioRef.current?.pause();
                    }}
                  >
                    Step {s.stepOrder}: {s.title}
                  </Button>
                ))}
              </div>

              {activeStep && (
                <div className="space-y-4">
                  <WhiteboardPreview
                    blocks={activeStep.whiteboardBlocks}
                    currentMs={previewMs}
                  />
                  <div className="flex items-center gap-3">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={toggleSyncedPlayback}
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      {isPlaying ? "Pause" : "Play Step + Voice"}
                    </Button>
                    <input
                      type="range"
                      min={0}
                      max={activeStep.durationMs}
                      value={previewMs}
                      onChange={(e) => setPreviewMs(Number(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-xs font-mono text-[var(--bujila-muted)]">
                      {(previewMs / 1000).toFixed(1)}s /{" "}
                      {(activeStep.durationMs / 1000).toFixed(1)}s
                    </span>
                  </div>

                  {activeStep.audioUrl && (
                    <div className="p-3 rounded-[16px] bg-[var(--bujila-card)] border-2 border-[var(--bujila-track)] flex items-center gap-3">
                      <Volume2 className="w-5 h-5 text-[var(--bujila-primary)] shrink-0" />
                      <audio
                        ref={audioRef}
                        controls
                        src={activeStep.audioUrl}
                        className="w-full"
                      >
                        <track kind="captions" />
                      </audio>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div className="p-3.5 rounded-[16px] bg-[var(--bujila-card)] border-2 border-[var(--bujila-track)]">
                      <div className="text-xs font-extrabold text-[var(--bujila-muted)] uppercase">
                        Narration
                      </div>
                      <p className="mt-1 font-semibold">
                        {activeStep.narrationText}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-[16px] bg-[#FEF3C7] border-2 border-[var(--bujila-yellow-edge)]">
                      <div className="text-xs font-extrabold text-[#92400E] uppercase">
                        Explain Simpler
                      </div>
                      <p className="mt-1 font-semibold">
                        {activeStep.simplerText}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="reviewer-notes"
                  className="block text-xs font-extrabold text-[var(--bujila-muted)] uppercase mb-1"
                >
                  Reviewer Notes
                </label>
                <Textarea
                  id="reviewer-notes"
                  value={reviewerNotes}
                  onChange={(e) => setReviewerNotes(e.target.value)}
                  placeholder="Optional feedback for content team..."
                />
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
