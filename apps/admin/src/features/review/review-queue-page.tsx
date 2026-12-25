import { CheckCircle2, Pause, Play, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [previewMs, setPreviewMs] = useState(12000);
  const [isPlaying, setIsPlaying] = useState(false);
  const [reviewerNotes, setReviewerNotes] = useState("");

  const episodesQuery = useAdminEpisodes();
  const detailQuery = useAdminEpisodeDetail(selectedId);
  const reviewMutation = useReviewEpisode(selectedId);

  const selectedEp = detailQuery.data?.episode ?? null;
  const activeStep = selectedEp?.steps[activeStepIdx];

  useEffect(() => {
    if (selectedEp) {
      setActiveStepIdx(0);
      setPreviewMs(selectedEp.steps[0]?.durationMs ?? 10000);
      setIsPlaying(false);
      setReviewerNotes(selectedEp.reviewerNotes ?? "");
    }
  }, [selectedEp?.id]);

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

  const episodes = episodesQuery.data?.episodes ?? [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 space-y-2.5">
        {episodes.map((ep) => (
          <button
            key={ep.id}
            onClick={() => setSelectedId(ep.id)}
            className={`w-full text-left p-4 rounded-[20px] border-2 transition cursor-pointer ${
              selectedId === ep.id
                ? "border-[var(--bujila-primary)] bg-[var(--bujila-card)]"
                : "border-[var(--bujila-track)] bg-white hover:bg-[var(--bujila-card)]/40"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--bujila-muted)]">
                {ep.chapterTitle}
              </span>
              <StatusBadge status={ep.reviewStatus} />
            </div>
            <div className="font-extrabold text-[var(--bujila-text)] mt-1">
              {ep.title}
            </div>
            <div className="text-xs font-semibold text-[var(--bujila-muted)] mt-1">
              {ep.sourceRef}
            </div>
          </button>
        ))}
      </div>

      <div className="lg:col-span-8">
        {!selectedEp ? (
          <Card className="p-10 text-center text-[var(--bujila-muted)] font-semibold">
            Select an episode on the left to inspect its whiteboard strokes,
            audio, and sources.
          </Card>
        ) : (
          <Card className="p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <StatusBadge status={selectedEp.reviewStatus} />
                <h2 className="font-chalk text-2xl mt-1">{selectedEp.title}</h2>
                <p className="text-xs font-semibold text-[var(--bujila-muted)] mt-0.5">
                  Source: {selectedEp.sourceRef}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="success"
                  onClick={() =>
                    reviewMutation.mutate({ status: "approved", reviewerNotes })
                  }
                  disabled={reviewMutation.isPending}
                >
                  <CheckCircle2 className="w-4 h-4" /> Approve & Publish
                </Button>
                <Button
                  variant="destructive"
                  onClick={() =>
                    reviewMutation.mutate({ status: "rejected", reviewerNotes })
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
                    onClick={() => {
                      if (previewMs >= activeStep.durationMs) setPreviewMs(0);
                      setIsPlaying((p) => !p);
                    }}
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    {isPlaying ? "Pause" : "Replay Sync"}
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

                {activeStep.audioUrl && (
                  <audio
                    controls
                    src={activeStep.audioUrl}
                    className="w-full"
                  />
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-extrabold text-[var(--bujila-muted)] uppercase mb-1">
                Reviewer Notes
              </label>
              <Textarea
                value={reviewerNotes}
                onChange={(e) => setReviewerNotes(e.target.value)}
                placeholder="Optional feedback for content team..."
              />
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
