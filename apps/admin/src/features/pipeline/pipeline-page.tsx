import { useNavigate } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import type React from "react";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import {
  useAdminEpisodes,
  useGenerateEpisode,
} from "../../hooks/use-admin-queries";

export function PipelinePage() {
  const navigate = useNavigate();
  const episodesQuery = useAdminEpisodes();
  const generateMutation = useGenerateEpisode();
  const chapters = episodesQuery.data?.chapters ?? [];

  const [chapterId, setChapterId] = useState("");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [language, setLanguage] = useState("en-IN");
  const [sourceRef, setSourceRef] = useState("NCERT Class 7 Science");

  useEffect(() => {
    if (!chapterId && chapters[0]) setChapterId(chapters[0].id);
  }, [chapters, chapterId]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    generateMutation.mutate(
      { chapterId, title, topic, classGrade: 7, language, sourceRef },
      { onSuccess: () => navigate({ to: "/" }) },
    );
  }

  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>
          Run AI Content Pipeline (Planner → Bujila → Animator → R2)
        </CardTitle>
        <p className="text-sm font-semibold text-[var(--bujila-muted)]">
          Generates a new draft episode with pre-synthesized audio and
          deterministic whiteboard blocks, queued for human review.
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-bold mb-1">Chapter</label>
            <select
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className="w-full h-10 rounded-[16px] border-2 border-[var(--bujila-track)] px-3 text-sm font-semibold bg-white"
            >
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.courseTitle} — {ch.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">
              Episode Title
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Why Is the Sky Blue?"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-bold mb-1">
              Core Science Topic
            </label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Scattering of light in Earth's atmosphere"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold mb-1">Language</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full h-10 rounded-[16px] border-2 border-[var(--bujila-track)] px-3 text-sm font-semibold bg-white"
              >
                <option value="en-IN">English (India)</option>
                <option value="hi-IN">Hinglish / Hindi</option>
                <option value="as-IN">Assamese</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">
                Source Reference
              </label>
              <Input
                value={sourceRef}
                onChange={(e) => setSourceRef(e.target.value)}
              />
            </div>
          </div>
          <Button type="submit" disabled={generateMutation.isPending}>
            <Sparkles className="w-4 h-4" />
            {generateMutation.isPending
              ? "Generating Episode & Audio..."
              : "Generate Draft Episode"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
