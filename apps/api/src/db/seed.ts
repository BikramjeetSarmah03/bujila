import "dotenv/config";
import type { WhiteboardBlock } from "@bujila/shared";
import { eq } from "drizzle-orm";
import { auth } from "../auth.js";
import jaHira01 from "../data/lessons/ja-hira-01.json" with { type: "json" };
import ma6Frac01 from "../data/lessons/ma6-frac-01.json" with { type: "json" };
import { putMediaObject } from "../services/r2.js";
import { synthesizeSpeech } from "../services/sarvam.js";
import { db, pool } from "./index.js";
import {
  chapters,
  courses,
  episodeSteps,
  episodes,
  learnerProfiles,
  mistakeReports,
  parentalConsents,
  quizQuestions,
  user,
} from "./schema.js";

async function ensureUser(params: {
  email: string;
  password: string;
  name: string;
  role: "admin" | "reviewer" | "learner";
}) {
  const [existing] = await db
    .select()
    .from(user)
    .where(eq(user.email, params.email));

  if (existing) {
    if (existing.role !== params.role) {
      await db
        .update(user)
        .set({ role: params.role })
        .where(eq(user.id, existing.id));
    }
    return existing.id;
  }

  const created = await auth.api.signUpEmail({
    body: {
      email: params.email,
      password: params.password,
      name: params.name,
    },
  });

  if (!created?.user?.id) {
    throw new Error(`Failed to create seed user ${params.email}`);
  }

  await db
    .update(user)
    .set({ role: params.role, emailVerified: true })
    .where(eq(user.id, created.user.id));

  return created.user.id;
}

async function seed() {
  console.log("Seeding Bujila database...");

  const adminId = await ensureUser({
    email: "admin@bujila.in",
    password: "Admin@12345",
    name: "Priya Reviewer",
    role: "admin",
  });

  const learnerId = await ensureUser({
    email: "aarav@bujila.in",
    password: "Learner@12345",
    name: "Aarav Sharma",
    role: "learner",
  });

  const [existingProfile] = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.userId, learnerId));

  if (!existingProfile) {
    await db.insert(learnerProfiles).values({
      userId: learnerId,
      displayName: "Aarav",
      classGrade: 7,
      board: "CBSE",
      preferredLanguage: "en-IN",
      dailyGoalMinutes: 10,
      xp: 120,
      streakDays: 3,
      restPasses: 1,
    });
  }

  const [existingConsent] = await db
    .select()
    .from(parentalConsents)
    .where(eq(parentalConsents.learnerUserId, learnerId));

  if (!existingConsent) {
    await db.insert(parentalConsents).values({
      learnerUserId: learnerId,
      parentName: "Meera Sharma",
      parentContact: "meera.sharma@example.com",
      verificationMethod: "email_otp",
      status: "verified",
    });
  }

  // Course
  let [course] = await db
    .select()
    .from(courses)
    .where(eq(courses.slug, "science-class-7-cbse"));

  if (!course) {
    [course] = await db
      .insert(courses)
      .values({
        slug: "science-class-7-cbse",
        title: "Science Explorers — Class 7",
        subject: "Science",
        classGrade: 7,
        board: "CBSE",
        description:
          "Visual, voice-guided science episodes aligned with NCERT Class 7.",
        accentColor: "#4F46E5",
        sortOrder: 1,
      })
      .returning();
  }

  // Chapters
  const existingChapters = await db
    .select()
    .from(chapters)
    .where(eq(chapters.courseId, course.id));

  let ch1 = existingChapters.find((c) => c.slug === "matter-and-density");
  if (!ch1) {
    [ch1] = await db
      .insert(chapters)
      .values({
        courseId: course.id,
        slug: "matter-and-density",
        title: "Matter, Heat & Density",
        description: "Why things float, sink, expand, and conduct heat.",
        sortOrder: 1,
      })
      .returning();
  }

  let ch2 = existingChapters.find((c) => c.slug === "acids-and-bases");
  if (!ch2) {
    [ch2] = await db
      .insert(chapters)
      .values({
        courseId: course.id,
        slug: "acids-and-bases",
        title: "Acids, Bases & Indicators",
        description: "Everyday kitchen chemistry with turmeric and litmus.",
        sortOrder: 2,
      })
      .returning();
  }

  // Episode 1 (Approved, Full Prototype Episode)
  const [existingEp1] = await db
    .select()
    .from(episodes)
    .where(eq(episodes.slug, "why-does-ice-float"));

  if (!existingEp1) {
    const [ep1] = await db
      .insert(episodes)
      .values({
        chapterId: ch1.id,
        slug: "why-does-ice-float",
        title: "Why Does Ice Float on Water?",
        summary:
          "Discover why solid ice is lighter than liquid water due to its open crystal lattice.",
        storyHook:
          "On a hot afternoon, you drop an ice cube into nimbu-paani. Solid rocks sink—so why does solid ice float right at the top?",
        pipPrompt:
          "Hey! I missed that part—if ice and water are made of the exact same H2O molecules, why doesn't the ice cube sink to the bottom?",
        pipRubricKeywords: [
          "lattice",
          "space",
          "expand",
          "density",
          "less dense",
          "molecules",
          "lighter",
        ],
        drawPrompt:
          "Draw a beaker of water with an ice cube floating at the top, and label 'Ice (less dense)' and 'Water (more dense)'.",
        drawExpectedLabels: ["ice", "water", "dense"],
        recapBullets: [
          "Usually solids are denser than liquids, but water is a special exception.",
          "When water freezes, hydrogen bonds lock molecules into an open hexagonal lattice with extra empty space.",
          "Because the same mass takes up more volume, ice has lower density than liquid water—so it floats!",
        ],
        estimatedMinutes: 8,
        language: "en-IN",
        sourceRef: "NCERT Class 7 Science • States of Matter & Density",
        reviewStatus: "approved",
        reviewedBy: "admin@bujila.in",
        reviewedAt: new Date(),
        sortOrder: 1,
      })
      .returning();

    const stepDefs = [
      {
        stepOrder: 1,
        stage: "hook",
        title: "The Floating Ice Puzzle",
        narrationText:
          "Drop a pebble into a glass of water and it sinks straight down. Now drop an ice cube in—it floats right at the top! Even though ice is a solid, it behaves differently from almost every other solid.",
        simplerText:
          "A heavy stone sinks in water, but an ice cube floats on top even though ice is solid!",
        durationMs: 11000,
        captionsJson: [
          {
            startMs: 0,
            endMs: 5200,
            text: "Drop a pebble into water and it sinks—but an ice cube floats right at the top!",
          },
          {
            startMs: 5200,
            endMs: 11000,
            text: "Even though ice is solid, it behaves differently from almost every other solid.",
          },
        ],
        whiteboardJson: [
          {
            id: "s1-title",
            type: "title" as const,
            x: 70,
            y: 65,
            text: "Why Does Ice Float?",
            fontSize: 36,
            appearAtMs: 200,
            durationMs: 900,
            color: "#1E293B",
          },
          {
            id: "s1-beaker",
            type: "diagram" as const,
            shape: "beaker" as const,
            x: 160,
            y: 190,
            width: 220,
            height: 260,
            label: "Glass of Water",
            appearAtMs: 1200,
            durationMs: 1200,
            color: "#0284C7",
          },
          {
            id: "s1-ice",
            type: "diagram" as const,
            shape: "ice_cube" as const,
            x: 220,
            y: 220,
            width: 90,
            height: 70,
            label: "Ice floats!",
            appearAtMs: 3200,
            durationMs: 1000,
            color: "#38BDF8",
          },
          {
            id: "s1-callout",
            type: "callout" as const,
            x: 470,
            y: 220,
            text: "Same H₂O molecules, different packing!",
            tone: "tip" as const,
            appearAtMs: 5400,
            durationMs: 1200,
            color: "#4338CA",
          },
        ],
      },
      {
        stepOrder: 2,
        stage: "teach",
        title: "Inside Liquid Water vs. Ice",
        narrationText:
          "In liquid water, H2O molecules slide past each other and pack closely together. When water freezes, the molecules lock into an open crystal lattice with tiny pockets of empty space between them.",
        simplerText:
          "In liquid water, molecules huddle close. In ice, they hold hands in wide rings with empty space inside!",
        durationMs: 12500,
        captionsJson: [
          {
            startMs: 0,
            endMs: 6000,
            text: "In liquid water, H2O molecules slide past each other and pack closely together.",
          },
          {
            startMs: 6000,
            endMs: 12500,
            text: "When water freezes, molecules lock into an open lattice with empty space between them.",
          },
        ],
        whiteboardJson: [
          {
            id: "s2-title",
            type: "title" as const,
            x: 70,
            y: 65,
            text: "How Molecules Pack",
            fontSize: 34,
            appearAtMs: 200,
            durationMs: 800,
            color: "#1E293B",
          },
          {
            id: "s2-liquid",
            type: "diagram" as const,
            shape: "molecule_grid" as const,
            x: 110,
            y: 190,
            width: 220,
            height: 200,
            label: "Liquid Water (Tightly Packed)",
            appearAtMs: 1200,
            durationMs: 1400,
            color: "#2563EB",
          },
          {
            id: "s2-arrow",
            type: "arrow" as const,
            from: { x: 370, y: 290 },
            to: { x: 520, y: 290 },
            label: "Freezes at 0°C",
            appearAtMs: 5200,
            durationMs: 900,
            color: "#0F172A",
          },
          {
            id: "s2-ice-grid",
            type: "diagram" as const,
            shape: "ice_cube" as const,
            x: 560,
            y: 190,
            width: 240,
            height: 200,
            label: "Ice Lattice (Open Space)",
            appearAtMs: 6400,
            durationMs: 1400,
            color: "#0EA5E9",
          },
        ],
      },
      {
        stepOrder: 3,
        stage: "teach",
        title: "Density Decides What Floats",
        narrationText:
          "Density equals mass divided by volume. Because ice expands into an open lattice, its volume increases for the same mass—making ice less dense than liquid water. Less dense objects float!",
        simplerText:
          "Ice takes up more space for the same weight, so it is lighter per cup than water and floats!",
        durationMs: 12000,
        captionsJson: [
          {
            startMs: 0,
            endMs: 5500,
            text: "Density equals mass divided by volume.",
          },
          {
            startMs: 5500,
            endMs: 12000,
            text: "Ice has more volume for the same mass, so it is less dense than water and floats!",
          },
        ],
        whiteboardJson: [
          {
            id: "s3-formula",
            type: "formula" as const,
            x: 110,
            y: 100,
            text: "Density = Mass / Volume",
            boxColor: "#FEF3C7",
            appearAtMs: 400,
            durationMs: 1000,
            color: "#92400E",
          },
          {
            id: "s3-highlight",
            type: "highlight" as const,
            x: 105,
            y: 95,
            width: 440,
            height: 75,
            fill: "rgba(250, 204, 21, 0.28)",
            appearAtMs: 1800,
            durationMs: 700,
            color: "#FACC15",
          },
          {
            id: "s3-text1",
            type: "text" as const,
            x: 110,
            y: 240,
            text: "• Ice Density: 0.92 g/cm³",
            fontSize: 26,
            maxWidth: 460,
            appearAtMs: 4200,
            durationMs: 900,
            color: "#0369A1",
          },
          {
            id: "s3-text2",
            type: "text" as const,
            x: 110,
            y: 310,
            text: "• Water Density: 1.00 g/cm³",
            fontSize: 26,
            maxWidth: 460,
            appearAtMs: 6400,
            durationMs: 900,
            color: "#1E3A8A",
          },
          {
            id: "s3-callout",
            type: "callout" as const,
            x: 110,
            y: 400,
            text: "0.92 < 1.00 → Ice floats on top!",
            tone: "tip" as const,
            appearAtMs: 8200,
            durationMs: 1000,
            color: "#15803D",
          },
        ],
      },
      {
        stepOrder: 4,
        stage: "summary",
        title: "Why This Matters in Nature",
        narrationText:
          "Because ice floats, frozen lakes form an insulating blanket on top while fish swim safely in liquid water underneath. Now it's your turn to explain this to Pip!",
        simplerText:
          "Floating ice covers lakes like a blanket so fish stay safe below. Ready to teach Pip?",
        durationMs: 10000,
        captionsJson: [
          {
            startMs: 0,
            endMs: 6000,
            text: "Floating ice forms an insulating blanket on lakes so fish survive underneath.",
          },
          {
            startMs: 6000,
            endMs: 10000,
            text: "Now it's your turn to explain this to Pip!",
          },
        ],
        whiteboardJson: [
          {
            id: "s4-title",
            type: "title" as const,
            x: 70,
            y: 70,
            text: "Nature's Winter Blanket",
            fontSize: 34,
            appearAtMs: 200,
            durationMs: 800,
            color: "#1E293B",
          },
          {
            id: "s4-water",
            type: "diagram" as const,
            shape: "water_level" as const,
            x: 140,
            y: 220,
            width: 520,
            height: 220,
            label: "Ice Layer on Top • Liquid Water (4°C) Below",
            appearAtMs: 1200,
            durationMs: 1500,
            color: "#0284C7",
          },
        ],
      },
    ];

    for (const s of stepDefs) {
      const tts = await synthesizeSpeech({
        text: s.narrationText,
        language: "en-IN",
        speaker: "guru",
      });
      const stored = await putMediaObject(
        `episodes/${ep1.slug}/step-${s.stepOrder}.${tts.extension}`,
        tts.audioBuffer,
        tts.contentType,
      );
      await db.insert(episodeSteps).values({
        episodeId: ep1.id,
        stepOrder: s.stepOrder,
        stage: s.stage,
        title: s.title,
        narrationText: s.narrationText,
        simplerText: s.simplerText,
        captionsJson: s.captionsJson,
        whiteboardJson: s.whiteboardJson,
        audioR2Key: stored.key,
        durationMs: s.durationMs,
        language: "en-IN",
        sourceRef: "NCERT Class 7 Science",
      });
    }

    await db.insert(quizQuestions).values([
      {
        episodeId: ep1.id,
        sortOrder: 1,
        prompt: "Why does ice have lower density than liquid water?",
        optionsJson: [
          "Ice molecules weigh less than water molecules",
          "Water molecules form an open lattice with empty space when frozen",
          "Ice traps air bubbles from the freezer",
          "Water loses mass when it freezes",
        ],
        correctIndex: 1,
        hint: "Think about how tightly or loosely the H2O molecules are spaced.",
        explanation:
          "When water freezes, hydrogen bonds hold H2O molecules in an open hexagonal lattice, increasing volume for the same mass.",
      },
      {
        episodeId: ep1.id,
        sortOrder: 2,
        prompt: "What is the formula for density?",
        optionsJson: [
          "Mass × Volume",
          "Volume / Mass",
          "Mass / Volume",
          "Mass + Volume",
        ],
        correctIndex: 2,
        hint: "Density tells us how much mass fits inside a given space (volume).",
        explanation:
          "Density = Mass / Volume. Larger volume with the same mass lowers density.",
      },
      {
        episodeId: ep1.id,
        sortOrder: 3,
        prompt: "How does floating ice help fish in freezing winter lakes?",
        optionsJson: [
          "It heats the water to 50°C",
          "It forms an insulating layer on top, keeping liquid water underneath",
          "It turns fish into ice too",
          "It removes oxygen from the lake",
        ],
        correctIndex: 1,
        hint: "Remember the 'winter blanket' diagram!",
        explanation:
          "Ice floats on the surface and insulates the liquid water below so aquatic life can survive.",
      },
    ]);

    // Seed 1 sample open report so Admin Portal triage queue has data
    await db.insert(mistakeReports).values({
      reporterUserId: learnerId,
      episodeId: ep1.id,
      category: "audio_sync",
      description:
        "Sample report: Check 1.5x speed sync on Step 2 molecule diagram.",
      status: "open",
    });
  }

  // Episode 2 (In Review — for Admin Portal review workflow)
  const [existingEp2] = await db
    .select()
    .from(episodes)
    .where(eq(episodes.slug, "metal-spoon-vs-wood"));

  if (!existingEp2) {
    const [ep2] = await db
      .insert(episodes)
      .values({
        chapterId: ch1.id,
        slug: "metal-spoon-vs-wood",
        title: "Why Do Metal Spoons Feel Colder Than Wood?",
        summary:
          "Explore thermal conductivity and why conductors pull heat from your hand faster.",
        storyHook:
          "Touch a steel spoon and a wooden spoon on the same table—why does steel feel icy cold?",
        pipPrompt:
          "Wait—if both spoons are in the same room at the same temperature, how can the metal one feel colder?",
        pipRubricKeywords: [
          "conductor",
          "heat",
          "transfer",
          "hand",
          "faster",
          "wood",
          "insulator",
        ],
        drawPrompt:
          "Draw a metal spoon and a wooden spoon with arrows showing heat leaving your hand.",
        drawExpectedLabels: ["metal", "wood", "heat"],
        recapBullets: [
          "Both spoons are at room temperature.",
          "Metal is a good conductor, so it draws heat from your warm hand quickly.",
        ],
        estimatedMinutes: 7,
        language: "en-IN",
        sourceRef: "NCERT Class 7 Science • Chapter 4 Heat",
        reviewStatus: "in_review",
        sortOrder: 2,
      })
      .returning();

    await db.insert(episodeSteps).values({
      episodeId: ep2.id,
      stepOrder: 1,
      stage: "hook",
      title: "Same Room, Different Feel",
      narrationText:
        "Even though both spoons sit at the exact same room temperature, metal conducts heat away from your fingers much faster than wood.",
      simplerText:
        "Metal steals warmth from your hand fast, while wood keeps it.",
      captionsJson: [
        {
          startMs: 0,
          endMs: 8000,
          text: "Metal conducts heat away from your fingers much faster than wood.",
        },
      ],
      whiteboardJson: [
        {
          id: "ep2-s1-title",
          type: "title",
          x: 70,
          y: 70,
          text: "Conductors vs. Insulators",
          fontSize: 34,
          appearAtMs: 200,
          durationMs: 900,
          color: "#1E293B",
        },
      ],
      durationMs: 8000,
      language: "en-IN",
      sourceRef: "NCERT Class 7 Science • Chapter 4 Heat",
    });
  }

  // Episode 3 (Approved in Chapter 2)
  const [existingEp3] = await db
    .select()
    .from(episodes)
    .where(eq(episodes.slug, "turmeric-and-soap-indicator"));

  if (!existingEp3) {
    const [ep3] = await db
      .insert(episodes)
      .values({
        chapterId: ch2.id,
        slug: "turmeric-and-soap-indicator",
        title: "Turmeric & Soap: Kitchen Chemistry",
        summary:
          "Why yellow haldi stains turn bright red when washed with soap.",
        storyHook:
          "Ever spilled yellow curry on a white shirt and watched soap turn it bright red?",
        pipPrompt:
          "Why did soap turn the yellow turmeric stain red instead of washing it away?",
        pipRubricKeywords: ["base", "indicator", "turmeric", "acid", "red"],
        drawPrompt: "Draw a shirt stain changing from yellow to red with soap.",
        drawExpectedLabels: ["turmeric", "base", "red"],
        recapBullets: [
          "Turmeric is a natural acid-base indicator.",
          "Soap is basic (alkaline), turning turmeric deep red.",
        ],
        estimatedMinutes: 6,
        language: "en-IN",
        sourceRef: "NCERT Class 7 Science • Chapter 5 Acids, Bases and Salts",
        reviewStatus: "approved",
        reviewedBy: adminId,
        reviewedAt: new Date(),
        sortOrder: 1,
      })
      .returning();

    await db.insert(episodeSteps).values({
      episodeId: ep3.id,
      stepOrder: 1,
      stage: "hook",
      title: "The Magic Haldi Stain",
      narrationText:
        "Turmeric contains curcumin, a natural indicator that stays yellow in acids and neutral water, but turns deep reddish-brown when it meets a base like soap.",
      simplerText:
        "Turmeric acts like a color detective—it turns red when it touches soap!",
      captionsJson: [
        {
          startMs: 0,
          endMs: 9000,
          text: "Turmeric is a natural indicator that turns reddish-brown when it meets a base like soap.",
        },
      ],
      whiteboardJson: [
        {
          id: "ep3-s1-title",
          type: "title",
          x: 70,
          y: 70,
          text: "Natural Indicators: Turmeric",
          fontSize: 34,
          appearAtMs: 200,
          durationMs: 900,
          color: "#B45309",
        },
      ],
      durationMs: 9000,
      language: "en-IN",
      sourceRef: "NCERT Class 7 Science • Chapter 5",
    });

    await db.insert(quizQuestions).values([
      {
        episodeId: ep3.id,
        sortOrder: 1,
        prompt: "What color does turmeric turn when mixed with soap solution?",
        optionsJson: ["Blue", "Reddish-brown", "Green", "Colorless"],
        correctIndex: 1,
        hint: "Think of washing a haldi stain with soap!",
        explanation:
          "Soap is basic, and turmeric turns reddish-brown in basic solutions.",
      },
    ]);
  }

  console.log("Seeding Japanese & NCERT Maths JSON lessons...");

  interface JsonLesson {
    id: string;
    subject: { id: string; title: string };
    chapter: { id: string; title: string; order: number };
    title: string;
    goal: string;
    minutes: number;
    textbookRef?: string;
    voiceLanguage?: string;
    steps: Array<{
      id: string;
      type: string;
      say: string;
      caption?: string;
      kana?: string;
      romaji?: string;
      example?: { ja: string; romaji: string; meaning: string };
      board?: {
        kind: string;
        items?: string[];
        kana?: string;
        strokeCount?: number;
        parts?: number;
        shaded?: number;
        cuts?: string;
        denominators?: number[];
      };
    }>;
    practice: Array<{
      id: string;
      type: string;
      prompt: string;
      options?: string[];
      answer: string | number | string[];
      explanation: string;
      hint?: string;
    }>;
    recap: string[];
  }

  async function seedJsonCourseLesson(params: {
    courseSlug: string;
    courseTitle: string;
    subject: string;
    classGrade: number;
    board: string;
    description: string;
    accentColor: string;
    sortOrder: number;
    lesson: JsonLesson;
    ttsLanguage: string;
    pipPrompt: string;
    pipRubricKeywords: string[];
    drawPrompt: string;
    drawExpectedLabels: string[];
  }) {
    const { lesson } = params;
    let [jsonCourse] = await db
      .select()
      .from(courses)
      .where(eq(courses.slug, params.courseSlug));

    if (!jsonCourse) {
      [jsonCourse] = await db
        .insert(courses)
        .values({
          slug: params.courseSlug,
          title: params.courseTitle,
          subject: params.subject,
          classGrade: params.classGrade,
          board: params.board,
          description: params.description,
          accentColor: params.accentColor,
          sortOrder: params.sortOrder,
        })
        .returning();
    }

    const existingChaps = await db
      .select()
      .from(chapters)
      .where(eq(chapters.courseId, jsonCourse.id));

    let chap = existingChaps.find((c) => c.slug === lesson.chapter.id);
    if (!chap) {
      [chap] = await db
        .insert(chapters)
        .values({
          courseId: jsonCourse.id,
          slug: lesson.chapter.id,
          title: lesson.chapter.title,
          description: lesson.goal,
          sortOrder: lesson.chapter.order,
        })
        .returning();
    }

    const [existingEp] = await db
      .select()
      .from(episodes)
      .where(eq(episodes.slug, lesson.id));

    if (existingEp) return;

    const [ep] = await db
      .insert(episodes)
      .values({
        chapterId: chap.id,
        slug: lesson.id,
        title: lesson.title,
        summary: lesson.goal,
        storyHook: lesson.goal,
        pipPrompt: params.pipPrompt,
        pipRubricKeywords: params.pipRubricKeywords,
        drawPrompt: params.drawPrompt,
        drawExpectedLabels: params.drawExpectedLabels,
        recapBullets: lesson.recap,
        estimatedMinutes: lesson.minutes,
        language: params.ttsLanguage,
        sourceRef:
          lesson.textbookRef ??
          `${lesson.subject.title} • ${lesson.chapter.title}`,
        reviewStatus: "approved",
        reviewedBy: adminId,
        reviewedAt: new Date(),
        sortOrder: 1,
      })
      .returning();

    for (let idx = 0; idx < lesson.steps.length; idx++) {
      const s = lesson.steps[idx];
      const blocks: WhiteboardBlock[] = [
        {
          id: `${lesson.id}-${s.id}-title`,
          type: "title",
          x: 70,
          y: 64,
          text: s.caption ?? lesson.title,
          fontSize: 32,
          appearAtMs: 150,
          durationMs: 700,
          color: params.accentColor,
        },
      ];

      if (s.board?.kind === "kanaRow" && s.board.items) {
        blocks.push({
          id: `${lesson.id}-${s.id}-kanaRow`,
          type: "kanaRow",
          items: s.board.items,
          appearAtMs: 500,
          durationMs: 900,
          color: params.accentColor,
        });
      } else if (s.board?.kind === "strokeOrder" && s.board.kana) {
        blocks.push({
          id: `${lesson.id}-${s.id}-stroke`,
          type: "strokeOrder",
          kana: s.board.kana,
          strokeCount: s.board.strokeCount ?? 2,
          romaji: s.example?.romaji,
          meaning: s.example
            ? `${s.example.ja} = ${s.example.meaning}`
            : undefined,
          appearAtMs: 500,
          durationMs: 900,
          color: params.accentColor,
        });
      } else if (s.type === "trace" && s.kana) {
        blocks.push({
          id: `${lesson.id}-${s.id}-trace`,
          type: "strokeOrder",
          kana: s.kana,
          strokeCount: 2,
          romaji: s.romaji,
          meaning: "Trace along the guide",
          appearAtMs: 300,
          durationMs: 700,
          color: "#F59E0B",
        });
      } else if (s.board?.kind === "circle") {
        blocks.push({
          id: `${lesson.id}-${s.id}-circle`,
          type: "fractionCircle",
          cx: 500,
          cy: 305,
          radius: 145,
          parts: s.board.parts ?? 1,
          shaded: s.board.shaded ?? 0,
          unequal: s.board.cuts === "unequal",
          label: s.caption,
          appearAtMs: 400,
          durationMs: 900,
          color: params.accentColor,
        });
      } else if (s.board?.kind === "fractionStrips" && s.board.denominators) {
        blocks.push({
          id: `${lesson.id}-${s.id}-strips`,
          type: "fractionStrips",
          denominators: s.board.denominators,
          appearAtMs: 400,
          durationMs: 900,
          color: params.accentColor,
        });
      } else {
        blocks.push({
          id: `${lesson.id}-${s.id}-callout`,
          type: "callout",
          x: 110,
          y: 220,
          text: s.say,
          tone: "info",
          appearAtMs: 300,
          durationMs: 800,
          color: params.accentColor,
        });
      }

      const tts = await synthesizeSpeech({
        text: s.say,
        language: params.ttsLanguage,
        speaker: "guru",
      });
      const stored = await putMediaObject(
        `episodes/${lesson.id}/step-${idx + 1}.${tts.extension}`,
        tts.audioBuffer,
        tts.contentType,
      );

      const durationMs = Math.max(4500, s.say.length * 65);
      await db.insert(episodeSteps).values({
        episodeId: ep.id,
        stepOrder: idx + 1,
        stage:
          idx === 0
            ? "hook"
            : idx === lesson.steps.length - 1
              ? "recap"
              : "concept",
        title: s.caption ?? s.id,
        narrationText: s.say,
        simplerText: s.caption ?? s.say,
        audioR2Key: stored.key,
        captionsJson: [{ startMs: 0, endMs: durationMs, text: s.say }],
        whiteboardJson: blocks,
        durationMs,
        language: params.ttsLanguage,
        sourceRef: lesson.textbookRef ?? lesson.chapter.title,
      });
    }

    const quizRows = lesson.practice
      .filter((q) => Array.isArray(q.options) && q.options.length > 0)
      .map((q, qIdx) => {
        const opts = q.options ?? [];
        const ansStr = String(q.answer);
        const correctIdx = Math.max(0, opts.indexOf(ansStr));
        return {
          episodeId: ep.id,
          sortOrder: qIdx + 1,
          prompt: q.prompt,
          optionsJson: opts,
          correctIndex: correctIdx,
          hint: q.hint ?? q.explanation,
          explanation: q.explanation,
        };
      });

    if (quizRows.length > 0) {
      await db.insert(quizQuestions).values(quizRows);
    }
  }

  await seedJsonCourseLesson({
    courseSlug: "japanese-hiragana",
    courseTitle: "Japanese — Hiragana Basics",
    subject: "Japanese",
    classGrade: 1,
    board: "JLPT N5",
    description:
      "Read, hear, and trace Japanese Hiragana vowels with Bujila's interactive whiteboard.",
    accentColor: "#E11D48",
    sortOrder: 2,
    lesson: jaHira01 as JsonLesson,
    ttsLanguage: "en-IN",
    pipPrompt:
      "Explain the 5 Japanese vowels and give one example word you learned!",
    pipRubricKeywords: ["a", "i", "u", "e", "o", "vowel"],
    drawPrompt: "Draw the Hiragana vowel あ (a) or い (i) from memory.",
    drawExpectedLabels: ["あ", "い"],
  });

  await seedJsonCourseLesson({
    courseSlug: "maths-class-6-ncert",
    courseTitle: "Maths — Ganita Prakash Class 6",
    subject: "Maths",
    classGrade: 6,
    board: "NCERT",
    description:
      "Visual NCERT Class 6 Maths episodes with equal-share fractions and interactive strips.",
    accentColor: "#D97706",
    sortOrder: 3,
    lesson: ma6Frac01 as JsonLesson,
    ttsLanguage: "en-IN",
    pipPrompt: "Why is 1/2 bigger than 1/4 when sharing a pitha?",
    pipRubricKeywords: ["equal", "parts", "half", "fourth", "smaller"],
    drawPrompt: "Draw a circle cut into 4 equal parts and shade 1/4.",
    drawExpectedLabels: ["1/4", "equal", "whole"],
  });

  console.log("Seed complete!");
  console.log("  Admin:   admin@bujila.in / Admin@12345");
  console.log("  Learner: aarav@bujila.in / Learner@12345");
}

seed()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
