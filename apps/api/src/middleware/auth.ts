import type { Context, Next } from "hono";
import { auth } from "../auth.js";

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export type AppEnv = {
  Variables: {
    user: AuthUser;
  };
};

export async function requireAuth(c: Context<AppEnv>, next: Next) {
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  c.set("user", {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: (session.user as { role?: string }).role ?? "learner",
  });

  await next();
}

export async function requireReviewer(c: Context<AppEnv>, next: Next) {
  const session = await auth.api.getSession({
    headers: c.req.raw.headers,
  });

  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const role = (session.user as { role?: string }).role ?? "learner";
  if (role !== "admin" && role !== "reviewer") {
    return c.json({ error: "Forbidden: Reviewer or Admin role required" }, 403);
  }

  c.set("user", {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role,
  });

  await next();
}
