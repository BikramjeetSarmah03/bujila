import {
  OnboardingProfileInputSchema,
  ParentalConsentInputSchema,
} from "@bujila/shared";
import { zValidator } from "@hono/zod-validator";
import { and, desc, eq } from "drizzle-orm";
import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  dailyMissions,
  learnerProfiles,
  parentalConsents,
  savedNotes,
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
        title: "Finish 1 episode today",
        targetCount: 1,
        currentCount: 0,
        xpReward: 40,
        completed: false,
      },
      {
        learnerUserId: authUser.id,
        missionDate: today,
        code: "teach_pip",
        title: "Teach Pip in your own words",
        targetCount: 1,
        currentCount: 0,
        xpReward: 30,
        completed: false,
      },
      {
        learnerUserId: authUser.id,
        missionDate: today,
        code: "ask_doubt",
        title: "Raise your hand with 1 curiosity question",
        targetCount: 1,
        currentCount: 0,
        xpReward: 20,
        completed: false,
      },
    ];
    missions = await db.insert(dailyMissions).values(defaults).returning();
  }

  return c.json({
    user: authUser,
    profile: profile ?? null,
    parentalConsent: consent ?? null,
    missions,
  });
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
