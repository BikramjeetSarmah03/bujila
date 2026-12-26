import { resolve } from "node:path";
import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: resolve(process.cwd(), "../../.env") });
dotenv.config();

const EnvSchema = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z
    .string()
    .default("postgresql://bujila:bujila_dev_password@localhost:5432/bujila"),
  BETTER_AUTH_SECRET: z
    .string()
    .default("bujila-dev-secret-change-in-production-32chars"),
  BETTER_AUTH_URL: z.string().default("http://localhost:3000"),
  GOOGLE_CLIENT_ID: z.string().optional().default(""),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(""),
  CORS_ORIGINS: z
    .string()
    .default(
      "http://localhost:3001,http://localhost:5173,http://localhost:8081,exp://localhost:8081",
    ),
  R2_ACCOUNT_ID: z.string().optional().default(""),
  R2_ACCESS_KEY_ID: z.string().optional().default(""),
  R2_SECRET_ACCESS_KEY: z.string().optional().default(""),
  R2_BUCKET_NAME: z.string().default("bujila-media"),
  R2_PUBLIC_URL: z.string().optional().default(""),
  SARVAM_API_KEY: z.string().optional().default(""),
  SARVAM_API_BASE_URL: z.string().default("https://api.sarvam.ai"),
  OPENAI_API_KEY: z.string().optional().default(""),
});

export const env = EnvSchema.parse(process.env);
