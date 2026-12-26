import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { phoneNumber } from "better-auth/plugins";
import { db } from "./db/index.js";
import * as schema from "./db/schema.js";
import { env } from "./env.js";

const socialProviders =
  env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      }
    : undefined;

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: (request) => {
    const origins = env.CORS_ORIGINS.split(",").map((s) => s.trim());
    origins.push(env.BETTER_AUTH_URL);
    const reqOrigin = request?.headers.get("origin");
    if (
      reqOrigin &&
      (reqOrigin.startsWith("http://localhost:") ||
        reqOrigin.startsWith("http://127.0.0.1:") ||
        reqOrigin.startsWith("http://10.") ||
        reqOrigin.startsWith("http://192.168.") ||
        reqOrigin.startsWith("exp://"))
    ) {
      origins.push(reqOrigin);
    }
    return origins;
  },
  advanced: {
    disableOriginCheck: true,
    disableCSRFCheck: true,
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
  },
  socialProviders,
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "learner",
        input: false,
      },
    },
  },
  plugins: [
    phoneNumber({
      sendOTP: ({ phoneNumber: phone, code }) => {
        // In production, integrate SMS gateway (e.g., MSG91 / Twilio).
        // In dev/hackathon mode, log OTP clearly so testers can verify immediately.
        console.log(`[BetterAuth OTP] Phone: ${phone} | Code: ${code}`);
      },
      signUpOnVerification: {
        getTempEmail: (phone) => `${phone.replace(/\+/g, "")}@phone.bujila.in`,
        getTempName: (phone) => `Learner ${phone.slice(-4)}`,
      },
    }),
  ],
});

export type AuthInstance = typeof auth;
