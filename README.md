# Bujila 🦉

**Learn aloud. Teach Pip. Remember forever.**

Bujila is a voice-first AI tutor and synchronized whiteboard app for Indian school students (Classes 6–8), built for the **Sarvam Year-End Hackathon (Track: Resolution 04 — Learn a New Skill)**.

Instead of passive videos or tap-through MCQs, Bujila teaches aloud in the learner's own language on a live whiteboard, lets students **Raise Hand** anytime by voice or text (resuming at the exact paused millisecond), and verifies true comprehension through **Teach Pip**—where a confused AI classmate asks the learner to explain the idea back in their own words.

---

## Sarvam AI Products Used

| Sarvam Product | Role in Bujila | Code Location |
|---|---|---|
| **Sarvam 105B** | Core reasoning LLM for live *Raise Hand* doubts, *Explain Simpler*, and *Teach Pip* evaluation | [sarvam.ts](apps/api/src/services/sarvam.ts), [agents.ts](apps/api/src/services/agents.ts) |
| **Bulbul (`bulbul:v2`)** | Natural Indian-accented TTS for **Bujila** and **Pip** across 10+ Indian languages | [sarvam.ts](apps/api/src/services/sarvam.ts) |
| **Saaras (`saaras:v2`)** | Multilingual STT for spoken *Raise Hand* doubts & voice interactions | [sarvam.ts](apps/api/src/services/sarvam.ts) |
| **Mayura / Sarvam Translate** | Translates episode narration & simpler explanations into the learner's chosen language | [sarvam-adapters.ts](apps/api/src/services/sarvam-adapters.ts), [courses.ts](apps/api/src/routes/courses.ts) |
| **Sarvam Prism** | Decisions & confidence probability scoring for *Teach Pip* comprehension checks | [sarvam-adapters.ts](apps/api/src/services/sarvam-adapters.ts), [agents.ts](apps/api/src/services/agents.ts) |
| **Document AI** | Parses uploaded homework photos / NCERT excerpts into step-by-step hints | [sarvam-adapters.ts](apps/api/src/services/sarvam-adapters.ts), [playback.ts](apps/api/src/routes/playback.ts) |
| **Dictate** | Long-form speech-to-text for extended student explanations | [sarvam-adapters.ts](apps/api/src/services/sarvam-adapters.ts), [playback.ts](apps/api/src/routes/playback.ts) |
| **Voice Agents** | Unified Saaras → Sarvam 105B → Bulbul classroom conversation loop | [sarvam-adapters.ts](apps/api/src/services/sarvam-adapters.ts) |

---

## Supported Indian Languages (10 + English)

Configured in [packages/shared/src/brand.ts](packages/shared/src/brand.ts):
`en-IN` (English), `hi-IN` (Hindi/Hinglish), `as-IN` (Assamese), `bn-IN` (Bengali), `ta-IN` (Tamil), `te-IN` (Telugu), `kn-IN` (Kannada), `ml-IN` (Malayalam), `mr-IN` (Marathi), `gu-IN` (Gujarati), `pa-IN` (Punjabi).

---

## Monorepo Architecture

```text
bujila/
├── apps/
│   ├── api/         # Hono + TypeScript + PostgreSQL (Drizzle) + Better Auth + Cloudflare R2 + Sarvam AI
│   ├── admin/       # React + Vite + TanStack (Router, Query, Table) + shadcn/ui Content Review Portal
│   └── platform/    # React Native (Expo Router) + TanStack Query + Zustand + NativeWind learner app
├── packages/
│   ├── shared/      # Zod schemas, deterministic whiteboard blocks, global THEME tokens, brand config
│   └── assets/      # Bujila owl mascot poses, GIFs, wordmark, and app icons
```

---

## Local Setup

### Prerequisites
- Node.js 20+, `pnpm` (or `bun`), and Docker (for PostgreSQL 16)

### 1. Environment & Database
```bash
cp .env.example .env
# Add your SARVAM_API_KEY (and optional Cloudflare R2 / Google OAuth keys) in .env

docker compose up -d
pnpm install
pnpm db:push
pnpm db:seed
```

### 2. Run All Apps
```bash
# Terminal 1: Hono API (http://localhost:3000)
pnpm dev:api

# Terminal 2: Admin Content Review Portal (http://localhost:5173)
pnpm dev:admin

# Terminal 3: React Native Platform App (Android / iOS / Web)
pnpm dev:platform
```

### 3. Verify Typecheck, Build & Tests
```bash
pnpm typecheck
pnpm build
pnpm test
```

### Demo Accounts (Seeded)
- **Admin / Reviewer:** `admin@bujila.in` / `Admin@12345`
- **Learner:** `aarav@bujila.in` / `Learner@12345`
