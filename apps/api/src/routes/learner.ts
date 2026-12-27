import {
  OnboardingProfileInputSchema,
  ParentalConsentInputSchema,
} from "@bujila/shared";
import { zValidator } from "@hono/zod-validator";
import { and, count, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  dailyMissions,
  doubtLogs,
  episodeProgress,
  learnerProfiles,
  parentalConsents,
  savedNotes,
  teachPipSessions,
  user,
} from "../db/schema.js";
import { type AppEnv, requireAuth } from "../middleware/auth.js";

export const learnerRoutes = new Hono<AppEnv>();

learnerRoutes.use("*", requireAuth);

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * GET /api/learner/me
 * Returns learner profile, parental consent status, and today's missions.
 */
learnerRoutes.get("/me", async (c) => {
  const authUser = c.get("user");
  const [profile] = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.userId, authUser.id));

  const [consent] = await db
    .select()
    .from(parentalConsents)
    .where(eq(parentalConsents.learnerUserId, authUser.id));

  const today = todayStr();
  let missions = await db
    .select()
    .from(dailyMissions)
    .where(
      and(
        eq(dailyMissions.learnerUserId, authUser.id),
        eq(dailyMissions.missionDate, today),
      ),
    );

  if (missions.length === 0 && profile) {
    const defaults = [
      {
        learnerUserId: authUser.id,
        missionDate: today,
        code: "complete_episode",
        title: "Complete 1 Lesson",
        targetCount: 1,
        currentCount: 0,
        xpReward: 40,
        completed: false,
      },
      {
        learnerUserId: authUser.id,
        missionDate: today,
        code: "ask_doubt",
        title: "Ask Guru 1 Question",
        targetCount: 1,
        currentCount: 0,
        xpReward: 20,
        completed: false,
      },
      {
        learnerUserId: authUser.id,
        missionDate: today,
        code: "combo_2x",
        title: "Get a 2x Combo",
        targetCount: 1,
        currentCount: 0,
        xpReward: 30,
        completed: false,
      },
    ];
    missions = await db.insert(dailyMissions).values(defaults).returning();
  }

  const visibleMissions = missions.filter((m) => m.code !== "daily_bonus");
  const bonusRow = missions.find((m) => m.code === "daily_bonus");
  const allQuestsDone =
    visibleMissions.length > 0 && visibleMissions.every((m) => m.completed);
  const dailyBonus = {
    claimed: Boolean(bonusRow?.completed),
    eligible: allQuestsDone && !bonusRow?.completed,
    xpReward: 30,
  };

  const [completedEpCount] = await db
    .select({ value: count() })
    .from(episodeProgress)
    .where(
      and(
        eq(episodeProgress.learnerUserId, authUser.id),
        eq(episodeProgress.status, "completed"),
      ),
    );
  const [pipCount] = await db
    .select({ value: count() })
    .from(teachPipSessions)
    .where(eq(teachPipSessions.learnerUserId, authUser.id));
  const [doubtCount] = await db
    .select({ value: count() })
    .from(doubtLogs)
    .where(eq(doubtLogs.learnerUserId, authUser.id));

  const completedEpisodes = completedEpCount?.value ?? 0;
  const pipSessions = pipCount?.value ?? 0;
  const doubts = doubtCount?.value ?? 0;
  const xp = profile?.xp ?? 0;
  const streakDays = profile?.streakDays ?? 0;

  const badges = [
    {
      code: "first_lesson",
      name: "First Lesson",
      earned: completedEpisodes >= 1,
      progressLabel: `${Math.min(completedEpisodes, 1)}/1 lesson`,
    },
    {
      code: "kind_teacher",
      name: "Kind Teacher",
      earned: pipSessions >= 1,
      progressLabel: `${Math.min(pipSessions, 1)}/1 Teach Pip`,
    },
    {
      code: "curious_mind",
      name: "Curious Mind",
      earned: doubts >= 1,
      progressLabel: `${Math.min(doubts, 1)}/1 doubt`,
    },
    {
      code: "fast_learner",
      name: "Fast Learner",
      earned: xp >= 100,
      progressLabel: `${Math.min(xp, 100)}/100 XP`,
    },
    {
      code: "streak_3",
      name: "3-Day Streak",
      earned: streakDays >= 3,
      progressLabel: `${Math.min(streakDays, 3)}/3 days`,
    },
  ];

  return c.json({
    user: authUser,
    profile: profile ?? null,
    parentalConsent: consent ?? null,
    missions: visibleMissions,
    dailyBonus,
    badges,
  });
});

/**
 * POST /api/learner/claim-daily-bonus
 * Claims the +30 XP Daily Quests chest once all 3 daily quests are completed.
 */
learnerRoutes.post("/claim-daily-bonus", async (c) => {
  const authUser = c.get("user");
  const today = todayStr();

  const missions = await db
    .select()
    .from(dailyMissions)
    .where(
      and(
        eq(dailyMissions.learnerUserId, authUser.id),
        eq(dailyMissions.missionDate, today),
      ),
    );

  const alreadyClaimed = missions.some(
    (m) => m.code === "daily_bonus" && m.completed,
  );
  if (alreadyClaimed) {
    return c.json({ error: "Daily bonus already claimed today" }, 400);
  }

  const quests = missions.filter((m) => m.code !== "daily_bonus");
  if (quests.length === 0 || !quests.every((m) => m.completed)) {
    return c.json(
      { error: "Complete all daily quests before claiming the +30 XP bonus" },
      400,
    );
  }

  await db.insert(dailyMissions).values({
    learnerUserId: authUser.id,
    missionDate: today,
    code: "daily_bonus",
    title: "Daily Quests Bonus",
    targetCount: 1,
    currentCount: 1,
    xpReward: 30,
    completed: true,
  });

  const [profile] = await db
    .select()
    .from(learnerProfiles)
    .where(eq(learnerProfiles.userId, authUser.id));

  const newXp = (profile?.xp ?? 0) + 30;
  if (profile) {
    await db
      .update(learnerProfiles)
      .set({ xp: newXp, updatedAt: new Date() })
      .where(eq(learnerProfiles.id, profile.id));
  }

  return c.json({ ok: true, xpAdded: 30, totalXp: newXp });
});

/**
 * POST /api/learner/onboarding
 * Creates or updates learner profile (class, board, language, daily goal).
 */
learnerRoutes.post(
  "/onboarding",
  zValidator("json", OnboardingProfileInputSchema),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");

    const [existing] = await db
      .select()
      .from(learnerProfiles)
      .where(eq(learnerProfiles.userId, authUser.id));

    if (existing) {
      const [updated] = await db
        .update(learnerProfiles)
        .set({
          displayName: input.displayName,
          classGrade: input.classGrade,
          board: input.board,
          preferredLanguage: input.preferredLanguage,
          dailyGoalMinutes: input.dailyGoalMinutes,
          updatedAt: new Date(),
        })
        .where(eq(learnerProfiles.userId, authUser.id))
        .returning();
      return c.json({ profile: updated });
    }

    const [created] = await db
      .insert(learnerProfiles)
      .values({
        userId: authUser.id,
        displayName: input.displayName,
        classGrade: input.classGrade,
        board: input.board,
        preferredLanguage: input.preferredLanguage,
        dailyGoalMinutes: input.dailyGoalMinutes,
      })
      .returning();

    return c.json({ profile: created }, 201);
  },
);

/**
 * POST /api/learner/parental-consent
 * Records verifiable parental consent (India DPDP compliance).
 */
learnerRoutes.post(
  "/parental-consent",
  zValidator("json", ParentalConsentInputSchema),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");

    const [existing] = await db
      .select()
      .from(parentalConsents)
      .where(eq(parentalConsents.learnerUserId, authUser.id));

    if (existing) {
      const [updated] = await db
        .update(parentalConsents)
        .set({
          parentName: input.parentName,
          parentContact: input.parentContact,
          verificationMethod: input.verificationMethod,
          status: "verified",
          consentedAt: new Date(),
        })
        .where(eq(parentalConsents.learnerUserId, authUser.id))
        .returning();
      return c.json({ parentalConsent: updated });
    }

    const [created] = await db
      .insert(parentalConsents)
      .values({
        learnerUserId: authUser.id,
        parentName: input.parentName,
        parentContact: input.parentContact,
        verificationMethod: input.verificationMethod,
        status: "verified",
      })
      .returning();

    return c.json({ parentalConsent: created }, 201);
  },
);

/**
 * PATCH /api/learner/preferences
 * Updates accessibility and data-saver preferences.
 */
learnerRoutes.patch(
  "/preferences",
  zValidator(
    "json",
    z.object({
      displayName: z.string().min(1).max(60).optional(),
      classGrade: z.number().int().min(1).max(12).optional(),
      board: z.string().min(2).max(40).optional(),
      dailyGoalMinutes: z.number().int().min(5).max(120).optional(),
      preferredLanguage: z.string().optional(),
      reducedMotion: z.boolean().optional(),
      textOnlyMode: z.boolean().optional(),
      dataSaver: z.boolean().optional(),
    }),
  ),
  async (c) => {
    const authUser = c.get("user");
    const input = c.req.valid("json");

    const [updated] = await db
      .update(learnerProfiles)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(eq(learnerProfiles.userId, authUser.id))
      .returning();

    if (!updated) {
      return c.json({ error: "Profile not found" }, 404);
    }

    return c.json({ profile: updated });
  },
);

/**
 * GET /api/learner/notes
 * Returns all saved episode recap notes for the learner.
 */
learnerRoutes.get("/notes", async (c) => {
  const authUser = c.get("user");
  const notes = await db
    .select()
    .from(savedNotes)
    .where(eq(savedNotes.learnerUserId, authUser.id))
    .orderBy(desc(savedNotes.createdAt));

  return c.json({ notes });
});

/**
 * DELETE /api/learner/account
 * Self-serve DPDP data & account deletion.
 */
learnerRoutes.delete("/account", async (c) => {
  const authUser = c.get("user");
  await db.delete(user).where(eq(user.id, authUser.id));
  return c.json({ deleted: true });
});
