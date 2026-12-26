import { SUPPORTED_LANGUAGES } from "@bujila/shared";
import { useNavigate } from "@tanstack/react-router";
import { FolderPlus, PlusCircle, Sparkles } from "lucide-react";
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
  useCreateChapter,
  useCreateCourse,
  useGenerateEpisode,
} from "../../hooks/use-admin-queries";

export function PipelinePage() {
  const navigate = useNavigate();
  const episodesQuery = useAdminEpisodes();
  const generateMutation = useGenerateEpisode();
  const createCourseMutation = useCreateCourse();
  const createChapterMutation = useCreateChapter();

  const courses = episodesQuery.data?.courses ?? [];
  const chapters = episodesQuery.data?.chapters ?? [];

  // Course creation state
  const [courseTitle, setCourseTitle] = useState("");
  const [courseSubject, setCourseSubject] = useState("Science");
  const [courseGrade, setCourseGrade] = useState(7);
  const [courseBoard, setCourseBoard] = useState("NCERT");
  const [courseDesc, setCourseDesc] = useState("");

  // Chapter creation state
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterDesc, setChapterDesc] = useState("");

  // Lesson generation state
  const [chapterId, setChapterId] = useState("");
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [classGrade, setClassGrade] = useState(7);
  const [language, setLanguage] = useState("en-IN");
  const [sourceRef, setSourceRef] = useState("NCERT");

  useEffect(() => {
    if (!selectedCourseId && courses[0]) setSelectedCourseId(courses[0].id);
  }, [courses, selectedCourseId]);

  useEffect(() => {
    if (!chapterId && chapters[0]) setChapterId(chapters[0].id);
  }, [chapters, chapterId]);

  function handleCreateCourse(e: React.FormEvent) {
    e.preventDefault();
    createCourseMutation.mutate(
      {
        title: courseTitle,
        subject: courseSubject,
        classGrade: courseGrade,
        board: courseBoard,
        description: courseDesc || `${courseSubject} curriculum`,
        accentColor: "#4F46E5",
      },
      {
        onSuccess: () => {
          setCourseTitle("");
          setCourseDesc("");
        },
      },
    );
  }

  function handleCreateChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedCourseId) return;
    createChapterMutation.mutate(
      {
        courseId: selectedCourseId,
        title: chapterTitle,
        description: chapterDesc || `${chapterTitle} lessons`,
      },
      {
        onSuccess: () => {
          setChapterTitle("");
          setChapterDesc("");
        },
      },
    );
  }

  function handleGenerateLesson(e: React.FormEvent) {
    e.preventDefault();
    generateMutation.mutate(
      { chapterId, title, topic, classGrade, language, sourceRef },
      { onSuccess: () => navigate({ to: "/" }) },
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle>Generate Lesson with Sarvam 105B + Bulbul TTS</CardTitle>
          <p className="text-sm font-semibold text-[var(--bujila-muted)]">
            Creates a complete multi-step episode (story hook, whiteboard
            blocks, Bulbul voice narration, Teach Pip prompt, and quiz
            questions) using real Sarvam AI APIs and logs token usage.
          </p>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerateLesson} className="space-y-4">
            <div>
              <label
                htmlFor="lesson-chapter"
                className="block text-sm font-bold mb-1"
              >
                Chapter
              </label>
              <select
                id="lesson-chapter"
                value={chapterId}
                onChange={(e) => setChapterId(e.target.value)}
                className="w-full h-10 rounded-[16px] border-2 border-[var(--bujila-track)] px-3 text-sm font-semibold bg-white"
                required
              >
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.courseTitle} — {ch.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="lesson-title"
                className="block text-sm font-bold mb-1"
              >
                Lesson / Episode Title
              </label>
              <Input
                id="lesson-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Why Is the Sky Blue? or Equivalent Fractions"
                required
              />
            </div>

            <div>
              <label
                htmlFor="lesson-topic"
                className="block text-sm font-bold mb-1"
              >
                Core Topic & Learning Goal
              </label>
              <Input
                id="lesson-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Scattering of sunlight in Earth's atmosphere"
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="lesson-lang"
                  className="block text-sm font-bold mb-1"
                >
                  Language (Bulbul + 105B)
                </label>
                <select
                  id="lesson-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-10 rounded-[16px] border-2 border-[var(--bujila-track)] px-3 text-sm font-semibold bg-white"
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label} ({lang.nativeLabel})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="lesson-grade"
                  className="block text-sm font-bold mb-1"
                >
                  Class / Grade
                </label>
                <Input
                  id="lesson-grade"
                  type="number"
                  min={1}
                  max={12}
                  value={classGrade}
                  onChange={(e) => setClassGrade(Number(e.target.value) || 6)}
                />
              </div>
              <div>
                <label
                  htmlFor="lesson-source"
                  className="block text-sm font-bold mb-1"
                >
                  Source Reference
                </label>
                <Input
                  id="lesson-source"
                  value={sourceRef}
                  onChange={(e) => setSourceRef(e.target.value)}
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={generateMutation.isPending || !chapterId}
            >
              <Sparkles className="w-4 h-4" />
              {generateMutation.isPending
                ? "Generating Lesson, Quiz & Audio via Sarvam..."
                : "Generate Lesson with Sarvam AI"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PlusCircle className="w-4 h-4 text-[var(--bujila-primary)]" />
              Create New Course
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateCourse} className="space-y-3">
              <Input
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="Course title (e.g., Physics Class 8)"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={courseSubject}
                  onChange={(e) => setCourseSubject(e.target.value)}
                  placeholder="Subject"
                  required
                />
                <Input
                  type="number"
                  min={1}
                  max={12}
                  value={courseGrade}
                  onChange={(e) => setCourseGrade(Number(e.target.value) || 7)}
                  placeholder="Class"
                />
              </div>
              <Input
                value={courseBoard}
                onChange={(e) => setCourseBoard(e.target.value)}
                placeholder="Board (NCERT, CBSE, JLPT)"
              />
              <Input
                value={courseDesc}
                onChange={(e) => setCourseDesc(e.target.value)}
                placeholder="Short description"
              />
              <Button
                type="submit"
                variant="outline"
                className="w-full"
                disabled={createCourseMutation.isPending}
              >
                {createCourseMutation.isPending ? "Saving..." : "Add Course"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FolderPlus className="w-4 h-4 text-[var(--bujila-primary)]" />
              Create New Chapter
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateChapter} className="space-y-3">
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                className="w-full h-10 rounded-[16px] border-2 border-[var(--bujila-track)] px-3 text-sm font-semibold bg-white"
                required
              >
                {courses.map((co) => (
                  <option key={co.id} value={co.id}>
                    {co.title}
                  </option>
                ))}
              </select>
              <Input
                value={chapterTitle}
                onChange={(e) => setChapterTitle(e.target.value)}
                placeholder="Chapter title"
                required
              />
              <Input
                value={chapterDesc}
                onChange={(e) => setChapterDesc(e.target.value)}
                placeholder="Chapter goal"
              />
              <Button
                type="submit"
                variant="outline"
                className="w-full"
                disabled={createChapterMutation.isPending || !selectedCourseId}
              >
                {createChapterMutation.isPending ? "Saving..." : "Add Chapter"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
