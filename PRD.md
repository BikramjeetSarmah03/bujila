# Bujila — Product Requirements Document (PRD)

> **Status:** Production Specification (v2.0)  
> **Date:** 25 Dec 2026  
> **Owner:** @Bikram  
> **App Name:** Bujila *(teacher mascot: Bujila • classmate mascot: Pip)*

---

## 1. Executive Summary

**Bujila** is an AI-powered voice-and-whiteboard tutor built for Indian school learners (starting with Classes 6–8). It explains any topic aloud on a live, synchronized whiteboard in the learner's preferred language (English, Hinglish, Hindi, Assamese, and other regional languages via Sarvam AI), pairs it with a Duolingo-style daily habit loop, and enforces real comprehension through **Teach Pip**—where a confused AI classmate asks the learner to explain the concept back in their own words.

Unlike passive video lessons or tap-through quiz apps, Bujila lets learners **interrupt at any moment** ("Raise Hand" via voice or text), get an age-appropriate explanation within seconds, and resume the lesson seamlessly from the exact sentence and whiteboard stroke where they paused.

---

## 2. Problem Statement

1. **Static content cannot adapt:** Recorded videos and textbooks cannot pause, detect confusion, or re-explain a step in simpler words when a student gets lost.
2. **Language mismatch:** Millions of students think in one language (Hindi, Hinglish, Assamese, etc.) while studying textbooks in English.
3. **Illusion of competence:** Tapping multiple-choice answers measures recognition, not understanding. Students rarely get to *articulate* an idea aloud.

---

## 3. Target Users & Personas

| Persona | Primary Needs | Release Scope |
|---|---|---|
| **School Student (Classes 6–8)** | Clear spoken + visual explanations, regional/bilingual support, doubt clearing, practice & streaks | **P0 (MVP)** |
| **Parent** | Verifiable consent, child safety, progress visibility, time/spending control | **P0 (Consent) / P1 (Reports)** |
| **Content Reviewer / Admin** | Review AI-generated episodes, verify facts & strokes, approve/reject before publish, handle reports | **P0 (Admin Portal)** |
| **Teacher** | Class assignments, syllabus alignment, identifying class-wide concept gaps | **P2** |
| **Young Child / Adult Learner** | Story-led mode for younger kids; skill/curiosity mode for adults | **P2** |

---

## 4. Core Product Experience

### 4.1 The 8-Minute Episode Loop
Content is structured as **Course → Chapter → Episode**. Each episode follows a 6-stage interactive flow:

1. **Story Hook (45s):** Relatable real-world scenario introducing *why* the concept matters.
2. **Bujila Teaches on the Whiteboard (3m):** Pre-generated, human-reviewed narration synced millisecond-for-millisecond with animated whiteboard strokes (drawn from deterministic visual blocks) and live captions.
3. **Raise Hand — Live Doubts (Anytime):** Learner taps *Raise Hand* to ask via voice (STT) or text. Bujila pauses, answers in the learner's language, and resumes the lesson at the exact pause point.
4. **Teach Pip (2m):** *Pip*, a friendly confused AI classmate, asks the learner to explain the core idea back (voice or text). Pip evaluates understanding against a concept rubric and gives encouraging feedback or gentle follow-up prompts.
5. **Learner Draws (1m):** Learner sketches a simple diagram/label on the whiteboard canvas and receives structured feedback.
6. **Recap, Quiz, Reward & Streak (1m 15s):** Summary card saved to Notes, 3-question adaptive check with hints, XP awarded, and daily streak/mission updated.

### 4.2 User Journeys
- **First Visit:** Welcome → Sign In (Phone OTP / Google via Better Auth) → Parental Consent (for minors) → Language, Class, Board & Daily Goal → Placement / Diagnostic (P1) → Home.
- **Daily Return:** Reminder → Home (Today's Missions & Streak) → Episode → Spaced Revision / Mistake Monsters (P1) → Streak Celebration.

---

## 5. Goals & Non-Goals

### Goals
1. Learners understand a topic well enough to explain it back to Pip.
2. Learners return consistently for a 10-minute daily habit.
3. Every published lesson is factually accurate, source-backed, and child-safe.

### Non-Goals (First Release)
- All school subjects simultaneously (launch with **Science, Classes 6–8** first).
- Free-form AI-generated video (use deterministic synced whiteboard strokes instead).
- Open social chat between strangers.
- Full school/teacher classroom management suite (P2).

---

## 6. Feature Prioritization

### 6.1 Onboarding & Account
| Feature | Priority | Details |
|---|---|---|
| Phone OTP & Google Sign-In | **P0** | Powered by Better Auth; JWT/session tokens for mobile & web |
| Parental Consent for Minors | **P0** | Mandatory parent email/phone verification & consent timestamp before child data processing |
| Language, Class, Board & Daily Goal | **P0** | English, Hinglish, Hindi, Assamese; CBSE/ICSE/State; 5/10/15/20 min goals |
| Placement Check | **P1** | Quick 3-question baseline per subject |
| Multiple Learners per Family | **P1** | Switchable child profiles under one parent account |
| Guest Trial Lesson | **P1** | Try 1 episode before sign-up |

### 6.2 Learning Content
| Feature | Priority | Details |
|---|---|---|
| Course Library, Chapters & Episodes | **P0** | Structured progression with unlock states & completion tracking |
| Episode Intro, Recap & Saved Notes | **P0** | Key takeaways auto-saved per completed episode |
| Search | **P1** | Search across chapters, episodes, and saved notes |
| Test Out of a Chapter | **P1** | Diagnostic mastery check to skip ahead |
| Custom Course from Topic/Notes | **P2** | Learner-uploaded notes converted into episodes |

### 6.3 Teacher & Whiteboard
| Feature | Priority | Details |
|---|---|---|
| Mascot Voice + Talking/Pointing Animation | **P0** | Animated Bujila & Pip avatars synced to audio playback state |
| Synced Whiteboard Drawing & Captions | **P0** | Deterministic visual blocks (`diagram`, `label`, `arrow`, `formula`, `highlight`) timed per sentence |
| Playback Controls & Explain Simpler | **P0** | Pause, replay step, 0.75x / 1x / 1.25x / 1.5x speed, and "Explain Simpler" toggle |
| Raise Hand (Voice or Text) | **P0** | Instant pause, Sarvam STT/LLM/TTS response, seamless resume |
| Teach Pip | **P0** | Conversational teach-back evaluation with rubric scoring |
| Learner Drawing with Feedback | **P1** | Canvas sketch submission evaluated against expected visual elements |
| Circle & Ask, Stroke Replay | **P2** | Lasso part of the board to ask a targeted question |

### 6.4 Practice & Habit
| Feature | Priority | Details |
|---|---|---|
| Quizzes with Explanations & Hints | **P0** | Step-by-step hints and rationale on wrong answers |
| XP, Streak & Rest Pass | **P0** | Daily XP counter, streak tracking, freeze/rest pass protection |
| Mistake Monsters & Spaced Revision | **P1** | Wrong answers turn into reviewable "monsters" scheduled via SM-2 |
| Daily Missions, Reminders & Flashcards | **P1** | 3 daily micro-goals + push reminders |
| Skill Map, Boss Battles & Certificates | **P1** | Chapter-end mastery battles and shareable certificates |
| Chalk Shop & Mascot Outfits | **P2** | Cosmetic rewards earned with XP |

### 6.5 Safety, Parents & Platform
| Feature | Priority | Details |
|---|---|---|
| Android & iOS App (React Native / Expo) | **P0** | Offline-friendly caching, low-bandwidth audio streaming |
| Report a Mistake, Help & Data Deletion | **P0** | One-tap content flagging & self-serve account/data deletion |
| Admin Content Review Dashboard (React) | **P0** | Preview strokes + audio, inspect sources, approve/reject episodes, triage reports |
| Parent Report & Time Limits | **P1** | Weekly summary & daily screen-time cap |
| Subscriptions & UPI (Play Billing) | **P1** | Free daily lesson; Plus & Family plans |
| Offline Downloads & Data Saver | **P1** | Pre-fetch audio + stroke JSON on Wi-Fi |

---

## 7. System Architecture & Tech Stack

### 7.1 Monorepo Structure
```text
bujila/
├── apps/
│   ├── platform/        # React Native (Expo + TypeScript) learner app
│   ├── admin/           # React (Vite + TypeScript + Tailwind) Content Review & Ops Portal
│   └── api/             # Hono + TypeScript backend API
├── packages/
│   └── shared/          # Shared TypeScript types, Zod schemas, whiteboard block specs
└── package.json         # pnpm workspace root
```

### 7.2 Technology Choices
- **Platform Client (`apps/platform`):** React Native with Expo Router, TypeScript, `react-native-svg` for deterministic 60fps whiteboard stroke rendering, `expo-av` for audio playback & recording, and local async caching for low-bandwidth resilience.
- **Admin Portal (`apps/admin`):** React + Vite + TypeScript + Tailwind CSS. Provides the **Content Review Dashboard**, live whiteboard + audio step previewer, AI episode generator trigger, and safety/mistake report triage queue.
- **Backend API (`apps/api`):** **Hono** (TypeScript) running on Node.js / Cloudflare Workers-compatible runtime, with strict Zod request validation and structured JSON error handling.
- **Database:** **PostgreSQL** with **Drizzle ORM** for type-safe queries, schema migrations, and relational integrity.
- **Authentication:** **Better Auth** supporting Phone OTP, Google OAuth, and Email/Password (for admin/reviewers), with role-based access (`learner`, `parent`, `reviewer`, `admin`) and parental consent tracking.
- **Object & Audio Storage (Cloudflare R2):** Pre-generated lesson audio (`.mp3`/`.wav`), cached doubt TTS clips, and learner drawings stored in **Cloudflare R2** (via S3-compatible SDK / Worker binding) with CDN-friendly cache headers.
- **AI & Speech Layer (Sarvam AI + Pluggable Providers):**
  - **TTS:** Sarvam Bulbul (`bulbul:v2`) for natural Indian-accented English, Hinglish, Hindi, and Assamese voices (Bujila & Pip distinct speaker profiles).
  - **STT:** Sarvam Saarika / Saaras for accurate multilingual student voice input.
  - **LLM & Translation:** Sarvam-M (and configurable OpenAI/Gemini fallback) for Planner, Guru doubts, Pip teach-back evaluation, Sleuth fact-checking, and Mayura translation.
  - **Local/Dev Fallback:** Deterministic mock provider when API keys are omitted so local development and CI tests run without external spend.

---

## 8. AI Agent Crew & Content Pipeline

### 8.1 Agent Responsibilities
| Agent | Role | Execution Mode |
|---|---|---|
| **Planner** | Breaks a syllabus topic into 6-stage episode outlines | Offline Pipeline (P0) |
| **Bujila** | Writes narration scripts; answers live Raise Hand doubts | Pipeline + Live (P0) |
| **Animator** | Maps each sentence to deterministic whiteboard visual blocks & timing cues | Offline Pipeline (P0) |
| **Pip** | Evaluates learner's teach-back explanation against concept rubric | Live (P0) |
| **Sleuth** | Verifies factual claims against NCERT/board sources & flags uncertainty | Offline Pipeline (P0) |
| **Coach** | Schedules spaced revision & daily missions | Background (P1) |
| **Examiner** | Generates adaptive boss-battle questions | On-demand (P1) |

### 8.2 Content Pipeline
`Syllabus Topic` → `Planner (Outline)` → `Bujila + Animator (Script & Visual Blocks)` → `Sleuth (Source & Fact Check)` → `TTS Pre-generation (Cloudflare R2)` → `Human Review (Admin Portal)` → `Published`.

Each **Episode Step** stores:
- `stepOrder`, `stage` (`hook` | `teach` | `summary`)
- `narrationText`, `simplerText`, `captions` (word/phrase timed)
- `whiteboardBlocks` (JSON array of deterministic primitives: `title`, `text`, `diagram`, `arrow`, `highlight`, `formula`, `callout` with `startMs`/`durationMs`)
- `audioUrl` (Cloudflare R2 URL) & `durationMs`
- `language`, `sourceRef`, `reviewStatus` (`draft` | `in_review` | `approved` | `rejected`)

---

## 9. Core Data Model (PostgreSQL)

- `users` / `sessions` / `accounts` / `verifications` (Better Auth managed + `role`, `phone`, `locale`)
- `learner_profiles` (`userId`, `displayName`, `classGrade`, `board`, `preferredLanguage`, `dailyGoalMinutes`, `xp`, `streakDays`, `restPasses`, `lastActiveDate`)
- `parental_consents` (`learnerUserId`, `parentContact`, `verificationMethod`, `consentedAt`, `status`)
- `courses` → `chapters` → `episodes` (`id`, `title`, `slug`, `summary`, `estimatedMinutes`, `reviewStatus`, `publishedAt`, `sourceRef`)
- `episode_steps` (`episodeId`, `stepOrder`, `stage`, `narrationText`, `simplerText`, `captionsJson`, `whiteboardJson`, `audioR2Key`, `durationMs`, `language`)
- `quizzes` & `quiz_questions` (`episodeId`, `prompt`, `optionsJson`, `correctIndex`, `hint`, `explanation`)
- `episode_progress` (`learnerId`, `episodeId`, `status`, `lastStepOrder`, `teachPipScore`, `quizScore`, `xpEarned`, `completedAt`)
- `doubt_logs` (`learnerId`, `episodeId`, `stepOrder`, `questionText`, `answerText`, `audioR2Key`, `latencyMs`) *(voice audio not retained by default per privacy policy)*
- `teach_pip_sessions` (`learnerId`, `episodeId`, `transcript`, `score`, `feedback`, `passed`)
- `daily_missions` & `saved_notes`
- `mistake_reports` (`reporterId`, `episodeId`, `stepId`, `category`, `description`, `status`, `reviewedBy`)

---

## 10. Non-Functional Requirements

### 10.1 Acceptance Criteria (P0)
- Every published episode has `reviewStatus = 'approved'` from a human reviewer.
- Whiteboard drawing and narration remain synchronized across pause, replay, and speed changes (0.75x–1.5x).
- Live "Raise Hand" doubt responses begin streaming/playing within **3 seconds** in most cases.
- When uncertain or out-of-scope, Bujila explicitly states what it does not know instead of hallucinating.
- After a doubt is resolved, the episode resumes at the exact paused step and timestamp.

### 10.2 Performance & Accessibility
- Optimized for budget Android devices and 3G/4G connections: audio & stroke JSON cached locally; lightweight SVG rendering.
- Accessibility: toggleable captions, adjustable text size, screen-reader labels, reduced-motion mode, and a text-only mode.

### 10.3 Child Safety & Privacy (India DPDP Alignment)
- Verifiable parental consent required before processing a minor's profile or learning data.
- Zero ads, zero behavioral tracking, and zero third-party ad SDKs.
- Raw learner voice recordings are **not** stored by default after transcription.
- Age-appropriate output filtering on all live LLM responses + one-tap "Report a Mistake / Unsafe Answer".
- One-tap account & data deletion endpoint.

---

## 11. Success Metrics (Initial Pilot Targets)

| Metric | Target |
|---|---|
| Started episodes completed | ≥ 70% |
| Day-7 learner retention | ≥ 25% |
| Learners passing quiz after Teach Pip | ≥ 75% |
| Factual errors reported per 100 episodes played | < 1 |

---

## 12. Roadmap

| Phase | Scope | Exit Criteria |
|---|---|---|
| **0. Prototype** | 1 complete interactive episode end-to-end | 5–10 students complete it and explain the concept |
| **1. MVP (Current Build)** | Science (Class 6–8), English & Hinglish, P0 features, Admin Portal, Cloudflare R2 + Better Auth + Sarvam AI | Accuracy & completion targets met in pilot |
| **2. Habit & Regional** | Maths, Assamese/Hindi, Mistake Monsters, Spaced Revision, UPI/Subscriptions | Day-7 retention target met |
| **3. Expand** | More boards/classes, Teacher Portal, Study Circles | Unit economics validated |

---

## 13. Open Questions
- [ ] Confirm first launch state board alongside CBSE (e.g., Assam SEBA vs. UP/Maharashtra).
- [ ] Confirm second primary launch language (Assamese vs. Hindi).
- [ ] Finalize monthly Plus & Family pricing tiers and Play Store billing SKUs.
- [ ] Legal trademark check for final app name.
